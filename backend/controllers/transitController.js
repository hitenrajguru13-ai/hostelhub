const TransitService=require('../models/TransitService');
const {normalizeTransit}=require('../utils/transitDirectory');
const {getRegion}=require('../utils/hostelRegion');
function toPublic(x){const row=x.toObject?x.toObject():x;return {_id:row._id,provider:row.provider,district:row.district,mode:row.mode,plannerUrl:row.plannerUrl,stopName:row.stopName,stopCode:row.stopCode,routeNumbers:row.routeNumbers,accessNotes:row.accessNotes,isExample:row.isExample,updatedAt:row.updatedAt};}
async function list(req,res){
 try{
  const rows=await TransitService.find({active:true}).sort({district:1,provider:1,mode:1}).limit(250);
  const config=getRegion();
  return res.json({district:config.district,country:config.country,services:rows.map(toPublic)});
 }catch(err){console.error('[Transit list]',err);return res.status(500).json({message:'Transit directory is currently unavailable.'});}
}
async function create(req,res){
 let values;
 try{values=normalizeTransit(req.body);}catch(e){return res.status(400).json({message:e.message});}
 try{return res.status(201).json(toPublic(await TransitService.create({...values,isExample:false,active:true})));}
 catch(err){console.error('[Transit create]',err);return res.status(500).json({message:'Service was not saved.'});}
}
async function edit(req,res){
 let values;
 try{values=normalizeTransit(req.body);}catch(e){return res.status(400).json({message:e.message});}
 try{
  const row=await TransitService.findOneAndUpdate({_id:req.params.id,active:true},{$set:{...values,isExample:false}},{new:true,runValidators:true});
  return row?res.json(toPublic(row)):res.status(404).json({message:'Service not found.'});
 }catch(err){return res.status(err.name==='CastError'?400:500).json({message:'Service was not updated.'});}
}
async function archive(req,res){
 try{
  const row=await TransitService.findOneAndUpdate({_id:req.params.id,active:true},{$set:{active:false}},{new:true});
  return row?res.json({message:'Service removed from the resident directory.'}):res.status(404).json({message:'Service not found.'});
 }catch(err){return res.status(err.name==='CastError'?400:500).json({message:'Service was not removed.'});}
}
module.exports={list,create,edit,archive};
