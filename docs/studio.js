'use strict';
const $=id=>document.getElementById(id);
const el=(tag,text,cls='')=>{
  const n=document.createElement(tag);
  n.textContent=text;n.className=cls;return n;
};
const line=(...nodes)=>{const n=el('div','','line');n.append(...nodes);return n};
const button=(text,fn)=>{const b=el('button',text);b.onclick=fn;return b};
let worker,report,selected,page,reviewOnly,sample;
const size=8;
const clock=t=>t?t.slice(11,19)+' UTC':'Time unavailable';
const ref=i=>(report.array?'Item ':'Line ')+i;
const badge=r=>el('span',r.label,'chip'+(r.review?' warn':''));
function download(name,blob){
  const a=el('a','');
  a.href=URL.createObjectURL(blob);a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1500);
}
function focusCall(r){
  selected=r;
  page=Math.floor(filtered().indexOf(r)/size);
  render();
  if(matchMedia('(max-width:840px)').matches)$('detail').scrollIntoView({block:'start'});
}
function evidence(r){
  const d=$('detail');
  d.replaceChildren();
  if(!r){d.append(el('p','Select a call to view its evidence.'));return}
  d.append(line(badge(r),el('small',r.format+' · '+ref(r.line))),el('h2',r.tool),el('p',r.note));
  if(r.repeat)d.append(el('article','Repeated submission identifier · compare both attempts. This alone does not prove duplicate execution.'));
  if(r.related)d.append(button('View linked call · '+ref(r.related),()=>{
    $('search').value='';reviewOnly=false;
    focusCall(report.calls[r.relatedIndex]);
  }));
  for(const [name,v,data] of [['01  Request',r,r.args],['02  Result',r.result,r.result?.fields]]){
    d.append(line(el('b',name),el('small',v?ref(v.line)+' · '+clock(v.time):'Unavailable')));
    if(v)d.append(el('pre',Object.keys(data).length?JSON.stringify(data,null,2):'No displayable fields'));
  }
  d.append(line(el('small','Selected fields only'),button('↓ Export finding',()=>{
    download('finding.json',new Blob([JSON.stringify({source:sample===null?'import':'synthetic',reference:report.array?'item':'line',...r},null,2)],{type:'application/json'}));
  })));
  if(sample>=1){
    const a=el('a','Open related scenario in attempt editor ↗');
    a.href='trace.html#'+sample;d.append(a);
  }
}
function filtered(){
  const q=$('search').value.trim().toLowerCase();
  return report.calls.filter(r=>(!reviewOnly||r.review)&&[r.tool,r.args.symbol,r.result?.fields.symbol,r.label].some(v=>v?.toLowerCase().includes(q)));
}
function render(){
  const all=filtered(),start=page*size,rows=all.slice(start,start+size);
  if(!rows.includes(selected))selected=rows[0];
  $('filter').setAttribute('aria-pressed',reviewOnly);
  $('rows').replaceChildren();
  if(!rows.length)$('rows').append(el('p','No matches. Change the search or review filter.'));
  for(const r of rows){
    const b=button('',()=>focusCall(r));
    b.setAttribute('aria-pressed',r===selected);
    b.append(el('b',r.tool),badge(r),el('small',[clock(r.time),r.args.symbol||r.result?.fields.symbol,r.args.side,r.args.qty,ref(r.line),r.repeat?'Repeated ID':''].filter(Boolean).join(' · ')));
    $('rows').append(b);
  }
  $('range').textContent=all.length?(start+1)+'–'+(start+rows.length)+' of '+all.length:'0 calls';
  $('back').disabled=!page;$('forward').disabled=start+size>=all.length;
  evidence(selected);
}
function show(){
  const {calls,total,bad,formats,matched,unlinked,invalidLines}=report;
  $('workspace').hidden=false;
  $('session').textContent=formats.join(' + ')||'Unknown format';
  $('origin').textContent=sample===null?'Imported session':'Synthetic replay';
  $('metrics').replaceChildren();
  for(const [label,value] of [['Records scanned',total],['Alpaca calls',calls.length],['Order attempts',calls.filter(r=>r.write).length],['Needs review',calls.filter(r=>r.review).length]]){
    const card=el('div','');card.append(el('small',label),el('b',value.toLocaleString()));$('metrics').append(card);
  }
  $('summaryText').textContent=matched+' matched pairs · '+unlinked+' unpaired results · '+bad+' skipped records across all tools';
  $('qualityText').textContent='Counts include unrelated tools. Missing or reused IDs cannot establish execution. Only recognized Alpaca tools appear below. A repeated submission requires a shared client or order ID.'+(invalidLines.length?' Invalid JSON at lines '+invalidLines.join(', ')+'.':'');
  $('quality').open=bad>0;
  $('layout').hidden=!calls.length;$('empty').hidden=!!calls.length;
  selected=calls.find(r=>r.review)||calls[0];page=Math.max(0,Math.floor(calls.indexOf(selected)/size));reviewOnly=false;
  render();
}
function clear(){
  worker?.terminate();worker=null;
  report=selected=sample=null;
  $('rows').replaceChildren();$('detail').replaceChildren();$('workspace').hidden=true;
  $('examples').selectedIndex=-1;$('download').disabled=true;$('search').value='';
  $('notice').textContent='';$('prompt').textContent='Drop a session log here';
}
function run(file,n=null){
  clear();sample=n;$('prompt').textContent='Reading locally…';
  if(n!==null){$('examples').value=String(n);$('download').disabled=false}
  function finish(message){
    worker?.terminate();worker=null;
    $('prompt').textContent='Drop a session log here';$('notice').textContent=message;
  }
  try{worker=new Worker('reader.js')}catch{finish('Open the hosted demo or the local HTTP server to use the parser.');return}
  worker.onerror=()=>finish('Parsing interrupted. Try a smaller session or reload this page.');
  worker.onmessage=({data})=>{
    if(data.pct!=null){$('prompt').textContent='Reading locally · '+data.pct+'%';return}
    finish(data.error||'');
    if(data.report){report=data.report;show()}
  };
  worker.postMessage(file);
}
function demo(){
  const n=/^#[0-6]$/.test(location.hash)?Number(location.hash.slice(1)):0;
  run(new Blob([example(n)]),n);
}
function resetHash(){history.replaceState(null,'',location.pathname+location.search)}
function importFiles(files){
  if(files.length!==1){$('notice').textContent='Choose one session at a time.';return}
  resetHash();run(files[0]);
}
$('examples').onchange=e=>{history.replaceState(null,'','#'+e.target.value);demo()};
$('download').onclick=()=>download('alpaca-example-'+sample+'.jsonl',new Blob([example(sample)]));
$('clear').onclick=()=>{clear();resetHash()};
$('help').onclick=()=>$('tips').showModal();
$('close').onclick=()=>$('tips').close();
$('choose').onclick=()=>$('file').click();
$('file').onchange=e=>{importFiles(e.target.files);e.target.value=''};
for(const event of ['dragover','drop','dragleave'])window.addEventListener(event,e=>{
  e.preventDefault();$('drop').classList.toggle('over',event==='dragover');
  if(event==='drop')importFiles(e.dataTransfer.files);
});
$('search').oninput=()=>{page=0;render()};
$('filter').onclick=()=>{reviewOnly=!reviewOnly;page=0;render()};
$('back').onclick=()=>{page--;render()};
$('forward').onclick=()=>{page++;render()};
window.addEventListener('hashchange',demo);
demo();
