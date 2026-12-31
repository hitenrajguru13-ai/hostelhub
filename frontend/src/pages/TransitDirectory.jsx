import React,{useEffect,useState,useMemo,useCallback} from 'react';
import {Bus,TrainFront,TramFront,Ship,MapPin,ExternalLink,Plus,Search,Edit3,Archive,Navigation} from 'lucide-react';
import {apiService} from '../services/api';
import {useAuth} from '../context/AuthContext';
import {useRegion} from '../context/RegionContext';
import './TransitDirectory.css';
const MODES=['Bus','Metro / Subway','Rail','Tram / Light rail','Ferry','Other public transit'];
const icons={Bus, 'Metro / Subway':TrainFront,Rail:TrainFront,'Tram / Light rail':TramFront,Ferry:Ship,'Other public transit':Navigation};
const empty={provider:'',district:'',mode:'Bus',plannerUrl:'',stopName:'',stopCode:'',routeNumbers:'',accessNotes:''};
export function TransitDirectory({liveTransit}){
 const {activeRole}=useAuth();const {settings}=useRegion();const admin=activeRole==='admin';
 const [data,setData]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [query,setQuery]=useState(''),[mode,setMode]=useState('All modes'),[form,setForm]=useState(null),[editing,setEditing]=useState(null),[saving,setSaving]=useState(false),[formError,setFormError]=useState('');
 const refresh=useCallback(async()=>{setLoading(true);setError('');try{setData(await apiService.getTransit());return true;}catch(e){setError(e.message||'Directory unavailable');return false;}finally{setLoading(false);}},[]);
 useEffect(()=>{refresh();},[refresh]);
 const services=data?.services||[];
 const rows=useMemo(()=>services.filter(s=>(mode==='All modes'||s.mode===mode)&&[s.provider,s.district,s.stopName,s.stopCode,s.routeNumbers,s.accessNotes].join(' ').toLowerCase().includes(query.toLowerCase().trim())),[services,query,mode]);
 function open(row){setNotice('');setFormError('');setEditing(row?._id||null);setForm(row?Object.fromEntries(Object.keys(empty).map(k=>[k,row[k]||''])):{...empty,district:data?.district==='Not configured'?'':data?.district||''});}
 async function save(e){e.preventDefault();if(saving)return;setSaving(true);setNotice('');setFormError('');try{if(editing)await apiService.updateTransit(editing,form);else await apiService.createTransit(form);setForm(null);setEditing(null);const ok=await refresh();setNotice(ok?'Service saved.':'Saved, but the directory could not refresh.');}catch(e){setFormError(e.message||'Service was not saved.');}finally{setSaving(false);}}
 async function archive(row){if(!window.confirm('Remove '+row.provider+' '+row.mode+' from the directory?'))return;setNotice('');setError('');try{await apiService.archiveTransit(row._id);await refresh();setNotice('Service removed.');}catch(e){setError(e.message);}}
 const field=(key,label,required=false,placeholder='')=><label>{label}<input className="input-field" value={form[key]} type={key==='plannerUrl'?'url':'text'} onChange={e=>setForm({...form,[key]:e.target.value})} required={required} placeholder={placeholder}/></label>;
 return <div className="transit-page">
  <header className="transit-header transit-hero">
   <div className="transit-hero-copy"><p className="transit-kicker"><MapPin size={16}/>{data?.district||settings?.district||'Local area'}</p><h2>Explore beyond your stay.</h2><p>Find your way by public transport, check your operator’s planner and see available live vehicle positions.</p></div>
   {admin&&<button className="btn btn-primary" onClick={()=>open()} disabled={loading}><Plus size={17}/> Add service</button>}
   <div className="transit-hero-image" role="img" aria-label="Illustrative city bus scene"><span>Representative imagery</span></div>
  </header>
  {liveTransit}
  <div className="transit-notice"><Navigation size={20}/><div><strong>Plan with the operator</strong><p>Routes, fares, schedules and accessibility information are available on each provider’s website. Vehicle positions are not arrival predictions. Confirm departure details with your operator.</p></div></div>
  {notice&&<div role="status" className="transit-success">{notice}</div>}
  {error&&<div role="alert" className="transit-error">{error} <button type="button" className="btn btn-secondary" onClick={refresh}>Retry</button></div>}
  {form&&admin&&<section className="glass-card transit-form"><div><h3>{editing?'Edit transport service':'New transport service'}</h3><p>Add the operator’s own public planner link and only verified stop or route details.</p></div><form onSubmit={save}>
   <div className="transit-form-grid">{field('provider','Transport operator',true,'e.g. municipal bus service')}{field('district','City / district',true)}<label>Transport type<select className="input-field" value={form.mode} onChange={e=>setForm({...form,mode:e.target.value})}>{MODES.map(m=><option key={m}>{m}</option>)}</select></label>{field('plannerUrl','Official operator URL',true,'https://…')}{field('stopName','Nearby stop or station (optional)')}{field('stopCode','Stop ID (optional)')}{field('routeNumbers','Routes (optional)','', 'e.g. 12, 34')}</div>
   <label>Access and service notes<textarea className="input-field" value={form.accessNotes} maxLength={500} rows={3} onChange={e=>setForm({...form,accessNotes:e.target.value})} placeholder="Verified information from the operator or property"/></label>
   {formError&&<p role="alert" className="transit-error">{formError}</p>}<div className="transit-actions"><button className="btn btn-primary" disabled={saving}>{saving?'Saving…':'Save service'}</button><button className="btn btn-secondary" type="button" disabled={saving} onClick={()=>setForm(null)}>Cancel</button></div>
  </form></section>}
  <section className="transit-directory"><div className="transit-toolbar"><h3>Public transit directory <span>{rows.length}</span></h3><div className="transit-filters"><label className="transit-search"><Search size={17}/><input aria-label="Search service, stop or route" placeholder="Search service, stop or route" value={query} onChange={e=>setQuery(e.target.value)}/></label><select className="input-field" aria-label="Filter by transport mode" value={mode} onChange={e=>setMode(e.target.value)}><option>All modes</option>{MODES.map(m=><option key={m}>{m}</option>)}</select></div></div>
   {loading?<p role="status">Loading public transport services…</p>:!rows.length?<div className="glass-card transit-empty"><MapPin size={30}/><h3>{services.length?'No matching services':'No services configured yet'}</h3><p>{services.length?'Try another search or transport type.':admin?'Add an official local bus, metro or rail service to get started.':'Ask your property administrator to add local public transit links.'}</p>{services.length>0&&<button className="btn btn-secondary" onClick={()=>{setMode('All modes');setQuery('');}}>Clear filters</button>}</div>:<div className="transit-grid">{rows.map(s=>{const Icon=icons[s.mode]||Navigation;return <article key={s._id} className="glass-card transit-card"><div className="transit-card-top"><div className="transit-icon"><Icon size={23}/></div><span className="badge badge-mess">{s.mode}</span></div><div><h3>{s.provider}</h3><p className="transit-location"><MapPin size={15}/>{s.district}</p></div>
    {s.isExample&&<p className="transit-example">Illustrative city directory • not a verified nearby stop</p>}
    <dl><dt>Nearest configured stop</dt><dd>{s.stopName||'Not yet configured'}{s.stopCode?' · '+s.stopCode:''}</dd><dt>Routes</dt><dd>{s.routeNumbers||'See the operator’s route information'}</dd></dl>
    {s.accessNotes&&<p className="transit-notes">{s.accessNotes}</p>}
    <a className="btn btn-primary transit-link" href={s.plannerUrl} target="_blank" rel="noopener noreferrer">Open operator website <ExternalLink size={15}/></a>
    {admin&&<div className="transit-actions"><button type="button" className="btn btn-secondary" onClick={()=>open(s)}><Edit3 size={15}/> Edit</button><button type="button" className="btn btn-secondary" onClick={()=>archive(s)}><Archive size={15}/> Remove</button></div>}
   </article>;})}</div>}
  </section>
 </div>;
}
