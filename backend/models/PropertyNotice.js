const mongoose=require('mongoose');
const {IMPORTANCE}=require('../utils/notices');
const {validDate}=require('../utils/facilities');
const schema=new mongoose.Schema({
 title:{type:String,required:true,maxlength:100},
 message:{type:String,required:true,maxlength:1200},
 importance:{type:String,required:true,enum:IMPORTANCE,default:'info'},
 publishedDate:{type:String,required:true,validate:validDate},
 expiresDate:{type:String,default:'',validate:v=>v===''||validDate(v)},
 active:{type:Boolean,default:true},
 isExample:{type:Boolean,default:false},
},{timestamps:true});
schema.index({active:1,publishedDate:-1,expiresDate:1});
module.exports=mongoose.model('PropertyNotice',schema);
