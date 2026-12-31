const express=require('express');
const {verifyToken}=require('../middleware/auth');
const {getRegion}=require('../utils/hostelRegion');
const {createTtcClient}=require('../utils/liveTransit');
const router=express.Router();
const client=createTtcClient();
router.get('/',verifyToken,async(req,res)=>{
  res.set('Cache-Control','no-store');
  try{
    return res.json(await client.get(getRegion()));
  }catch(err){
    console.warn('[Live transit]',err.message);
    return res.status(503).json({message:'Live transit positions unavailable. Use the official transport links.'});
  }
});
module.exports=router;
