const {propertyConfig}=require('./propertyConfig');
const PRESETS = {
  LEGACY: {country:'India (legacy)',currency:'INR',locale:'en-IN',timezone:'UTC'},
  IN: {country:'India',currency:'INR',locale:'en-IN',timezone:'Asia/Kolkata'},
  CA: {country:'Canada',currency:'CAD',locale:'en-CA',timezone:'America/Toronto'},
};
const MEALS = ['breakfast','lunch','dinner'];
const DEFAULT_WINDOWS = {breakfast:'06:00-10:30',lunch:'11:30-15:00',dinner:'17:30-21:00'};
const parseTime = text => {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(text)) throw Error('Use HH:mm for meal schedules.');
  const [h,m]=text.split(':').map(Number);return h*60+m;
};
function createRegionConfig(env=process.env) {
  const region=String(env.HOSTEL_REGION||'LEGACY').toUpperCase();
  if (!PRESETS[region]) throw Error('HOSTEL_REGION must be IN, CA, or LEGACY.');
  const preset=PRESETS[region];
  const timezone=env.HOSTEL_TIME_ZONE || preset.timezone;
  new Intl.DateTimeFormat('en',{timeZone:timezone}).format();
  const windows=MEALS.map(meal=>{
    const str=env['HOSTEL_'+meal.toUpperCase()+'_HOURS']||DEFAULT_WINDOWS[meal];
    const parts=str.split('-');
    if(parts.length!==2) throw Error('Use HH:mm-HH:mm for '+meal+'.');
    const [start,end]=parts.map(parseTime);
    if(start>=end) throw Error('Meal windows must start and end on the same day and have positive length.');
    return {meal,start,end,label:str};
  });
  if(windows.some((w,i)=>windows.slice(0,i).some(x=>w.start<x.end && x.start<w.end))) throw Error('Meal windows may not overlap.');
  const demo=env.ENABLE_DEMO_SEED==='true' && env.NODE_ENV!=='production';
  const demoRates=region==='CA'?{Monthly:25,Quarterly:67.5,Annual:240}:{Monthly:500,Quarterly:1350,Annual:4800};
  const gymRates={};
  for(const plan of ['Monthly','Quarterly','Annual']){
    const envValue=env['HOSTEL_GYM_'+plan.toUpperCase()];
    if(envValue===undefined||envValue===''){
      if(demo||region==='LEGACY') gymRates[plan]=demoRates[plan];
      continue;
    }
    const v=Number(envValue);
    if(!Number.isFinite(v)||v<0||v>1e7||Math.abs(v*100-Math.round(v*100))>1e-6)throw Error('Invalid gym price for '+plan+'.');
    gymRates[plan]=v;
  }
  return {region,...preset,...propertyConfig(env),timezone,windows,gymRates,hostelName:env.HOSTEL_NAME||'HostelHub',district:env.HOSTEL_DISTRICT||(demo?(region==='CA'?'Toronto':'Ahmedabad'):'Not configured'),demo};
}
function localClock(date,timezone) {
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date);
  const values=Object.fromEntries(parts.map(p=>[p.type,p.value]));
  return {date:values.year+'-'+values.month+'-'+values.day,minutes:Number(values.hour)*60+Number(values.minute)};
}
function currentMeal(config,date=new Date()){
  const {minutes}=localClock(date,config.timezone);
  return config.windows.find(w=>minutes>=w.start&&minutes<w.end)?.meal||null;
}
function getRegion(){return createRegionConfig();}
function localDate(now=new Date(),config=getRegion()){return localClock(now,config.timezone).date;}
module.exports={createRegionConfig,currentMeal,localClock,localDate,getRegion,MEALS};
