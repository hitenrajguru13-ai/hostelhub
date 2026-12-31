import React,{useCallback,useEffect,useMemo,useState} from 'react';
import {CalendarDays,Clock,MapPin,Plus,Edit3,Archive,Waves,Dumbbell,Volleyball,Users,Building2,ChevronLeft,ChevronRight} from 'lucide-react';
import {apiFetch} from '../services/api';
import {useAuth} from '../context/AuthContext';
import {useRegion} from '../context/RegionContext';
import './Facilities.css';

const TYPES=['Swimming pool','Gym','Sports court','Club room','Study space','Lounge','Other'];
const STATUSES=['Open','Temporarily closed','Maintenance'];
const icons={'Swimming pool':Waves,Gym:Dumbbell,'Sports court':Volleyball,'Club room':Users};
const scenes={'Swimming pool':'pool',Gym:'gym','Sports court':'court','Club room':'club','Study space':'club',Lounge:'club'};
const FacilityPhoto=({type,small=false})=><div className={'facility-photo'+(small?' facility-photo-small':'')} aria-hidden="true"><span className={'facility-scene facility-scene-'+(scenes[type]||'welcome')}/></div>;
const blankFacility={name:'',type:'Swimming pool',status:'Open',location:'',opensAt:'',closesAt:'',notes:''};
const blankSession={title:'',facilityId:'',date:'',startTime:'10:00',endTime:'12:00',capacity:'',notes:''};
const formatter=(date,locale)=>new Intl.DateTimeFormat(locale||'en-CA',{weekday:'long',month:'long',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));
const stepDate=(date,step)=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+step);const value=d.toISOString().slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(value)&&value.slice(0,4)!=='0000'?value:date;};
const time=(v,locale)=>new Intl.DateTimeFormat(locale||'en-CA',{hour:'numeric',minute:'2-digit',timeZone:'UTC'}).format(new Date('2000-01-01T'+v+':00Z'));
const mutate=(path,method,body)=>apiFetch(path,{method,...(body?{body:JSON.stringify(body)}:{})});

