import React,{useEffect,useState,useRef} from 'react';
import {CalendarDays,Compass,Clock,MapPin,Bus,Wallet,CloudSun,ExternalLink,ArrowRight,Sparkles,Info,RefreshCw} from 'lucide-react';
import {useAuth} from '../context/AuthContext';
import {useRegion} from '../context/RegionContext';
import {apiFetch} from '../services/api';
import {INTERESTS,buildDayPlan,validPlannerDate} from '../utils/dayPlanner.mjs';
import './DayPlanner.css';

const SOURCE_LABELS={guide:'Welcome guide',facilities:'Facilities & activities',transit:'Transport directory',weather:'Weather'};
const dateText=(date,locale)=>new Intl.DateTimeFormat(locale||'en-CA',{weekday:'long',month:'long',day:'numeric',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));
function timeLabel(value,locale){
 try{return new Intl.DateTimeFormat(locale||'en-CA',{hour:'numeric',minute:'2-digit',timeZone:'UTC'}).format(new Date('2000-01-01T'+value+':00Z'));}catch{return value;}
}
export function DayPlanner({onNavigate}={}){
 const {currentUser}=useAuth();
 const {settings,money}=useRegion();
 // Re-key by property and account, even if an app shell is reused after signing out.
 const userScope=JSON.stringify([currentUser?._id||currentUser?.id||'',settings?.hostelName,settings?.district,settings?.propertyType]);
 return <DayPlannerContent key={userScope} settings={settings} money={money} onNavigate={onNavigate}/>;
}
function DayPlannerContent({settings,money,onNavigate}){
 const [date,setDate]=useState(settings?.localDate||''),[interests,setInterests]=useState(['essentials','explore','relax']);
 const [budgetMode,setBudgetMode]=useState('cost-conscious'),[budgetAmount,setBudgetAmount]=useState('');
 const [plan,setPlan]=useState(null),[failed,setFailed]=useState([]),[loading,setLoading]=useState(false),[error,setError]=useState('');
 const mounted=useRef(true);
 const run=useRef(0);
 useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;run.current++;};},[]);
 function clear(){setPlan(null);setFailed([]);setError('');}
 function changeDate(value){setDate(value);clear();}
 function changeInterest(id){setInterests(prev=>prev.includes(id)?prev.filter(x=>x!==id):[...prev,id]);clear();}
 async function generate(e){
  e?.preventDefault();if(loading)return;
  setError('');setPlan(null);setFailed([]);
  if(!validPlannerDate(date)||settings?.localDate&&date<settings.localDate){setError('Choose today or a future date.');return;}
  const id=++run.current;setLoading(true);
  const sources=[['guide','/welcome-guide'],['transit','/transit'],['weather','/weather']];
  if(settings?.features?.facilities)sources.push(['facilities','/facilities?date='+encodeURIComponent(date)]);
  try{
   const results=await Promise.allSettled(sources.map(([,url])=>apiFetch(url)));
   if(!mounted.current||id!==run.current)return;
   const data=Object.fromEntries(results.flatMap((r,i)=>r.status==='fulfilled'?[[sources[i][0],r.value]]:[]));
   setFailed(results.flatMap((r,i)=>r.status==='rejected'?[SOURCE_LABELS[sources[i][0]]]:[]));
   const suggested=buildDayPlan({date,interests,budgetMode,budgetAmount,currency:settings?.currency,timezone:settings?.timezone,...data});
   setPlan(suggested);
  }catch(e){if(mounted.current&&id===run.current)setError(e.message||'Could not create suggestions.');}
  finally{if(mounted.current&&id===run.current)setLoading(false);}
 }
 return <div className="day-planner">
  <header className="planner-hero"><div><p className="planner-kicker"><Compass size={16}/> YOUR LOCAL COMPANION</p><h2>Make a day of it.</h2><p>Pick what you enjoy and what you want to spend. Build a flexible day from your property’s published guide, activities and transport information.</p></div><div className="planner-hero-photo" role="img" aria-label="Illustrative neighbourhood scene"><span>Representative imagery</span></div></header>
  <section className="glass-card planner-preferences" aria-label="Plan preferences"><div><h3>What sounds good?</h3><p>Set your preferences. These are not saved or shared with anyone.</p></div>
   <form onSubmit={generate}>
    <fieldset disabled={loading} className="planner-interest-field"><legend>Interests</legend><p>Choose as many as you like. Clear all to see any available options.</p><div className="planner-interests">{INTERESTS.map(([id,label])=><label key={id} className={interests.includes(id)?'selected':''}><input type="checkbox" checked={interests.includes(id)} onChange={()=>changeInterest(id)}/>{label}</label>)}</div></fieldset>
    <div className="planner-form-row"><label>Planning date<input type="date" className="input-field" min={settings?.localDate} max="9999-12-31" value={date} required disabled={loading} onChange={e=>changeDate(e.target.value)}/></label><label>Budget preference<select className="input-field" value={budgetMode} disabled={loading} onChange={e=>{setBudgetMode(e.target.value);clear();}}><option value="cost-conscious">Cost-conscious · prioritize on-site options</option><option value="flexible">Flexible · explore available options</option></select></label><label>Personal budget ({settings?.currency||'local currency'}, optional)<input className="input-field" type="number" min="0" max="1000000" step="0.01" placeholder="No amount set" value={budgetAmount} disabled={loading} onChange={e=>{setBudgetAmount(e.target.value);clear();}}/></label></div>
    <p className="planner-muted"><Wallet size={17}/> Rates and fares are not available in the property guide. Budget is your own spending target, not a quote or an affordability guarantee.</p>
    {error&&<p className="planner-error" role="alert">{error}</p>}
    <button type="submit" className="btn btn-primary planner-generate" disabled={loading||!date}>{loading?<RefreshCw size={19}/>:<Sparkles size={19}/>} {loading?'Checking published information…':'Build my day'}</button>
   </form>
  </section>
  {loading&&<p role="status" className="planner-feedback">Looking up the property’s available information…</p>}
  {failed.length>0&&<div className="planner-notice" role="status"><Info size={20}/><div><strong>Some information couldn’t be loaded</strong><p>{failed.join(', ')}. Suggestions below use only the available sources.</p></div></div>}
  {plan&&<section className="planner-results" aria-label="Your suggested day" aria-live="polite">
   <header className="planner-result-heading"><div><p className="planner-kicker">YOUR FLEXIBLE DAY</p><h3>{dateText(plan.date,settings?.locale)}</h3><p>{settings?.district||'Property local area'} · {plan.timezone}</p></div><span className="planner-outline-badge"><CalendarDays size={16}/> Suggested, not booked</span></header>
   <div className="glass-card planner-weather"><CloudSun size={32}/><div><h4>Weather outlook</h4>{plan.forecast?<><p>{[plan.forecast.high!==null&&'High '+plan.forecast.high+'°C',plan.forecast.low!==null&&'Low '+plan.forecast.low+'°C',plan.forecast.rain!==null&&'Up to '+plan.forecast.rain+'% precipitation probability'].filter(Boolean).join(' · ')||'Forecast details unavailable'}.{plan.forecast.location?' '+plan.forecast.location+(plan.forecast.approximate?' (approximate city location)':'')+'.':''}</p><p>{plan.wet?'Wet weather is possible; consider covered alternatives and check conditions before heading out.':'Check the latest conditions before heading out.'}</p>{settings?.previewOnly?<small>Illustrative forecast, not current conditions.</small>:<small>Modeled forecast, <a href="https://open-meteo.com/" target="_blank" rel="noreferrer noopener">Open-Meteo</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer noopener">CC BY 4.0</a>.</small>}</>:<p>No fresh forecast for this date. Check current local weather before leaving.</p>}</div></div>
   <div className="glass-card planner-budget"><Wallet size={27}/><div><h4>Budget plan</h4><p>{plan.budgetAmount!==null?'Your target: '+money(plan.budgetAmount)+'. ':''}{plan.conscious?'On-site options are prioritized where possible, but they are not necessarily free.':'Prices may vary.'} No confirmed costs are available. Ask reception or the operator about charges before choosing.</p></div></div>
   <section className="planner-section"><header><h4>Scheduled activities</h4><p>Exact published times, in property local time. Availability and possible travel time are not verified.</p></header>
   {!plan.scheduled.length?<div className="glass-card planner-empty"><Clock size={20}/><p>No matching published activity starts are available for this day. Choose another date or explore flexible options.</p></div>:<div className="planner-timeline">{plan.scheduled.map(row=><article className="glass-card planner-timeline-item" key={row.id}><div className="planner-time"><Clock size={17}/><strong>{timeLabel(row.start,settings?.locale)}</strong><span>– {timeLabel(row.end,settings?.locale)}</span></div><div><p className="planner-source">{row.source}</p><h5>{row.title}</h5><p className="planner-location"><MapPin size={15}/>{row.location||'Confirm location with staff'}</p>{row.detail&&<p>{row.detail}</p>}<span className="planner-outline-badge">Cost and capacity availability: confirm</span>{row.example&&<span className="planner-demo">Illustrative listing</span>}{row.outdoor&&plan.wet&&<p className="planner-caution">Weather may affect this activity; check with staff.</p>}</div></article>)}</div>}
   </section>
   <section className="planner-section"><header><h4>Flexible things to do</h4><p>These are options to explore, not time slots or a confirmed route.</p></header>
   {!plan.flexible.length?<div className="glass-card planner-empty"><Compass size={20}/><p>No matching flexible options were found in the published property guide.</p></div>:<div className="planner-option-grid">{plan.flexible.map(row=><article key={row.id} className="glass-card planner-option"><p className="planner-source">{row.source}</p><h5>{row.title}</h5>{row.location&&<p className="planner-location"><MapPin size={16}/>{row.location}</p>}<p><Clock size={16}/>{row.hours?'Published hours: '+row.hours+' (confirm for this day)':'Hours not published; confirm before visiting.'}</p>{row.detail&&<p>{row.detail}</p>}<p className="planner-muted">Cost unknown · Confirm access</p>{row.example&&<span className="planner-demo">Illustrative listing</span>}{row.url&&<a className="btn btn-secondary" href={row.url} rel="noopener noreferrer" target="_blank">Open published site <ExternalLink size={15}/></a>}</article>)}</div>}
   </section>
   <section className="planner-section"><header><h4>Getting around</h4><p>Use the official operator's planner for routes, travel time, accessibility and fares. No journey or connection is assumed.</p></header>
   {plan.operators.length?<div className="planner-option-grid">{plan.operators.map(t=><a className="glass-card planner-operator" href={t.url} key={t.id} target="_blank" rel="noopener noreferrer"><Bus size={21}/><div><strong>{t.provider}</strong><p>{[t.mode,t.district].filter(Boolean).join(' · ')}{t.example?' · Illustrative listing':''}</p></div><ExternalLink size={16}/></a>)}</div>:<p className="planner-muted">No operator links are available in the configured transport directory.</p>}
   </section>
   {!plan.hasSuggestions&&<div className="planner-notice"><Info size={22}/><div><strong>Want more recommendations?</strong><p>Choose other interests or ask the property team to add verified local information. We do not invent activities or prices.</p></div></div>}
   {onNavigate&&<div className="planner-actions"><button className="btn btn-secondary" onClick={()=>onNavigate('guide')}>Welcome guide <ArrowRight size={16}/></button><button className="btn btn-secondary" onClick={()=>onNavigate('requests')}>Get help from staff <ArrowRight size={16}/></button></div>}
  </section>}
 </div>;
}
