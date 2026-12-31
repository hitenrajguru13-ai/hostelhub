const GuideEntry=require('../models/GuideEntry');
const {normalizeGuide,CATEGORIES}=require('../utils/welcomeGuide');
const {getRegion}=require('../utils/hostelRegion');
function toPublic(row){
 const x=row.toObject?row.toObject():row;
 return {_id:x._id,title:x.title,category:x.category,summary:x.summary,location:x.location,hours:x.hours,url:x.url,isExample:x.isExample,accessTopic:x.accessTopic||'',accessStatus:x.accessStatus||'',accessSource:x.accessSource||'',accessCheckedOn:x.accessCheckedOn||'',updatedAt:x.updatedAt};
}
async function list(req,res){
 try{
  const category=req.query?.category;
  if(category!==undefined&&!CATEGORIES.includes(category))return res.status(400).json({message:'Select a supported guide category.'});
  const rows=await GuideEntry.find({active:true,...(category?{category}:{})}).sort({category:1,title:1}).limit(251);
  const config=getRegion();
  return res.json({district:config.district,property:config.hostelName,country:config.country,entries:rows.slice(0,250).map(toPublic),truncated:rows.length>250});
 }catch(err){console.error('[Guide list]',err);return res.status(500).json({message:'The welcome guide is currently unavailable.'});}
}
async function create(req,res){
 let values;
 try{values=normalizeGuide(req.body);}catch(e){return res.status(400).json({message:e.message});}
 try{return res.status(201).json(toPublic(await GuideEntry.create({...values,isExample:false,active:true})));}
 catch(err){console.error('[Guide create]',err);return res.status(500).json({message:'Guide entry was not saved.'});}
}
async function edit(req,res){
 let values;
 try{values=normalizeGuide(req.body);}catch(e){return res.status(400).json({message:e.message});}
 try{
  const row=await GuideEntry.findOneAndUpdate({_id:req.params.id,active:true},{$set:{...values,isExample:false}},{new:true,runValidators:true});
  return row?res.json(toPublic(row)):res.status(404).json({message:'Guide entry not found.'});
 }catch(err){return res.status(err.name==='CastError'?400:500).json({message:'Guide entry was not updated.'});}
}
async function archive(req,res){
 try{
  const row=await GuideEntry.findOneAndUpdate({_id:req.params.id,active:true},{$set:{active:false}},{new:true});
  return row?res.json({message:'Guide entry removed from the guest directory.'}):res.status(404).json({message:'Guide entry not found.'});
 }catch(err){return res.status(err.name==='CastError'?400:500).json({message:'Guide entry was not removed.'});}
}
module.exports={list,create,edit,archive};
