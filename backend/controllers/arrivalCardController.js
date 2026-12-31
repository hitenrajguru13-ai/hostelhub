const ArrivalCardConfig=require('../models/ArrivalCardConfig');
const {normalizeArrivalCard,publicArrivalCard}=require('../utils/arrivalCard');
async function get(req,res){
 try{
  const row=await ArrivalCardConfig.findOne({key:'property'}).lean();
  return res.json(publicArrivalCard(row));
 }catch(err){console.warn('[Arrival card] Configuration unavailable');return res.status(503).json({message:'Arrival card configuration unavailable.'});}
}
async function save(req,res){
 let config;
 try{config=normalizeArrivalCard(req.body);}catch(err){return res.status(400).json({message:err.message});}
 try{
  const row=await ArrivalCardConfig.findOneAndUpdate({key:'property'},{$set:config},{new:true,upsert:true,runValidators:true,setDefaultsOnInsert:true});
  return res.json(publicArrivalCard(row));
 }catch(err){console.warn('[Arrival card] Configuration not saved');return res.status(err.code===11000?409:503).json({message:'Arrival card could not be saved. Reload and try again.'});}
}
module.exports={get,save};
