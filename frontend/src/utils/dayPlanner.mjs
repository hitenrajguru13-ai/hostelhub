// Uses published guest-facing information only. This planner deliberately does not
// invent opening hours, journey durations, fares, prices, or budget compliance.
export const INTERESTS=[
  ['essentials','Getting settled'],
  ['explore','Explore the area'],
  ['move','Fitness & sports'],
  ['relax','Relax & unwind'],
  ['social','Meet & connect']
];
const GUIDE_INTERESTS={
 'Getting settled':['essentials'],'Everyday essentials':['essentials'],'Explore & connect':['explore','social']
};
const FACILITY_INTERESTS={
 'Swimming pool':['move','relax'],'Gym':['move'],'Sports court':['move','social'],
 'Club room':['social','relax'],'Study space':['essentials','relax'],'Lounge':['relax','social']
};
const timeRx=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
const dateRx=/^\d{4}-\d{2}-\d{2}$/;
export function validPlannerDate(date){
 if(typeof date!=='string'||!dateRx.test(date)||date.slice(0,4)==='0000')return false;
 const parsed=new Date(date+'T12:00:00Z');return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===date;
}
export function safePlannerLink(value){
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&u.hostname?u.href:'';}catch{return '';}
}
function isTime(v){return typeof v==='string'&&timeRx.test(v);}
function validWindow(start,end){return isTime(start)&&isTime(end)&&start<end;}
function localClock(now,timezone){
 try{
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).map(({type,value})=>[type,value]));
  return {date:parts.year+'-'+parts.month+'-'+parts.day,time:parts.hour+':'+parts.minute};
 }catch{return {date:'',time:''};}
}
function match(wanted,tags){return wanted.length===0||tags.some(t=>wanted.includes(t));}
function cleanText(t){return typeof t==='string'?t.trim():'';}
function timeRange(row){return {start:row.opensAt,end:row.closesAt};}
function weatherFor(weather,date,now){
 if(weather?.available!==true||!Number.isFinite(Date.parse(weather.validUntil))||Date.parse(weather.validUntil)<=now.getTime())return null;
 const day=Array.isArray(weather.daily)?weather.daily.find(d=>d.date===date):null;if(!day)return null;
 return {
  high:Number.isFinite(day.high)?Math.round(day.high):null,low:Number.isFinite(day.low)?Math.round(day.low):null,
  rain:Number.isFinite(day.precipitationProbability)&&day.precipitationProbability>=0&&day.precipitationProbability<=100?Math.round(day.precipitationProbability):null,
  weatherCode:Number.isInteger(day.weatherCode)?day.weatherCode:null,approximate:weather.location?.approximate===true,
  location:cleanText(weather.location?.label),source:'Open-Meteo'
 };
}
function outdoor(row){return /\b(outdoor|outdoors|open-air|courtyard)\b/i.test([row.name,row.location,row.title].filter(Boolean).join(' '));}
export function buildDayPlan({date,interests=[],budgetMode='flexible',budgetAmount='',currency='',guide,facilities,transit,weather,timezone='UTC',now=new Date()}={}){
 if(!validPlannerDate(date))throw Error('Choose a valid day.');
 const clock=localClock(now,timezone);
 if(clock.date&&date<clock.date)throw Error('Choose today or a future date.');
 const allowed=new Set(INTERESTS.map(([id])=>id));
 const wanted=Array.isArray(interests)?[...new Set(interests.filter(id=>allowed.has(id)))]:[];
 const forecast=weatherFor(weather,date,now);
 const wet=forecast!==null&&((forecast.rain!==null&&forecast.rain>=60)||[51,53,55,56,57,61,63,65,66,67,71,73,75,77,80,81,82,85,86,95,96,99].includes(forecast.weatherCode));
 const conscious=budgetMode==='cost-conscious';
 const budgetRaw=String(budgetAmount??'').trim();
 const amount=budgetRaw!==''&&/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(budgetRaw)?Number(budgetRaw):null;
 if(budgetRaw!==''&&(!Number.isFinite(amount)||amount<0||amount>1e6))throw Error('Enter a budget between 0 and 1,000,000 (up to two decimal places).');
 const fRows=Array.isArray(facilities?.facilities)?facilities.facilities:[];
 const usable=new Map(fRows.filter(f=>f&&cleanText(f.name)&&f.status==='Open').map(f=>[String(f._id),f]));
 const candidates=(facilities?.date===date&&Array.isArray(facilities.sessions)?facilities.sessions:[]).flatMap((row)=>{
   if(!row||row.date!==date||!cleanText(row.title)||!validWindow(row.startTime,row.endTime)||date===clock.date&&row.startTime<clock.time)return [];
   const f=usable.get(String(row.facilityId));if(!f)return [];
   if((f.opensAt||f.closesAt)&&(!validWindow(f.opensAt,f.closesAt)||row.startTime<f.opensAt||row.endTime>f.closesAt))return [];
   const tags=FACILITY_INTERESTS[f.type]||[];
   if(!match(wanted,tags))return [];
   return [{id:'session:'+String(row._id),title:row.title,location:cleanText(f.location)||cleanText(f.name),start:row.startTime,end:row.endTime,detail:cleanText(row.notes),facilityId:String(f._id),source:'Property activity timetable',example:row.isExample===true||f.isExample===true,outdoor:outdoor(f),price:null}];
 }).sort((a,b)=>a.start.localeCompare(b.start)||a.end.localeCompare(b.end));
 // Exact published sessions are sorted chronologically. Never show two overlapping
 // activities as an itinerary; the guest still needs to check capacity and travel time.
 const scheduled=[];for(const row of candidates){if(scheduled.length>=3)break;if(scheduled.some(x=>x.start<row.end&&row.start<x.end))continue;scheduled.push(row);}
 const used=new Set(scheduled.map(r=>r.facilityId));
 const amenity=fRows.flatMap(f=>{
  if(!f||!usable.has(String(f._id))||used.has(String(f._id))||!match(wanted,FACILITY_INTERESTS[f.type]||[]))return [];
  const {start,end}=timeRange(f),hours=validWindow(start,end);
  if(date===clock.date&&hours&&end<=clock.time)return [];
  return [{id:'facility:'+String(f._id),title:f.name,location:cleanText(f.location),detail:cleanText(f.notes),hours:hours?start+'–'+end:'',source:'Property facility directory',example:f.isExample===true,outdoor:outdoor(f),price:null}];
 });
 const nearby=(Array.isArray(guide?.entries)?guide.entries:[]).flatMap(g=>{
  if(!g||!cleanText(g.title)||!Object.hasOwn(GUIDE_INTERESTS,g.category)||!match(wanted,GUIDE_INTERESTS[g.category]))return [];
  return [{id:'guide:'+String(g._id),title:g.title,location:cleanText(g.location),detail:cleanText(g.summary),hours:cleanText(g.hours),url:safePlannerLink(g.url),source:'Published welcome guide',example:g.isExample===true,outdoor:outdoor(g),price:null}];
 });
 // When the visitor is cost-conscious favor on-site options, reducing optional
 // trips without assuming those options are free. Weather influences option ordering,
 // not an unsupported assertion that any place is open or safe.
 const flexible=(conscious?[...amenity,...nearby]:[...nearby,...amenity]).sort((a,b)=>
   wet&&a.outdoor!==b.outdoor?Number(a.outdoor)-Number(b.outdoor):0).slice(0,5);
 const operators=(Array.isArray(transit?.services)?transit.services:[]).flatMap(s=>{
  const url=safePlannerLink(s?.plannerUrl);
  return url&&cleanText(s.provider)?[{id:String(s._id),provider:s.provider,district:cleanText(s.district),mode:cleanText(s.mode),url,example:s.isExample===true}]:[];
 }).slice(0,4);
 return {date,timezone,wanted,scheduled,flexible,operators,forecast,wet,conscious,currency:cleanText(currency),budgetAmount:amount,
  unknownCostCount:scheduled.length+flexible.length,hasSuggestions:scheduled.length+flexible.length>0};
}
