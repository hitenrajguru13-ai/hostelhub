const Notice=require('../models/PropertyNotice');
const {normalizeNotice,statusFor,currentFilter}=require('../utils/notices');
const {getRegion,localDate}=require('../utils/hostelRegion');
function toPublic(row,today){
 const x=row.toObject?row.toObject():row;
 return {_id:x._id,title:x.title,message:x.message,importance:x.importance,publishedDate:x.publishedDate,expiresDate:x.expiresDate||'',isExample:x.isExample===true,status:statusFor(x,today)};
}
async function list(req,res){
 try{
  const config=getRegion(),today=localDate(new Date(),config);
  const filter=req.user?.role==='admin'?{active:true}:currentFilter(today);
  const rows=await Notice.find(filter).sort({publishedDate:-1,importance:1}).limit(251);
  return res.json({today,timezone:config.timezone,notices:rows.slice(0,250).map(x=>toPublic(x,today)),truncated:rows.length>250});
 }catch(e){console.error('[Notice list]',e);return res.status(500).json({message:'Property notices are currently unavailable.'});}
}
async function create(req,res){
 let values;try{values=normalizeNotice(req.body);}catch(e){return res.status(400).json({message:e.message});}
 try{return res.status(201).json(toPublic(await Notice.create({...values,active:true,isExample:false}),localDate()));}
 catch(e){console.error('[Notice create]',e);return res.status(500).json({message:'Notice was not saved.'});}
}
async function edit(req,res){
 let values;try{values=normalizeNotice(req.body);}catch(e){return res.status(400).json({message:e.message});}
 try{
  const row=await Notice.findOneAndUpdate({_id:req.params.id,active:true},{$set:{...values,isExample:false}},{new:true,runValidators:true});
  return row?res.json(toPublic(row,localDate())):res.status(404).json({message:'Notice not found.'});
 }catch(e){return res.status(e.name==='CastError'?400:500).json({message:'Notice was not updated.'});}
}
async function archive(req,res){
 try{
  const row=await Notice.findOneAndUpdate({_id:req.params.id,active:true},{$set:{active:false}},{new:true});
  return row?res.json({message:'Notice archived; removed from the property board.'}):res.status(404).json({message:'Notice not found.'});
 }catch(e){return res.status(e.name==='CastError'?400:500).json({message:'Notice was not archived.'});}
}
module.exports={list,create,edit,archive};
