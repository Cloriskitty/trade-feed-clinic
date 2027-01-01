const $=id=>document.getElementById(id);
const keys=['a','b','orders'];
const titles=['A · Earlier activities','B · Later activities','Order snapshot · optional'];
let cases,active,report,limit=100;
const pretty=x=>JSON.stringify(x,null,2);
const clock=t=>t?t.slice(0,10)+' · '+t.slice(11,-6)+' UTC':'Capture time unknown';
const shown=x=>x??'—';
const put=(id,value)=>$(id).textContent=value;
const badge=(label,color)=>`<span class="tag ${color}">${label}</span>`;
const line=(name,value)=>`<div class="line"><span>${name}</span><b>${shown(value)}</b></div>`;
const tone=s=>['consistent','covered','added'].includes(s)?'good':s==='same'?'':'warn';
const title=s=>s[0].toUpperCase()+s.slice(1);
function draw(){
  const {a,b,order:o,counts:c,captured:t}=report;
  const metric=(name,value,note,color='')=>`<div class="metric"><span>${name}</span><b class="${color}">${shown(value)}</b><small>${note}</small></div>`;
  $('summary').innerHTML='<div class="summary">'+
    metric('Documented · A',a.documented,'of '+shown(a.observed)+' observed')+
    metric('Documented · B',b.documented,'of '+shown(b.observed)+' observed')+
    metric('Uncovered · B',b.uncovered,title(b.state),tone(b.state))+
    metric('Order vs B',title(o.state),'Status: '+shown(o.status),tone(o.state))+'</div>';
  $('bars').innerHTML=[a,b].map((s,i)=>{
    let segments='';
    if(s.order_size){
      const blocks=[...s.evidence,...s.gaps.map(g=>({...g,gap:true}))].sort((x,y)=>Number(x.start)-Number(y.start));
      segments=blocks.map(e=>`<i class="${e.gap?'gap':''}" title="${e.row||'Gap'} · (${e.start}, ${e.end}]" data-width="${100*(Number(e.end)-Number(e.start))/Number(s.order_size)}"></i>`).join('');
    }
    return line('AB'[i]+' · '+clock(t[i]),shown(s.documented)+' / '+shown(s.order_size))+'<div class="bar">'+segments+'</div>';
  }).join('');
  document.querySelectorAll('.bar i').forEach(el=>el.style.width=el.dataset.width+'%');
  $('deltas').innerHTML=c?Object.entries(c).map(([k,v])=>`<span><b>${v}</b> ${({added:'new in B',absent:'absent in B',same:'unchanged',changed:'changed'})[k]}</span>`).join(''):'Comparison blocked · check inputs';
  $('badge').innerHTML=badge(title(o.state),tone(o.state));
  $('order').innerHTML='<small>'+clock(t[2])+'</small>'+line('Status',o.status)+line('Order filled quantity',o.filled)+line('B cumulative quantity',b.observed)+line('Order minus B',o.delta);
  const notes=[...o.notes,...report.warnings];
  const reason=document.createElement('p');
  reason.className='reason';
  reason.textContent=o.notes[0];
  $('order').append(reason);
  notes.shift();
  for(const [i,s] of [a,b].entries()){
    const prefix='AB'[i]+' · ';
    notes.push(...s.findings.map(x=>prefix+x));
    for(const g of s.gaps||[])notes.push(prefix+'Uncovered ('+g.start+', '+g.end+'] before '+g.before+'.');
    for(const [x,y] of s.duplicates)notes.push(prefix+y+' repeats '+x+'. Counted once.');
    if(s.excluded)notes.push(prefix+s.excluded+' other rows excluded.');
  }
  $('checks').replaceChildren(...[...notes,report.finality].map(x=>{let li=document.createElement('li');li.textContent=x;return li}));
  $('filter').value='all';
  drawRows();
  $('report').hidden=false;
  $('download').disabled=false;
}
function drawRows(){
  const rows=$('rows'); rows.replaceChildren();
  const items=report.changes.filter(c=>$('filter').value==='all'||c.kind!=='same');
  for(const item of items.slice(0,limit)){
    const tr=rows.insertRow();
    tr.innerHTML=`<td>${badge(({added:'New in B',absent:'Absent in B',changed:'Changed',same:'Unchanged'})[item.kind],tone(item.kind))}</td><td>${shown(item.a)}</td><td>${shown(item.b)}</td><td>${shown(item.qty_a)}</td><td>${shown(item.qty_b)}</td><td><button aria-expanded="false">Inspect +</button></td>`;
    const btn=tr.querySelector('button');
    btn.onclick=()=>{
      if(btn.getAttribute('aria-expanded')==='true'){
        tr.nextElementSibling.remove();btn.textContent='Inspect +';btn.setAttribute('aria-expanded','false');return;
      }
      let detail=document.createElement('tr');tr.after(detail);
      const cell=detail.insertCell();cell.colSpan=6;
      const pre=document.createElement('pre');
      pre.textContent=['a','b'].map(k=>{
        const ref=item[k];
        if(!ref)return k.toUpperCase()+' · No matching activity';
        const block=JSON.parse(active[k]), [page,n]=ref.match(/\d+/g).map(Number);
        const row=(Array.isArray(block)?[block]:block.pages)[page-1][n-1];
        const data=Object.fromEntries(['transaction_time','type','qty','cum_qty','leaves_qty','price'].filter(f=>f in row).map(f=>[f,row[f]]));
        return k.toUpperCase()+' · '+ref+'\n'+pretty(data);
      }).join('\n\n');
      cell.append(pre);btn.textContent='Close −';btn.setAttribute('aria-expanded','true');
    };
  }
  put('more',items.length?'':report.counts?'No matching activities.':'Row comparison unavailable. See checks below.');
  if(items.length>limit){
    const btn=document.createElement('button');btn.textContent='Show next 100';btn.onclick=()=>{limit+=100;drawRows()};$('more').append(btn);
  }
}
let token=0;
async function load(data,example){
  const id=++token;
  $('download').disabled=true;
  put('failure','');put('error','');
  try{
    let value;
    if(typeof compareLocal==='function') value=compareLocal(data);
    else {
    const response=await fetch('/compare',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    value=await response.json();
    if(id!==token)return;
    if(!response.ok)throw Error(value.error);
    }
    active=data;report=value;limit=100;
    $('case').value=example?String(cases.indexOf(example)):'custom';
    put('intro',example?.detail||'Your saved exports');
    put('source',example?.source||'Local inputs · Raw records are excluded from the report.');
    draw();
    if($('drawer').open)$('drawer').close();
  }catch(e){
    if(id!==token)return;
    if(!$('drawer').open)$('report').hidden=true;
    else $('download').disabled=!report;
    put($('drawer').open?'error':'failure',e.message);
  }
}
function select(i){
  const c=cases[i];
  load({a:pretty(c.a),b:pretty(c.b),orders:pretty(c.orders),target:''},c);
}
keys.forEach((k,i)=>{
  let div=document.createElement('div');
  div.innerHTML=`<div class="line"><label for="${k}">${titles[i]}</label><input aria-label="Load ${titles[i]}" type="file" accept=".json,application/json"></div><textarea spellcheck="false" id="${k}"></textarea>`;
  div.querySelector('input').onchange=async e=>{
    const file=e.target.files[0];
    if(file)$(k).value=await file.text();
    e.target.value='';
  };
  $('fields').append(div);
});
function fill(data){for(const k of [...keys,'target'])$(k).value=data?.[k]||''}
$('edit').onclick=()=>{fill(active);put('error','');$('drawer').showModal()};
$('clear').onclick=()=>fill(null);
$('close').onclick=()=>$('drawer').close();
$('run').onclick=()=>load(Object.fromEntries([...keys,'target'].map(k=>[k,$(k).value])));
$('case').onchange=e=>select(+e.target.value);
$('filter').onchange=()=>{limit=100;drawRows()};
$('download').disabled=true;
$('download').onclick=()=>{
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([pretty(report)],{type:'application/json'}));
  link.download='comparison.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
const library=typeof demoCases==='undefined'?fetch('/cases').then(r=>r.json()):Promise.resolve(demoCases);
library.then(data=>{
  cases=data;
  cases.forEach((c,i)=>$('case').add(new Option((i+1).toString().padStart(2,'0')+'   '+c.title,i)));
  const custom=new Option('Custom input','custom');custom.disabled=true;$('case').add(custom);
  const initial=Number(location.hash.slice(1))-1;
  const selected=cases[initial]?initial:0;
  $('case').value=selected;
  select(selected);
}).catch(()=>put('failure','Unable to load cases. Reload this page.'));
