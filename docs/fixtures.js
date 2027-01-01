'use strict';
// Generated events. No account data or captured messages.
function example(index){
  const records=[];
  const t=()=>new Date(Date.UTC(2026,10,12,14,30,records.length*3)).toISOString();
  function add(row){records.push({timestamp:t(),...row})}
  function claude(id,name,input,result,failed=false){
    add({type:'assistant',message:{content:[{type:'tool_use',id,name:'mcp__alpaca__'+name,input}]}});
    if(result)add({type:'user',message:{content:[{type:'tool_result',tool_use_id:id,is_error:failed,content:[{type:'text',text:typeof result==='string'?result:JSON.stringify(result)}]}]}});
  }
  function codex(call_id,name,args,res){
    add({type:'response_item',payload:{type:'function_call',name:'mcp__alpaca__'+name,call_id,arguments:JSON.stringify(args)}});
    if(res)add({type:'response_item',payload:{type:'function_call_output',call_id,output:JSON.stringify(res)}});
  }
  function rpc(id,name,args,res){
    add({jsonrpc:'2.0',id,method:'tools/call',params:{name,arguments:args}});
    if(res)add({jsonrpc:'2.0',id,result:{structuredContent:{_alpaca_mcp_security:{trust:'untrusted_tool_output',tool_name:name},data:res}}});
  }
  const args={symbol:'AAPL',side:'buy',qty:'10',client_order_id:'sim-A'};
  const order={...args,id:'order-A',status:'new',filled_qty:'0'};
  const option={symbol:'XYZ270115C00100000',side:'buy',qty:1};
  switch(index){
    case 1:claude('a','place_option_order',{order_class:'mleg',legs:[option,{...option,side:'sell',symbol:'XYZ270115C00105000'}]},'Validation error for legs: expected array, received string',true);break;
    case 2:codex('a','place_option_order',{...option,limit_price:0.72},{error:{message:'Validation error: limit_price expected string'}});break;
    case 3:codex('a','place_option_order',{...option,limit_price:'0.72'},{error:{http_status:400,message:'API rejected the order'}});break;
    case 4:rpc(1,'cancel_all_orders',{});break;
    case 5:claude('a','place_stock_order',args,'Permission denied by client',true);break;
    case 6:rpc(1,'place_stock_order',args,order);rpc(2,'get_order_by_id',{order_id:order.id},{...order,status:'partially_filled',filled_qty:'4'});break;
    default:
      claude('a','get_account',{},{});
      claude('b','get_stock_latest_quote',{symbol:'AAPL'},{});
      claude('c','place_stock_order',args,{error:{timeout:true}});
      claude('d','place_stock_order',args,order);
      claude('e','get_order_by_id',{order_id:order.id},{...order,status:'partially_filled',filled_qty:'4'});
      claude('f','get_orders',{});
  }
  return records.map(r=>JSON.stringify(r)).join('\n');
}
if(typeof module!=='undefined')module.exports=example;
