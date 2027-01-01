// Offline comparison for the static demo. Quantities are fixed-point integers.
'use strict';
function compareLocal(data) {
  const check=(ok,msg)=>{if(!ok)throw Error(msg)};
  const object=v=>v && typeof v==='object' && !Array.isArray(v);
  const str=v=>typeof v==='string' && v.trim();
  const parse=(raw,label)=>{
    try{return JSON.parse(raw)}catch{throw Error('Invalid JSON in '+label)}
  };
  const scale=10n**24n;
  function qty(x){
    check((typeof x==='string'||Number.isSafeInteger(x))&&/^\d{1,30}(\.\d{1,24})?$/.test(x),
          'Use nonnegative decimal strings for quantities, including fractions.');
    const [a,b='']=String(x).split('.');
    return BigInt(a)*scale+BigInt(b.padEnd(24,'0'));
  }
  function fmt(n){
    if(n<0n)return '-'+fmt(-n);
    const part=String(n%scale).padStart(24,'0').replace(/0+$/,'');
    return String(n/scale)+(part?'.'+part:'');
  }
  const stable=v=>Array.isArray(v)?v.map(stable):object(v)?
    Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
  const equal=(x,y)=>JSON.stringify(stable(x))===JSON.stringify(stable(y));
  const ids=new Set();
  function unpack(raw,name){
    let src=parse(raw,name);
    if(Array.isArray(src))src={pages:[src]};
    check(Array.isArray(src?.pages),'Expected FILL arrays or a pages wrapper.');
    const rows=[];
    src.pages.forEach((page,p)=>{
      check(Array.isArray(page),'Each page must be an array.');
      page.forEach((r,i)=>{
        check(str(r?.order_id),'Missing order_id in '+name);
        ids.add(r.order_id);
        rows.push({r,ref:'P'+(p+1)+'R'+(i+1)});
      });
    });
    return {src,rows};
  }
  const A=unpack(data.a,'A'),B=unpack(data.b,'B');
  check(data.target.trim()||ids.size===1,'Provide an order ID for mixed or empty exports.');
  const target=data.target.trim()||[...ids][0];
  let meta={},o;
  if(data.orders.trim()){
    let raw=parse(data.orders,'order');
    if(object(raw)&&'order' in raw){meta=raw;raw=raw.order}
    const matches=(Array.isArray(raw)?raw:[raw]).filter(x=>x?.id===target);
    check(matches.length===1,'Expected one order matching this order ID.');
    o=matches[0];
  }
  const sources=[A.src,B.src,meta];
  function consistent(objects,fields){
    for(const field of fields){
      const values=objects.map(x=>x[field]).filter(x=>x!=null);
      check(values.every(str)&&new Set(values).size<=1,'Check '+field+' across captures.');
    }
  }
  consistent(sources,['account','environment']);
  check(sources.every(s=>s.environment==null||['live','paper'].includes(s.environment)),'Use paper or live.');
  consistent([...A.rows,...B.rows].map(x=>x.r).filter(r=>r.order_id===target).concat(o||[]),['symbol','side','account_id']);
  const captured=sources.map(s=>{
    if(s.captured_at==null)return null;
    const v=s.captured_at;
    check(typeof v==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)$/.test(v)&&Number.isFinite(Date.parse(v)),
      'Use ISO timestamps with timezone and up to six fractional digits.');
    const frac=(v.match(/\.(\d+)/)?.[1]||'').padEnd(6,'0');
    return new Date(v).toISOString().slice(0,19)+(frac==='000000'?'':'.'+frac)+'+00:00';
  });
  const [ta,tb,to]=captured;
  check(!ta||!tb||ta<=tb,'Capture A is later than B. Swap the inputs.');
  const warnings=[];
  if(!ta||!tb||ta===tb)warnings.push('Capture chronology unverified. A and B refer to input order.');
  if(![A,B].every(x=>x.src.account&&x.src.environment))warnings.push('Confirm both files came from the same account and environment.');
  if(![A,B].every(x=>x.src.pages_complete===true))warnings.push('Pagination incomplete or unknown. Check the original page cursors.');
  if(!A.src.query||!B.src.query||!equal(A.src.query,B.src.query))warnings.push('Query filters differ or are unknown. Check date boundaries and filters.');
  if(o&&(!tb||tb!==to))warnings.push('Order and B capture times differ or are missing. A difference may reflect timing.');
  function audit(batch){
    const rows=batch.rows.filter(x=>x.r.order_id===target);
    const index=batch.index=new Map();
    const result={state:'insufficient',selected:rows.length,excluded:batch.rows.length-rows.length,duplicates:[],findings:[],evidence:[]};
    const fail=(note,state='conflict')=>({...result,state,findings:[note]});
    if(!rows.length)return fail('No matching rows. Check order selection, time filters and pagination.','insufficient');
    let size;
    const blocks=[];
    for(const {r,ref} of rows){
      if(!str(r.id))return fail(ref+': missing activity ID. Cannot verify uniqueness.','insufficient');
      if(r.activity_type!=='FILL'||!['fill','partial_fill'].includes(r.type))return fail(ref+': unsupported activity.');
      const prev=index.get(r.id);
      if(prev){
        if(!equal(prev.r,r))return fail(prev.ref+' and '+ref+': same ID with conflicting data.');
        result.duplicates.push([prev.ref,ref]);continue;
      }
      const n=qty(r.qty),end=qty(r.cum_qty),left=qty(r.leaves_qty);
      if(n===0n||n>end||(r.type==='fill')!==(left===0n))return fail(ref+': inconsistent quantities.');
      if(size!==undefined&&size!==end+left)return fail('Order size changes across rows.');
      size=end+left;
      index.set(r.id,{r,ref,n});
      blocks.push({start:end-n,end,ref});
    }
    let end=0n,total=0n,previous=null;
    const gaps=[];
    for(const item of blocks.sort((x,y)=>x.start<y.start?-1:x.start>y.start?1:0)){
      if(item.start<end)return fail(previous+' and '+item.ref+': overlapping fills.');
      if(item.start>end)gaps.push({start:fmt(end),end:fmt(item.start),before:item.ref,after:previous});
      result.evidence.push({row:item.ref,start:fmt(item.start),end:fmt(item.end)});
      total+=item.end-item.start;end=item.end;previous=item.ref;
    }
    if(gaps.length)result.findings.push('Check date filters and fetch remaining pages using the original last activity ID. A gap alone does not prove a lost execution.');
    if(end<size)result.findings.push('Only partial fills observed. Final order status unknown.');
    return {...result,gaps,state:gaps.length?'gap':'covered',documented:fmt(total),observed:fmt(end),uncovered:fmt(end-total),order_size:fmt(size)};
  }
  const a=audit(A),b=audit(B);
  check(!a.order_size||!b.order_size||a.order_size===b.order_size,'Order size changed between captures.');
  const changes=[];
  let counts={added:0,absent:0,changed:0,same:0};
  if([a,b].some(x=>x.selected&&!x.observed)){
    counts=null;warnings.push('Resolve invalid or ambiguous activities before comparing IDs.');
  }else{
    for(const id of new Set([...A.index.keys(),...B.index.keys()])){
      const x=A.index.get(id),y=B.index.get(id);
      const kind=!x?'added':!y?'absent':equal(x.r,y.r)?'same':'changed';
      counts[kind]++;
      changes.push({kind,a:x?.ref??null,b:y?.ref??null,qty_a:x?fmt(x.n):null,qty_b:y?fmt(y.n):null});
    }
    if(counts.changed)warnings.push('Same ID with changed content. Inspect both original rows before merging.');
    if(counts.absent)warnings.push('Rows absent from B are not proof of deletion.');
  }
  function reconcile(){
    if(!o)return {state:'not supplied',notes:['Add an order snapshot to check its status.']};
    const status=o.status,n=qty(o.filled_qty),size=qty(o.qty);
    check(size>0n&&n<=size,'Invalid order quantity.');
    check(['pending_cancel','pending_replace','new','filled','partially_filled','accepted','pending_new','canceled','expired','rejected','done_for_day','replaced'].includes(status),'Unsupported order status.');
    const notes=[],r={status,filled:fmt(n),size:fmt(size),notes};
    const done=(state,note)=>{if(note)notes.push(note);return {...r,state}};
    if(status==='replaced'||o.replaces||o.replaced_by||o.legs?.length||(o.order_class&&o.order_class!=='simple'))return done('unsupported','Check related orders separately.');
    const pending=status.startsWith('pending_')&&status!=='pending_new';
    if(pending)notes.push('A request is pending. Look for the final response and any intervening fills.');
    if(!b.observed)return done('unverified','No reliable B total. Missing rows do not establish zero executions.');
    if(fmt(size)!==b.order_size)return done('conflict','Order size differs from activity evidence. Verify the order chain.');
    r.delta=fmt(n-qty(b.observed));
    if(r.delta!=='0')notes.push('Order filled_qty minus B cumulative is '+r.delta+'. Compare capture times and refresh both sources.');
    if(['new','accepted','pending_new','rejected'].includes(status))notes.push('Order status does not explain the observed executions. Check the timestamped response.');
    if((status==='filled'&&n!==size)||(status==='partially_filled'&&(!n||n===size))||(['canceled','expired'].includes(status)&&n===size))notes.push('Status and quantity disagree within the order snapshot.');
    if(notes.length>Number(pending))return done('discrepancy');
    if(pending)return done('pending');
    if(!tb||tb!==to||!meta.account||!meta.environment||!B.src.account||!B.src.environment)return done('unverified','Totals agree numerically. Verify capture time, environment and account.');
    notes.push('Status and cumulative quantity fit B at capture time. Check detail coverage separately.');
    return counts?.changed?done('review','An activity changed between captures. Review the source records.'):done('consistent');
  }
  return {a,b,counts,changes,order:reconcile(),captured,warnings,finality:'Two captures cannot establish finality.'};
}
if(typeof module!=='undefined')module.exports=compareLocal;
