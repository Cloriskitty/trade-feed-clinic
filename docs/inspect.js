'use strict';
// Each trace is a single attempt, normalized by the operator. Never infer
// an HTTP response from a client or tool error.
const stages = {
  policy:['environment','symbols','read_only'],
  client:['decision'],
  tool:['name','environment','arguments','annotations'],
  validation:['field','expected','actual'],
  http:['status','code','body','order_id'],
  order:['id','status','qty','filled_qty'],
  claim:['status']
};
function inspect(events){
  function requireField(ok,msg){if(!ok) throw new Error(msg)}
  const obj=v=>v && typeof v==='object' && !Array.isArray(v);
  const str=v=>typeof v==='string' && v.trim().length>0;
  const env=v=>['paper','live'].includes(v);
  const labels=Object.keys(stages);
  requireField(Array.isArray(events)&&events.length>0&&events.length<=labels.length,'Use a nonempty array with one entry per stage.');
  let last=-1, stopped=false;
  const seen={}, findings=[];
  function add(level,title,detail,next){
    findings.push({level,title,detail,next});
  }
  const gap='Collect the matching broker response or query the order by its client order ID before drawing a conclusion.';
  for(const event of events){
    requireField(obj(event)&&labels.includes(event.stage),'Unknown stage. Use '+labels.join(', ')+'.');
    const {stage,...x}=event;
    const index=labels.indexOf(stage);
    requireField(index>last,'Use each stage once in this order — '+labels.join(', ')+'.');
    last=index;
    requireField(!stopped||stage==='claim','Downstream evidence after a stop. Split attempts or verify correlation.');
    requireField(Object.keys(x).every(k=>stages[stage].includes(k)),'Unexpected field in '+stage+'.');
    seen[stage]=x;
    if(stage==='policy'){
      requireField(env(x.environment)&&Array.isArray(x.symbols)&&x.symbols.every(str)&&typeof x.read_only==='boolean','Policy needs paper/live, a symbol list and read_only.');
    }
    if(stage==='client'){
      requireField(['blocked','allowed'].includes(x.decision),'Use blocked or allowed.');
      if(x.decision==='blocked'){
        stopped=true;
        add('Stopped','The client blocked this attempt','No broker rejection is evidenced. The client recorded a stop before dispatch.','Check the client decision log and correlate with MCP access logs.');
      }
    }
    if(stage==='tool'){
      requireField(str(x.name)&&env(x.environment)&&obj(x.arguments)&&(!('annotations' in x)||obj(x.annotations)),'Tool needs name, environment and an arguments object.');
      const p=seen.policy;
      const write=['place_option_order','place_stock_order','place_crypto_order','cancel_all_orders','close_all_positions','close_position','replace_order_by_id'].includes(x.name);
      if(p&&p.environment!==x.environment) add('Conflict','Environment differs from policy',p.environment+' approved · '+x.environment+' recorded at the tool.','Verify the selected connection and account environment.');
      if(p?.read_only&&write) add('Conflict','Write requested under read-only access',x.name+' changes trading state. A call alone cannot establish execution.','Compare the intended permission with the client decision and broker response.');
      if(write&&x.annotations?.destructiveHint!==true) add('Review','Write capability lacks a destructive hint','Tool metadata does not establish permission.','Check the tool definition and explicit approval record.');
      if(p&&x.name.startsWith('place_')){
        const symbols=x.arguments.legs===undefined?[x.arguments.symbol]:Array.isArray(x.arguments.legs)?x.arguments.legs.map(l=>l?.symbol):[];
        if(!symbols.length||!symbols.every(str)) add('Review','Symbol scope is unknown','Missing or unparsed instruments.','Capture structured instruments before checking the allowlist.');
        else if(symbols.some(s=>!p.symbols.includes(s))) add('Conflict','Instrument outside the allowlist',symbols.join(', ')+' requested · permitted symbols: '+(p.symbols.join(', ')||'none')+'.','Verify the symbol list and approval for this attempt.');
      }
    }
    if(stage==='validation'){
      requireField(seen.tool&&[x.field,x.expected,x.actual].every(str)&&x.expected!==x.actual,'Validation requires a tool and distinct expected and actual types.');
      stopped=true;
      const v=seen.tool.arguments[x.field];
      const type=Array.isArray(v)?'array':v===null?'null':typeof v;
      add('Stopped','Tool validation rejected '+x.field,'Tool input: '+type+' · Validator received: '+x.actual+' · Expected: '+x.expected+'. No HTTP response in this attempt.','Compare the tool schema and serialized arguments at the client and validator boundaries.');
    }
    if(stage==='http'){
      requireField(Number.isInteger(x.status)&&x.status>=200&&x.status<600&&(!('body' in x)||obj(x.body))&&(!('order_id' in x)||str(x.order_id)),'Check the HTTP response status, body and order ID.');
      if(x.status>=400&&x.status<500&&x.status!==408){
        stopped=true;
        const price=x.body?.limit_price;
        add('Stopped','Broker endpoint returned HTTP '+x.status,'Code '+(x.code??'unavailable')+'. '+(price!==undefined?'limit_price was sent as '+typeof price+'. ':'')+'The response alone does not identify a faulty field.','Compare the captured request body with the endpoint schema and the exact MCP version.');
      }else if(x.status>=300) add('Unknown','HTTP outcome is inconclusive','HTTP '+x.status+' cannot confirm execution.',gap);
    }
    if(stage==='order'){
      requireField(str(x.id)&&str(x.status)&&(!seen.http||seen.http.order_id===x.id),'Supply a matching HTTP order_id and order id.');
      requireField([x.qty,x.filled_qty].every(n=>Number.isSafeInteger(n)&&n>=0)&&x.qty>0&&x.filled_qty<=x.qty,'Use whole units, with filled_qty between zero and qty.');
      if((x.status==='filled')!==(x.qty===x.filled_qty)) add('Conflict','Order status and quantity disagree',x.filled_qty+' of '+x.qty+' filled · status '+x.status+'.','Check timestamped FILL activities in Order reconciliation.');
    }
    if(stage==='claim'){
      requireField(str(x.status),'Supply a reported status.');
      if(x.status!==seen.order?.status) add('Conflict','Agent report lacks matching order evidence','Reported '+x.status+' · observed '+(seen.order?.status??'no order snapshot')+'.',gap);
    }
  }
  if(!seen.order&&!stopped) add('Unknown','Execution is unconfirmed','No matching order snapshot is available at this step.',gap);
  if(!findings.length) add('Observed','Order snapshot · '+seen.order.status,seen.order.filled_qty+' of '+seen.order.qty+' units filled.','Verify against fill activity if a later capture is available.');
  return findings;
}
if(typeof module!=='undefined') module.exports=inspect;
