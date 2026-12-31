const {localDate}=require('./hostelRegion');
const STATES=['ready','occupied','dirty','maintenance'];
const CATEGORIES=['maintenance','housekeeping','guest_services','accessibility','other'];
const transitions={open:['in_progress','resolved','closed'],in_progress:['resolved','closed'],resolved:['closed','in_progress'],closed:[]};

function normalizeText(val,label,max,required=true){
 if(typeof val!=='string') {
  if(!required&&val==null)return '';
  throw Error(label+' must be text.');
 }
 const cleaned=val.trim();
 if(required&&!cleaned)throw Error(label+' is required.');
 if(cleaned.length>max)throw Error(label+' must be '+max+' characters or fewer.');
 return cleaned;
}

function positiveInt(val,label,max){
 if(typeof val!=='number'||!Number.isInteger(val)||val<1||val>max)throw Error(label+' must be an integer from 1 to '+max+'.');
 return val;
}

function normalizeRoom(body={}){
 const code=normalizeText(body.code,'Room code',30).toUpperCase();
 if(!/^[A-Z0-9][A-Z0-9 -]*$/.test(code))throw Error('Room code can contain letters, numbers, spaces and hyphens.');
 return {code,label:normalizeText(body.label,'Room label',80,false),capacity:positiveInt(body.capacity,'Capacity',20)};
}
function validDate(val){
 if(typeof val!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(val))return false;
 const parsed=new Date(val+'T00:00:00Z');
 return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===val;
}
function normalizeCheckIn(body={},config,now=new Date()){
 const expectedDeparture=body.expectedDeparture;
 if(!validDate(expectedDeparture)||expectedDeparture<localDate(now,config))throw Error('Expected departure must be a valid date on or after today in the property time zone.');
 return {guestName:normalizeText(body.guestName,'Guest name',120),partySize:positiveInt(body.partySize,'Party size',20),expectedDeparture,checkedInAt:now};
}
function normalizeRequest(body={}){
 if(!CATEGORIES.includes(body.category))throw Error('Choose a valid request category.');
 return {category:body.category,subject:normalizeText(body.subject,'Subject',100),description:normalizeText(body.description,'Description',1000),location:normalizeText(body.location,'Location',80,false)};
}
function allowedPreviousStatuses(next){return Object.keys(transitions).filter(current=>transitions[current].includes(next));}

module.exports={normalizeRoom,normalizeCheckIn,normalizeRequest,allowedPreviousStatuses,STATES,CATEGORIES,validDate};
