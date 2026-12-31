const {test,mock}=require('node:test');
const assert=require('node:assert/strict');
const {normalizeRoom,normalizeCheckIn,normalizeRequest,allowedPreviousStatuses,validDate}=require('../utils/hospitalityDesk');
const {createRegionConfig}=require('../utils/hostelRegion');
const {authorizeRoles}=require('../middleware/auth');
const HospitalityRoom=require('../models/HospitalityRoom');
const ServiceRequest=require('../models/ServiceRequest');
const Room=require('../models/Room');
const controller=require('../controllers/hospitalityController');
const userId='671cae14664580d2bcba2c51',roomId='671cae14664580d2bcba2c52';
const res=()=>({statusCode:200,body:null,status(n){this.statusCode=n;return this;},json(b){this.body=b;return this;}});
const req=(body,role='admin')=>({body,params:{id:roomId},user:{_id:userId,role}});

test('front desk creation accepts only allowlisted room fields and normalizes code',()=>{
 assert.deepEqual(normalizeRoom({code:' g-101 ',label:'Twin room',capacity:2,state:'occupied',currentStay:{guestName:'Bad'}}),{code:'G-101',label:'Twin room',capacity:2});
 for(const code of ['.*','G/102',''])assert.throws(()=>normalizeRoom({code,capacity:2}));
 for(const capacity of [0,2.3,'2',21])assert.throws(()=>normalizeRoom({code:'G101',capacity}));
});
test('check-in date follows property date, validates calendar and party size',()=>{
 const now=new Date('2026-12-26T02:00:00Z');
 const ca=createRegionConfig({HOSTEL_REGION:'CA'});
 const india=createRegionConfig({HOSTEL_REGION:'IN'});
 const sample={guestName:' Test Guest ',partySize:2,expectedDeparture:'2026-12-25'};
 assert.equal(normalizeCheckIn(sample,ca,now).guestName,'Test Guest');
 assert.throws(()=>normalizeCheckIn(sample,india,now));
 assert.throws(()=>normalizeCheckIn({...sample,partySize:0},ca,now));
 assert.equal(validDate('2026-02-29'),false);
 assert.equal(validDate('2028-02-29'),true);
});
test('front desk admin restriction denies resident role',()=>{
 const response=res();let called=false;
 authorizeRoles('admin')(req({},'student'),response,()=>called=true);
 assert.equal(response.statusCode,403);assert.equal(called,false);
});
test('new room identifier cannot duplicate an existing long-term physical room',async()=>{
 const exists=mock.method(Room,'exists',async()=>({_id:roomId}));
 const write=mock.method(HospitalityRoom,'create',async input=>input);
 try{
  const response=res();
  await controller.createRoom(req({code:'a-201',capacity:2}),response);
  assert.equal(response.statusCode,409);
  assert.deepEqual(exists.mock.calls[0].arguments[0],{roomNumber:{$regex:'^A-201$',$options:'i'}});
  assert.equal(write.mock.callCount(),0);
 }finally{exists.mock.restore();write.mock.restore();}
});
test('atomic check-in checks capacity, ready state and empty stay before update',async()=>{
 const write=mock.method(HospitalityRoom,'findOneAndUpdate',async(filter,update)=>({...update.$set,_id:roomId,code:'G-101'}));
 try{
  const response=res();
  await controller.checkIn(req({guestName:'Fictional Guest',partySize:2,expectedDeparture:'2099-12-31'}),response);
  assert.equal(response.statusCode,200);
  const [query,update]=write.mock.calls[0].arguments;
  assert.deepEqual(query,{_id:roomId,state:'ready',currentStay:null,capacity:{$gte:2}});
  assert.equal(update.$set.state,'occupied');
  assert.equal(update.$push.events.$each[0].action,'check-in');
  assert.equal(update.$push.events.$each[0].guestName,undefined);
 }finally{write.mock.restore();}
});
test('failed atomic check-in is a conflict, not false success',async()=>{
 const write=mock.method(HospitalityRoom,'findOneAndUpdate',async()=>null);
 try{
  const response=res();await controller.checkIn(req({guestName:'Guest',partySize:2,expectedDeparture:'2099-12-31'}),response);assert.equal(response.statusCode,409);
 }finally{write.mock.restore();}
});
test('check-out clears guest name and marks dirty; cleaning requires dirty state',async()=>{
 const write=mock.method(HospitalityRoom,'findOneAndUpdate',async(filter,update)=>({...update.$set,_id:roomId,code:'G-101'}));
 try{
  const response=res();await controller.changeState(req({action:'check-out'}),response);
  const [query,update]=write.mock.calls[0].arguments;
  assert.deepEqual(query,{_id:roomId,state:{$in:['occupied']},currentStay:{$ne:null}});
  assert.deepEqual(update.$set,{state:'dirty',currentStay:null});
  assert.equal(response.body.currentStay,null);
  await controller.changeState(req({action:'cleaned'}),res());
  assert.deepEqual(write.mock.calls[1].arguments[0],{_id:roomId,state:{$in:['dirty']},currentStay:null});
  assert.equal(write.mock.calls[1].arguments[1].$set.state,'ready');
 }finally{write.mock.restore();}
});
test('request ignores attacker-selected requester or status and validates category',()=>{
 assert.deepEqual(normalizeRequest({category:'guest_services',subject:' Need towel ',description:' One extra towel ',requester:'other',status:'resolved'}),{category:'guest_services',subject:'Need towel',description:'One extra towel',location:''});
 assert.throws(()=>normalizeRequest({category:'invalid',subject:'test',description:'test'}));
});
test('resident requests scoped to authenticated requester',async()=>{
 const find=mock.method(ServiceRequest,'find',()=>({sort:()=>({limit:async()=>[]})}));
 try{
  const response=res();
  await controller.listRequests(req({},'student'),response);
  assert.deepEqual(find.mock.calls[0].arguments[0],{requester:userId});
  assert.equal(response.statusCode,200);
 }finally{find.mock.restore();}
});
test('new request ownership forced to authenticated account and status open',async()=>{
 const create=mock.method(ServiceRequest,'create',async input=>input);
 try{
  const response=res();
  await controller.createRequest(req({category:'maintenance',subject:'Lamp',description:'Does not switch on',requester:'attacker',status:'resolved'},'student'),response);
  const record=create.mock.calls[0].arguments[0];
  assert.equal(record.requester,userId);assert.equal(record.status,'open');
  assert.equal(response.statusCode,201);
 }finally{create.mock.restore();}
});
test('request transitions prevent reopening closed records and authorize admin',()=>{
 assert.deepEqual(allowedPreviousStatuses('in_progress'),['open','resolved']);
 assert.deepEqual(allowedPreviousStatuses('closed'),['open','in_progress','resolved']);
 assert.deepEqual(allowedPreviousStatuses('open'),[]);
 const response=res();let called=false;
 authorizeRoles('admin')(req({status:'closed'},'student'),response,()=>called=true);
 assert.equal(response.statusCode,403);assert.equal(called,false);
});
