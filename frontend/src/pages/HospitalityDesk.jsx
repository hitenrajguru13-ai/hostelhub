import React,{useCallback,useEffect,useMemo,useState} from 'react';
import {BedDouble,Plus,DoorOpen,DoorClosed,CheckCircle2,Wrench,Search,History,Users} from 'lucide-react';
import {apiFetch} from '../services/api';
import {useAuth} from '../context/AuthContext';
import './HospitalityDesk.css';

const states={ready:'Ready',occupied:'Occupied',dirty:'Needs cleaning',maintenance:'Out of service'};
const actions={ready:[['marked-dirty','Mark dirty'],['maintenance','Out of service']],occupied:[['check-out','Check out']],dirty:[['cleaned','Mark clean'],['maintenance','Out of service']],maintenance:[['reopened','Return for cleaning']]};
const eventNames={'created':'Room added','check-in':'Checked in','check-out':'Checked out','cleaned':'Marked clean','marked-dirty':'Cleaning requested','maintenance':'Out of service','reopened':'Returned for cleaning'};
const roomBlank={code:'',label:'',capacity:'2'};
const formatDate=(d,timezone)=>{if(!d)return '—';return new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short',timeZone:timezone||'UTC'}).format(new Date(d));};
const post=(url,body,method='POST')=>apiFetch(url,{method,body:JSON.stringify(body)});

export function HospitalityDesk(){
 const {activeRole}=useAuth();
 const admin=activeRole==='admin';
 const [data,setData]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [filter,setFilter]=useState('all'),[search,setSearch]=useState(''),[form,setForm]=useState(null),[saving,setSaving]=useState(false),[formError,setFormError]=useState('');
 const load=useCallback(async()=>{if(!admin)return false;setLoading(true);setError('');try{setData(await apiFetch('/hospitality/rooms'));return true;}catch(e){setError(e.message);return false;}finally{setLoading(false);}},[admin]);
 useEffect(()=>{load();},[load]);
 const rooms=data?.rooms||[];
 const visible=useMemo(()=>rooms.filter(r=>(filter==='all'||r.state===filter)&&[r.code,r.label,r.currentStay?.guestName].join(' ').toLowerCase().includes(search.trim().toLowerCase())),[rooms,filter,search]);
 const metrics=Object.keys(states).map(key=>({key,label:states[key],count:rooms.filter(room=>room.state===key).length}));
 function newRoom(){setForm({kind:'room',values:{...roomBlank}});setFormError('');setNotice('');}
 function openCheckin(row){setForm({kind:'checkin',row,values:{guestName:'',partySize:'1',expectedDeparture:data.localDate}});setFormError('');setNotice('');}
 const update=(key,val)=>setForm(prev=>({...prev,values:{...prev.values,[key]:val}}));
 async function submit(e){
  e.preventDefault();if(saving)return;setSaving(true);setFormError('');setNotice('');
  try{
   if(form.kind==='room')await post('/hospitality/rooms',{...form.values,capacity:Number(form.values.capacity)});
   else await post('/hospitality/rooms/'+form.row._id+'/check-in',{...form.values,partySize:Number(form.values.partySize)});
   const success=form.kind==='room'?'Room added.':'Guest checked in.';
   setForm(null);setNotice(await load()?success:success+' The list could not refresh.');
  }catch(e){setFormError(e.message);}finally{setSaving(false);}
 }
 async function change(row,action){
  if(saving)return;
  const message=action==='check-out'?'Check out '+row.code+'? Guest name is cleared and the room will need cleaning.':actions[row.state].find(([key])=>key===action)?.[1]+' '+row.code+'?';
  if(!window.confirm(message))return;setSaving(true);setNotice('');setError('');
  try{await post('/hospitality/rooms/'+row._id+'/state',{action},'PATCH');setNotice(await load()?'Room updated.':'Room updated, but the list could not refresh.');}catch(e){setError(e.message);}finally{setSaving(false);}
 }
 if(!admin)return <section className="glass-card desk-panel"><h2>Front desk</h2><p>This workspace is for authorized administrators.</p></section>;
 return <div className="desk-page">
  <header className="desk-heading"><div className="page-heading"><p>PROPERTY OPERATIONS</p><h2>Front desk & housekeeping</h2><p>Manage short stays, today's check-ins and room readiness.</p></div><button className="btn btn-primary" disabled={saving} onClick={newRoom}><Plus size={18}/> Add short-stay room</button></header>
  <section className="desk-note"><BedDouble size={20}/><div><strong>Current room availability</strong><p>Use dedicated short-stay rooms only; do not duplicate rooms in long-term resident allocation. Availability reflects current occupancy, not future reservations.</p>{data?.localDate&&<p>Property date: {data.localDate} · {data.timezone}</p>}</div></section>
  {error&&<p className="desk-error" role="alert">{error} <button className="btn btn-secondary" onClick={load}>Retry</button></p>}
  {notice&&<p className="desk-success" role="status">{notice}</p>}
  {form&&<section className="glass-card desk-panel"><header><h3>{form.kind==='room'?'New short-stay room':'Check in to '+form.row.code}</h3><p>{form.kind==='room'?'Choose a physical room dedicated to front desk stays.':'Record only the minimum guest details needed to operate the room.'}</p></header><form onSubmit={submit} className="desk-form">
   {form.kind==='room'?<div className="desk-form-grid"><label>Room code<input className="input-field" required maxLength={30} value={form.values.code} placeholder="e.g. G-104" onChange={e=>update('code',e.target.value)}/></label><label>Room label (optional)<input className="input-field" maxLength={80} value={form.values.label} placeholder="e.g. Twin room" onChange={e=>update('label',e.target.value)}/></label><label>Capacity<input className="input-field" required type="number" min="1" max="20" step="1" value={form.values.capacity} onChange={e=>update('capacity',e.target.value)}/></label></div>:<div className="desk-form-grid"><label>Guest name<input className="input-field" required maxLength={120} value={form.values.guestName} onChange={e=>update('guestName',e.target.value)}/></label><label>Party size<input className="input-field" required type="number" min="1" max={form.row.capacity} step="1" value={form.values.partySize} onChange={e=>update('partySize',e.target.value)}/></label><label>Expected departure date<input className="input-field" required type="date" min={data.localDate} value={form.values.expectedDeparture} onChange={e=>update('expectedDeparture',e.target.value)}/></label></div>}
   {formError&&<p className="desk-error" role="alert">{formError}</p>}<div className="desk-actions"><button className="btn btn-primary" disabled={saving}>{saving?'Saving…':form.kind==='room'?'Create room':'Confirm check-in'}</button><button type="button" className="btn btn-secondary" disabled={saving} onClick={()=>setForm(null)}>Cancel</button></div>
  </form></section>}
  <section className="desk-metrics" aria-label="Current room counts">{metrics.map(m=><button key={m.key} className={'glass-card desk-metric '+(filter===m.key?'desk-selected':'')} aria-pressed={filter===m.key} onClick={()=>setFilter(f=>f===m.key?'all':m.key)}><span className={'desk-dot '+m.key}/><span>{m.label}</span><strong>{loading?'—':m.count}</strong></button>)}</section>
  <section className="desk-inventory"><div className="desk-toolbar"><h3>Room inventory <span>{visible.length}</span></h3><div className="desk-actions"><label className="desk-search"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search rooms" aria-label="Search rooms"/></label><select className="input-field" aria-label="Filter by room status" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All states</option>{Object.entries(states).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></div></div>
   {loading?<p role="status">Loading front desk rooms…</p>:!visible.length?<section className="glass-card desk-empty"><BedDouble size={32}/><h3>{rooms.length?'No rooms match':'No short-stay rooms yet'}</h3><p>{rooms.length?'Try a different filter.':'Add a room to start managing stays.'}</p></section>:<div className="desk-room-grid">{visible.map(row=><article key={row._id} className="glass-card desk-room"><div className="desk-room-top"><span className="desk-room-icon"><BedDouble size={22}/></span><span className={'desk-badge '+row.state}><span className={'desk-dot '+row.state}/>{states[row.state]}</span></div><div><h3>{row.code}</h3><p>{row.label||'Short-stay room'}</p></div><p className="desk-capacity"><Users size={16}/> Up to {row.capacity} {row.capacity===1?'guest':'guests'}</p>
    {row.currentStay?<dl className="desk-stay"><dt>Current guest</dt><dd>{row.currentStay.guestName}</dd><dt>Guests</dt><dd>{row.currentStay.partySize}</dd><dt>Expected departure</dt><dd>{row.currentStay.expectedDeparture}{row.currentStay.expectedDeparture<data.localDate?' · Past expected date':''}</dd><dt>Checked in</dt><dd>{formatDate(row.currentStay.checkedInAt,data.timezone)}</dd></dl>:<p className="desk-room-description">{row.state==='ready'?'Clean and available for a new check-in.':row.state==='dirty'?'Clean the room before another check-in.':'Room cannot be assigned until reopened and cleaned.'}</p>}
    <div className="desk-actions">{row.state==='ready'&&<button className="btn btn-primary" disabled={saving} onClick={()=>openCheckin(row)}><DoorOpen size={16}/> Check in</button>}{(actions[row.state]||[]).map(([key,label])=><button key={key} className={'btn '+(['check-out','cleaned'].includes(key)?'btn-primary':'btn-secondary')} disabled={saving} onClick={()=>change(row,key)}>{key==='check-out'?<DoorClosed size={16}/>:key==='cleaned'?<CheckCircle2 size={16}/>:key==='maintenance'?<Wrench size={16}/>:null}{label}</button>)}</div>
    {!!row.events?.length&&<details className="desk-history"><summary><History size={15}/> Recent room actions</summary><ul>{row.events.map((event,i)=><li key={i}><strong>{eventNames[event.action]||event.action}</strong><span>{formatDate(event.at,data.timezone)}</span></li>)}</ul></details>}
   </article>)}</div>}
  </section>
 </div>;
}
