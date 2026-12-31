const {test,mock}=require('node:test');const assert=require('node:assert/strict');
const User=require('../models/User'),Room=require('../models/Room'),Leave=require('../models/Leave'),TransitService=require('../models/TransitService'),Gym=require('../models/GymMembership'),HospitalityRoom=require('../models/HospitalityRoom'),ServiceRequest=require('../models/ServiceRequest');
const {getDashboardStats}=require('../controllers/analyticsController');
test('dashboard counts active accounts, assigned beds, short-stay guest party sizes and outstanding requests separately',async()=>{
 const spies=[mock.method(User,'countDocuments',async(filter)=>{assert.deepEqual(filter,{role:'student',status:'active'});return 4}),mock.method(Room,'countDocuments',async()=>2),mock.method(Room,'find',async()=>[{capacity:2,occupants:['1','2']},{capacity:3,occupants:['3']}]),mock.method(Leave,'countDocuments',async()=>1),mock.method(TransitService,'countDocuments',async()=>2),mock.method(Gym,'countDocuments',async()=>1),mock.method(HospitalityRoom,'aggregate',async(pipeline)=>{assert.deepEqual(pipeline[0],{$match:{state:'occupied','currentStay.partySize':{$gt:0}}});assert.deepEqual(pipeline[1].$group.guests,{$sum:'$currentStay.partySize'});return [{guests:5,rooms:2}]}),mock.method(HospitalityRoom,'countDocuments',async()=>3),mock.method(ServiceRequest,'countDocuments',async(filter)=>{assert.deepEqual(filter,{status:{$in:['open','in_progress']}});return 2})];
 const res={code:0,status(code){this.code=code;return this},json(body){this.body=body;return this}};
 try{await getDashboardStats({},res);assert.equal(res.code,200);assert.equal(res.body.students,4);assert.equal(res.body.rooms.occupiedBeds,3);assert.deepEqual(res.body.shortStay,{registeredGuests:5,occupiedRooms:2,totalRooms:3});assert.equal(res.body.openRequests,2);assert.equal(res.body.guestName,undefined);}finally{for(const spy of spies)spy.mock.restore();}
});
test('resident room response includes assigned bed count without other occupants’ identifiers',async()=>{
 const {getRooms}=require('../controllers/roomController');
 const spy=mock.method(Room,'find',query=>{assert.deepEqual(query,{occupants:'student'});return {select:()=>({lean:async()=>[{roomNumber:'A-201',capacity:2,occupants:['student','other'],status:'full'}]})};});
 const res={code:0,status(code){this.code=code;return this},json(body){this.body=body;return this}};
 try{await getRooms({user:{role:'student',id:'student'}},res);assert.equal(res.body[0].occupiedCount,2);assert.equal(res.body[0].occupants,undefined);assert.equal(res.body[0].roomNumber,'A-201');}finally{spy.mock.restore();}
});
