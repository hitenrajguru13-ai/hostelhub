const mongoose=require('mongoose');
const {WASTE_CATEGORIES,WASTE_DESTINATIONS}=require('../utils/foodQuality');
const schema=new mongoose.Schema({
 date:{type:String,required:true}, category:{type:String,enum:WASTE_CATEGORIES,required:true},
 grams:{type:Number,required:true,min:1,max:10000000,validate:Number.isInteger},
 destination:{type:String,enum:WASTE_DESTINATIONS,required:true},
 item:{type:String,required:true,maxLength:100},
 note:{type:String,default:'',maxLength:500},
 recordedBy:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,select:false},
},{timestamps:true});
schema.index({date:-1,createdAt:-1});
schema.index({category:1,date:-1});
module.exports=mongoose.model('FoodQualityWaste',schema);
