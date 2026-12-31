const Check=require('../models/FoodQualityCheck');
const Waste=require('../models/FoodQualityWaste');
const {normalizeCheck,normalizeWaste}=require('./foodQuality');
const {getRegion,localDate}=require('./hostelRegion');
// Fictional logs for a fresh local demo only. Never seed into a real property.
async function seedFoodQuality(adminId,config=getRegion()){
 if(!config.demo || process.env.NODE_ENV==='production' || !adminId)return;
 const today=localDate(new Date(),config);
 if(!(await Check.exists({}))){
  const samples=[
   {date:today,time:'08:15',checkType:'Temperature',temperature:3.2,unit:'C',item:'Demo refrigerator',outcome:'Acceptable per local procedure',observation:'Illustrative thermometer reading; not a real check.'},
   {date:today,time:'09:00',checkType:'Storage condition',item:'Demo dry goods shelf',outcome:'Action required',observation:'Fictional example of a damaged package.',correctiveAction:'Illustrative follow-up: isolate and review with supervisor under local procedure.'},
  ];
  await Check.insertMany(samples.map(x=>({...normalizeCheck(x,today),recordedBy:adminId})));
 }
 if(!(await Waste.exists({}))){
  const samples=[
   {date:today,category:'Unserved surplus',kg:2.375,destination:'Compost / organics',item:'Demo breakfast surplus',note:'Illustrative example: review portion forecasts.'},
   {date:today,category:'Preparation trim',kg:0.75,destination:'Compost / organics',item:'Demo vegetable trim',note:'Illustrative example: review preparation methods.'},
   {date:today,category:'Plate waste',kg:1.25,destination:'Other / unknown',item:'Demo lunch plate waste',note:'Illustrative example: offer alternate portion sizes.'},
  ];
  await Waste.insertMany(samples.map(x=>({...normalizeWaste(x,today),recordedBy:adminId})));
 }
}
module.exports=seedFoodQuality;
