const {test,mock}=require('node:test');
const assert=require('node:assert/strict');
const {normalizeCheck,normalizeWaste,normalizeRange}=require('../utils/foodQuality');
const {authorizeRoles}=require('../middleware/auth');
const {localDate}=require('../utils/hostelRegion');
const Check=require('../models/FoodQualityCheck');
const Waste=require('../models/FoodQualityWaste');
const controller=require('../controllers/foodQualityController');
const today='2026-12-26';
const check={date:today,time:'09:30',checkType:'Temperature',temperature:4.2,unit:'C',item:'Refrigerator 2',observation:'Actual probe reading',outcome:'Acceptable per local procedure'};
const waste={date:today,category:'Unserved surplus',kg:2.375,item:'Cooked rice',destination:'Compost / organics',note:'Review batch size'};
const response=()=>({statusCode:200,body:null,status(n){this.statusCode=n;return this},json(body){this.body=body;return this}});
test('accepts measured temperature including zero, preserves actual unit without calculating compliance',()=>{
 const value=normalizeCheck({...check,temperature:0,outcome:'Action required',correctiveAction:'Follow local procedure',recordedBy:'forged'},today);
 assert.equal(value.temperature,0);assert.equal(value.unit,'C');assert.equal(value.outcome,'Action required');assert.equal(value.recordedBy,undefined);
 assert.throws(()=>normalizeCheck({...check,temperature:'4.2'},today),/measured temperature/);
 assert.throws(()=>normalizeCheck({...check,unit:'Kelvin'},today),/unit/);
});
test('requires corrective notes for action-required observations and ignores unneeded temperature',()=>{
 assert.throws(()=>normalizeCheck({...check,outcome:'Action required'},today),/Corrective action/);
 const value=normalizeCheck({...check,checkType:'Delivery condition'},today);
 assert.equal(value.temperature,null);assert.equal(value.unit,null);
});
test('rejects invalid calendar date, future date and invalid local time',()=>{
 assert.throws(()=>normalizeCheck({...check,date:'2026-02-30'},today),/valid date/);
 assert.throws(()=>normalizeCheck({...check,date:'2026-12-27'},today),/valid date/);
 assert.throws(()=>normalizeCheck({...check,time:'25:00'},today),/time/);
});
test('waste is stored as exact integer grams and rejects nonpositive or sub-gram quantities',()=>{
 assert.equal(normalizeWaste(waste,today).grams,2375);
 for(const kg of [0,-1,0.0001,'1',Infinity,10001])assert.throws(()=>normalizeWaste({...waste,kg},today),/weight/);
 assert.throws(()=>normalizeWaste({...waste,category:'not allowed'},today),/category/);
});
test('range defaults to 30 local days and category/date criteria are validated',()=>{
 assert.deepEqual(normalizeRange({},today),{from:'2026-11-27',to:today,category:null});
 assert.throws(()=>normalizeRange({from:'2024-12-01'},today),/366 days/);
 assert.throws(()=>normalizeRange({from:'2026-12-15',to:'2026-12-01'},today),/366 days/);
 assert.throws(()=>normalizeRange({category:'anything'},today),/category/);
});
test('resident cannot access admin food quality',()=>{
 const res=response();let next=false;
 authorizeRoles('admin')({user:{role:'student'}},res,()=>next=true);
 assert.equal(res.statusCode,403);assert.equal(next,false);
});
test('quality records use authenticated user identity and respond after successful persistence',async()=>{
 const spy=mock.method(Check,'create',async value=>({...value,_id:'record',internal:'private'}));
 try{
  const invalid=response();await controller.createCheck({body:{...check,date:localDate(),outcome:'Action required'},user:{_id:'admin'}},invalid);
  assert.equal(invalid.statusCode,400);assert.equal(spy.mock.callCount(),0);
  const res=response();await controller.createCheck({body:{...check,date:localDate(),recordedBy:'forged'},user:{_id:'admin'}},res);
  assert.equal(res.statusCode,201);assert.equal(spy.mock.calls[0].arguments[0].recordedBy,'admin');
  assert.equal(res.body.recordedBy,undefined);assert.equal(res.body.internal,undefined);
 }finally{spy.mock.restore();}
});
test('waste log persists measured grams, not arbitrary user-supplied totals',async()=>{
 const spy=mock.method(Waste,'create',async value=>({...value,_id:'record'}));
 try{
  const res=response();await controller.createWaste({body:{...waste,date:localDate(),grams:999999},user:{_id:'admin'}},res);
  assert.equal(res.statusCode,201);assert.equal(res.body.grams,2375);assert.equal(res.body.recordedBy,undefined);
 }finally{spy.mock.restore();}
});
test('report totals include all matched rows, even when displayed logs are bounded',async()=>{
 const date=localDate();
 const q={from:date,to:date,category:'Unserved surplus'};
 const cFind=mock.method(Check,'find',()=>({sort:()=>({limit:async()=>[{...check,recordedBy:'secret'}]})}));
 const wFind=mock.method(Waste,'find',()=>({sort:()=>({limit:async()=>[{...waste,grams:2375}]})}));
 const cAgg=mock.method(Check,'aggregate',async()=>[{_id:'Acceptable per local procedure',count:100},{_id:'Action required',count:5}]);
 const wAgg=mock.method(Waste,'aggregate',async()=>[{_id:'Unserved surplus',count:125,grams:251370}]);
 try{
  const res=response();await controller.list({query:q},res);
  assert.equal(res.statusCode,200);assert.equal(res.body.summary.checks,105);
  assert.equal(res.body.summary.actionRequired,5);assert.equal(res.body.summary.wasteGrams,251370);
  assert.equal(res.body.summary.wasteEntries,125);assert.equal(res.body.checks[0].recordedBy,undefined);
  assert.equal(wFind.mock.calls[0].arguments[0].category,q.category);
  assert.equal(wAgg.mock.calls[0].arguments[0][0].$match.category,q.category);
  assert.equal(cFind.mock.calls[0].arguments[0].category,undefined);
 }finally{[cFind,wFind,cAgg,wAgg].forEach(spy=>spy.mock.restore());}
});
