const mongoose=require('mongoose');
const {CHECK_TYPES,OUTCOMES}=require('../utils/foodQuality');
const schema=new mongoose.Schema({
  date:{type:String,required:true}, time:{type:String,required:true},
  checkType:{type:String,enum:CHECK_TYPES,required:true},
  outcome:{type:String,enum:OUTCOMES,required:true},
  temperature:{type:Number,default:null},unit:{type:String,enum:['C','F',null],default:null},
  item:{type:String,required:true,trim:true,maxLength:100},
  observation:{type:String,required:true,maxLength:500},
  correctiveAction:{type:String,default:'',maxLength:500},
  recordedBy:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,select:false},
},{timestamps:true});
schema.index({date:-1,time:-1,createdAt:-1});
module.exports=mongoose.model('FoodQualityCheck',schema);
