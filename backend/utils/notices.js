const {validDate}=require('./facilities');
const IMPORTANCE=['info','important'];
function normalizeNotice(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Enter the notice details.');
 function text(key,label,max,required=false){
  const value=input[key]??'';
  if(typeof value!=='string')throw Error(label+' must be text.');
  const result=value.trim();
  if((required&&!result)||result.length>max)throw Error('Check '+label.toLowerCase()+' length.');
  return result;
 }
 const title=text('title','Title',100,true);
 const message=text('message','Notice message',1200,true);
 const importance=text('importance','Importance',20,true);
 if(!IMPORTANCE.includes(importance))throw Error('Choose Information or Important.');
 const publishedDate=text('publishedDate','Published date',10,true);
 const expiresDate=text('expiresDate','Expiry date',10);
 if(!validDate(publishedDate)||expiresDate&&!validDate(expiresDate))throw Error('Choose valid calendar dates.');
 if(expiresDate&&expiresDate<publishedDate)throw Error('The expiry date cannot be before the publication date.');
 // Free-text notices are for everyone in the property. Prevent several obvious
 // private identifier patterns. Staff must still review public-safe wording.
 const content=title+'\n'+message;
 if(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(content)||
    /(?:\+\d[\d ()-]{7,}\d|\b(?:phone|mobile|telephone|passport|student id|room number|access code|passcode|password|network key)\s*[:=]\s*\S+)/i.test(content)||
    /\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/.test(content)){
   throw Error('Keep notices property-wide. Remove private contact details, identifying numbers and credentials.');
 }
 return {title,message,importance,publishedDate,expiresDate};
}
function statusFor(row,today){
 if(row.publishedDate>today)return 'scheduled';
 if(row.expiresDate&&row.expiresDate<today)return 'expired';
 return 'current';
}
function currentFilter(today){
 // Local date strings are canonical YYYY-MM-DD. Expiry is inclusive through
 // midnight at the property, not through midnight UTC.
 return {active:true,publishedDate:{$lte:today},$or:[{expiresDate:''},{expiresDate:{$gte:today}}]};
}
module.exports={IMPORTANCE,normalizeNotice,statusFor,currentFilter};

// Optional demonstration data. Never populate a real property database with
// maintenance dates or other invented real-world claims.
async function seedDemoNotices(config,today){
 if(!config?.demo||!validDate(today))return 0;
 const Notice=require('../models/PropertyNotice');
 if(await Notice.countDocuments({})>0)return 0;
 const samples=[
  {title:'Example: shared-space updates',message:'Illustrative notice only. Property staff can announce verified shared-space opening hours and arrangements here. Confirm the actual arrangements with reception.',importance:'info'},
  {title:'Example: maintenance announcement',message:'Illustrative notice only. Staff can communicate confirmed changes to shared facilities here; this sample does not announce any actual maintenance.',importance:'important'},
 ];
 await Notice.insertMany(samples.map(x=>({...normalizeNotice({...x,publishedDate:today,expiresDate:''}),active:true,isExample:true})));
 return samples.length;
}
module.exports.seedDemoNotices=seedDemoNotices;
