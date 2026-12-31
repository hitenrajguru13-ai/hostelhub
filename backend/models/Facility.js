const mongoose=require('mongoose');
const {FACILITY_TYPES,FACILITY_STATUSES,validTime}=require('../utils/facilities');
const schema=new mongoose.Schema({
  name:{type:String,required:true,maxlength:100},
  type:{type:String,enum:FACILITY_TYPES,required:true},
  status:{type:String,enum:FACILITY_STATUSES,required:true,default:'Open'},
  location:{type:String,required:true,maxlength:140},
  opensAt:{type:String,default:'',validate:v=>v===''||validTime(v)},
  closesAt:{type:String,default:'',validate:v=>v===''||validTime(v)},
  notes:{type:String,default:'',maxlength:500},
  active:{type:Boolean,default:true,index:true},
  isExample:{type:Boolean,default:false},
},{timestamps:true});
module.exports=mongoose.model('Facility',schema);
