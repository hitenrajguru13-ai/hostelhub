const {test}=require('node:test'),assert=require('node:assert/strict');
const {resolveWeatherConfig,buildUrl,normalizeForecast,createWeatherService,FRESH_MS}=require('../utils/weatherForecast');
const CA={region:'CA',district:'Toronto',timezone:'America/Toronto',demo:true};
const IN={region:'IN',district:'Ahmedabad',timezone:'Asia/Kolkata',demo:true};
const clock=new Date('2026-12-26T14:40:00Z');
function fixture(){
 return {
  current_units:{temperature_2m:'°C',apparent_temperature:'°C',wind_speed_10m:'km/h'},
  daily_units:{temperature_2m_max:'°C',temperature_2m_min:'°C',precipitation_probability_max:'%'},
  current:{time:'2026-12-26T09:30',temperature_2m:-1.4,apparent_temperature:-6.2,weather_code:3,wind_speed_10m:18.5,is_day:1},
  daily:{time:['2026-12-26','2026-12-27','2026-12-28'],weather_code:[3,71,61],temperature_2m_max:[0,1,2],temperature_2m_min:[-5,-3,-2],precipitation_probability_max:[10,60,20]},
 };
}
test('only known demo city uses approximate coordinates; other properties require explicit configuration',()=>{
 for(const city of [CA,IN]){
   const value=resolveWeatherConfig(city,{});
   assert.equal(value.available,true);assert.equal(value.location.approximate,true);assert.equal(value.mode,'demo');
 }
 assert.equal(resolveWeatherConfig({...CA,district:'Quebec City'},{}).available,false);
 assert.equal(resolveWeatherConfig({...CA,demo:false},{}).available,false);
 assert.equal(resolveWeatherConfig(CA,{HOSTEL_LATITUDE:'nonsense'}).available,false);
 assert.equal(resolveWeatherConfig(CA,{HOSTEL_LATITUDE:'90.1',HOSTEL_LONGITUDE:'1'}).available,false);
 const val=resolveWeatherConfig(CA,{HOSTEL_LATITUDE:'0',HOSTEL_LONGITUDE:'0'});
 assert.equal(val.latitude,0);assert.equal(val.location.approximate,false);
});
test('non-demo and production properties require paid customer configuration',()=>{
 const coords={HOSTEL_LATITUDE:'23',HOSTEL_LONGITUDE:'72'};
 assert.equal(resolveWeatherConfig({...IN,demo:false},coords).available,false);
 assert.equal(resolveWeatherConfig(IN,{...coords,NODE_ENV:'production'}).available,false);
 let paid=resolveWeatherConfig({...IN,demo:false},{...coords,OPEN_METEO_API_KEY:'test-demo-key'});
 assert.equal(paid.mode,'commercial');const url=buildUrl(paid);
 assert.equal(url.origin,'https://customer-api.open-meteo.com');assert.equal(url.searchParams.get('apikey'),'test-demo-key');
 assert.equal(url.searchParams.get('timezone'),'Asia/Kolkata');
 const free=buildUrl(resolveWeatherConfig(CA,{}));assert.equal(free.origin,'https://api.open-meteo.com');assert.equal(free.searchParams.has('apikey'),false);
 assert.equal(free.searchParams.get('forecast_days'),'3');
});
test('forecast adapter preserves date, units, model timestamp and values and excludes provider internals',()=>{
 const f=fixture();f.private='secret';
 const value=normalizeForecast(f,resolveWeatherConfig(CA,{}),clock);
 assert.equal(value.current.temperature,-1.4);assert.equal(value.current.feelsLike,-6.2);
 assert.equal(value.current.time,'2026-12-26T09:30');
 assert.equal(value.current.windKmh,18.5);assert.equal(value.daily[1].precipitationProbability,60);
 assert.equal(value.daily.length,3);assert.equal(value.location.timezone,'America/Toronto');assert.equal(value.private,undefined);
 assert.equal(value.source.name,'Open-Meteo');
});
test('missing, stale or invalid forecast unavailable; null rain probability is not transformed to zero',()=>{
 const config=resolveWeatherConfig(CA,{});
 for(const change of [
  f=>f.current.time='2026-12-26T05:00',
  f=>f.current.time='2026-12-27T09:30',
  f=>f.current.temperature_2m=null,
  f=>f.daily.temperature_2m_max[0]=-20,
  f=>f.daily.time[1]='2026-12-29',
  f=>f.current_units.temperature_2m='°F'
 ]){
  const f=fixture();change(f);assert.throws(()=>normalizeForecast(f,config,clock));
 }
 const f=fixture();f.daily.precipitation_probability_max[1]=null;
 assert.equal(normalizeForecast(f,config,clock).daily[1].precipitationProbability,null);
});
test('cache avoids repeated requests, expired data not returned on network failure, retries bounded',async()=>{
 let now=clock,calls=0,fail=false;
 const service=createWeatherService({now:()=>now,fetchImpl:async(url,options)=>{
  calls++;assert.equal(url.host,'api.open-meteo.com');assert.equal(options.redirect,'error');assert.ok(options.signal instanceof AbortSignal);
  if(fail)throw Error('network blocked');
  return {ok:true,json:async()=>fixture()};
 }});
 const a=await service(CA,{});assert.equal(a.available,true);
 const b=await service(CA,{});assert.equal(b.available,true);assert.equal(calls,1);
 now=new Date(clock.valueOf()+FRESH_MS+1);fail=true;
 const c=await service(CA,{});assert.equal(c.available,false);assert.equal(c.current,undefined);assert.equal(calls,2);
 await service(CA,{});assert.equal(calls,2);
 now=new Date(now.valueOf()+61000);await service(CA,{});assert.equal(calls,3);
});
test('concurrent callers share a single upstream request and credentials never enter response',async()=>{
 const coords={HOSTEL_LATITUDE:'43.65',HOSTEL_LONGITUDE:'-79.3833',OPEN_METEO_API_KEY:'private-key'};
 let calls=0;
 const load=createWeatherService({now:()=>clock,fetchImpl:async()=>{calls++;return {ok:true,json:async()=>fixture()}}});
 const [a,b]=await Promise.all([load({...CA,demo:false},coords),load({...CA,demo:false},coords)]);
 assert.equal(calls,1);assert.equal(a.available,true);assert.deepEqual(a,b);assert.ok(!JSON.stringify(a).includes('private-key'));
});
