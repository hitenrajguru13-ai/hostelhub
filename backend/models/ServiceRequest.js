const mongoose=require('mongoose');
const transitionSchema=new mongoose.Schema({
  status:{type:String,enum:['open','in_progress','resolved','closed'],required:true},
  at:{type:Date,required:true},
  by:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},
},{_id:false});
const serviceRequestSchema=new mongoose.Schema({
  requester:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,index:true},
  category:{type:String,enum:['maintenance','housekeeping','guest_services','accessibility','other'],required:true},
  subject:{type:String,required:true,trim:true,maxlength:100},
  description:{type:String,required:true,trim:true,maxlength:1000},
  location:{type:String,trim:true,maxlength:80,default:''},
  status:{type:String,enum:['open','in_progress','resolved','closed'],default:'open',index:true},
  transitions:{type:[transitionSchema],default:[]},
},{timestamps:true});
module.exports=mongoose.model('ServiceRequest',serviceRequestSchema);
