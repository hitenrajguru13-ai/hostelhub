const Facility=require('../models/Facility');
const ActivitySession=require('../models/ActivitySession');
const {getRegion,localDate}=require('../utils/hostelRegion');
const {validDate,normalizeFacility,normalizeSession,ensureFacilityWindow}=require('../utils/facilities');
function asObject(row){return row?.toObject?row.toObject():row;}
function facilityPublic(x){const r=asObject(x);return {_id:r._id,name:r.name,type:r.type,status:r.status,location:r.location,opensAt:r.opensAt,closesAt:r.closesAt,notes:r.notes,isExample:r.isExample};}
function sessionPublic(x){const r=asObject(x);return {_id:r._id,facilityId:r.facilityId,title:r.title,date:r.date,startTime:r.startTime,endTime:r.endTime,capacity:r.capacity,notes:r.notes,isExample:r.isExample};}
function fail(res,e,message){
  if(e.name==='CastError')return res.status(400).json({message:'Invalid record identifier.'});
  console.error('[Facilities]',e);
  return res.status(500).json({message});
}
async function list(req,res){
  const config=getRegion();
  const today=localDate(new Date(),config);
  const date=req.query?.date??today;
  if(!validDate(date))return res.status(400).json({message:'Choose a real calendar date.'});
  try{
    const facilities=await Facility.find({active:true}).sort({name:1});
    const ids=facilities.map(x=>x._id);
    const sessions=await ActivitySession.find({active:true,date,facilityId:{$in:ids}}).sort({startTime:1,title:1});
    return res.json({date,today,timezone:config.timezone,locale:config.locale,facilities:facilities.map(facilityPublic),sessions:sessions.map(sessionPublic)});
  }catch(e){return fail(res,e,'Facility directory and timetable unavailable.');}
}
async function createFacility(req,res){
  let values;try{values=normalizeFacility(req.body);}catch(e){return res.status(400).json({message:e.message});}
  try{return res.status(201).json(facilityPublic(await Facility.create({...values,active:true,isExample:false})));}catch(e){return fail(res,e,'Facility was not saved.');}
}
async function editFacility(req,res){
  let values;try{values=normalizeFacility(req.body);}catch(e){return res.status(400).json({message:e.message});}
  try{
    const row=await Facility.findOneAndUpdate({_id:req.params.id,active:true},{$set:{...values,isExample:false}},{new:true,runValidators:true});
    return row?res.json(facilityPublic(row)):res.status(404).json({message:'Facility not found.'});
  }catch(e){return fail(res,e,'Facility was not updated.');}
}
async function archiveFacility(req,res){
  try{
    const row=await Facility.findOneAndUpdate({_id:req.params.id,active:true},{$set:{active:false}},{new:true});
    return row?res.json({message:'Facility and its timetable hidden; records retained.'}):res.status(404).json({message:'Facility not found.'});
  }catch(e){return fail(res,e,'Facility was not archived.');}
}
async function saveSession(req,res,editing){
  let values;try{values=normalizeSession(req.body);}catch(e){return res.status(400).json({message:e.message});}
  try{
    const facility=await Facility.findOne({_id:values.facilityId,active:true});
    if(!facility)return res.status(400).json({message:'Choose an active facility.'});
    try{ensureFacilityWindow(values,facility);}catch(e){return res.status(400).json({message:e.message});}
    if(editing){
      const row=await ActivitySession.findOneAndUpdate({_id:req.params.id,active:true},{$set:{...values,isExample:false}},{new:true,runValidators:true});
      return row?res.json(sessionPublic(row)):res.status(404).json({message:'Activity not found.'});
    }
    return res.status(201).json(sessionPublic(await ActivitySession.create({...values,isExample:false,active:true})));
  }catch(e){return fail(res,e,'Activity was not saved.');}
}
const createSession=(req,res)=>saveSession(req,res,false);
const editSession=(req,res)=>saveSession(req,res,true);
async function archiveSession(req,res){
  try{
    const row=await ActivitySession.findOneAndUpdate({_id:req.params.id,active:true},{$set:{active:false}},{new:true});
    return row?res.json({message:'Activity removed from the timetable.'}):res.status(404).json({message:'Activity not found.'});
  }catch(e){return fail(res,e,'Activity was not archived.');}
}
module.exports={list,createFacility,editFacility,archiveFacility,createSession,editSession,archiveSession};
