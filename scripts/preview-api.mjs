/**
 * Deliberately fictional, in-process review data for the local preview server.
 * This is not the production API, an authentication system, or a database.
 * No external calls, contact actions, credentials, file writes or durable data.
 */
import {createRequire} from 'node:module';
import {randomBytes} from 'node:crypto';
const require=createRequire(import.meta.url);
const {createRegionConfig,localDate}=require('../backend/utils/hostelRegion.js');
const {normalizeRoom,normalizeCheckIn,normalizeRequest,allowedPreviousStatuses}=require('../backend/utils/hospitalityDesk.js');
const {normalizeFacility,normalizeSession,validDate,ensureFacilityWindow}=require('../backend/utils/facilities.js');
const {normalizeGuide,demoGuideEntries,CATEGORIES,ACCESS_CATEGORY}=require('../backend/utils/welcomeGuide.js');
const {normalizeTransit,demoServices}=require('../backend/utils/transitDirectory.js');
const {normalizeCheck,normalizeWaste,normalizeRange}=require('../backend/utils/foodQuality.js');
const {normalizeContact,validateAsk,catalogue,answerQuestion,LANGUAGES}=require('../backend/utils/concierge.js');
const {normalizeNotice,statusFor:noticeStatus}=require('../backend/utils/notices.js');
const id=()=>randomBytes(12).toString('hex');
const timestamp=()=>new Date().toISOString();
const shift=(date,count)=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+count);return d.toISOString().slice(0,10)};
const active=rows=>rows.filter(row=>row.active!==false);
const ex=row=>({ _id:id(),...row,isExample:true,active:true });
class PreviewError extends Error{constructor(status,message){super(message);this.status=status}}
const fail=(status,message)=>{throw new PreviewError(status,message)};
const clean=(fn,...args)=>{try{return fn(...args)}catch(e){fail(400,e.message)}};
const search=(rows,key,activeOnly=true)=>{
 const row=rows.find(r=>r._id===key&&(!activeOnly||r.active!==false));
 if(!row)fail(404,'Fictional preview record not found.');
 return row;
};
function boundedPush(rows,row,max=1000){if(rows.length>=max)fail(409,'Local preview has reached its temporary record limit. Restart to reset.');rows.push(row);return row;}
export const PREVIEW_ACCOUNTS=Object.freeze([
 {email:'guest@preview.invalid',password:'preview123',label:'Guest preview',role:'student'},
 {email:'admin@preview.invalid',password:'preview123',label:'Admin preview',role:'admin'}
]);
function configForPreview(){
 return createRegionConfig({HOSTEL_REGION:'CA',HOSTEL_TYPE:'hotel',HOSTEL_NAME:'HostelHub Preview',HOSTEL_DISTRICT:'Toronto',ENABLE_DEMO_SEED:'true',NODE_ENV:'development'});
}
function exampleFacilities(today){
 const facilities=[
 ['Indoor swimming pool','Swimming pool','Level 1','08:00','20:00','Example facility: ask staff about supervision.'],
 ['Fitness studio','Gym','Ground floor','07:00','21:00','Example facility: bring indoor shoes and a towel.'],
 ['Multi-sports court','Sports court','West courtyard','09:00','19:00','Example facility: use appropriate footwear.'],
 ['Residents’ club room','Club room','Level 2','09:00','21:00','Example shared community space.']
 ].map(([name,type,location,opensAt,closesAt,notes])=>ex({name,type,location,opensAt,closesAt,notes,status:'Open'}));
 const sessions=[
  [0,'Morning lap swim','10:00','12:00',12],[1,'Guided mobility session','12:30','13:15',10],
  [2,'Recreational badminton','15:00','17:00',16],[3,'Board games club','18:00','19:30',12]
 ].map(([i,title,startTime,endTime,capacity])=>ex({facilityId:facilities[i]._id,title,date:today,startTime,endTime,capacity,notes:'Fictional preview activity. Not a booking.'}));
 return {facilities,sessions};
}
function exampleWeather(today,config){
 const now=new Date();
 return {previewOnly:true,available:true,location:{label:'Toronto — illustrative sample',timezone:config.timezone,approximate:true},
  current:{time:today+'T10:00',temperature:4,feelsLike:0,weatherCode:3,windKmh:12,isDay:true},
  daily:[{date:today,high:4,low:-3,weatherCode:3,precipitationProbability:10},{date:shift(today,1),high:1,low:-4,weatherCode:71,precipitationProbability:55},{date:shift(today,2),high:3,low:-1,weatherCode:2,precipitationProbability:20}],
  fetchedAt:now.toISOString(),validUntil:new Date(now.getTime()+600000).toISOString(),message:'Fictional sample forecast, not current weather.'};
}
function exampleTransit(){
 const now=timestamp();
 return {previewOnly:true,status:'live',source:{name:'Fictional transit tracking sample',dataset:'https://open.toronto.ca/dataset/ttc-bustime-real-time-next-vehicle-arrival-nvas/',licence:'https://open.toronto.ca/open-data-licence/',attribution:'Synthetic sample — not sourced from TTC.',planner:'https://www.ttc.ca/trip-planner'},freshnessSeconds:90,refreshSeconds:30,checkedAt:now,feedTimestamp:now,freshCount:3,
 vehicles:[['SIM-1','Sample A',43.65,-79.38],['SIM-2','Sample A',43.66,-79.4],['SIM-3','Sample B',43.68,-79.43]].map(([vehicleId,routeId,latitude,longitude])=>({vehicleId,routeId,latitude,longitude,measuredAt:now,fresh:true})),message:'Fictional simulated positions, not current or agency-reported data.'};
}
const readJSON=async req=>{
 if(!String(req.headers['content-type']||'').toLowerCase().startsWith('application/json'))fail(415,'Send JSON only to the preview API.');
 const chunks=[];let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>32768)fail(413,'Preview request is too large.');chunks.push(chunk);}
 try{const result=JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}');if(!result||typeof result!=='object'||Array.isArray(result))fail(400,'Expected an object.');return result;}catch(e){if(e.status)throw e;fail(400,'Invalid JSON request.');}
};
function write(res,status,data){
 res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});
 res.end(JSON.stringify(data));
}
export function createPreviewApi(){
 const config=configForPreview(),today=()=>localDate(new Date(),config);
 const propertyDate=today(),{facilities,sessions}=exampleFacilities(propertyDate);
 const guides=demoGuideEntries(config).map(ex);
 // An illustrative accessibility prompt, never a claim about actual property accommodations.
 guides.push(ex({title:'Main entrance — access information',category:ACCESS_CATEGORY,summary:'Fixture only: confirm the actual route and any limitations directly with reception.',location:'Main entrance (illustrative)',hours:'',url:'',accessTopic:'Step-free access',accessStatus:'unknown',accessSource:'',accessCheckedOn:''}));
 const transit=demoServices(config).map(ex);
 const accounts=PREVIEW_ACCOUNTS.map((a,i)=>({_id:'preview-'+a.role,name:i?'Demo Admin':'Demo Guest',email:a.email,role:a.role,roomNumber:'Unassigned',status:'active',studentId:i?'DEMO-A':'DEMO-G'}));
 const userRows=[...accounts,{_id:id(),name:'Demo Account 2',email:'sample2@preview.invalid',role:'student',status:'active',studentId:'DEMO-2',roomNumber:'Unassigned'}];
 // Dummy markers are accepted only by this local server instance. These
 // intentionally are not JWTs or credentials for any real service.
 const tokenMap=new Map(accounts.map(account=>['preview-'+randomBytes(12).toString('hex'),account]));
 const roomRows=[
 {_id:id(),code:'G-101',label:'Private room',state:'ready',capacity:2,currentStay:null,events:[]},
 {_id:id(),code:'G-102',label:'Twin room',state:'occupied',capacity:2,currentStay:{guestName:'Sample Guest A',partySize:2,expectedDeparture:shift(propertyDate,1),checkedInAt:timestamp()},events:[{action:'check-in',at:timestamp(),partySize:2}]},
 {_id:id(),code:'G-103',label:'Double room',state:'dirty',capacity:2,currentStay:null,events:[]},
 {_id:id(),code:'G-104',label:'Shared short stay',state:'maintenance',capacity:4,currentStay:null,events:[]}
 ];
 let reception={label:'Illustrative reception',phone:'',email:'',hours:'Illustrative hours, 09:00–17:00',location:'Sample reception area'};
 const requests=[{_id:id(),requester:accounts[0]._id,category:'maintenance',subject:'Desk lamp not working',description:'Fictional example: the desk lamp in this sample room is not turning on.',location:'Example room',status:'open',createdAt:timestamp(),updatedAt:timestamp(),transitions:[{status:'open',at:timestamp()}]}];
 const notices=[ex({title:'Example: common room arrangements',message:'Illustrative notice only. Ask reception for verified shared-space details. No actual maintenance or schedule change is announced.',importance:'info',publishedDate:propertyDate,expiresDate:''})];
 const checks=[{_id:id(),date:propertyDate,time:'08:15',item:'Demo fridge',checkType:'Temperature',temperature:3.2,unit:'C',outcome:'Acceptable per local procedure',observation:'Fictional sample observation',correctiveAction:''}];
 const waste=[{_id:id(),date:propertyDate,category:'Unserved surplus',grams:2375,destination:'Compost / organics',item:'Demo breakfast',note:'Fictional measured waste example'}];
 const settings=()=>({region:config.region,country:config.country,currency:config.currency,locale:config.locale,timezone:config.timezone,district:config.district,hostelName:config.hostelName,propertyType:config.propertyType,propertyLabel:config.propertyLabel,demo:true,previewOnly:true,features:config.features,gymRates:config.gymRates,localDate:today()});
 const limitedConfig=()=>({contact:reception,aiAvailable:false,languages:LANGUAGES,previewOnly:true});
 const requestPublic=(row,admin)=>{const {requester,...rest}=row;return admin?{...rest,requesterName:userRows.find(u=>u._id===requester)?.name||'Demo account'}:rest};
 const menuList=(rows)=>active(rows).map(({active,...r})=>r);
 async function route(req,path,query,method){
  if(path==='/public-config'&&method==='GET')return {settings:registrationConfig(),status:200};
  if(path==='/auth/login'&&method==='POST'){
   const body=await readJSON(req),entry=PREVIEW_ACCOUNTS.find(x=>x.email===String(body.email||'').toLowerCase()&&x.password===body.password);
   if(!entry)fail(401,'Use one of the fictional preview accounts shown on the login screen or in your terminal.');
   const user=accounts.find(a=>a.email===entry.email);
   return {settings:{token:[...tokenMap].find(([,u])=>u._id===user._id)[0],user},status:200};
  }
  if(path==='/auth/register'||path==='/auth/sync')fail(403,'Registration and external authentication are disabled in this local preview.');
  const authorization=String(req.headers.authorization||'');
  const user=tokenMap.get(authorization.startsWith('Bearer ')?authorization.slice(7):'');
  if(!user)fail(401,'Sign in with a fictional preview account. This preview may have restarted.');
  const admin=user.role==='admin',ensureAdmin=()=>{if(!admin)fail(403,'This preview action is available only to the demo administrator.')};
  const respond=(settings,status=200)=>({settings,status});
  if(path==='/auth/me'&&method==='GET')return respond(user);
  if(path==='/settings'&&method==='GET')return respond(settings());
  if(path==='/weather'&&method==='GET')return respond(exampleWeather(today(),config));
  if(path==='/transit-live'&&method==='GET')return respond(exampleTransit());
  if(path==='/analytics/stats'&&method==='GET'){
   ensureAdmin();
   const occupied=roomRows.filter(r=>r.state==='occupied'&&r.currentStay);
   return respond({students:userRows.filter(u=>u.role==='student').length,shortStay:{registeredGuests:occupied.reduce((n,r)=>n+r.currentStay.partySize,0),occupiedRooms:occupied.length,totalRooms:roomRows.length},openRequests:requests.filter(r=>['open','in_progress'].includes(r.status)).length,rooms:{occupiedBeds:0,totalCapacity:0,totalRooms:0,occupancyRate:0},leaves:{pending:0,active:0},transitServices:active(transit).length,gymMembers:0});
  }
  if(path==='/concierge/config'){
   if(method==='GET')return respond(limitedConfig());
   if(method==='PUT'){
    ensureAdmin();const contact=clean(normalizeContact,await readJSON(req));
    // Never expose real contact numbers/addresses from a fictional preview.
    if(contact.phone&&!/^\+1\d{3}55501\d{2}$/.test(contact.phone))fail(400,'Preview only: leave phone empty or use a fictional +14165550123 number.');
    if(contact.email&&!contact.email.endsWith('@preview.invalid'))fail(400,'Preview only: use a fictional @preview.invalid email.');
    reception=contact;return respond(limitedConfig());
   }
  }
  if(path==='/concierge/ask'&&method==='POST'){
   const question=clean(validateAsk,await readJSON(req));
   const source=catalogue({guides:active(guides),facilities:active(facilities),sessions:active(sessions),transit:active(transit),features:config.features,localDate:today(),district:config.district}).map(row=>({...row,example:true}));
   return respond(await answerQuestion(question.question,source,{useAI:false,language:question.language,env:{},fetchImpl:()=>{throw Error('External calls disabled in preview.')}}));
  }
  if(path==='/hospitality/requests'){
   if(method==='GET')return respond({requests:requests.filter(r=>admin||r.requester===user._id).map(r=>requestPublic(r,admin))});
   if(method==='POST'){
    const form=clean(normalizeRequest,await readJSON(req)),stamp=timestamp();
    const row=boundedPush(requests,{_id:id(),...form,requester:user._id,status:'open',createdAt:stamp,updatedAt:stamp,transitions:[{status:'open',at:stamp}]});
    return respond(requestPublic(row,false),201);
   }
  }
  const reqMatch=path.match(/^\/hospitality\/requests\/([^/]+)\/status$/);
  if(reqMatch&&method==='PATCH'){
   ensureAdmin();const row=search(requests,reqMatch[1],false),{status}=await readJSON(req);
   if(!allowedPreviousStatuses(status).includes(row.status))fail(409,'Preview request state transition is not permitted.');
   row.status=status;row.updatedAt=timestamp();row.transitions.push({status,at:row.updatedAt});return respond(requestPublic(row,true));
  }
  if(path==='/hospitality/rooms'){
   ensureAdmin();
   if(method==='GET')return respond({rooms:roomRows,localDate:today(),timezone:config.timezone});
   if(method==='POST'){
    const values=clean(normalizeRoom,await readJSON(req));
    if(roomRows.some(r=>r.code===values.code))fail(409,'Room code already exists.');
    return respond(boundedPush(roomRows,{_id:id(),...values,state:'ready',currentStay:null,events:[{action:'created',at:timestamp()}]}),201);
   }
  }
  const roomMatch=path.match(/^\/hospitality\/rooms\/([^/]+)\/(check-in|state)$/);
  if(roomMatch){
   ensureAdmin();const row=search(roomRows,roomMatch[1],false);
   if(roomMatch[2]==='check-in'&&method==='POST'){
    const stay=clean(normalizeCheckIn,await readJSON(req),config);
    if(row.state!=='ready'||row.currentStay||stay.partySize>row.capacity)fail(409,'Room is not available or party exceeds room capacity.');
    row.state='occupied';row.currentStay=stay;row.events.unshift({action:'check-in',at:timestamp(),partySize:stay.partySize});row.events=row.events.slice(0,10);return respond(row);
   }
   if(roomMatch[2]==='state'&&method==='PATCH'){
    const {action}=await readJSON(req),changes={'check-out':{from:['occupied'],to:'dirty'},cleaned:{from:['dirty'],to:'ready'},'marked-dirty':{from:['ready'],to:'dirty'},maintenance:{from:['ready','dirty'],to:'maintenance'},reopened:{from:['maintenance'],to:'dirty'}};
    const change=Object.hasOwn(changes,action)?changes[action]:null;
    if(!change||!change.from.includes(row.state))fail(409,'Room is not in the required state.');
    row.state=change.to;row.currentStay=null;row.events.unshift({action,at:timestamp()});row.events=row.events.slice(0,10);return respond(row);
   }
  }
  if(path==='/welcome-guide'&&method==='GET'){
   const category=query.get('category');
   if(category&&!CATEGORIES.includes(category))fail(400,'Choose a supported guide category.');
   return respond({district:config.district,property:config.hostelName,country:config.country,entries:menuList(guides.filter(g=>!category||g.category===category))});
  }
  if(path==='/hospitality/arrival-card'){
   ensureAdmin();
   if(method==='GET')return respond({entryUrl:'',configured:false,updatedAt:null});
   if(method==='PUT')fail(409,'A real HTTPS property address must be configured only in the full database-backed app. Scannable arrival cards are disabled in the fictional preview.');
  }
  if(path==='/notices'&&method==='GET'){
   const rows=menuList(notices).map(n=>({...n,status:noticeStatus(n,today())})).filter(n=>admin||n.status==='current').sort((a,b)=>b.publishedDate.localeCompare(a.publishedDate));
   return respond({today:today(),timezone:config.timezone,notices:rows.slice(0,250),truncated:rows.length>250});
  }
  if(path==='/transit'&&method==='GET')return respond({district:config.district,country:config.country,services:menuList(transit)});
  if(path==='/facilities'&&method==='GET'){
   const date=query.get('date')||today();if(!validDate(date))fail(400,'Choose a real date.');
   const listed=active(facilities),ids=new Set(listed.map(r=>r._id));
   return respond({date,today:today(),timezone:config.timezone,locale:config.locale,facilities:menuList(facilities),sessions:menuList(sessions.filter(s=>s.date===date&&ids.has(s.facilityId))).sort((a,b)=>a.startTime.localeCompare(b.startTime))});
  }
  // Shared fixture CRUD for the published directories. All saved entries remain
  // visibly examples, even after the user edits them in the preview.
  for(const [prefix,rows,normalizer] of [['/welcome-guide',guides,normalizeGuide],['/transit',transit,normalizeTransit],['/facilities/activities',sessions,normalizeSession],['/facilities',facilities,normalizeFacility],['/notices',notices,normalizeNotice]]){
   const rest=path.startsWith(prefix+'/')?path.slice(prefix.length+1):null;
   // Only match the exact prefix or one ID plus optional archive action.
   const match=rest?.match(/^([^/]+)(?:\/(archive))?$/);
   if(!(path===prefix&&method==='POST')&&!(match&&((method==='PUT'&&!match[2])||(method==='PATCH'&&match[2]))))continue;
   // The activities prefix is handled first; avoid treating it as a facility ID.
   if(prefix==='/facilities'&&rest?.startsWith('activities/'))continue;
   ensureAdmin();
   if(match&&method==='PATCH'){search(rows,match[1]).active=false;return respond({message:'Example entry archived.'});}
   const data=await readJSON(req);
   const values=prefix==='/welcome-guide'?clean(normalizer,data,{today:today()}):clean(normalizer,data);
   if(prefix==='/facilities/activities')clean(ensureFacilityWindow,values,search(facilities,values.facilityId));
   const row=method==='PUT'?Object.assign(search(rows,match[1]),values,{isExample:true}):boundedPush(rows,ex(values));
   return respond(prefix==='/notices'?{...row,status:noticeStatus(row,today())}:row,method==='POST'?201:200);
  }
  if(path==='/food-quality'&&method==='GET'){
   ensureAdmin();const range=clean(normalizeRange,Object.fromEntries(query),today());
   const listChecks=checks.filter(r=>r.date>=range.from&&r.date<=range.to),listWaste=waste.filter(r=>r.date>=range.from&&r.date<=range.to&&(!range.category||r.category===range.category));
   const categories=[...new Set(listWaste.map(r=>r.category))].map(category=>({category,count:listWaste.filter(r=>r.category===category).length,grams:listWaste.filter(r=>r.category===category).reduce((n,r)=>n+r.grams,0)}));
   return respond({range,checks:listChecks.slice(-100).reverse(),waste:listWaste.slice(-100).reverse(),rowLimit:100,summary:{checks:listChecks.length,actionRequired:listChecks.filter(r=>r.outcome==='Action required').length,wasteEntries:listWaste.length,wasteGrams:listWaste.reduce((n,r)=>n+r.grams,0),categories}});
  }
  if(method==='POST'&&['/food-quality/checks','/food-quality/waste'].includes(path)){
   ensureAdmin();const row=clean(path.endsWith('checks')?normalizeCheck:normalizeWaste,await readJSON(req),today());
   return respond(boundedPush(path.endsWith('checks')?checks:waste,{_id:id(),...row}),201);
  }
  if(path==='/users'&&method==='GET'){
   ensureAdmin();const role=query.get('role');return respond(userRows.filter(a=>!role||a.role===role));
  }
  if(path.startsWith('/users/')&&['PUT','DELETE'].includes(method))fail(403,'Account management changes are disabled; demo sign-in identities cannot be modified.');
  // Disabled/unsupported endpoints never claim success and never touch real API.
  fail(501,'This operation is not supported in the local UI preview. Use the full database-backed app for supported real workflows.');
 }
 function registrationConfig(){return {registrationEnabled:false,propertyLabel:config.propertyLabel,previewOnly:true,previewAccounts:PREVIEW_ACCOUNTS.map(({email,password,label})=>({email,password,label})),previewNotice:'Fictional local visual review; no external services or real data.'};}
 return async(req,res,url)=>{
  try{
   const path=url.pathname.slice(4)||'/',method=req.method;
   const result=await route(req,path,url.searchParams,method);
   return write(res,result.status,result.settings);
  }catch(error){
   if(error instanceof PreviewError)return write(res,error.status,{message:error.message,previewOnly:true});
   console.error('[Preview] internal fixture error (details not logged)');
   return write(res,500,{message:'The local preview fixture encountered an error. No real data was changed.',previewOnly:true});
  }
 };
}
