const mongoose=require('mongoose');

const staySchema=new mongoose.Schema({
  guestName:{type:String,required:true,trim:true,maxlength:120},
  partySize:{type:Number,required:true,min:1,max:20},
  expectedDeparture:{type:String,required:true},
  checkedInAt:{type:Date,required:true},
},{_id:false});

const eventSchema=new mongoose.Schema({
  action:{type:String,enum:['created','check-in','check-out','cleaned','marked-dirty','maintenance','reopened'],required:true},
  at:{type:Date,required:true},
  by:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},
  partySize:{type:Number,min:1,max:20},
},{_id:false});

const roomSchema=new mongoose.Schema({
  code:{type:String,required:true,uppercase:true,trim:true,index:{unique:true},maxlength:30},
  label:{type:String,trim:true,maxlength:80,default:''},
  capacity:{type:Number,required:true,min:1,max:20},
  state:{type:String,enum:['ready','occupied','dirty','maintenance'],required:true,default:'ready'},
  currentStay:{type:staySchema,default:null},
  events:{type:[eventSchema],default:[]},
},{timestamps:true});

module.exports=mongoose.model('HospitalityRoom',roomSchema);
