// Global forecast model source: https://open-meteo.com/en/docs
// Free API: noncommercial demonstration only, see https://open-meteo.com/en/terms.
// Commercial deployment: licensed customer endpoint with OPEN_METEO_API_KEY.
const {localDate,localClock}=require('./hostelRegion');
const FRESH_MS=10*60*1000;
const RETRY_MS=60*1000;
const TIMEOUT_MS=6000;
const DEMO_CITIES={
 CA:{district:'Toronto',latitude:43.65,longitude:-79.3833}, // City of Toronto: https://www.toronto.ca/city-government/data-research-maps/toronto-at-a-glance/
 IN:{district:'Ahmedabad',latitude:23.03,longitude:72.58}, // District of Ahmedabad: https://ahmedabad.gujarat.gov.in/assets/downloads/DSRAhmedabad2022.pdf#page=19
};
const ATTRIBUTION={name:'Open-Meteo',url:'https://open-meteo.com/',license:'https://creativecommons.org/licenses/by/4.0/'};
function coordinate(raw,min,max){
 if(typeof raw!=='string'||!/^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(raw.trim()))return null;
 const n=Number(raw);
 return Number.isFinite(n)&&n>=min&&n<=max?n:null;
}
function resolveWeatherConfig(config,env=process.env){
 const label=config.district||'Property area';
 const location={label,timezone:config.timezone};
 const demo=!!config.demo&&env.NODE_ENV!=='production';
 let lat=coordinate(env.HOSTEL_LATITUDE,-90,90),lon=coordinate(env.HOSTEL_LONGITUDE,-180,180);
 const anyCoordinate=!!(env.HOSTEL_LATITUDE?.trim()||env.HOSTEL_LONGITUDE?.trim());
 let approximate=false;
 if(!anyCoordinate&&demo){
  const city=DEMO_CITIES[config.region];
  if(city&&city.district.toLowerCase()===label.trim().toLowerCase()){
    lat=city.latitude;lon=city.longitude;approximate=true;
  }
 }
 if(lat===null||lon===null)return {available:false,location,message:'Weather location is not configured. Ask the property administrator to set valid latitude and longitude.'};
 const key=typeof env.OPEN_METEO_API_KEY==='string'?env.OPEN_METEO_API_KEY.trim():'';
 if(!demo&&!key)return {available:false,location,message:'Live weather is not configured for this deployment. A licensed weather API configuration is required.'};
 return {available:true,location:{...location,approximate},latitude:lat,longitude:lon,key,mode:key?'commercial':'demo'};
}
function buildUrl(config){
 const url=new URL(config.mode==='commercial'?'https://customer-api.open-meteo.com/v1/forecast':'https://api.open-meteo.com/v1/forecast');
 const params={
 latitude:String(config.latitude),longitude:String(config.longitude),timezone:config.location.timezone,
 current:'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day',
 daily:'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
 forecast_days:'3',temperature_unit:'celsius',wind_speed_unit:'kmh'
 };
 if(config.mode==='commercial')params.apikey=config.key;
 url.search=new URLSearchParams(params).toString();return url;
}
const finite=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max?n:null;
const temp=n=>finite(n,-100,80);
const code=n=>Number.isInteger(n)&&n>=0&&n<=99?n:null;
function ymd(n){
 if(typeof n!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(n))return false;
 const dt=new Date(n+'T00:00:00Z');return Number.isFinite(dt.valueOf())&&dt.toISOString().slice(0,10)===n;
}
function dateByOffset(date,days){
 const dt=new Date(date+'T00:00:00Z');dt.setUTCDate(dt.getUTCDate()+days);return dt.toISOString().slice(0,10);
}
function normalizeForecast(payload,config,now=new Date()){
 const today=localDate(now,config.location);
 const d=payload?.daily,c=payload?.current;
 if(!d||!c||!Array.isArray(d.time)||d.time.length<3||d.time[0]!==today||d.time.slice(0,3).some((value,i)=>value!==dateByOffset(today,i))||
  !['weather_code','temperature_2m_max','temperature_2m_min','precipitation_probability_max'].every(k=>Array.isArray(d[k])&&d[k].length>=3)||
  payload.current_units?.temperature_2m!=='°C'||payload.current_units?.apparent_temperature!=='°C'||
  payload.current_units?.wind_speed_10m!=='km/h'||payload.daily_units?.temperature_2m_max!=='°C'||payload.daily_units?.temperature_2m_min!=='°C'||payload.daily_units?.precipitation_probability_max!=='%')throw Error('Incorrect forecast format or units.');
 if(typeof c.time!=='string'||!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(c.time)||!ymd(c.time.slice(0,10))||![today,dateByOffset(today,-1)].includes(c.time.slice(0,10)))throw Error('Forecast conditions are stale or unavailable.');
 // The upstream timestamp is local wall-clock at the requested property time zone.
 const clock=localClock(now,config.location.timezone);
 const wallTime=Date.parse(clock.date+'T00:00Z')+clock.minutes*60000;
 const dataTime=Date.parse(c.time+'Z');
 if(wallTime-dataTime>2*3600000||dataTime-wallTime>30*60000)throw Error('Forecast conditions are out of date.');
 const current={
  time:c.time,temperature:temp(c.temperature_2m),feelsLike:temp(c.apparent_temperature),
  weatherCode:code(c.weather_code),windKmh:finite(c.wind_speed_10m,0,500),
  isDay:c.is_day===1?true:c.is_day===0?false:null
 };
 const daily=d.time.slice(0,3).map((date,i)=>({
  date,weatherCode:code(d.weather_code[i]),high:temp(d.temperature_2m_max[i]),
  low:temp(d.temperature_2m_min[i]),precipitationProbability:finite(d.precipitation_probability_max[i],0,100)
 }));
 if(current.temperature===null||current.weatherCode===null||daily.some(row=>row.high===null||row.low===null||row.high<row.low))throw Error('Incomplete forecast.');
 return {available:true,location:config.location,current,daily,fetchedAt:now.toISOString(),validUntil:new Date(now.valueOf()+FRESH_MS).toISOString(),source:ATTRIBUTION};
}
function createWeatherService({fetchImpl=globalThis.fetch,now=()=>new Date()}={}){
 // Single property per deployment; replacing fixed config clears the previous cache.
 let cached=null,inFlight=null,failure=null;
 return async function load(config,env=process.env){
  const resolved=resolveWeatherConfig(config,env);
  if(!resolved.available)return resolved;
  const id=JSON.stringify([resolved.latitude,resolved.longitude,resolved.location,resolved.mode]);
  const clock=now();
  if(cached?.id===id&&clock.valueOf()<cached.until&&cached.data.daily[0].date===localDate(clock,resolved.location))return cached.data;
  if(failure?.id===id&&clock.valueOf()<failure.until)return failure.data;
  if(inFlight?.id===id)return inFlight.promise;
  const slot={id,promise:null};inFlight=slot;
  slot.promise=(async()=>{
   try{
    // No client-provided destination or credentials; refuse redirects to other hosts.
    const response=await fetchImpl(buildUrl(resolved),{signal:AbortSignal.timeout(TIMEOUT_MS),redirect:'error',headers:{Accept:'application/json'}});
    if(!response.ok)throw Error('Weather service unavailable.');
    const data=normalizeForecast(await response.json(),resolved,now());
    cached={id,data,until:Date.parse(data.validUntil)};failure=null;
    return data;
   }catch{
    // Never invent values or display expired data as live. Do not log API keys or request URLs.
    const data={available:false,location:resolved.location,message:'Live weather is temporarily unavailable. Try again shortly.'};
    failure={id,data,until:now().valueOf()+RETRY_MS};return data;
   }finally{if(inFlight===slot)inFlight=null;}
  })();
  return slot.promise;
 };
}
const getForecast=createWeatherService();
module.exports={resolveWeatherConfig,buildUrl,normalizeForecast,createWeatherService,getForecast,FRESH_MS};
