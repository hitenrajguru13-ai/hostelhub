import React,{useCallback,useEffect,useState} from 'react';
import {Sun,Moon,CloudSun,CloudMoon,Cloud,CloudFog,CloudDrizzle,CloudRain,CloudSnow,CloudLightning,Wind,Droplets,MapPin,RefreshCw,CalendarDays} from 'lucide-react';
import {apiFetch} from '../services/api';
import {useRegion} from '../context/RegionContext';
import './WeatherCard.css';

function condition(code,isDay=true){
 if(code===0)return [isDay?Sun:Moon,'Clear skies'];
 if(code===1||code===2)return [isDay?CloudSun:CloudMoon,code===1?'Mostly clear':'Partly cloudy'];
 if(code===3)return [Cloud,'Overcast'];
 if(code===45||code===48)return [CloudFog,'Fog'];
 if([51,53,55,56,57].includes(code))return [CloudDrizzle,code>=56?'Freezing drizzle':'Drizzle'];
 if([61,63,65,66,67,80,81,82].includes(code))return [CloudRain,code===66||code===67?'Freezing rain':code>=80?'Rain showers':'Rain'];
 if([71,73,75,77,85,86].includes(code))return [CloudSnow,'Snow'];
 if([95,96,99].includes(code))return [CloudLightning,'Thunderstorms'];
 return [Cloud,'Condition unavailable'];
}
const deg=n=>Number.isFinite(n)?Math.round(n)+'°':'—';
function dateLabel(date,format={weekday:'short',month:'short',day:'numeric'}){
 if(!date)return '—';
 return new Intl.DateTimeFormat(undefined,{...format,timeZone:'UTC'}).format(new Date(date.slice(0,10)+'T00:00:00Z'));
}
function localModelTime(value){
 const dt=Date.parse(value+'Z');
 return Number.isFinite(dt)?new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'UTC'}).format(new Date(dt)):'—';
}
export function WeatherCard(){
 const {settings}=useRegion();
 const [data,setData]=useState(null),[loading,setLoading]=useState(true),[tick,setTick]=useState(0);
 const refresh=useCallback(()=>setTick(x=>x+1),[]);
 useEffect(()=>{
   let cancelled=false,timer;setLoading(true);
   apiFetch('/weather').then(value=>{
    if(cancelled)return;
    setData(value);
    const expires=value.available?Date.parse(value.validUntil):0;
    timer=setTimeout(refresh,Math.max(1000,expires>Date.now()?expires-Date.now():60000));
   }).catch(()=>{
    if(cancelled)return;
    setData({available:false,message:'Live weather is temporarily unavailable.'});
    timer=setTimeout(refresh,60000);
   }).finally(()=>{if(!cancelled)setLoading(false)});
   return ()=>{cancelled=true;clearTimeout(timer)};
 },[tick,refresh]);
 const preview=settings?.previewOnly===true;
 const valid=data?.available&&Date.parse(data.validUntil)>Date.now();
 const [Icon,desc]=condition(data?.current?.weatherCode,data?.current?.isDay!==false);
 const label=data?.location?.label||settings?.district||'Property area';
 return <section className="glass-card weather-card" aria-label="Local weather forecast">
   <header className="weather-title"><div><p className="weather-kicker"><MapPin size={14}/>{label}{data?.location?.approximate?' · approximate city location':''}</p><h3>{preview?'Illustrative weather':'Local weather'}</h3></div><button className="btn btn-secondary weather-refresh" onClick={refresh} disabled={loading} aria-label="Refresh weather" title="Refresh weather"><RefreshCw size={17}/></button></header>
   {preview&&<p className="weather-source" role="note">Fictional sample, not a current forecast. Use the real connected app for current weather.</p>}
   {!valid?<div className="weather-empty" role="status"><Cloud size={32}/><div><strong>{loading?'Getting the latest forecast…':'Forecast unavailable'}</strong><p>{loading?'Looking up weather for the configured property.':data?.message||'No up-to-date readings are available.'}</p></div></div>:<>
     <div className="weather-hero">
      <Icon size={52} strokeWidth={1.6} className="weather-hero-icon"/>
      <div className="weather-main"><strong>{deg(data.current.temperature)}<small>C</small></strong><span>{desc}</span></div>
      <div className="weather-metrics"><span>Feels like {deg(data.current.feelsLike)}</span><span><Wind size={15}/>{Number.isFinite(data.current.windKmh)?Math.round(data.current.windKmh)+' km/h':'Wind unavailable'}</span></div>
     </div>
     <div className="weather-days" aria-label="Three day forecast">
       {data.daily.map((day,i)=>{const [DayIcon,dayDesc]=condition(day.weatherCode);return <div key={day.date} className="weather-day"><strong>{i===0?'Today':dateLabel(day.date,{weekday:'short'})}</strong><small>{dateLabel(day.date,{month:'short',day:'numeric'})}</small><DayIcon size={26} aria-label={dayDesc}/><span>{deg(day.high)} <span className="weather-low">{deg(day.low)}</span></span><small title="Maximum daily precipitation probability"><Droplets size={14}/>{Number.isFinite(day.precipitationProbability)?Math.round(day.precipitationProbability)+'%':'—'}</small></div>})}
     </div>
     <p className="weather-time"><CalendarDays size={14}/> {preview?'Sample time':'Modeled conditions'}: {localModelTime(data.current.time)} · property local time ({data.location.timezone})</p>
     {!preview&&<p className="weather-source">Weather model data by <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>). Values rounded for display. Forecasts are not emergency alerts.</p>}
   </>}
 </section>;
}
