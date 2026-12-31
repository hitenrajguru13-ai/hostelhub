const mongoose=require('mongoose');
const schema=new mongoose.Schema({
  key:{type:String,required:true,unique:true},
  region:{type:String,required:true},
  currency:{type:String,required:true},
  timezone:{type:String,required:true},
  propertyType:{type:String,enum:['hostel','hotel','residence'],default:'hostel'},
},{timestamps:true});
module.exports=mongoose.model('InstallationRegion',schema);
