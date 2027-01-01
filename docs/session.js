'use strict';
// Only allowlisted projections leave the parser. Never return raw arguments,
// chat messages, RPC identifiers, account fields or server error text.
const known = new Set(('place_stock_order place_option_order place_crypto_order get_account get_orders get_order_by_id get_order_by_client_order_id get_all_positions get_open_position get_stock_latest_quote get_stock_latest_quotes get_stock_bars cancel_order_by_id cancel_all_orders close_position close_all_positions replace_order_by_id').split(' '));
const json = v => { if(typeof v!=='string') return v; try{return JSON.parse(v)}catch{return null} };
const list = v => Array.isArray(v)?v:[];
const obj = v => v && typeof v==='object' && !Array.isArray(v);
const decimal = v => ['string','number'].includes(typeof v)&&/^\d{1,20}(\.\d{1,18})?$/.test(v)?String(v):undefined;
const cleanTime = v => typeof v==='string'&&/^\d{4}-\d\d-\d\dT/.test(v)&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():null;
const id = v => (typeof v==='string'&&v.length>0)||Number.isSafeInteger(v);
const states = 'accepted pending_new new partially_filled filled done_for_day canceled expired replaced pending_cancel pending_replace accepted_for_bidding stopped rejected suspended calculated'.split(' ');
function fields(x){
  const f={};
  if(!obj(x)) return f;
  if(typeof x.symbol==='string'&&/^[A-Z][A-Z0-9./-]{0,20}$/.test(x.symbol)) f.symbol=x.symbol;
  if(['buy','sell'].includes(x.side)) f.side=x.side;
  for(const k of ['qty','filled_qty','limit_price','notional','stop_price']) if(decimal(x[k])) f[k]=decimal(x[k]);
  if(decimal(x.limit_price)) f.limit_price_type=typeof x.limit_price;
  if(x.legs!==undefined) f.legs=Array.isArray(x.legs)?'array':typeof x.legs;
  if(states.includes(x.status)) f.status=x.status;
  return f;
}
function decode(value,depth=0){
  if(depth>5)return {};
  if(typeof value==='string'){
    const parsed=json(value);
    if(obj(parsed)||Array.isArray(parsed))return decode(parsed,depth+1);
    if(/validation error|input should be a valid/i.test(value))return {validation:true};
    if(/permission (was )?denied|user denied|user rejected the tool/i.test(value))return {denied:true};
    return {};
  }
  if(Array.isArray(value)){
    const items=value.filter(v=>v?.type==='text'||v?.type==='input_text'||v?.type==='output_text');
    if(items.length===1)return decode(items[0].text,depth+1);
    return {};
  }
  if(!obj(value))return {};
  if(value._alpaca_mcp_security && 'data' in value)return decode(value.data,depth+1);
  const inner=value.structuredContent??value.structured_content??value.content??value.result;
  if(inner!=null){
    const part=decode(inner,depth+1);
    if(value.isError===true)part.failed=true;
    return part;
  }
  const e=value.error;
  if(e)return {timeout:e.timeout===true,http:Number.isInteger(e.http_status)&&e.http_status>=400&&e.http_status<=599?e.http_status:undefined,
    validation:/validation error/i.test(String(e.message)),failed:true};
  return {fields:fields(value),orderId:value.id,clientId:value.client_order_id};
}
function diagnosis(r,x){
  const set=(label,note,review=true)=>Object.assign(r,{label,note,review});
  if(r.ambiguous)return set('Ambiguous ID','Multiple calls or results share an identifier. Separate the sessions before pairing.');
  if(!r.result)return set('Missing result','No uniquely linked response. Check the original capture for truncation or a missing ID.');
  if(x.timeout)return set('Timeout','The tool timed out waiting for a response. Execution is unknown. Check broker order history before considering another attempt.');
  if(x.http)return set('HTTP '+x.http,'The tool reported this HTTP status. Check the submitted fields and broker records. No raw HTTP capture is implied.');
  if(x.validation)return set('Validation error','The result mentions input validation. Compare the tool schema and argument types. Dispatch is unverified.');
  if(x.denied)return set('Permission signal','The result mentions a denied permission. Verify the client decision log before attributing this to the broker.');
  if(x.failed)return set('Tool error','The tool reported an error. No broker outcome can be inferred.');
  if(r.write||r.tool.startsWith('get_order_')){
    const f=r.result.fields;
    if(!f.status)return set('Unconfirmed','No recognized order status in the result. Check the correlated order snapshot.');
    if(f.qty&&f.filled_qty){
      const [a,b]=[f.qty,f.filled_qty].map(v=>{const [i,d='']=v.split('.');return BigInt(i+d.padEnd(18,'0'))});
      if(b>a||(f.status==='filled'&&a!==b)||(f.status==='partially_filled'&&(b===0n||b>=a)))return set('Quantity conflict','The status and cumulative quantity disagree. Inspect FILL activities for this order.');
    }
    if(f.status==='partially_filled')return set('Partial fill','Only part of the requested quantity was filled at capture time. Check later activity.');
    return set(f.status,'The tool returned this order status at capture time. Acknowledgment alone does not establish a fill.',f.status==='rejected');
  }
  set('Result received','A response was linked by ID. Its business outcome was not evaluated.',false);
}
function scanner(){
  const groups=new Map(),calls=[],formats=new Set();
  let total=0,bad=0,unlinked=0,matched=0,invalidLines=[],scope=0;
  function record(v,line){
    if(!obj(v)){bad++;return}
    total++;
    if(v.type==='session_meta'||v.method==='initialize')scope++;
    const time=cleanTime(v.timestamp);
    function add(format,role,key,name,value,ns='',error=false){
      formats.add(format);
      const bucket=JSON.stringify([scope,format,v.sessionId??v.session_id??v.connectionId??'',key]);
      const group=id(key)?groups.get(bucket)||{count:0,results:0}:{count:0,results:0};
      group.scope=JSON.stringify([scope,format,v.sessionId??v.session_id??v.connectionId??""]);if(id(key))groups.set(bucket,group);
      if(role==='result'){
        if(!id(key)){unlinked++;return}
        group.results++;
        if(group.results===1){
          group.result={line,time};
          group.decoded=decode(value);
          if(error)group.decoded.failed=true;
        }
        return;
      }
      group.count++;
      if(typeof name!=='string')return;
      const tool=name.split('__').at(-1).split('.').at(-1);
      const prefix=String(ns||'')+name.slice(0,name.length-tool.length);
      if(!known.has(tool)||(!/(^|[._-])alpaca([._-]|$)/i.test(prefix)&&!(format==='MCP'&&!prefix)))return;
      const raw=json(value);
      const r={index:calls.length,format,tool,line,time,args:fields(raw),write:tool.startsWith('place_'),group,
        client:raw?.client_order_id,lookup:raw?.order_id,opaque:!obj(raw)};

      calls.push(r);
    }
    const blocks=list(v.message?.content);
    if(blocks.length)formats.add('Claude Code');
    for(const b of blocks){
      if(b?.type==='tool_use')add('Claude Code','call',b.id,b.name,b.input);
      if(b?.type==='tool_result')add('Claude Code','result',b.tool_use_id,null,b.content,'',b.is_error===true);
    }
    if(v.type==='response_item'){
      formats.add('Codex');
      const p=v.payload;
      if(['function_call','custom_tool_call'].includes(p?.type))add('Codex','call',p.call_id,p.name,p.arguments??p.input,p.namespace);
      if(['function_call_output','custom_tool_call_output'].includes(p?.type))add('Codex','result',p.call_id,null,p.output);
    }
    if(v.jsonrpc==='2.0'){
      formats.add('MCP');
      if(v.method==='tools/call')add('MCP','call',v.id,v.params?.name,v.params?.arguments??{});
      else if('result' in v||'error' in v)add('MCP','result',v.id,null,v.error?{error:v.error}:v.result);
    }
  }
  function line(raw,n){
    if(!raw.trim())return;
    let v;
    try{v=JSON.parse(raw)}catch{bad++;if(invalidLines.length<6)invalidLines.push(n);return}
    if(Array.isArray(v))v.forEach((entry,i)=>record(entry,n?String(n)+'.'+(i+1):i+1));
    else record(v,n);
  }
  function finish(){
    for(const g of groups.values()){
      if(g.count===1&&g.results===1)matched++;
      else unlinked+=g.results;
    }
    const attempts=new Map();
    for(const r of calls){
      const {group:g,client,lookup}=r;
      const x=g.decoded||{};
      r.ambiguous=g.count>1||g.results>1;
      if(!r.ambiguous&&g.result){
        const proof={...x.fields};
        if(x.http)proof.http_status=x.http;
        if(x.timeout)proof.timeout=true;
        if(x.validation)proof.validation_signal=true;
        if(x.denied)proof.denial_signal=true;
        if(x.failed)proof.error=true;
        r.result={...g.result,fields:proof};
      }
      diagnosis(r,x);
      if(r.opaque&& !r.review){r.review=true;r.note+=' Arguments could not be parsed.'}
      const matches=[];
      const key=(kind,val)=>JSON.stringify([g.scope,kind,val]);
      if(!r.ambiguous){
        if((id(lookup)&&id(x.orderId)&&lookup!==x.orderId)||
           (id(client)&&id(x.clientId)&&client!==x.clientId)){
          r.review=true;r.label='ID conflict';r.note='A returned order identifier differs from the request. Do not merge these snapshots.';
        }else{
          if(id(client))matches.push(key('client',client));
          if(id(lookup))matches.push(key('order',lookup));
          if(!x.failed&&r.result?.fields.status){
            if(id(x.orderId))matches.push(key('order',x.orderId));
            if(id(x.clientId))matches.push(key('client',x.clientId));
          }
        }
        for(const k of new Set(matches)){
          const prev=attempts.get(k);
          if(prev&&prev!==r){
            r.related=prev.line;r.relatedIndex=prev.index;
            if(r.write&&prev.write){
              r.review=prev.review=true;
              r.repeat=prev.repeat=true;
              prev.related=r.line;prev.relatedIndex=r.index;
            }
          }
          if(r.write)attempts.set(k,r);
        }
      }
      delete r.group;delete r.client;delete r.lookup;
    }
    return {formats:[...formats],total,bad,invalidLines,unlinked,matched,calls};
  }
  return {line,finish};
}
async function readSession(blob,progress=()=>{}){
  if(blob.size>512*1024*1024)throw Error('limit');
  const scan=scanner();
  if(blob.size<8*1024*1024){
    const s=await blob.text();
    if(/^\s*\[/.test(s)&&Array.isArray(json(s))){scan.line(s,0);return {...scan.finish(),array:true}}
    if(/^\s*\{/.test(s)&&obj(json(s))){scan.line(s,1);return scan.finish()}
  }
  let pending='',n=0,bytes=0;
  const reader=blob.stream().pipeThrough(new TextDecoderStream()).getReader();
  for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    bytes+=value.length;
    const parts=(pending+value).split('\n');
    pending=parts.pop();
    if(pending.length>8*1024*1024||parts.some(s=>s.length>8*1024*1024))throw Error('line');
    for(const s of parts)scan.line(s,++n);
    progress(Math.min(99,Math.round(bytes/blob.size*100)));
  }
  if(pending)scan.line(pending,++n);
  return scan.finish();
}
if(typeof module!=='undefined')module.exports={readSession,scanner};
