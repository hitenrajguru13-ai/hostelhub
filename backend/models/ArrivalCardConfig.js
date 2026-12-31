const mongoose=require('mongoose');
const {normalizeEntryUrl}=require('../utils/arrivalCard');
const schema=new mongoose.Schema({
 key:{type:String,required:true,unique:true,default:'property',enum:['property']},
 entryUrl:{type:String,default:'',maxlength:251,validate:{validator:value=>{try{return normalizeEntryUrl(value)===value;}catch{return false;}},message:'Invalid public entry URL.'}},
},{timestamps:true});
module.exports=mongoose.model('ArrivalCardConfig',schema);
