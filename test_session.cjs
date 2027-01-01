const test=require('node:test');
const assert=require('node:assert/strict');
const {readSession}=require('./docs/session');
const example=require('./docs/fixtures');
const parse=s=>readSession(new Blob([typeof s==='string'?s:JSON.stringify(s)]));
const call=(id,args={},name='place_stock_order')=>({jsonrpc:'2.0',id,method:'tools/call',params:{name,arguments:args}});
const result=(id,data)=>({jsonrpc:'2.0',id,result:{structuredContent:{_alpaca_mcp_security:{trust:'untrusted_tool_output'},data}}});
for(const [i,expected] of [
 ['Timeout','new','Partial fill','Missing result'],['Validation error'],['Validation error'],['HTTP 400'],['Missing result'],['Permission signal'],['new','Partial fill']
].entries())test('replay '+i,async()=>{
  const r=await parse(example(i));
  assert.deepEqual(r.calls.filter(c=>c.write||c.review).map(c=>c.label),expected);
  if(!i){assert.ok(r.calls[2].repeat);assert.equal(r.calls[4].related,7)}
});
test('MCP id 0 and reversed concurrent replies',async()=>{
 const r=await parse([call(0),call(1),result(1,{error:{timeout:true}}),result(0,{status:'new'})]);
 assert.deepEqual(r.calls.map(c=>c.label),['new','Timeout']);
 assert.equal(r.calls[0].result.line,4);
});
test('JSON-RPC and tool errors',async()=>{
 const r=await parse([call(2),{jsonrpc:'2.0',id:2,error:{code:-1,message:'x'}},call(3),{jsonrpc:'2.0',id:3,result:{isError:true,content:[{type:'text',text:'x'}]}}]);
 assert.ok(r.calls.every(c=>c.label==='Tool error'));
});
test('Claude multiple blocks, text and redaction',async()=>{
 const v=await parse([{message:{content:[{type:'text',text:'SECRET'},{type:'tool_use',name:'mcp__alpaca__place_stock_order',input:{token:'SECRET',client_order_id:'SECRET',symbol:'AAPL'},id:'SECRET'}]}},{message:{content:[{type:'tool_result',tool_use_id:'SECRET',content:[{type:'text',text:'{"id":"SECRET","account_id":"SECRET","status":"filled"}'}]}]}}]);
 assert.equal(v.calls[0].label,'filled');assert.ok(!JSON.stringify(v).includes('SECRET'));
});
test('unrelated tools, damaged line, orphan, numeric and string IDs',async()=>{
 const v=await parse([JSON.stringify(call(1)), 'bad',JSON.stringify(result('1',{})),JSON.stringify(call(3,{},'unknown'))].join('\n'));
 assert.equal(v.unlinked,1);assert.equal(v.bad,1);assert.equal(v.calls.length,1);assert.equal(v.calls[0].label,'Missing result');
});
test('Codex custom tool with namespace and missing result ID',async()=>{
 const v=await parse([{type:'response_item',payload:{type:'custom_tool_call',call_id:'x',namespace:'mcp__alpaca',name:'place_stock_order',input:'{}'}},{type:'response_item',payload:{type:'custom_tool_call_output',output:'ok'}}]);
 assert.equal(v.calls.length,1);assert.equal(v.unlinked,1);assert.equal(v.calls[0].label,'Missing result');
});
test('reused IDs never merge',async()=>{
 const v=await parse([call(3),result(3,{}),call(3),result(3,{})]);
 assert.ok(v.calls.every(c=>c.ambiguous&&!c.result));assert.equal(v.matched,0);
});
test('no duplicate inference from equal size and symbol',async()=>{
 const v=await parse([1,2].map(i=>call(i,{qty:10,symbol:'AAPL'})));
 assert.ok(v.calls.every(c=>!c.repeat));
});
test('exact decimal and order mismatch',async()=>{
 const v=await parse([call(1),result(1,{status:'filled',qty:'1.00000000000000001',filled_qty:'1'}),call(2,{order_id:'x'},'get_order_by_id'),result(2,{id:'y',status:'new'})]);
 assert.deepEqual(v.calls.map(c=>c.label),['Quantity conflict','ID conflict']);
});
test('separate connections and same request ID',async()=>{
 const v=await parse([call(1),result(1,{status:'new'})].map((x,i)=>({...x,connectionId:i})));
 assert.equal(v.calls[0].label,'Missing result');
});
test('unrelated text and nested calls are never executed or parsed',async()=>{
 const v=await parse([{message:{content:[{type:'text',text:example(0)}]}}]);
 assert.equal(v.calls.length,0);
});
test('a conflicting client ID cannot bridge two submissions',async()=>{
 const v=await parse([call(1,{client_order_id:'a'}),result(1,{status:'new',client_order_id:'b'}),call(2,{client_order_id:'b'})]);
 assert.equal(v.calls[0].label,'ID conflict');assert.ok(!v.calls[1].repeat);
});
