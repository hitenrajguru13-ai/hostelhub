const router=require('express').Router();
const {verifyToken}=require('../middleware/auth');
const {getRegion}=require('../utils/hostelRegion');
const {getForecast}=require('../utils/weatherForecast');
router.get('/',verifyToken,async(req,res)=>{
 res.set('Cache-Control','private, no-store');
 try{return res.json(await getForecast(getRegion()));}
 catch{return res.status(503).json({message:'Weather forecast is unavailable.'});}
});
module.exports=router;
