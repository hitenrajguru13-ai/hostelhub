const FACILITY_TYPES=['Swimming pool','Gym','Sports court','Club room','Study space','Lounge','Other'];
const FACILITY_STATUSES=['Open','Temporarily closed','Maintenance'];
const DATE_PATTERN=/^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
function validDate(s){
  if(typeof s!=='string'||!DATE_PATTERN.test(s)||s.slice(0,4)==='0000')return false;
  const date=new Date(s+'T12:00:00Z');
  return !Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===s;
}
function validTime(s){return typeof s==='string'&&TIME_PATTERN.test(s);}
function readObject(input){
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Enter the facility or session details.');
}
function text(input,key,label,max,required=false){
  const value=input[key]??'';
  if(typeof value!=='string')throw Error(label+' must be text.');
  const trimmed=value.trim();
  if((required&&!trimmed)||trimmed.length>max)throw Error('Check '+label.toLowerCase()+' length.');
  return trimmed;
}
function interval(start,end,required=false){
  if(!required&&!start&&!end)return {start:'',end:''};
  if(!validTime(start)||!validTime(end)||end<=start)throw Error('Choose a start and end time on the same day, with the end after the start.');
  return {start,end};
}
function normalizeFacility(input){
  readObject(input);
  const name=text(input,'name','Facility name',100,true);
  const type=text(input,'type','Facility type',40,true);
  const status=text(input,'status','Status',30,true);
  if(!FACILITY_TYPES.includes(type)||!FACILITY_STATUSES.includes(status))throw Error('Choose a valid facility type and status.');
  const {start,end}=interval(text(input,'opensAt','Opening time',5),text(input,'closesAt','Closing time',5));
  return {name,type,status,location:text(input,'location','Location',140,true),opensAt:start,closesAt:end,
    notes:text(input,'notes','Access notes',500)};
}
function normalizeSession(input){
  readObject(input);
  const title=text(input,'title','Activity title',120,true);
  const facilityId=text(input,'facilityId','Facility',24,true);
  if(!/^[a-fA-F0-9]{24}$/.test(facilityId))throw Error('Choose an existing facility.');
  const date=text(input,'date','Date',10,true);
  if(!validDate(date))throw Error('Choose a real calendar date.');
  const {start,end}=interval(text(input,'startTime','Start time',5,true),text(input,'endTime','End time',5,true),true);
  const capacity=input.capacity===null||input.capacity===undefined||input.capacity===''?null:input.capacity;
  if(capacity!==null&&(!Number.isInteger(capacity)||capacity<1||capacity>10000))throw Error('Capacity must be a whole number between 1 and 10,000.');
  return {title,facilityId,date,startTime:start,endTime:end,capacity,notes:text(input,'notes','Activity notes',500)};
}
function ensureFacilityWindow(session,facility){
 if(facility.status!=='Open')throw Error('Select a facility that is open.');
 if(facility.opensAt&&facility.closesAt&&(session.startTime<facility.opensAt||session.endTime>facility.closesAt))
   throw Error('Activity must be within the facility’s configured opening hours.');
}
module.exports={FACILITY_TYPES,FACILITY_STATUSES,validDate,validTime,interval,normalizeFacility,normalizeSession,ensureFacilityWindow};
// Only called by the demo-seed entry point. All examples are fictional schedules.
async function seedDemoFacilities(today){
  if(!validDate(today))throw Error('Demo timetable needs the property’s local calendar date.');
  const Facility=require('../models/Facility');
  const ActivitySession=require('../models/ActivitySession');
  if(await Facility.countDocuments()>0||await ActivitySession.countDocuments()>0)return;
  const examples=[
    ['Indoor swimming pool','Swimming pool','Level 1','08:00','20:00','Check with reception for supervised swim times.'],
    ['Fitness studio','Gym','Ground floor','07:00','21:00','Bring indoor shoes and a towel.'],
    ['Multi-sports court','Sports court','West courtyard','09:00','19:00','Use appropriate footwear.'],
    ['Residents’ club room','Club room','Level 2','09:00','21:00','Shared space for community activities.']
  ];
  const facilities=await Facility.create(examples.map(([name,type,location,opensAt,closesAt,notes])=>({...normalizeFacility({name,type,status:'Open',location,opensAt,closesAt,notes}),isExample:true})));
  const activities=[
    [0,'Morning lap swim','10:00','12:00',12,'Example self-paced group swim.'],
    [1,'Guided mobility session','12:30','13:15',10,'Example gentle group activity.'],
    [2,'Recreational badminton','15:00','17:00',16,'Example drop-in sport session.'],
    [3,'Board games club','18:00','19:30',12,'Example social activity.']
  ];
  await ActivitySession.insertMany(activities.map(([i,title,startTime,endTime,capacity,notes])=>({...normalizeSession({facilityId:String(facilities[i]._id),title,date:today,startTime,endTime,capacity,notes}),isExample:true})));
}
module.exports.seedDemoFacilities=seedDemoFacilities;
