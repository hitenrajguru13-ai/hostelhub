import React,{useState,useEffect,useMemo,useCallback,useRef} from 'react';
import {ArrowRight,Bus,CalendarDays,CheckCircle2,ClipboardList,Compass,ExternalLink,House,Info,MapPin,MessageSquare,Plus,Search,ShoppingBasket,HeartPulse,Clock,Edit3,Archive,ChevronDown,Accessibility,ShieldCheck,ArrowLeft} from 'lucide-react';
import {apiFetch} from '../services/api';
import {useAuth} from '../context/AuthContext';
import {useRegion} from '../context/RegionContext';
import './WelcomeGuide.css';

const ACCESS_CATEGORY='Accessibility & inclusion';
const CATEGORIES=['Getting settled','Everyday essentials','Health & support','Explore & connect',ACCESS_CATEGORY];
const ACCESS_TOPICS=['Step-free access','Lifts and circulation','Rooms and bathrooms','Mobility and transport','Sensory and quiet spaces','Visual and hearing support','Communication and assistance','Other comfort information'];
const ACCESS_STATES={available:'Available as described',limited:'Limited or conditional',unavailable:'Not available as described',unknown:'Not confirmed'};
const entryStatus=entry=>!entry.isExample&&entry.accessCheckedOn&&entry.accessSource&&Object.hasOwn(ACCESS_STATES,entry.accessStatus)?entry.accessStatus:'unknown';
const icons={'Getting settled':House,'Everyday essentials':ShoppingBasket,'Health & support':HeartPulse,'Explore & connect':Compass,[ACCESS_CATEGORY]:Accessibility};
const blank={title:'',category:CATEGORIES[0],summary:'',location:'',hours:'',url:'',accessTopic:'',accessStatus:'unknown',accessSource:'',accessCheckedOn:''};
const accessQuestions=['Step-free routes, ramps and lifts','Room or bathroom layout and access','Communication or visual/hearing support','Quieter spaces and practical assistance'];
function AccessInformation({entry}){
 const status=entryStatus(entry);
 return <div className="guide-access-details">
   <div className={'guide-access-status guide-access-status-'+status}><Accessibility size={16}/><strong>{ACCESS_STATES[status]}</strong></div>
   {entry.accessTopic&&<p className="guide-access-topic">{entry.accessTopic}</p>}
   {entry.isExample?<p className="guide-access-warning">Illustrative question checklist only. No accessibility feature has been confirmed for this example.</p>:entry.accessCheckedOn&&entry.accessSource?<div className="guide-access-review"><ShieldCheck size={17}/><div><strong>Property-reported review</strong><p>Reviewed {entry.accessCheckedOn} · {entry.accessSource}</p><p>Confirm current conditions with staff. This is not an independent accessibility certification.</p></div></div>:<p className="guide-access-warning">No dated property review is available. Confirm details with staff.</p>}
 </div>;
}
function AccessIntroduction({navigate,admin}){
 return <section className="guide-access-intro guide-panel"><div className="guide-access-intro-icon"><Accessibility size={26}/></div><div><h3>Check before you arrive</h3><p>Property-reported information, not a guarantee. Confirm your needs with staff before travel.</p><p className="guide-access-privacy">No medical or disability details needed.</p></div><details className="guide-access-checklist"><summary>Practical questions to ask <ChevronDown size={17}/></summary><ul>{accessQuestions.map(q=><li key={q}>{q}</li>)}</ul>{admin&&<p>Publish actual details, limitations, review source and date. Mark unknown information as not confirmed.</p>}</details>{typeof navigate==='function'&&<button className="btn btn-primary" type="button" onClick={()=>navigate('requests')}>Contact the property team <ArrowRight size={16}/></button>}</section>;
}

