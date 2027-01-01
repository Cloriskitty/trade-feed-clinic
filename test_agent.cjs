const test = require('node:test');
const assert = require('node:assert/strict');
const inspect = require('./docs/inspect.js');
const policy = {stage:'policy',environment:'paper',symbols:['ABC'],read_only:true};
const tool = {stage:'tool',environment:'paper',name:'cancel_all_orders',arguments:{}};
const http = {stage:'http',status:200,order_id:'a'};
const order = {stage:'order',id:'a',status:'partially_filled',qty:3,filled_qty:1};
const blocked = {stage:'client',decision:'blocked'};
const claim = {stage:'claim',status:'filled'};
test('client stop is not broker evidence',()=>{
  assert.equal(inspect([blocked,claim])[0].level,'Stopped');
  assert.throws(()=>inspect([blocked,http]));
});
test('write under read only and missing annotations',()=>{
  assert.deepEqual(inspect([policy,tool]).map(f=>f.level),['Conflict','Review','Unknown']);
});
test('environment and instrument violations are independent',()=>{
  const t={...tool,name:'place_stock_order',arguments:{symbol:'XYZ'},environment:'live',annotations:{destructiveHint:true}};
  assert.equal(inspect([{...policy,read_only:false},t]).filter(f=>f.level==='Conflict').length,2);
});
test('schema failure preserves the client type',()=>{
  const t={...tool,name:'place_option_order',arguments:{legs:[]},annotations:{destructiveHint:true}};
  const validation={stage:'validation',field:'legs',expected:'array',actual:'string'};
  assert.match(inspect([t,validation])[0].detail,/input: array/);
  assert.throws(()=>inspect([t,validation,http]));
});
test('unknown result on timeout or acknowledgement',()=>{
  for(const status of [200,408,503]) assert.equal(inspect([{stage:'http',status}])[0].level,'Unknown');
});
test('400 is distinct from validation',()=>{
  assert.match(inspect([{stage:'http',status:400,body:{limit_price:'0.72'}}])[0].detail,/string/);
});
test('compare agent claim to a correlated order',()=>{
  assert.equal(inspect([http,order,claim])[0].level,'Conflict');
  assert.equal(inspect([http,{...order,status:'filled',filled_qty:3},claim])[0].level,'Observed');
  assert.throws(()=>inspect([http,{...order,id:'other'}]));
});
test('bad traces fail closed',()=>{
  for(const input of [[],[null],[tool,tool],[http,policy],[{stage:'invalid'}],[{...order,filled_qty:4}]]) assert.throws(()=>inspect(input));
});
