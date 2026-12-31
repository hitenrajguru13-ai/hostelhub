const mongoose=require('mongoose');
const {validDate,validTime}=require('../utils/facilities');
const schema=new mongoose.Schema({
  facilityId:{type:mongoose.Schema.Types.ObjectId,ref:'Facility',required:true},
  title:{type:String,required:true,maxlength:120},
  date:{type:String,required:true,validate:validDate},
  startTime:{type:String,required:true,validate:validTime},
  endTime:{type:String,required:true,validate:validTime},
  capacity:{type:Number,default:null,min:1,max:10000,validate:v=>v===null||Number.isInteger(v)},
  notes:{type:String,default:'',maxlength:500},
  active:{type:Boolean,default:true},
  isExample:{type:Boolean,default:false},
},{timestamps:true});
schema.index({date:1,active:1,startTime:1});
module.exports=mongoose.model('ActivitySession',schema);
