const router=require('express').Router();
const {verifyToken,authorizeRoles}=require('../middleware/auth');
const {getRegion,localDate}=require('../utils/hostelRegion');
const Contact=require('../models/ConciergeContact');
const Guide=require('../models/GuideEntry');
const Facility=require('../models/Facility');
const Activity=require('../models/ActivitySession');
const Transit=require('../models/TransitService');
const {normalizeContact,publicContact,validateAsk,catalogue,aiEnabled,answerQuestion,immediate,makeRateLimit,LANGUAGES}=require('../utils/concierge');
const allowAccount=makeRateLimit({max:20}),allowAI=makeRateLimit({max:30});
router.use(verifyToken,(req,res,next)=>{res.set('Cache-Control','private, no-store');next();});
router.get('/config',async(req,res)=>{
 try{const contact=await Contact.findOne({key:'property'}).lean();res.json({contact:publicContact(contact),aiAvailable:aiEnabled(),languages:LANGUAGES});}catch{res.status(503).json({message:'Reception information unavailable.'});}
});
router.put('/config',authorizeRoles('admin'),async(req,res)=>{
 let contact;try{contact=normalizeContact(req.body);}catch(e){return res.status(400).json({message:e.message});}
 try{const row=await Contact.findOneAndUpdate({key:'property'},{$set:contact},{new:true,upsert:true,runValidators:true,setDefaultsOnInsert:true});
 res.json({contact:publicContact(row),aiAvailable:aiEnabled(),languages:LANGUAGES});}catch{res.status(503).json({message:'Reception contact could not be saved.'});}
});
router.post('/ask',async(req,res)=>{
 let q;try{q=validateAsk(req.body);}catch(e){return res.status(400).json({message:e.message});}
 const uid=String(req.user._id||req.user.id||'');if(!uid||!allowAccount(uid))return res.status(429).json({message:'Too many questions. Please wait a minute or contact reception.'});
 const quick=immediate(q.question,q.language);if(quick)return res.json(quick);
 try{
  const config=getRegion(),today=localDate(new Date(),config),f=config.features.facilities;
  const [guides,facilities,sessions,transit]=await Promise.all([
    Guide.find({active:true}).select('title category summary location hours url isExample').limit(150).lean(),
    f?Facility.find({active:true}).select('name type status location opensAt closesAt notes isExample').limit(100).lean():[],
    f?Activity.find({active:true,date:today}).select('facilityId title date startTime endTime notes isExample').limit(100).lean():[],
    Transit.find({active:true}).select('provider district mode plannerUrl stopName routeNumbers accessNotes isExample').limit(100).lean()
  ]);
  const entries=catalogue({guides,facilities,sessions,transit,features:config.features,localDate:today,district:config.district});
  const requestedAI=q.useAI&&aiEnabled(),useAI=requestedAI&&allowAI('global');
  const result=await answerQuestion(q.question,entries,{useAI,language:q.language});
  if(requestedAI&&!useAI)result.aiUnavailable=true;
  res.json(result);
 }catch{res.status(503).json({message:'The property guide is unavailable. Please use the reception contact or service requests.'});}
});
module.exports=router;
