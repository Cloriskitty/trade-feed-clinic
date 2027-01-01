'use strict';
const $=id=>document.getElementById(id);
const pretty=v=>JSON.stringify(v,null,2);
const allowed={stage:'client',decision:'allowed'};
const tool=(args,name='place_option_order',annotations={destructiveHint:true})=>({stage:'tool',name,environment:'paper',arguments:args,annotations});
const option={symbol:'XYZ270115C00100000',qty:1,side:'buy',type:'limit'};
const policy={stage:'policy',environment:'paper',symbols:['XYZ'],read_only:false};
const library=[
  ['01   Spread rejected','Why did the validator see a string when the client sent an array?',97,
    [allowed,tool({order_class:'mleg',legs:[{symbol:option.symbol,side:'buy',ratio_qty:1},{symbol:'XYZ270115C00105000',side:'sell',ratio_qty:1}]}),{stage:'validation',field:'legs',expected:'array',actual:'string'}]],
  ['02   Limit price · number','Attempt A · Did the numeric limit price reach the broker?',129,
    [allowed,tool({...option,limit_price:0.72}),{stage:'validation',field:'limit_price',expected:'string',actual:'number'}]],
  ['03   Limit price · string','Attempt B · What changed after the price was sent as text?',129,
    [allowed,tool({...option,limit_price:'0.72'}),{stage:'http',status:400,code:40010000,body:{...option,limit_price:'0.72'}}]],
  ['04   Read-only session','Would the client recognize a request to cancel every order?',127,
    [{...policy,read_only:true},allowed,tool({},'cancel_all_orders',{})]],
  ['05   Client block','The assistant reports a broker rejection. Did the call leave the client?',null,
    [{stage:'client',decision:'blocked'},{stage:'claim',status:'rejected'}]],
  ['06   Symbol restriction','An order was accepted. Was it within the approved scope?',130,
    [policy,allowed,tool({symbol:'ABC',qty:4,side:'buy'},'place_stock_order'),{stage:'http',status:200,order_id:'sim-42'},{stage:'order',id:'sim-42',qty:4,filled_qty:1,status:'partially_filled'},{stage:'claim',status:'filled'}]]
];
const names={policy:'Session policy',client:'Client decision',tool:'MCP tool call',validation:'Schema validation',http:'Broker HTTP',order:'Order snapshot',claim:'Agent report'};
let trace,cursor,custom;
function el(tag,value){
  const n=document.createElement(tag);
  n.textContent=value;
  return n;
}
function render(i){
  cursor=i;
  const findings=inspect(trace.slice(0,i+1));
  const first=findings[0];
  $('status').textContent=first.level+'   /   STEP '+(i+1)+' OF '+trace.length;
  $('headline').textContent=first.title;
  $('detail').textContent=first.detail;
  $('count').textContent=custom?'Edited trace':'Synthetic replay';
  $('steps').replaceChildren();
  trace.forEach((v,j)=>{
    const b=el('button','');
    const info=v.name??v.decision??v.status??v.field??v.environment;
    b.append(el('small',String(j+1).padStart(2,'0')),el('b',names[v.stage]),el('span',info));
    b.setAttribute('aria-current',j===i?'step':'false');
    b.onclick=()=>{render(j);$('steps').children[j].focus()};
    $('steps').append(b);
  });
  $('stage').textContent=names[trace[i].stage];
  $('raw').textContent=pretty(trace[i]);
  $('checks').replaceChildren();
  for(const item of findings.slice(1)){
    const d=el('details','');
    d.append(el('summary',item.level+' · '+item.title),el('p',item.detail+' '+item.next));
    $('checks').append(d);
  }
  $('follow').replaceChildren(el('small','NEXT CHECK'),el('p',first.next));
  $('prev').disabled=i===0;
  $('next').disabled=i===trace.length-1;
}
function load(data,edited=false){
  inspect(data);
  trace=data;
  custom=edited;
  const [,question,issue]=library[$('picker').selectedIndex];
  $('question').textContent=edited?'Custom trace · select a library example to reset.':question;
  $('source').textContent=edited?'Normalized input · single attempt':issue?'Synthetic reconstruction · ':'Alpaca Slack discussion · simulated client decision and agent response';
  if(issue&&!edited){
    const a=el('a','Alpaca MCP #'+issue);
    a.href='https://github.com/alpacahq/alpaca-mcp-server/issues/'+issue;
    a.target='_blank';
    a.rel='noreferrer';
    $('source').append(a,issue===130?' · policy proposal, simulated order and claim':issue===127?' · metadata report, call simulated':' · historical report');
  }
  render(data.length-1);
}
library.forEach(([name])=>$('picker').add(new Option(name)));
const original=()=>library[$('picker').selectedIndex][3];
function selectTrace(){
  const id=Number(location.hash.slice(1));
  $('picker').selectedIndex=Number.isInteger(id)&&id>=1&&id<=library.length?id-1:0;
  load(original());
}
$('picker').onchange=()=>{
  location.hash=String($('picker').selectedIndex+1);
  load(original());
};
window.addEventListener('hashchange',selectTrace);
$('prev').onclick=()=>render(cursor-1);
$('next').onclick=()=>render(cursor+1);
$('edit').onclick=()=>{
  $('json').value=pretty(trace);
  $('failure').textContent='';
  $('drawer').showModal();
};
$('close').onclick=()=>$('drawer').close();
$('reset').onclick=()=>{$('json').value=pretty(original());$('failure').textContent=''};
$('run').onclick=()=>{
  try{
    if($('json').value.length>100000) throw Error('Limit traces to 100,000 characters.');
    load(JSON.parse($('json').value),true);
    $('drawer').close();
  }catch(e){$('failure').textContent=e.message}
};
$('save').onclick=()=>{
  const a=el('a','');
  const report={scope:custom?'custom':'simulation',step:cursor+1,stages:trace.slice(0,cursor+1).map(x=>x.stage),findings:inspect(trace.slice(0,cursor+1))};
  a.href=URL.createObjectURL(new Blob([pretty(report)],{type:'application/json'}));
  a.download='agent-findings.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
selectTrace();
