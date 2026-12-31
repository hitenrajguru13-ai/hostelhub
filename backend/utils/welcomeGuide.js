const ACCESS_CATEGORY='Accessibility & inclusion';
const CATEGORIES=['Getting settled','Everyday essentials','Health & support','Explore & connect',ACCESS_CATEGORY];
const ACCESS_TOPICS=['Step-free access','Lifts and circulation','Rooms and bathrooms','Mobility and transport','Sensory and quiet spaces','Visual and hearing support','Communication and assistance','Other comfort information'];
const ACCESS_STATES=['available','limited','unavailable','unknown'];
const {localDate}=require('./hostelRegion');
const {validHttps}=require('./transitDirectory');

function validReviewDate(value,today=localDate()){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value>today)return false;
 const date=new Date(value+'T12:00:00Z');return Number.isFinite(date.valueOf())&&date.toISOString().slice(0,10)===value;
}

function normalizeGuide(input,options={}){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Enter a guide entry.');
 function take(key,max,required=false){
  const value=input[key]??'';
  if(typeof value!=='string')throw Error(key+' must be text.');
  const text=value.trim();
  if((required&&!text)||text.length>max)throw Error('Check '+key+' length.');
  return text;
 }
 const title=take('title',100,true),category=take('category',45,true);
 if(!CATEGORIES.includes(category))throw Error('Select a supported guide category.');
 const summary=take('summary',900,true),location=take('location',160),hours=take('hours',120),url=take('url',500);
 if(url&&!validHttps(url))throw Error('Enter a valid HTTPS public website without credentials.');
 const access={accessTopic:'',accessStatus:'',accessSource:'',accessCheckedOn:''};
 if(category===ACCESS_CATEGORY){
  access.accessTopic=take('accessTopic',60,true);access.accessStatus=take('accessStatus',25,true);
  if(!ACCESS_TOPICS.includes(access.accessTopic))throw Error('Select a valid accessibility topic.');
  if(!ACCESS_STATES.includes(access.accessStatus))throw Error('Select a property-reported accessibility status.');
  if(options.demoExample===true){
   // Trusted seed templates describe questions only, not actual property features or invented verification.
   if(access.accessStatus!=='unknown')throw Error('Demo accessibility templates must not claim accommodation availability.');
  }else{
   if(!location)throw Error('Describe the location or scope of the accessibility information.');
   access.accessSource=take('accessSource',160,true);access.accessCheckedOn=take('accessCheckedOn',10,true);
   if(!validReviewDate(access.accessCheckedOn,options.today||localDate()))throw Error('Enter a real review date no later than the property’s current local date.');
  }
 }
 // Discourage accidentally publishing obvious plaintext credentials. This is not a secret scanner.
 if(/(?:password|passcode|access code|network key)\s*[:=]\s*\S+/i.test([summary,location,hours,title,access.accessSource].join(' ')))throw Error('Do not publish access codes or passwords. Describe how guests can request them privately.');
 return {title,category,summary,location,hours,url,...access};
}

function demoGuideEntries(config){
 const examples=[
  {title:'Arrival and check-in',category:'Getting settled',summary:'Ask reception about check-in, your assigned accommodation, access arrangements and how to contact the property team. Exact procedures and hours must be configured by the property.'},
  {title:'Connecting to Wi-Fi',category:'Getting settled',summary:'Ask staff for the approved guest network and private connection details. Never request or post passwords in a public guide.'},
  {title:'House rules and shared spaces',category:'Getting settled',summary:'Review your property’s current quiet-hours, visitors, shared-space and departure arrangements with reception. This guide is a sample, not a statement of actual house rules.'},
  {title:'Groceries and daily essentials',category:'Everyday essentials',summary:'A useful property guide can list local grocery shops, supermarkets and convenience stores with verified addresses and opening hours. No nearby business has been configured yet.'},
  {title:'Laundry and everyday errands',category:'Everyday essentials',summary:'Check whether the property has self-service laundry or ask staff for verified laundromat options and any costs or service restrictions.'},
  {title:'Pharmacies and local health services',category:'Health & support',summary:'Ask staff for verified local pharmacy and non-urgent healthcare directories. Check the service’s contact details, availability and opening hours directly.'},
  {title:'Campus and community life',category:'Explore & connect',summary:'Check your campus orientation resources, libraries, community centres and local events. Ask staff for current local recommendations and accessibility information.'},
  {title:'What to confirm before arriving',category:ACCESS_CATEGORY,accessTopic:'Other comfort information',accessStatus:'unknown',summary:'This is a sample question checklist, not property information. Ask reception about the route from arrival to your room, steps or lifts, bathroom layout, communication assistance, and any quiet-space needs. No accessibility feature has been confirmed for this example.'}
 ];
 // These are real city-level resource links confirmed against official websites.
 // Include only if sample district matches; never imply proximity or eligibility.
 if(config?.region==='CA'&&config?.district?.trim().toLowerCase()==='toronto')examples.push({
  title:'City of Toronto — newcomer information',category:'Health & support',summary:'The City of Toronto publishes information about settling in the city and finding community services. Check the official page for current options and requirements.',location:'Toronto city-wide resource',url:'https://www.toronto.ca/community-people/moving-to-toronto/'
 });
 if(config?.region==='IN'&&config?.district?.trim().toLowerCase()==='ahmedabad')examples.push({
  title:'Amdavad community services',category:'Explore & connect',summary:'Explore the Ahmedabad Municipal Corporation community service portal for civic engagement and volunteering opportunities. Check the official website for details and participation requirements.',location:'Ahmedabad city-wide resource',url:'https://communityservice.ahmedabadcity.gov.in/'
 });
 return examples.map(x=>({...normalizeGuide(x,{demoExample:true}),isExample:true,active:true}));
}

async function seedDemoWelcomeGuide(config){
 if(!config?.demo)return 0;
 const GuideEntry=require('../models/GuideEntry');
 if(await GuideEntry.countDocuments({})>0)return 0;
 const entries=demoGuideEntries(config);
 await GuideEntry.insertMany(entries);
 return entries.length;
}
module.exports={CATEGORIES,ACCESS_CATEGORY,ACCESS_TOPICS,ACCESS_STATES,validReviewDate,normalizeGuide,demoGuideEntries,seedDemoWelcomeGuide};