const CHECKLIST=[
 ['arrival','Confirm check-in and accommodation'],
 ['access','Understand access, Wi-Fi and property rules'],
 ['journey','Plan a route to campus, work or the city centre'],
 ['essentials','Find groceries, laundry and local support']
];
function loadChecklist(key){
 if(!key)return [];
 try{const stored=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(stored)?stored.filter(id=>CHECKLIST.some(([value])=>value===id)):[];}catch{return [];}
}
function ArrivalChecklist({storageKey}){
 const [checked,setChecked]=useState(()=>loadChecklist(storageKey));
 const [storageError,setStorageError]=useState(false);
 const toggle=id=>{
  const next=checked.includes(id)?checked.filter(x=>x!==id):[...checked,id];
  setChecked(next);
  if(storageKey)try{localStorage.setItem(storageKey,JSON.stringify(next));}catch{setStorageError(true);}
 };
 return <details className="guide-checklist guide-panel"><summary className="guide-section-head"><span className="guide-check-heading"><span className="guide-small-icon"><ClipboardList size={19}/></span><span><strong>Your first-day checklist</strong><small>Four simple steps to get settled.</small></span></span><span className="guide-summary-right"><span className="guide-progress-label">{checked.length} of {CHECKLIST.length}</span><ChevronDown size={19} aria-hidden="true"/></span></summary><div className="guide-checklist-body">
   <progress className="guide-progress" max={CHECKLIST.length} value={checked.length} aria-label="First-day checklist progress"/>
   <div className="guide-check-items">{CHECKLIST.map(([id,label])=><label key={id} className={checked.includes(id)?'guide-check-complete':''}><input type="checkbox" checked={checked.includes(id)} onChange={()=>toggle(id)}/><span>{label}</span></label>)}</div>
   <p className="guide-small-note">{storageError||!storageKey?'Progress is saved for this session only.':'Progress is stored on this device.'}</p>
 </div></details>;
}
function safeExternal(url){
 try{const parsed=new URL(url);return parsed.protocol==='https:'&&!parsed.username&&!parsed.password&&!!parsed.hostname;}catch{return false;}
}
export function WelcomeGuide({onNavigate,setActiveTab,accessibilityOnly=false}={}){
 const {activeRole,currentUser}=useAuth(),{settings}=useRegion(),admin=activeRole==='admin';
 const navigate=onNavigate||setActiveTab;
 const [data,setData]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [query,setQuery]=useState(''),[category,setCategory]=useState(accessibilityOnly?ACCESS_CATEGORY:'All categories'),[topicFilter,setTopicFilter]=useState('all'),[statusFilter,setStatusFilter]=useState('all'),[form,setForm]=useState(null),[editing,setEditing]=useState(null),[saving,setSaving]=useState(false),[formError,setFormError]=useState(''),[archiving,setArchiving]=useState(null);
 const formRef=useRef(null);
 const refresh=useCallback(async()=>{
  setLoading(true);setError('');
  try{setData(await apiFetch('/welcome-guide'+(accessibilityOnly?'?category='+encodeURIComponent(ACCESS_CATEGORY):'')));return true;}
  catch(err){setData(null);setError(err.message||'The guide could not be loaded.');return false;}
  finally{setLoading(false);}
 },[accessibilityOnly]);
 useEffect(()=>{refresh();},[refresh]);
 const entries=data?.entries||[];
 const accessFilter=accessibilityOnly||category===ACCESS_CATEGORY;
 const rows=useMemo(()=>entries.filter(r=>(category==='All categories'||r.category===category)&&(!accessFilter||((topicFilter==='all'||r.accessTopic===topicFilter)&&(statusFilter==='all'||entryStatus(r)===statusFilter)))&&[r.title,r.category,r.summary,r.location,r.hours,r.accessTopic,r.category===ACCESS_CATEGORY?ACCESS_STATES[entryStatus(r)]:'',r.accessSource].join(' ').toLowerCase().includes(query.toLowerCase().trim())),[entries,query,category,accessFilter,topicFilter,statusFilter]);
 const groups=CATEGORIES.map(cat=>({category:cat,rows:rows.filter(r=>r.category===cat)})).filter(g=>g.rows.length);
 const storageKey=currentUser?._id&&settings?'hostelhub-first-day-v1:'+settings.propertyType+':'+settings.hostelName+':'+settings.district+':'+currentUser._id:null;
 function showForm(row){
  setNotice('');setFormError('');setEditing(row?._id||null);setForm(row?Object.fromEntries(Object.keys(blank).map(key=>[key,row[key]??blank[key]])):{...blank,category:accessFilter?ACCESS_CATEGORY:blank.category});
 }
 const formOpen=!!form;
 useEffect(()=>{if(formOpen)formRef.current?.focus();},[formOpen,editing]); // focus when opening or selecting another entry, not while typing
 function change(key,value){setForm(previous=>({...previous,[key]:value,...(key==='category'&&value===ACCESS_CATEGORY&&!previous.accessStatus?{accessStatus:'unknown'}:{})}));}
 function chooseAccess(){setQuery('');setCategory(ACCESS_CATEGORY);setTopicFilter('all');setStatusFilter('all');if(typeof navigate==='function')navigate('accessibility');}
 function clearFilters(){setQuery('');setCategory(accessibilityOnly?ACCESS_CATEGORY:'All categories');setTopicFilter('all');setStatusFilter('all');}
 async function save(event){
  event.preventDefault();if(saving)return;setSaving(true);setNotice('');setFormError('');
  try{await apiFetch(editing?'/welcome-guide/'+editing:'/welcome-guide',{method:editing?'PUT':'POST',body:JSON.stringify(form)});setForm(null);setEditing(null);const ok=await refresh();setNotice(ok?'Guide entry saved.':'Entry saved, but the directory could not refresh.');}
  catch(err){setFormError(err.message||'Guide entry was not saved.');}finally{setSaving(false);}
 }
 async function archive(row){
  if(archiving||!window.confirm('Remove “'+row.title+'” from the guest guide?'))return;
  setArchiving(row._id);setNotice('');setError('');
  try{await apiFetch('/welcome-guide/'+row._id+'/archive',{method:'PATCH'});const ok=await refresh();setNotice(ok?'Guide entry removed.':'Entry removed, but the directory could not refresh.');}
  catch(err){setError(err.message||'Entry was not removed.');}finally{setArchiving(null);}
 }
 const field=(key,label,placeholder='',required=false,maxLength=100,type='text')=><label>{label}<input className="input-field" type={type} value={form[key]} onChange={e=>change(key,e.target.value)} required={required} maxLength={maxLength} placeholder={placeholder}/></label>;
 const shortcuts=[{id:'transit',title:'Get around',subtitle:'Public transit',Icon:Bus,scene:'transit'},...(settings?.features?.facilities?[{id:'facilities',title:'Make plans',subtitle:'Facilities & activities',Icon:CalendarDays,scene:'pool'}]:[]),{id:'requests',title:'Ask staff',subtitle:'Non-urgent help',Icon:MessageSquare,scene:'social'}];
 return <div className="guide-page">
  {accessibilityOnly?<header className="guide-welcome guide-access-hero"><div className="guide-welcome-copy"><p className="guide-kicker"><MapPin size={15}/>{data?.district||settings?.district||'Local area'} · YOUR STAY</p><h2>Accessibility guide</h2><p>Find reported access details and limitations for your stay at {data?.property||settings?.hostelName||'your property'}.</p>{typeof navigate==='function'&&<button type="button" className="guide-access-back" onClick={()=>navigate('guide')}><ArrowLeft size={16}/> Back to welcome guide</button>}</div><div className="guide-access-hero-icon" aria-hidden="true"><Accessibility size={70} strokeWidth={1.7}/></div></header>:<header className="guide-welcome">
   <div className="guide-welcome-copy"><p className="guide-kicker"><MapPin size={15}/>{data?.district||settings?.district||'Local area'}</p><h2>Make yourself<br/>at home.</h2><p>New to {data?.property||settings?.hostelName||'the property'}? Discover essentials, find your way and make the most of your stay.</p></div><div className="guide-hero-scene"><span className="guide-scene guide-scene-city" aria-hidden="true"/><small>Illustrative scene</small></div>
  </header>}
  <label className="guide-search"><Search size={19}/><input aria-label={accessibilityOnly?"Search accessibility guide":"Search welcome guide"} placeholder={accessibilityOnly?"Search entrances, lifts, rooms…":"Find groceries, Wi-Fi, campus…"} value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button className="guide-clear" type="button" onClick={()=>setQuery('')}>Clear</button>}</label>
  {accessibilityOnly&&<AccessIntroduction navigate={navigate} admin={admin}/>}
  {!accessibilityOnly&&<div className={query.trim()?'guide-discover-area guide-discover-hidden':'guide-discover-area'}>
  {typeof navigate==='function'&&<section aria-label="Quick actions"><div className="guide-discover-heading"><h3>Discover your stay</h3><p>Illustrative imagery, not property photos</p></div><div className="guide-shortcuts" style={{'--guide-shortcut-count':shortcuts.length}}>{shortcuts.map(({id,title,subtitle,Icon,scene})=><button className="guide-shortcut guide-panel" type="button" key={id} onClick={()=>navigate(id)}><span className={"guide-shortcut-photo guide-scene guide-scene-"+scene} aria-hidden="true"><span><Icon size={16}/></span></span><span className="guide-shortcut-copy"><strong>{title}</strong><small>{subtitle}</small></span><ArrowRight size={17} aria-hidden="true"/></button>)}</div></section>}
  <button type="button" className="guide-access-entry guide-panel" onClick={chooseAccess}><span className="guide-access-entry-icon"><Accessibility size={25}/></span><span><strong>Accessibility &amp; inclusion</strong><small>Check published access and comfort information before you arrive.</small></span><ArrowRight size={19}/></button>
  <ArrivalChecklist key={storageKey||'session'} storageKey={storageKey}/>
  </div>}
  {notice&&<p className="guide-notice" role="status"><CheckCircle2 size={17}/>{notice}</p>}
  {error&&<div className="guide-error" role="alert">{error} <button type="button" className="btn btn-secondary" onClick={refresh}>Retry</button></div>}
  <section className="guide-library">
   <div className="guide-toolbar"><div><p className="guide-kicker">{accessibilityOnly?"PROPERTY-REPORTED INFORMATION":"LOCAL KNOWLEDGE"}</p><h3>{accessibilityOnly?"Accessibility information":"Welcome guide"}</h3><p>{accessibilityOnly?"Review status, scope, dates and source; confirm directly with staff.":"Information curated by the property team."}</p></div>{admin&&<button className="btn btn-primary" type="button" onClick={()=>showForm()} disabled={loading||saving||!!archiving}><Plus size={17}/> Add entry</button>}</div>
   {form&&admin&&<section className="guide-panel guide-form" aria-label={editing?'Edit guide entry':'New guide entry'}><h3 tabIndex={-1} ref={formRef}>{editing?'Edit guide entry':'New guide entry'}</h3><p>Use verified local facts and public HTTPS links. Do not include passwords, access codes, personal resident details or private credentials.</p>
    <form onSubmit={save}><div className="guide-form-grid">{field('title','Title','e.g. Local pharmacy',true)}<label>Category<select value={form.category} className="input-field" onChange={e=>change('category',e.target.value)}>{(accessibilityOnly?[ACCESS_CATEGORY]:CATEGORIES).map(cat=><option key={cat}>{cat}</option>)}</select></label>{field('location',form.category===ACCESS_CATEGORY?'Area or route (required)':'Location (optional)',form.category===ACCESS_CATEGORY?'Specific entrance, room or public area':'Public address or property area',form.category===ACCESS_CATEGORY,160)}{field('hours','Hours (optional)','Verified opening times',false,120)}</div><label>Information<textarea className="input-field" rows={4} maxLength={900} required value={form.summary} onChange={e=>change('summary',e.target.value)} placeholder={form.category===ACCESS_CATEGORY?"Describe the actual feature, practical route, known measurements or limits.":"What should a guest know before visiting?"}/></label>{form.category===ACCESS_CATEGORY&&<fieldset className="guide-access-admin-fields"><legend>Access status and last review</legend><p>Report only specific information the property team has checked. Include limitations; no statements of certification or personal medical details.</p><div className="guide-form-grid"><label>Access topic<select className="input-field" value={form.accessTopic} onChange={e=>change('accessTopic',e.target.value)} required><option value="">Select topic</option>{ACCESS_TOPICS.map(topic=><option key={topic}>{topic}</option>)}</select></label><label>Property-reported status<select className="input-field" value={form.accessStatus||'unknown'} onChange={e=>change('accessStatus',e.target.value)} required>{Object.entries(ACCESS_STATES).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>{field('accessSource','Public review source or method','e.g. Property team walkthrough',true,160)}<label>Last reviewed date<input type="date" className="input-field" value={form.accessCheckedOn} onChange={e=>change('accessCheckedOn',e.target.value)} max={settings?.localDate||undefined} required/></label></div><p>If something is unknown, choose “Not confirmed” and state what was reviewed. Never invent a measurement or review.</p></fieldset>}{field('url','Public website (optional)','https://…',false,500,'url')}
    {formError&&<p className="guide-error" role="alert">{formError}</p>}<div className="guide-actions"><button className="btn btn-primary" disabled={saving}>{saving?'Saving…':'Save entry'}</button><button className="btn btn-secondary" type="button" onClick={()=>setForm(null)} disabled={saving}>Cancel</button></div></form>
   </section>}
   <div className="guide-filter">{!accessibilityOnly&&<div className="guide-category-filters" aria-label="Filter guide by category">{['All categories',...CATEGORIES].map(cat=>{const Icon=icons[cat];return <button key={cat} type="button" className={category===cat?'guide-filter-chip active':'guide-filter-chip'} aria-pressed={category===cat} onClick={()=>{setCategory(cat);setTopicFilter('all');setStatusFilter('all');}}>{Icon&&<Icon size={16}/>}<span>{cat==='All categories'?'All':cat}</span></button>;})}</div>}{accessFilter&&<div className="guide-access-filters"><label>Access topic<select className="input-field" value={topicFilter} onChange={e=>setTopicFilter(e.target.value)}><option value="all">All topics</option>{ACCESS_TOPICS.map(topic=><option key={topic}>{topic}</option>)}</select></label><label>Availability<select className="input-field" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="all">All reported statuses</option>{Object.entries(ACCESS_STATES).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label></div>}</div>
   {loading?<div className="guide-panel guide-empty" role="status">Loading {accessibilityOnly?"accessibility information":"welcome guide"}…</div>:error&&!data?<div className="guide-panel guide-empty"><p>Information is temporarily unavailable.{accessibilityOnly?" Contact the property team directly before relying on any accessibility details.":""}</p></div>:rows.length===0?<div className="guide-panel guide-empty">{accessFilter?<Accessibility size={30}/>:<Compass size={30}/>}<h3>{accessFilter?(entries.some(r=>r.category===ACCESS_CATEGORY)?"No matching accessibility entries":"Accessibility information has not been published"):(entries.length?'No matching entries':'Local information has not been configured')}</h3><p>{accessFilter?(entries.some(r=>r.category===ACCESS_CATEGORY)?"Try another topic, status or search term.":"No accessibility feature can be assumed. Contact the property team to confirm your needs."):(entries.length?'Try another category or search term.':admin?'Add a welcome entry to help guests settle in.':'Ask the property team for local information.')}</p>{(entries.length>0||query||topicFilter!=='all'||statusFilter!=='all')&&<button className="btn btn-secondary" onClick={clearFilters}>Clear filters</button>}</div>:<>
    <p className="guide-results" role="status">{rows.length} {rows.length===1?'entry':'entries'}{data?.truncated?' · directory displays the first 250 entries':''}</p>
    {groups.map(g=>{const GroupIcon=icons[g.category];return <section className="guide-category" key={g.category}><h4><GroupIcon size={19}/>{g.category}</h4><div className="guide-card-grid">{g.rows.map(r=><article className="guide-panel guide-entry" key={r._id}><div className="guide-entry-head"><h5>{r.title}</h5>{r.isExample&&<span className="guide-demo-tag">Example</span>}</div><p>{r.summary}</p>{r.category===ACCESS_CATEGORY&&<AccessInformation entry={r}/>}{r.location&&<div className="guide-detail"><MapPin size={16}/><span>{r.location}</span></div>}{r.hours&&<div className="guide-detail"><Clock size={16}/><span>{r.hours}</span></div>}{safeExternal(r.url)&&<a href={r.url} target="_blank" rel="noopener noreferrer" className="guide-link">Visit website <ExternalLink size={15}/></a>}{admin&&<div className="guide-actions"><button className="btn btn-secondary" type="button" disabled={saving||!!archiving} onClick={()=>showForm(r)}><Edit3 size={15}/> Edit</button><button className="btn btn-secondary" type="button" disabled={saving||!!archiving} onClick={()=>archive(r)}><Archive size={15}/>{archiving===r._id?'Removing…':'Remove'}</button></div>}</article>)}</div></section>;})}
   </>}
  </section>
  <aside className="guide-safety"><Info size={19}/><p><strong>Need urgent help?</strong> In an emergency, contact local emergency services directly. Property service requests are not an emergency response channel. Check current hours and availability with each listed service.</p></aside>
 </div>;
}

export function AccessibilityGuide(props){return <WelcomeGuide {...props} accessibilityOnly={true}/>;}
