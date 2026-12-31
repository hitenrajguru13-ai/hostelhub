const HospitalityRoom=require('../models/HospitalityRoom');
const ServiceRequest=require('../models/ServiceRequest');
const Room=require('../models/Room');
const {getRegion,localDate}=require('../utils/hostelRegion');
const {normalizeRoom,normalizeCheckIn,normalizeRequest,allowedPreviousStatuses}=require('../utils/hospitalityDesk');
const mongoose=require('mongoose');
const uid=req=>req.user._id||req.user.id;
const admin=req=>req.user.role==='admin';
const roomPublic=row=>({
 _id:row._id,code:row.code,label:row.label,capacity:row.capacity,state:row.state,currentStay:row.currentStay||null,updatedAt:row.updatedAt,
 events:(row.events||[]).slice(-10).reverse().map(event=>({action:event.action,at:event.at,partySize:event.partySize})),
});
function fail(res,err,message){console.error('[Hospitality]',err.message);return res.status(err.code===11000?409:err.name==='ValidationError'||err.name==='CastError'?400:500).json({message:err.code===11000?'A room with this code already exists.':message});}
function guardId(req,res){if(!mongoose.isValidObjectId(req.params.id)){res.status(400).json({message:'Invalid resource identifier.'});return false;}return true;}
const event=(action,req,extra={})=>({action,at:new Date(),by:uid(req),...extra});
const pushEvent=(action,req,extra)=>({events:{$each:[event(action,req,extra)],$slice:-100}});
async function listRooms(req,res){
 try{
  const list=await HospitalityRoom.find().sort({code:1}).limit(1000);
  const config=getRegion();
  return res.json({rooms:list.map(roomPublic),localDate:localDate(new Date(),config),timezone:config.timezone});
 }catch(err){return fail(res,err,'Front desk rooms unavailable.');}
}
async function createRoom(req,res){
 let values;try{values=normalizeRoom(req.body);}catch(err){return res.status(400).json({message:err.message});}
 try{
  const existing=await Room.exists({roomNumber:{$regex:'^'+values.code+'$',$options:'i'}});
  if(existing)return res.status(409).json({message:'This room code already belongs to the long-term resident inventory. Choose a separate physical room.'});
  const row=await HospitalityRoom.create({...values,events:[event('created',req)]});
  return res.status(201).json(roomPublic(row));
 }catch(err){return fail(res,err,'Room could not be created.');}
}
async function checkIn(req,res){
 if(!guardId(req,res))return;
 let stay;try{stay=normalizeCheckIn(req.body,getRegion());}catch(err){return res.status(400).json({message:err.message});}
 try{
  const row=await HospitalityRoom.findOneAndUpdate({_id:req.params.id,state:'ready',currentStay:null,capacity:{$gte:stay.partySize}},
   {$set:{state:'occupied',currentStay:stay},$push:pushEvent('check-in',req,{partySize:stay.partySize})},{new:true,runValidators:true});
  return row?res.json(roomPublic(row)):res.status(409).json({message:'Room could not be checked in. Check availability and room capacity.'});
 }catch(err){return fail(res,err,'Check-in was not saved.');}
}
async function changeState(req,res){
 if(!guardId(req,res))return;
 const changes={
  'check-out':{from:['occupied'],to:'dirty',clearStay:true},
  'cleaned':{from:['dirty'],to:'ready'},
  'marked-dirty':{from:['ready'],to:'dirty'},
  'maintenance':{from:['ready','dirty'],to:'maintenance'},
  'reopened':{from:['maintenance'],to:'dirty'},
 };
 const action=req.body?.action;const change=changes[action];
 if(!change||!Object.hasOwn(changes,action))return res.status(400).json({message:'Unknown room action.'});
 try{
  const row=await HospitalityRoom.findOneAndUpdate({_id:req.params.id,state:{$in:change.from},currentStay:change.clearStay?{$ne:null}:null},
   {$set:{state:change.to,currentStay:null},$push:pushEvent(action,req)},{new:true,runValidators:true});
  return row?res.json(roomPublic(row)):res.status(409).json({message:'Room is not in the required state. Refresh and try again.'});
 }catch(err){return fail(res,err,'Room action was not saved.');}
}
function requestPublic(row,isAdmin){
 const requester=row.requester;
 return {_id:row._id,category:row.category,subject:row.subject,description:row.description,location:row.location,status:row.status,createdAt:row.createdAt,updatedAt:row.updatedAt,
  ...(isAdmin?{requesterName:requester?.name||'Account holder'}:{}), transitions:(row.transitions||[]).map(event=>({status:event.status,at:event.at}))};
}
async function listRequests(req,res){
 try{
  const query=ServiceRequest.find(admin(req)?{}:{requester:uid(req)}).sort({updatedAt:-1}).limit(500);
  if(admin(req))query.populate('requester','name');
  const rows=await query;
  return res.json({requests:rows.map(row=>requestPublic(row,admin(req)))});
 }catch(err){return fail(res,err,'Service requests unavailable.');}
}
async function createRequest(req,res){
 let values;try{values=normalizeRequest(req.body);}catch(err){return res.status(400).json({message:err.message});}
 try{
  const result=await ServiceRequest.create({...values,requester:uid(req),status:'open',transitions:[{status:'open',at:new Date(),by:uid(req)}]});
  return res.status(201).json(requestPublic(result,false));
 }catch(err){return fail(res,err,'Request could not be saved.');}
}
async function updateRequest(req,res){
 if(!guardId(req,res))return;
 const status=req.body?.status;
 const allowed=allowedPreviousStatuses(status);
 if(!allowed.length)return res.status(400).json({message:'Invalid request status.'});
 try{
  const row=await ServiceRequest.findOneAndUpdate({_id:req.params.id,status:{$in:allowed}},{$set:{status},$push:{transitions:{$each:[{status,at:new Date(),by:uid(req)}],$slice:-100}}},{new:true,runValidators:true}).populate('requester','name');
  return row?res.json(requestPublic(row,true)):res.status(409).json({message:'Request status has changed or transition is not permitted.'});
 }catch(err){return fail(res,err,'Request status could not be changed.');}
}
module.exports={listRooms,createRoom,checkIn,changeState,listRequests,createRequest,updateRequest};
