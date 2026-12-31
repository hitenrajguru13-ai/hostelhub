const mongoose=require('mongoose');
const {CATEGORIES,ACCESS_CATEGORY,ACCESS_TOPICS,ACCESS_STATES,validReviewDate}=require('../utils/welcomeGuide');
const {validHttps}=require('../utils/transitDirectory');

const schema=new mongoose.Schema({
 title:{type:String,required:true,maxlength:100},
 category:{type:String,required:true,enum:CATEGORIES},
 summary:{type:String,required:true,maxlength:900},
 location:{type:String,default:'',maxlength:160},
 hours:{type:String,default:'',maxlength:120},
 url:{type:String,default:'',maxlength:500,validate:v=>!v||validHttps(v)},
 accessTopic:{type:String,default:'',enum:['',...ACCESS_TOPICS]},
 accessStatus:{type:String,default:'',enum:['',...ACCESS_STATES]},
 accessSource:{type:String,default:'',maxlength:160},
 accessCheckedOn:{type:String,default:'',validate:v=>!v||validReviewDate(v)},
 isExample:{type:Boolean,default:false},
 active:{type:Boolean,default:true,index:true}
},{timestamps:true});
schema.pre('validate',function(next){
 if(this.category===ACCESS_CATEGORY){
  if(!this.accessTopic||!this.accessStatus)this.invalidate('accessTopic','Accessibility topic and status are required.');
  if(!this.isExample&&(!this.location||!this.accessSource||!this.accessCheckedOn))this.invalidate('accessSource','Location, review source and review date are required for published accessibility information.');
  if(this.isExample&&this.accessStatus!=='unknown')this.invalidate('accessStatus','Example accessibility information must not claim availability.');
 }
 next();
});
schema.index({active:1,category:1,title:1});
module.exports=mongoose.model('GuideEntry',schema);
