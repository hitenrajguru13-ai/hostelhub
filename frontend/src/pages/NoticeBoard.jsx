import React,{useState,useEffect,useRef,useCallback} from 'react';
import {Megaphone,BellRing,Info,CalendarDays,Plus,Edit3,Archive,RefreshCw} from 'lucide-react';
import {apiFetch} from '../services/api';
import {useAuth} from '../context/AuthContext';
import {useRegion} from '../context/RegionContext';
import './NoticeBoard.css';

const base={title:'',message:'',importance:'info',publishedDate:'',expiresDate:''};
const formatDate=(date,locale)=>new Intl.DateTimeFormat(locale||'en-CA',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));
const mutate=(path,method,body)=>apiFetch(path,{method,...(body?{body:JSON.stringify(body)}:{})});

export function NoticeBoard(){
 const {activeRole,currentUser}=useAuth(),{settings}=useRegion();
 const key=JSON.stringify([currentUser?._id||currentUser?.id||'',settings?.hostelName,settings?.district,activeRole]);
 return <NoticeBoardContent key={key} admin={activeRole==='admin'} settings={settings}/>;
}
function NoticeBoardContent({admin,settings}){
 const [data,setData]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState(''),[filter,setFilter]=useState('current');
 const [form,setForm]=useState(null),[editing,setEditing]=useState(null),[saving,setSaving]=useState(false),[formError,setFormError]=useState('');
 const mounted=useRef(true),request=useRef(0),heading=useRef(null);
 const refresh=useCallback(async()=>{
  const id=++request.current;
  setLoading(true);setError('');
  try{const result=await apiFetch('/notices');if(!mounted.current||id!==request.current)return false;setData(result);return true;}
  catch(e){if(mounted.current&&id===request.current){setData(null);setError(e.message||'Could not load property notices.');}return false;}
  finally{if(mounted.current&&id===request.current)setLoading(false);}
 },[]);
 useEffect(()=>{
  mounted.current=true;refresh();
  const timer=setInterval(refresh,60000); // update expiry on an open page across local midnight
  return ()=>{mounted.current=false;request.current++;clearInterval(timer);};
 },[refresh]);
 const formOpen=!!form;
 useEffect(()=>{if(formOpen)heading.current?.focus();},[formOpen,editing]);
 const today=data?.today||settings?.localDate||'';
 const rows=(Array.isArray(data?.notices)?data.notices:[]).filter(r=>r.status===filter||admin&&filter==='all');
 const visible=[...rows].sort((a,b)=>Number(b.importance==='important')-Number(a.importance==='important')||String(b.publishedDate).localeCompare(String(a.publishedDate)));
 const update=(key,value)=>setForm(old=>({...old,[key]:value}));
 function open(row){
  setNotice('');setFormError('');setEditing(row?._id||null);
  setForm(row?Object.fromEntries(Object.keys(base).map(k=>[k,row[k]??base[k]])):{...base,publishedDate:today});
 }
 async function save(e){
  e.preventDefault();if(saving)return;
  setSaving(true);setFormError('');setNotice('');
  try{
   const row=await mutate(editing?'/notices/'+editing:'/notices',editing?'PUT':'POST',form);
   if(!mounted.current)return;
   setForm(null);setEditing(null);
   setFilter(row.status==='current'?'current':row.status==='scheduled'?'scheduled':'expired');
   const ok=await refresh();if(mounted.current)setNotice(ok?'Notice saved.':'Notice saved; refresh the property board.');
  }catch(e){if(mounted.current)setFormError(e.message||'Notice could not be saved.');}
  finally{if(mounted.current)setSaving(false);}
 }
 async function archive(row){
  if(saving||!window.confirm('Archive “'+row.title+'” and remove it from the property board?'))return;
  setSaving(true);setNotice('');setError('');
  try{await mutate('/notices/'+row._id+'/archive','PATCH');if(!mounted.current)return;const ok=await refresh();if(mounted.current)setNotice(ok?'Notice archived.':'Notice archived; refresh the property board.');}
  catch(e){if(mounted.current)setError(e.message||'Could not archive notice.');}
  finally{if(mounted.current)setSaving(false);}
 }
 return <div className="notice-board">
  <header className="notice-hero"><div className="notice-hero-copy"><p><Megaphone size={17}/> KEEPING YOU IN THE LOOP</p><h2>Property notices.</h2><p>See published updates from your property team, from shared-space reminders to maintenance arrangements.</p></div><div className="notice-hero-symbol" aria-hidden="true"><BellRing size={54} strokeWidth={1.4}/></div></header>
  <div className="notice-safety"><Info size={20}/><div><strong>Property information only</strong><p>This board is not an emergency alert channel. It does not send alerts or messages. Contact local emergency services directly in an emergency, or use reception for non-urgent assistance.</p></div></div>
  <div className="notice-toolbar"><div><h3>{admin?'Manage notices':'Current announcements'}</h3><p>{today?formatDate(today,settings?.locale)+' · ':''}{data?.timezone||settings?.timezone||'Property local time'}</p></div><div className="notice-actions"><button type="button" className="btn btn-secondary" disabled={loading||saving} onClick={refresh}><RefreshCw size={16}/> Refresh</button>{admin&&<button type="button" className="btn btn-primary" disabled={loading||saving||!today} onClick={()=>open()}><Plus size={17}/> New notice</button>}</div></div>
  {notice&&<p className="notice-success" role="status">{notice}</p>}
  {error&&<p className="notice-error" role="alert">{error}</p>}
  {form&&admin&&<section className="glass-card notice-form"><div><h4 ref={heading} tabIndex={-1}>{editing?'Edit notice':'Create a property notice'}</h4><p>All guests can see a current notice. Keep wording property-wide: no names, room assignments, private contact details, access codes or sensitive information.</p></div>
   <form onSubmit={save}>
    <label>Title<input type="text" className="input-field" required maxLength={100} value={form.title} onChange={e=>update('title',e.target.value)} placeholder="e.g. Shared kitchen maintenance"/></label>
    <label>Notice message<textarea className="input-field" required rows={4} maxLength={1200} value={form.message} onChange={e=>update('message',e.target.value)} placeholder="Explain the confirmed update and what guests should do."/></label>
    <div className="notice-fields"><label>Importance<select className="input-field" value={form.importance} onChange={e=>update('importance',e.target.value)}><option value="info">Information</option><option value="important">Important (not an emergency alert)</option></select></label><label>Publish on<input type="date" className="input-field" required min="0001-01-01" max="9999-12-31" value={form.publishedDate} onChange={e=>update('publishedDate',e.target.value)}/></label><label>Visible through (optional)<input type="date" className="input-field" min={form.publishedDate||'0001-01-01'} max="9999-12-31" value={form.expiresDate} onChange={e=>update('expiresDate',e.target.value)}/></label></div>
    <p>A dated notice becomes visible on its publication date. It expires after the selected day in property local time. Leave expiry blank to keep it published until you archive it.</p>
    {formError&&<p role="alert" className="notice-error">{formError}</p>}
    <div className="notice-actions"><button type="submit" className="btn btn-primary" disabled={saving}>{saving?'Saving…':'Save notice'}</button><button type="button" className="btn btn-secondary" disabled={saving} onClick={()=>setForm(null)}>Cancel</button></div>
   </form>
  </section>}
  {admin&&<div className="notice-filters" role="group" aria-label="Filter property notices">{[['current','Current'],['scheduled','Scheduled'],['expired','Expired'],['all','All active records']].map(([id,label])=><button type="button" key={id} aria-pressed={filter===id} className={'notice-chip'+(filter===id?' selected':'')} onClick={()=>setFilter(id)}>{label}</button>)}</div>}
  {data?.truncated&&<p className="notice-safety"><Info size={17}/> Only the 250 most recent matching records are shown. {admin?'Archive outdated notices to manage the board.':''}</p>}
  {loading&&!data?<p role="status" className="notice-muted">Loading property notices…</p>:!data?<div className="glass-card notice-empty"><Megaphone size={29}/><h4>Notice board unavailable</h4><p>Refresh or try again later.</p></div>:!visible.length?<div className="glass-card notice-empty"><Megaphone size={32}/><h4>{admin&&filter==='scheduled'?'No scheduled notices':admin&&filter==='expired'?'No expired notices':'No current announcements'}</h4><p>{admin?'Create a notice when there is a confirmed property update.':'Check back for published updates from your property team.'}</p></div>:<div className="notice-list">{visible.map(row=>{
   const important=row.importance==='important',Icon=important?BellRing:Info;
   return <article key={row._id} className={'glass-card notice-card'+(important?' important':'')}><div className="notice-card-icon"><Icon size={24}/></div><div className="notice-card-copy"><div className="notice-badges"><span className={'notice-level'+(important?' important':'')}>{important?'Important':'Information'}</span>{admin&&row.status!=='current'&&<span className="badge badge-pending">{row.status==='scheduled'?'Scheduled':'Expired'}</span>}{row.isExample&&<span className="badge badge-student">Illustrative notice</span>}</div><h4>{row.title}</h4><p className="notice-message">{row.message}</p><div className="notice-dates"><span><CalendarDays size={15}/> {row.status==='scheduled'?'Publishes':'Published'} {formatDate(row.publishedDate,settings?.locale)}</span>{row.expiresDate&&<span>Visible through {formatDate(row.expiresDate,settings?.locale)}</span>}</div>{admin&&<div className="notice-actions"><button type="button" className="btn btn-secondary" disabled={saving} onClick={()=>open(row)}><Edit3 size={15}/> Edit</button><button type="button" className="btn btn-secondary" disabled={saving} onClick={()=>archive(row)}><Archive size={15}/> Archive</button></div>}</div></article>;
  })}</div>}
 </div>;
}
