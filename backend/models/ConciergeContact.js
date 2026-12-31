const mongoose=require('mongoose');
const schema=new mongoose.Schema({
 key:{type:String,required:true,unique:true,default:'property'},
 label:{type:String,required:true,maxlength:80,default:'Property reception'},
 phone:{type:String,default:'',maxlength:16},
 email:{type:String,default:'',maxlength:150},
 hours:{type:String,default:'',maxlength:160},
 location:{type:String,default:'',maxlength:160},
},{timestamps:true});
module.exports=mongoose.model('ConciergeContact',schema);
