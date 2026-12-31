const mongoose=require('mongoose');
const {MODES,validHttps}=require('../utils/transitDirectory');
const schema=new mongoose.Schema({
  provider:{type:String,required:true,maxlength:100},
  district:{type:String,required:true,maxlength:100},
  mode:{type:String,enum:MODES,required:true},
  plannerUrl:{type:String,required:true,maxlength:500,validate:validHttps},
  stopName:{type:String,default:'',maxlength:120},
  routeNumbers:{type:String,default:'',maxlength:120},
  stopCode:{type:String,default:'',maxlength:45},
  accessNotes:{type:String,default:'',maxlength:500},
  isExample:{type:Boolean,default:false},
  active:{type:Boolean,default:true,index:true},
},{timestamps:true});
module.exports=mongoose.model('TransitService',schema);
