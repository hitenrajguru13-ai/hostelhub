const Check=require('../models/FoodQualityCheck');
const Waste=require('../models/FoodQualityWaste');
const {normalizeCheck,normalizeWaste,normalizeRange}=require('../utils/foodQuality');
const {getRegion,localDate}=require('../utils/hostelRegion');
const ROW_LIMIT=100;
function selectFields(value,fields){
 const row=value?.toObject?value.toObject():value;
 return Object.fromEntries(['_id',...fields].map(field=>[field,row[field]]));
}
const publicCheck=x=>selectFields(x,['date','time','checkType','outcome','temperature','unit','item','observation','correctiveAction']);
const publicWaste=x=>selectFields(x,['date','category','grams','destination','item','note']);
async function list(req,res){
 let range;
 try{range=normalizeRange(req.query||{},localDate(new Date(),getRegion()));}catch(e){return res.status(400).json({message:e.message});}
 try{
  const match={date:{$gte:range.from,$lte:range.to}};
  const wm={...match,...(range.category?{category:range.category}:{})};
  const [checks,waste,outcomes,categories]=await Promise.all([
    Check.find(match).sort({date:-1,time:-1,createdAt:-1}).limit(ROW_LIMIT),
    Waste.find(wm).sort({date:-1,createdAt:-1}).limit(ROW_LIMIT),
    Check.aggregate([{$match:match},{$group:{_id:'$outcome',count:{$sum:1}}}]),
    Waste.aggregate([{$match:wm},{$group:{_id:'$category',count:{$sum:1},grams:{$sum:'$grams'}}},{$sort:{grams:-1,_id:1}}])
  ]);
  return res.json({
    range, checks:checks.map(publicCheck), waste:waste.map(publicWaste), rowLimit:ROW_LIMIT,
    summary:{
      checks:outcomes.reduce((s,x)=>s+x.count,0),
      actionRequired:outcomes.find(x=>x._id==='Action required')?.count||0,
      wasteEntries:categories.reduce((s,x)=>s+x.count,0),
      wasteGrams:categories.reduce((s,x)=>s+x.grams,0),
      categories:categories.map(x=>({category:x._id,count:x.count,grams:x.grams}))
    }
  });
 }catch(e){console.error('[Food quality list]',e);return res.status(500).json({message:'Food records could not be loaded.'});}
}
async function createCheck(req,res){
 let entry;
 try{entry=normalizeCheck(req.body,localDate(new Date(),getRegion()));}catch(e){return res.status(400).json({message:e.message});}
 try{return res.status(201).json(publicCheck(await Check.create({...entry,recordedBy:req.user._id||req.user.id})));}
 catch(e){console.error('[Food quality check]',e);return res.status(500).json({message:'Check was not recorded.'});}
}
async function createWaste(req,res){
 let entry;
 try{entry=normalizeWaste(req.body,localDate(new Date(),getRegion()));}catch(e){return res.status(400).json({message:e.message});}
 try{return res.status(201).json(publicWaste(await Waste.create({...entry,recordedBy:req.user._id||req.user.id})));}
 catch(e){console.error('[Food quality waste]',e);return res.status(500).json({message:'Waste measurement was not recorded.'});}
}
module.exports={list,createCheck,createWaste};
