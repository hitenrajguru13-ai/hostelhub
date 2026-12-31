/**
 * First 48 Hours: deterministic planning preferences and local progress.
 * No schedules, businesses, booking status, coordinates or opening hours are generated.
 * Published information is attached only from the existing property endpoints.
 */
export const GOALS=[
 {id:'general',label:'Get settled'}, {id:'study',label:'Study or campus'},
 {id:'work',label:'Work or commute'}, {id:'explore',label:'Explore the city'},
 {id:'rest',label:'Rest and recharge'}
];
export const WINDOWS=[
 {id:'flexible',label:'Flexible arrival'}, {id:'daytime',label:'Arriving in the day'},
 {id:'late',label:'Arriving late'}
];
const TASK_IDS=new Set(['arrival','access','reception','essentials','transit','support','goal-study','goal-work','goal-explore','goal-rest','goal-general','activities']);
const defaultProgress={goal:'general',window:'flexible',completed:[]};
export function normalizeArrivalState(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return {...defaultProgress,completed:[]};
 return {
  goal:GOALS.some(g=>g.id===raw.goal)?raw.goal:defaultProgress.goal,
  window:WINDOWS.some(w=>w.id===raw.window)?raw.window:defaultProgress.window,
  completed:Array.isArray(raw.completed)?[...new Set(raw.completed.filter(id=>TASK_IDS.has(id)))]:[]
 };
}
export function arrivalStateKey(user,settings){
 const id=user?._id||user?.id;
 if(typeof id!=='string'||!id||!settings)return null;
 const property=[settings.propertyId,settings.region,settings.propertyType,settings.hostelName,settings.district].map(v=>String(v||''));
 return 'hostelhub-arrival-v1:'+encodeURIComponent(JSON.stringify([id,property]));
}
export function loadArrivalState(storage,key){
 if(!storage||!key)return normalizeArrivalState(null);
 try{return normalizeArrivalState(JSON.parse(storage.getItem(key)||'null'));}
 catch{return normalizeArrivalState(null);}
}
export function saveArrivalState(storage,key,value){
 if(!storage||!key)return false;
 try{storage.setItem(key,JSON.stringify(normalizeArrivalState(value)));return true;}
 catch{return false;}
}
export function toggleArrivalTask(state,id){
 const clean=normalizeArrivalState(state);
 if(!TASK_IDS.has(id))return clean;
 return {...clean,completed:clean.completed.includes(id)?clean.completed.filter(taskId=>taskId!==id):[...clean.completed,id]};
}
export function resetArrivalProgress(state){return {...normalizeArrivalState(state),completed:[]};}
export function verifiedHttps(value){
 if(typeof value!=='string'||value.length>500)return '';
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&u.hostname?u.href:'';}
 catch{return '';}
}
const safeText=(value,max=500)=>typeof value==='string'?value.trim().slice(0,max):'';
function publicGuide(data,category,terms=[]){
 if(!Array.isArray(data))return [];
 return data.filter(item=>item&&item.category===category&&safeText(item.title,100))
  .map(item=>({item,score:terms.reduce((n,t)=>n+((safeText(item.title)+' '+safeText(item.summary,900)).toLowerCase().includes(t)?1:0),0)}))
  // Priority: actual configured entries over clearly illustrative examples; then relevance.
  .sort((a,b)=>Number(Boolean(a.item.isExample))-Number(Boolean(b.item.isExample))||b.score-a.score)
  .slice(0,2).map(({item})=>({title:safeText(item.title,100),location:safeText(item.location,160),hours:safeText(item.hours,120),url:verifiedHttps(item.url),isExample:!!item.isExample,kind:'guide'}));
}
function publicTransit(data){
 if(!Array.isArray(data))return [];
 return data.filter(item=>item&&safeText(item.provider,100))
  .sort((a,b)=>Number(Boolean(a.isExample))-Number(Boolean(b.isExample)))
  .slice(0,2).map(item=>({title:[safeText(item.provider,100),safeText(item.mode,50)].filter(Boolean).join(' · '),location:safeText(item.stopName,120)||safeText(item.district,100),hours:'',url:verifiedHttps(item.plannerUrl),isExample:!!item.isExample,kind:'transit'}));
}
function publicContact(contact){
 if(!contact||typeof contact!=='object'||Array.isArray(contact))return [];
 const title=safeText(contact.label,80),location=safeText(contact.location,160),hours=safeText(contact.hours,160);
 // Existing concierge page is the source for phone/email. Do not duplicate credentials/contact strings in local progress state.
 // Only show a configured reception record if an actionable public contact or location/hours entry exists.
 const hasPhone=typeof contact.phone==='string'&&/^\+[1-9]\d{7,14}$/.test(contact.phone);
 const hasEmail=typeof contact.email==='string'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email);
 return title&&(location||hours||hasPhone||hasEmail)?[{title,location,hours,url:'',kind:'contact',isExample:false}]:[];
}
const make=(id,title,detail,tab,action,kind,resources=[])=>({id,title,detail,tab,action,kind,resources});
export function buildArrivalPlan(settings={},preferences={},sources={}){
 const {goal,window}=normalizeArrivalState(preferences);
 const residence=settings.propertyType==='residence'||(settings.propertyType==='hostel'&&settings.features?.residence===true);
 const guide=(category,terms)=>publicGuide(sources.guide,category,terms);
 const help=publicContact(sources.contact);
 const arrival=make('arrival','Confirm your check-in',
  residence?'Confirm your accommodation and access instructions; review your room assignment if one is available.':'Confirm your accommodation, access instructions and property-specific check-in procedure.',
  residence?'rooms':'requests',residence?'View my room':'Open help desk','contact',help);
 const access=make('access','Learn the basics of your stay',
  'Find your property’s Wi-Fi instructions, shared-space rules and access arrangements. Ask staff for private access details.',
  'guide','Open welcome guide','guide',guide('Getting settled',['wi-fi','access','rules','check-in']));
 const reception=make('reception','Know where to ask for help',
  'Review the public reception contact in your help desk. Service requests are for non-urgent issues, not emergency response.',
  'requests','Meet the property team','contact',help);
 const essentials=make('essentials','Find everyday essentials',
  'Use the property’s local guide to locate groceries, laundry and daily services. Confirm details directly before you go.',
  'guide','Browse local essentials','guide',guide('Everyday essentials',['grocery','laundry','essentials']));
 const destination=goal==='study'?'campus':goal==='work'?'work':goal==='explore'?'your first destination':'your next destination';
 const route=make('transit','Plan your first journey',
  'Choose how you will get to '+destination+'. Use official operators for current routes, fares and service availability.',
  'transit','Open public transit','transit',publicTransit(sources.transit));
 const support=make('support','Save local support resources',
  'Review the published local support directory and where to find non-urgent help. Emergency services must be contacted directly.',
  'guide','Browse support resources','guide',guide('Health & support',['support','community','pharmacy']));
 const goalTasks={
  study:make('goal-study','Prepare for your campus day','Locate your campus orientation or student support information; make a plan to reach your campus.','guide','Explore campus resources','guide',guide('Explore & connect',['campus','student','library'])),
  work:make('goal-work','Prepare for your commute','Confirm where you need to be and double-check the official journey planner before leaving.','transit','Review transport options','transit',publicTransit(sources.transit)),
  explore:make('goal-explore','Choose a local place to explore','Find a published community, city or visitor resource. Check the destination and current information before visiting.','guide','Discover the area','guide',guide('Explore & connect',['city','community','attractions'])),
  rest:make('goal-rest','Create time to unwind','Make space to rest and look at the property’s actual shared-space guidance or quiet-area information.','guide','Review shared-space guidance','guide',guide('Getting settled',['quiet','shared','rules'])),
  general:make('goal-general','Get to know your new area','Browse the property guide for local information, community resources and practical next steps.','guide','Explore the area','guide',guide('Explore & connect',['community','city','local']))
 };
 const secondDay=[support,goalTasks[goal]];
 if(settings.features?.facilities===true&&goal!=='rest')secondDay.push(make('activities','Make a plan for your free time','See which facilities and activities the property has published. The timetable is the source for actual dates, opening hours and availability.','facilities','View facilities & timetable','navigation'));
 // A late arrival shifts errands/journey planning to the next waking period rather than pretending services are open at night.
 const later=window==='late';
 return [
  {id:'arrival',title:later?'On arrival · keep it simple':'On arrival',subtitle:later?'Focus on access and a comfortable first night.':'Start with the essential things.',tasks:[arrival,access,reception]},
  {id:'day1',title:later?'Next waking period':'Later on day one',subtitle:later?'Take care of errands when services are available.':'Get your bearings at your own pace.',tasks:[essentials,route]},
  {id:'day2',title:'By the end of day two',subtitle:'Make the next days easier.',tasks:secondDay}
 ];
}
export function arrivalProgress(plan,completed){
 const current=new Set(Array.isArray(completed)?completed:[]);
 const tasks=Array.isArray(plan)?plan.flatMap(phase=>phase.tasks||[]):[];
 const done=tasks.filter(task=>current.has(task.id)).length;
 return {done,total:tasks.length,percent:tasks.length?Math.round(100*done/tasks.length):0};
}
