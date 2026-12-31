const {test,mock}=require('node:test');
const assert=require('node:assert/strict');
const {normalizeFacility,normalizeSession,validDate,validTime,ensureFacilityWindow}=require('../utils/facilities');
const Facility=require('../models/Facility');
const ActivitySession=require('../models/ActivitySession');
const controller=require('../controllers/facilitiesController');
const routes=require('../routes/facilitiesRoutes');
const sampleFacility={name:' Indoor pool ',type:'Swimming pool',status:'Open',location:'Level 1',opensAt:'08:00',closesAt:'20:00'};
const sampleSession={title:'Morning swim',facilityId:'507f1f77bcf86cd799439011',date:'2028-02-29',startTime:'10:00',endTime:'12:00',capacity:12};
const response=()=>({statusCode:200,body:null,status(n){this.statusCode=n;return this;},json(body){this.body=body;return this;}});
test('normalizes facilities without permitting status injection or private overrides',()=>{
 assert.deepEqual(normalizeFacility({...sampleFacility,active:false,isExample:true,secret:'private'}),{name:'Indoor pool',type:'Swimming pool',status:'Open',location:'Level 1',opensAt:'08:00',closesAt:'20:00',notes:''});
 assert.throws(()=>normalizeFacility({...sampleFacility,status:'random'}));
 assert.throws(()=>normalizeFacility({...sampleFacility,type:'food'}));
});
test('validates local calendar dates, proper 24-hour times and same-day intervals',()=>{
 assert.equal(validDate('2028-02-29'),true);
 for(const date of ['2027-02-29','2026-04-31','2027-13-01','2026-1-09','0000-12-01'])assert.equal(validDate(date),false);
 for(const time of ['24:00','10:7','-1:00','12:61'])assert.equal(validTime(time),false);
 assert.throws(()=>normalizeFacility({...sampleFacility,closesAt:'07:00'}));
 assert.throws(()=>normalizeFacility({...sampleFacility,closesAt:''}));
 assert.throws(()=>normalizeSession({...sampleSession,endTime:'10:00'}));
});
test('capacity optional and constrained; schedule metadata cannot be overridden',()=>{
 assert.equal(normalizeSession({...sampleSession,capacity:''}).capacity,null);
 for(const capacity of [0,-1,1.5,'12',10001,Infinity])assert.throws(()=>normalizeSession({...sampleSession,capacity}));
 assert.equal(normalizeSession({...sampleSession,active:false}).active,undefined);
 assert.throws(()=>normalizeSession({...sampleSession,facilityId:'not-an-id'}));
});
test('session must be within open facility hours',()=>{
 assert.doesNotThrow(()=>ensureFacilityWindow(sampleSession,sampleFacility));
 assert.throws(()=>ensureFacilityWindow({...sampleSession,startTime:'07:00'},sampleFacility));
 assert.throws(()=>ensureFacilityWindow(sampleSession,{...sampleFacility,status:'Maintenance'}));
});
test('list shows requested local date, active facilities and related active activities only',async()=>{
 const f=mock.method(Facility,'find',()=>({sort:async()=>[{...sampleFacility,_id:sampleSession.facilityId,secret:'not public'}]}));
 const a=mock.method(ActivitySession,'find',()=>({sort:async()=>[{...sampleSession,_id:'abc',secret:'not public'}]}));
 try{
   const r=response();await controller.list({query:{date:sampleSession.date}},r);
   assert.equal(r.statusCode,200);
   assert.deepEqual(f.mock.calls[0].arguments[0],{active:true});
   assert.deepEqual(a.mock.calls[0].arguments[0],{active:true,date:sampleSession.date,facilityId:{$in:[sampleSession.facilityId]}});
   assert.equal(r.body.facilities[0].secret,undefined);assert.equal(r.body.sessions[0].secret,undefined);
   const bad=response();await controller.list({query:{date:'2026-02-31'}},bad);assert.equal(bad.statusCode,400);
 }finally{f.mock.restore();a.mock.restore();}
});
test('session create verifies the active facility before database write',async()=>{
 const f=mock.method(Facility,'findOne',async()=>null);
 const a=mock.method(ActivitySession,'create',async row=>({...row,_id:'abc'}));
 try{
   const bad=response();await controller.createSession({body:sampleSession},bad);assert.equal(bad.statusCode,400);assert.equal(a.mock.callCount(),0);
   f.mock.mockImplementation(async()=>({...sampleFacility}));
   const good=response();await controller.createSession({body:sampleSession},good);assert.equal(good.statusCode,201);assert.equal(a.mock.callCount(),1);assert.equal(good.body.title,sampleSession.title);
 }finally{f.mock.restore();a.mock.restore();}
});
test('archive is a non-destructive state update',async()=>{
 const f=mock.method(Facility,'findOneAndUpdate',async()=>({_id:'f'}));
 const a=mock.method(ActivitySession,'findOneAndUpdate',async()=>({_id:'s'}));
 try{
 const r=response();await controller.archiveFacility({params:{id:'f'}},r);assert.equal(r.statusCode,200);
 assert.deepEqual(f.mock.calls[0].arguments.slice(0,2),[{_id:'f',active:true},{$set:{active:false}}]);
 const q=response();await controller.archiveSession({params:{id:'s'}},q);assert.equal(q.statusCode,200);
 assert.deepEqual(a.mock.calls[0].arguments.slice(0,2),[{_id:'s',active:true},{$set:{active:false}}]);
 }finally{f.mock.restore();a.mock.restore();}
});
test('all write routes deny resident mutation and list requires authentication',()=>{
 for(const layer of routes.stack){
  const stack=layer.route.stack;
  if(layer.route.methods.get){const r=response();stack[0].handle({headers:{}},r,()=>assert.fail('Unauthenticated request passed'));assert.equal(r.statusCode,401);}
  else {const r=response();stack[1].handle({user:{role:'student'}},r,()=>assert.fail('Resident passed admin guard'));assert.equal(r.statusCode,403);}
 }
});