export function Facilities(){
 const {activeRole}=useAuth();const {settings}=useRegion();
 const admin=activeRole==='admin';
 const [date,setDate]=useState(''),[data,setData]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [form,setForm]=useState(null),[formKind,setFormKind]=useState('facility'),[editing,setEditing]=useState(null),[formError,setFormError]=useState(''),[saving,setSaving]=useState(false);
 const [facilityFilter,setFacilityFilter]=useState('all');
 const refresh=useCallback((selected='')=>apiFetch('/facilities'+(selected?'?date='+encodeURIComponent(selected):'')),[]);
 useEffect(()=>{
   let cancelled=false;setLoading(true);setError('');
   refresh(date).then(result=>{if(!cancelled){setData(result);setError('');}}).catch(e=>{if(!cancelled)setError(e.message||'Unable to load facilities.');}).finally(()=>{if(!cancelled)setLoading(false);});
   return ()=>{cancelled=true;};
 },[date,refresh]);
 const facilities=data?.facilities||[];
 const sessions=data?.sessions||[];
 const day=date||data?.date||data?.today||settings?.localDate||'';
 const locale=data?.locale||settings?.locale||'en-CA';
 const selected=useMemo(()=>new Map(facilities.map(f=>[String(f._id),f])),[facilities]);
 const visible=data?.date===day?sessions.filter(s=>facilityFilter==='all'||s.facilityId===facilityFilter):[];
 const dateReady=Boolean(day);
 function open(kind,row){
   setNotice('');setFormError('');setEditing(row?._id||null);setFormKind(kind);
   const base=kind==='facility'?blankFacility:{...blankSession,facilityId:facilities.find(f=>f.status==='Open')?._id||'',date:day};
   setForm(row?Object.fromEntries(Object.keys(base).map(k=>[k,row[k]??''])):{...base});
 }
 async function reload(selectedDay=date){
   const result=await refresh(selectedDay);setData(result);setError('');return result;
 }
 async function save(e){
   e.preventDefault();if(saving)return;setSaving(true);setFormError('');setNotice('');
   try{
     const payload=formKind==='session'?{...form,capacity:form.capacity===''?null:Number(form.capacity)}:form;
     const base=formKind==='session'?'/facilities/activities':'/facilities';
     await mutate(base+(editing?'/'+editing:''),editing?'PUT':'POST',payload);
     setForm(null);setEditing(null);
     const newDay=formKind==='session'?payload.date:day;
     if(formKind==='session'&&facilityFilter!=='all'&&payload.facilityId!==facilityFilter)setFacilityFilter('all');
     if(newDay!==day){setDate(newDay);setNotice('Activity saved. Showing its scheduled date.');}
     else{try{await reload(date);setNotice(formKind==='session'?'Activity saved.':'Facility saved.');}catch{setNotice('Saved, but refresh failed. Please retry.');}}
   }catch(e){setFormError(e.message||'Changes were not saved.');}
   finally{setSaving(false);}
 }
 async function archive(kind,row){
   if(saving)return;
   const question=kind==='facility'?'Archive '+row.name+' and hide its activities from the timetable? Records will be retained.':'Remove '+row.title+' from the timetable? Records will be retained.';
   if(!window.confirm(question))return;
   setSaving(true);setError('');setNotice('');
   try{
     await mutate('/facilities'+(kind==='session'?'/activities':'')+'/'+row._id+'/archive','PATCH');
     if(kind==='facility'&&facilityFilter===row._id)setFacilityFilter('all');
     try{await reload(date);setNotice(kind==='facility'?'Facility archived.':'Activity archived.');}catch{setNotice('Archived, but refresh failed. Please retry.');}
   }catch(e){setError(e.message||'Could not archive the record.');}finally{setSaving(false);}
 }
 const update=(key,value)=>setForm(current=>({...current,[key]:value}));
 const field=(key,label,{required=false,type='text',max,min,maxLength,placeholder}={})=><label>{label}<input type={type} className="input-field" value={form[key]} onChange={e=>update(key,e.target.value)} required={required} max={max} min={min} maxLength={maxLength} placeholder={placeholder}/></label>;
 return <div className="facility-page">
  <header className="facility-header page-heading"><div><p>MAKE THE MOST OF YOUR STAY</p><h2>Find something to do.</h2><p>Explore the property’s facilities and activities, at your own pace.</p><div className="facility-jump-links"><a href="#property-facilities">Explore amenities</a><a href="#daily-timetable">See the daily timetable</a></div></div>{admin&&<div className="facility-actions"><button type="button" className="btn btn-secondary" onClick={()=>open('facility')} disabled={loading||saving}><Plus size={17}/> Add facility</button><button type="button" className="btn btn-primary" disabled={loading||saving||!dateReady||!facilities.some(f=>f.status==='Open')} onClick={()=>open('session')}><CalendarDays size={17}/> Schedule activity</button></div>}</header>
  {notice&&<p className="facility-notice" role="status">{notice}</p>}
  {error&&<p role="alert" className="facility-error">{error} <button type="button" className="btn btn-secondary" disabled={saving} onClick={()=>reload(date).catch(e=>setError(e.message))}>Retry</button></p>}
  {form&&admin&&<section className="glass-card facility-form">
    <div><h3>{editing?'Edit':'New'} {formKind==='session'?'activity':'facility'}</h3><p>{formKind==='session'?'Schedule an activity at an open facility. Capacity is informational; this is not a booking.':'Configure an amenity, its location and daily opening hours.'}</p></div>
    <form onSubmit={save}>
    {formKind==='facility'?<div className="facility-form-grid">
      {field('name','Facility name',{required:true,maxLength:100})}
      <label>Facility type<select className="input-field" value={form.type} onChange={e=>update('type',e.target.value)}>{TYPES.map(t=><option key={t}>{t}</option>)}</select></label>
      {field('location','Location',{required:true,maxLength:140,placeholder:'e.g. Ground floor'})}
      <label>Status<select className="input-field" value={form.status} onChange={e=>update('status',e.target.value)}>{STATUSES.map(s=><option key={s}>{s}</option>)}</select></label>
      {field('opensAt','Daily opening time (optional)',{type:'time'})}{field('closesAt','Daily closing time (optional)',{type:'time'})}
    </div>:<div className="facility-form-grid">
      {field('title','Activity name',{required:true,maxLength:120})}
      <label>Facility<select required className="input-field" value={form.facilityId} onChange={e=>update('facilityId',e.target.value)}><option value="">Select facility</option>{facilities.map(f=><option key={f._id} value={f._id} disabled={f.status!=='Open'}>{f.name}{f.status!=='Open'?' ('+f.status+')':''}</option>)}</select></label>
      {field('date','Activity date',{required:true,type:'date'})}{field('startTime','Start time',{required:true,type:'time'})}{field('endTime','End time',{required:true,type:'time'})}{field('capacity','Capacity (optional)',{type:'number',min:1,max:10000})}
    </div>}
    <label>{formKind==='session'?'Activity notes':'Access notes'}<textarea className="input-field" rows={3} maxLength={500} value={form.notes} onChange={e=>update('notes',e.target.value)} /></label>
    {formError&&<p role="alert" className="facility-error">{formError}</p>}<div className="facility-actions"><button className="btn btn-primary" type="submit" disabled={saving}>{saving?'Saving…':'Save'}</button><button className="btn btn-secondary" type="button" disabled={saving} onClick={()=>setForm(null)}>Cancel</button></div>
    </form>
  </section>}
  <section className="facility-section" id="property-facilities" aria-labelledby="property-facilities-title"><div className="facility-section-title"><div><p className="facility-overline">EXPLORE THE PROPERTY</p><h3 id="property-facilities-title">Property facilities</h3></div><p>{facilities.length} listed</p></div>
   <p className="facility-photo-note">Illustrative photography for inspiration, not verified images of actual facilities.</p>
   {loading&&!data?<p role="status">Loading facilities…</p>:!facilities.length?<div className="glass-card facility-empty"><Building2 size={32}/><h4>No facilities configured</h4><p>{admin?'Add pools, fitness studios, courts or shared spaces.':'The property administrator has not added any facilities yet.'}</p></div>:<div className="facility-grid">{facilities.map(f=>{const Icon=icons[f.type]||Building2;return <article key={f._id} className="facility-card">
     <FacilityPhoto type={f.type}/>
     <div className="facility-card-body"><div className="facility-card-top"><p className="facility-type"><Icon size={15}/>{f.type}</p><span className={f.status==='Open'?'badge badge-mess':'badge badge-pending'}>{f.status}</span></div>
       <h4>{f.name}</h4>{f.isExample&&<span className="badge badge-student">Illustrative facility</span>}
       <dl><div><dt><MapPin size={15}/> Location</dt><dd>{f.location}</dd></div><div><dt><Clock size={15}/> Daily hours</dt><dd>{f.opensAt&&f.closesAt?time(f.opensAt,locale)+' – '+time(f.closesAt,locale):'Confirm with reception'}</dd></div></dl>
       {f.notes&&<p className="facility-card-notes">{f.notes}</p>}
       {admin&&<div className="facility-actions"><button type="button" className="btn btn-secondary" disabled={saving} onClick={()=>open('facility',f)}><Edit3 size={15}/> Edit</button><button type="button" className="btn btn-secondary" disabled={saving} onClick={()=>archive('facility',f)}><Archive size={15}/> Archive</button></div>}
     </div></article>;})}</div>}
  </section>
  <section className="facility-section" id="daily-timetable" aria-labelledby="daily-timetable-title"><div className="facility-section-title"><div><p className="facility-overline">PLAN YOUR DAY</p><h3 id="daily-timetable-title">Daily timetable</h3></div><p>{data?.timezone||settings?.timezone||'Local property time'}</p></div>
   <p className="facility-photo-note">Activity imagery is illustrative.</p>
   <div className="glass-card facility-timetable">
    <div className="facility-datebar">
     <div><p className="facility-overline">{day===data?.today?'TODAY':'SELECTED DAY'}</p><h3>{dateReady?formatter(day,locale):'Loading timetable…'}</h3></div>
     <div className="facility-date-controls"><button type="button" className="btn btn-secondary" aria-label="Previous day" disabled={!dateReady||loading||saving} onClick={()=>setDate(stepDate(day,-1))}><ChevronLeft size={18}/></button><input aria-label="Timetable date" type="date" className="input-field" value={day} max="9999-12-31" min="0001-01-01" disabled={saving||loading} onChange={e=>{if(e.target.value)setDate(e.target.value);}}/><button type="button" className="btn btn-secondary" aria-label="Next day" disabled={!dateReady||loading||saving} onClick={()=>setDate(stepDate(day,1))}><ChevronRight size={18}/></button><button type="button" className="btn btn-secondary" disabled={!data?.today||day===data?.today||saving} onClick={()=>setDate(data.today)}>Today</button></div>
    </div>
    <div className="facility-timetable-filter"><label>Filter by facility<select className="input-field" value={facilityFilter} onChange={e=>setFacilityFilter(e.target.value)}><option value="all">All facilities</option>{facilities.map(f=><option key={f._id} value={f._id}>{f.name}</option>)}</select></label><p>{loading?'Loading…':visible.length+' scheduled '+(visible.length===1?'activity':'activities')}</p></div>
    {loading?<p className="facility-empty" role="status">Loading timetable…</p>:error&&!data?<p className="facility-empty">Timetable unavailable.</p>:!visible.length?<div className="facility-empty"><CalendarDays size={31}/><h4>No activities scheduled for this day</h4><p>{admin?'Use Schedule activity to add a session.':'Choose another date or check with the front desk.'}</p></div>:<div className="facility-timeline">{visible.map(s=>{
      const f=selected.get(s.facilityId);const unavailable=f?.status!=='Open'||(f.opensAt&&f.closesAt&&(s.startTime<f.opensAt||s.endTime>f.closesAt));
      return <article key={s._id} className="facility-session">
       <div className="facility-session-photo"><FacilityPhoto type={f?.type} small/><div className="facility-time"><Clock size={16}/><strong>{time(s.startTime,locale)}</strong><span>– {time(s.endTime,locale)}</span></div></div>
       <div className="facility-session-detail"><h4>{s.title}</h4><p><MapPin size={15}/>{f?.name} · {f?.location}</p>{s.capacity!==null&&<p><Users size={15}/> Session capacity: {s.capacity} (not live availability)</p>}{s.notes&&<p>{s.notes}</p>}{s.isExample&&<span className="badge badge-student">Illustrative session</span>}{unavailable&&<span className="badge badge-pending">Check with reception before attending</span>}</div>
       {admin&&<div className="facility-actions facility-session-controls"><button type="button" className="btn btn-secondary" disabled={saving} onClick={()=>open('session',s)}><Edit3 size={15}/> Edit</button><button type="button" className="btn btn-secondary" disabled={saving} onClick={()=>archive('session',s)}><Archive size={15}/> Archive</button></div>}
      </article>;
      })}</div>}
   </div>
  </section>

 </div>;
}
