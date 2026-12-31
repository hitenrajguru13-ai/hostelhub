import React,{useEffect,useMemo,useState} from 'react';
import {ArrowRight,BookOpen,CalendarDays,CheckCircle2,Clock,Compass,ExternalLink,Info,MapPin,MessageSquare,RefreshCw,Sparkles,Bus,Home,ShoppingBasket,HeartPulse,Footprints} from 'lucide-react';
import {useAuth} from '../context/AuthContext';
import {useRegion} from '../context/RegionContext';
import {apiFetch} from '../services/api';
import {GOALS,WINDOWS,arrivalStateKey,loadArrivalState,saveArrivalState,toggleArrivalTask,resetArrivalProgress,normalizeArrivalState,buildArrivalPlan,arrivalProgress} from '../utils/first48';
import './First48Hours.css';

const taskIcons={arrival:Home,access:BookOpen,reception:MessageSquare,essentials:ShoppingBasket,transit:Bus,support:HeartPulse,activities:CalendarDays};
const getStorage=()=>{try{return window.localStorage;}catch{return null;}};
const sourceLabels={guide:'local guide',transit:'transport directory',contact:'reception details'};
const initialSources={guide:[],transit:[],contact:null,status:{guide:'loading',transit:'loading',contact:'loading'}};

function SourceRows({task,status}){
 if(task.kind==='navigation')return null;
 if(task.resources.length===0){
  if(status==='loading')return null;
  return <p className="arrival-task-note">{status==='error'?'Published '+sourceLabels[task.kind]+' could not load.':'No matching entry published in '+sourceLabels[task.kind]+' yet.'}</p>;
 }
 return <ul className="arrival-resources" aria-label="Published sources">{task.resources.map((entry,index)=><li key={entry.title+index}><div className="arrival-resource-copy"><strong>{entry.title}</strong>{entry.isExample&&<span className="arrival-example">Illustrative sample</span>}{entry.location&&<span className="arrival-resource-meta"><MapPin size={13}/>{entry.location}</span>}{entry.hours&&<span className="arrival-resource-meta"><Clock size={13}/>Published: {entry.hours}</span>}</div>{entry.url&&<a href={entry.url} target="_blank" rel="noopener noreferrer" className="arrival-resource-link" aria-label={'Open published website: '+entry.title}><span>Website</span><ExternalLink size={14}/></a>}</li>)}</ul>;
}
function ArrivalPlanner({settings,user,storageKey,onNavigate}){
 const [state,setState]=useState(()=>loadArrivalState(getStorage(),storageKey));
 const [saved,setSaved]=useState(()=>!!(storageKey&&getStorage()));
 const [sources,setSources]=useState(initialSources);
 const [retry,setRetry]=useState(0);
 useEffect(()=>{
  const abort=new AbortController();let alive=true;
  setSources(initialSources);
  const endpoints=[['guide','/welcome-guide',r=>Array.isArray(r?.entries)?r.entries:[]],
   ['transit','/transit',r=>Array.isArray(r?.services)?r.services:[]],
   ['contact','/concierge/config',r=>r?.contact||null]];
  for(const [kind,url,select] of endpoints){
   apiFetch(url,{signal:abort.signal}).then(data=>{if(alive)setSources(previous=>({...previous,[kind]:select(data),status:{...previous.status,[kind]:'ready'}}));})
    .catch(()=>{if(alive)setSources(previous=>({...previous,status:{...previous.status,[kind]:'error'}}));});
  }
  return()=>{alive=false;abort.abort();};
 },[retry,storageKey]);
 const plan=useMemo(()=>buildArrivalPlan(settings,state,sources),[settings,state,sources]);
 const progress=arrivalProgress(plan,state.completed);
 const loading=Object.values(sources.status).includes('loading'),failed=Object.values(sources.status).includes('error');
 function update(next){
  const normalized=normalizeArrivalState(next);
  setState(normalized);
  setSaved(saveArrivalState(getStorage(),storageKey,normalized));
 }
 function reset(){if(!state.completed.length||!window.confirm('Clear your completed arrival tasks? Your selected preferences will stay the same.'))return;update(resetArrivalProgress(state));}
 const navigate=typeof onNavigate==='function'?onNavigate:null;
 const goalLabel=GOALS.find(g=>g.id===state.goal)?.label||'Get settled';
 const windowLabel=WINDOWS.find(w=>w.id===state.window)?.label||'Flexible arrival';
 return <div className="arrival-page">
  <header className="arrival-hero"><div className="arrival-hero-copy"><span className="arrival-location"><MapPin size={15}/>{settings?.district||'Local area'} · {settings?.propertyLabel||'Your stay'}</span><p className="arrival-kicker"><Sparkles size={15}/> Tailored to your stay</p><h2>Your first<br/>48 hours.</h2><p>Arriving somewhere new? Make a little time for the essentials and start exploring at your own pace.</p></div><div className="arrival-photo" aria-hidden="true"><small>Representative imagery</small></div></header>
  <section className="arrival-panel arrival-preferences" aria-labelledby="arrival-preferences-title">
   <div className="arrival-panel-heading"><span className="arrival-icon"><Compass size={22}/></span><div><h3 id="arrival-preferences-title">Make it yours</h3><p>Choose what matters to you. We'll adapt the order and suggestions.</p></div></div>
   <div className="arrival-preference-grid"><label>Stay priority<select className="input-field" value={state.goal} onChange={e=>update({...state,goal:e.target.value})}><option disabled value="">Choose a priority</option>{GOALS.map(g=><option key={g.id} value={g.id}>{g.label}</option>)}</select></label><label>Arrival window<select className="input-field" value={state.window} onChange={e=>update({...state,window:e.target.value})}>{WINDOWS.map(w=><option key={w.id} value={w.id}>{w.label}</option>)}</select></label></div>
   <p className="arrival-note"><Info size={14}/> No exact itinerary time, address or personal details needed.</p>
  </section>
  <section className="arrival-panel arrival-progress-panel" aria-label="Arrival progress">
   <div className="arrival-progress-top"><div><span className="arrival-kicker">YOUR ARRIVAL PLAN</span><h3>{progress.done===progress.total?'You’re all set!':progress.done?'You’re making progress.':'A good start, step by step.'}</h3><p>{goalLabel} · {windowLabel}</p></div><div className="arrival-progress-count" aria-live="polite"><strong>{progress.percent}%</strong><small>{progress.done} of {progress.total} completed</small></div></div>
   <progress value={progress.done} max={progress.total||1} aria-label="First 48 hours progress"/>
   <div className="arrival-progress-bottom"><p className="arrival-note">{saved?'Your selections and checkmarks are stored on this device only.':'Progress stays in this session; device storage is unavailable.'}</p><button type="button" className="arrival-quiet-btn" disabled={state.completed.length===0} onClick={reset}><RefreshCw size={14}/> Reset progress</button></div>
  </section>
  {loading&&<p className="arrival-fetch-note" role="status">Loading published guide, transport and reception information…</p>}
  {failed&&<div className="arrival-fetch-warning" role="status"><Info size={18}/><p>Some property information is unavailable. Your arrival plan still works, but check directly with the property team before relying on details.</p><button className="btn btn-secondary" type="button" onClick={()=>setRetry(n=>n+1)}>Retry</button></div>}
  <section className="arrival-timeline" aria-label="Arrival timeline">
   <div className="arrival-timeline-title"><h3>Your suggested timeline</h3><p>These are flexible steps, not bookings or actual operating times.{settings?.demo?' Demo property data may include examples.':''}</p></div>
   {plan.map((phase,index)=>{
    const phaseCompleted=phase.tasks.filter(task=>state.completed.includes(task.id)).length;
    return <section className="arrival-phase" key={phase.id}>
     <div className="arrival-phase-header"><div className="arrival-phase-step" aria-hidden="true">{String(index+1).padStart(2,'0')}</div><div><h4>{phase.title}</h4><p>{phase.subtitle}</p></div><span className="arrival-phase-count">{phaseCompleted}/{phase.tasks.length}</span></div>
     <div className="arrival-task-grid">{phase.tasks.map(task=>{const done=state.completed.includes(task.id),Icon=taskIcons[task.id]||Footprints;return <article className={'arrival-task arrival-panel'+(done?' arrival-task-done':'')} key={task.id}>
      <div className="arrival-task-header"><span className="arrival-icon arrival-task-icon"><Icon size={21}/></span><div><h5>{task.title}</h5><p>{task.detail}</p></div><label className="arrival-check"><input type="checkbox" checked={done} aria-label={'Mark '+task.title+' complete'} onChange={()=>update(toggleArrivalTask(state,task.id))}/><span aria-hidden="true">{done&&<CheckCircle2 size={22}/>}</span></label></div>
      <SourceRows task={task} status={sources.status[task.kind]}/>
      {navigate&&<button type="button" className="arrival-task-action" onClick={()=>navigate(task.tab)}>{task.action}<ArrowRight size={16}/></button>}
     </article>;})}</div>
    </section>;
   })}
  </section>
  <aside className="arrival-panel arrival-help"><div className="arrival-help-content"><span className="arrival-icon"><MessageSquare size={20}/></span><div><h3>Need help settling in?</h3><p>Staff can confirm practical property details. For an emergency, contact local emergency services directly; the help desk is non-urgent.</p></div></div>{navigate&&<div className="arrival-help-actions"><button className="btn btn-secondary" type="button" onClick={()=>navigate('requests')}>Open help desk <ArrowRight size={16}/></button><button className="btn btn-primary" type="button" onClick={()=>navigate('planner')}>Plan your next day <ArrowRight size={16}/></button></div>}</aside>
 </div>;
}
export function First48Hours({onNavigate,setActiveTab}={}){
 const {currentUser}=useAuth(),{settings}=useRegion();
 const key=arrivalStateKey(currentUser,settings);
 // A different account/property must mount fresh state, avoiding guest-to-guest progress leakage.
 return <ArrivalPlanner key={key||'temporary-arrival'} storageKey={key} settings={settings||{}} user={currentUser} onNavigate={onNavigate||setActiveTab}/>;
}
