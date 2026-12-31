import React,{useCallback,useEffect,useState} from 'react';
import {ClipboardCheck,Scale,AlertTriangle,Plus,Filter,ChevronDown} from 'lucide-react';
import {useAuth} from '../context/AuthContext';
import {useRegion} from '../context/RegionContext';
import {apiFetch} from '../services/api';
import './FoodQuality.css';

const checkTypes=['Temperature','Storage condition','Delivery condition','Preparation hygiene','Cleaning / sanitation','Other'];
const categories=['Preparation trim','Spoilage / expired stock','Unserved surplus','Plate waste','Other'];
const destinations=['Compost / organics','Landfill / residual waste','Other / unknown'];
const outcomes=['Acceptable per local procedure','Action required'];
const formatKg=grams=>new Intl.NumberFormat(undefined,{maximumFractionDigits:3}).format(grams/1000)+' kg';
function Label({title,children}){return <label className="food-label">{title}{children}</label>;}
const choices=(items)=>items.map(s=><option key={s}>{s}</option>);
function Empty({text}){return <p className="food-empty">{text}</p>;}
export function FoodQuality(){
 const {activeRole}=useAuth(),{settings}=useRegion();
 const [report,setReport]=useState(null),[filters,setFilters]=useState({from:'',to:'',category:''});
 const [applied,setApplied]=useState({from:'',to:'',category:''});
 const [loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [form,setForm]=useState(null),[formType,setFormType]=useState(null),[saving,setSaving]=useState(false),[formError,setFormError]=useState('');
 const refresh=useCallback(async()=>{
  setLoading(true);setError('');
  try{
    const params=new URLSearchParams(Object.entries(applied).filter(([,v])=>v));
    const next=await apiFetch('/food-quality?'+params.toString());
    setReport(next);
    return next;
  }catch(e){setError(e.message);setReport(null);return null;}finally{setLoading(false);}
 },[applied]);
 useEffect(()=>{if(activeRole==='admin')refresh();},[refresh,activeRole]);
 useEffect(()=>{if(report)setFilters({...report.range,category:report.range.category||''});},[report]);
 function start(type){
  setFormType(type);setFormError('');setNotice('');
  const date=settings?.localDate||report?.range.to||'';
  setForm(type==='check'?{date,time:'',item:'',checkType:'Temperature',temperature:'',unit:'C',outcome:'',observation:'',correctiveAction:''}:{date,category:'',kg:'',destination:'',item:'',note:''});
 }
 function field(name){return {value:form[name],onChange:e=>setForm(old=>({...old,[name]:e.target.value})),className:'input-field'};}
 async function save(e){
  e.preventDefault();if(saving)return;
  setSaving(true);setFormError('');
  try{
   const check=formType==='check',body={...form};
   if(check&&form.checkType==='Temperature')body.temperature=Number(form.temperature);
   if(!check)body.kg=Number(form.kg);
   await apiFetch('/food-quality/'+(check?'checks':'waste'),{method:'POST',body:JSON.stringify(body)});
   setForm(null);setFormType(null);const next=await refresh();
   const outside=next&&(body.date<next.range.from||body.date>next.range.to||(!check&&next.range.category&&next.range.category!==body.category));
   setNotice(next?'Record saved.'+(outside?' It is outside the current filters.':''):'Record saved, but the report could not refresh.');
  }catch(e){setFormError(e.message||'Entry could not be saved.');}finally{setSaving(false);}
 }
 if(activeRole!=='admin')return <section className="glass-card settings-card"><h2>Staff access only</h2><p>Food quality and waste records are managed by administrators.</p></section>;
 const summary=report?.summary;
 const metric=(Icon,label,value,caption)=><section className="glass-card food-metric"><Icon size={22}/><p>{label}</p><strong>{value}</strong><span>{caption}</span></section>;
 const shortRange=report?.range?report.range.from+' to '+report.range.to:'';
 return <div className="food-page">
  <header className="food-head"><div className="page-heading"><p>PROPERTY OPERATIONS</p><h2>Food quality &amp; waste</h2><p>Document kitchen checks and identify measured sources of food waste.</p></div><div className="food-actions"><button className="btn btn-secondary" onClick={()=>start('check')}><Plus size={17}/> Record check</button><button className="btn btn-primary" onClick={()=>start('waste')}><Plus size={17}/> Log waste</button></div></header>
  <aside className="food-guidance"><AlertTriangle size={20}/><div><strong>Operational records, not food-safety certification.</strong><p>Use your approved local procedures and applicable food-safety requirements. Outcomes are entered by staff; this product does not automatically determine whether food is safe or compliant.</p></div></aside>
  {notice&&<p className="food-notice" role="status">{notice}</p>}
  {error&&<p className="food-error" role="alert">{error} <button className="btn btn-secondary" onClick={refresh}>Retry</button></p>}
  {form&&<section className="glass-card food-panel"><h3>{formType==='check'?'Record a quality check':'Record measured waste'}</h3><p className="food-muted">Enter observations actually taken at this property. Avoid recording personal information.</p>
   <form onSubmit={save} className="food-form">
    <div className="food-form-grid">
     <Label title="Date (property local)"><input required type="date" max={settings?.localDate} {...field('date')}/></Label>
     {formType==='check'?<>
      <Label title="Check time (property local)"><input required type="time" {...field('time')}/></Label>
      <Label title="Item or station"><input required maxLength={100} placeholder="e.g. refrigerator 2" {...field('item')}/></Label>
      <Label title="Check type"><select {...field('checkType')}>{choices(checkTypes)}</select></Label>
      {form.checkType==='Temperature'&&<><Label title="Measured temperature"><input required type="number" step="any" placeholder="Actual thermometer reading" {...field('temperature')}/></Label><Label title="Temperature unit"><select {...field('unit')}><option value="C">°C (Celsius)</option><option value="F">°F (Fahrenheit)</option></select></Label></>}
      <Label title="Observation outcome"><select required {...field('outcome')}><option value="">Select outcome</option>{choices(outcomes)}</select></Label>
      <Label title="Observed condition"><textarea required rows={2} maxLength={500} {...field('observation')}/></Label>
      <Label title={'Corrective action / follow-up'+(form.outcome==='Action required'?' (required)':' (optional)')}><textarea required={form.outcome==='Action required'} rows={2} maxLength={500} {...field('correctiveAction')}/></Label>
     </>:<>
      <Label title="Food or batch"><input required maxLength={100} placeholder="e.g. breakfast surplus" {...field('item')}/></Label>
      <Label title="Waste category"><select required {...field('category')}><option value="">Select category</option>{choices(categories)}</select></Label>
      <Label title="Measured weight (kg)"><input required type="number" min=".001" max="10000" step=".001" placeholder="0.000" {...field('kg')}/></Label>
      <Label title="Disposal destination"><select required {...field('destination')}><option value="">Select destination</option>{choices(destinations)}</select></Label>
      <Label title="Reason or reduction opportunity (optional)"><textarea rows={3} maxLength={500} {...field('note')} placeholder="What could prevent this waste?"/></Label>
     </>}
    </div>
    {formError&&<p role="alert" className="food-error">{formError}</p>}
    <div className="food-actions"><button className="btn btn-primary" disabled={saving}>{saving?'Saving…':'Save record'}</button><button type="button" className="btn btn-secondary" disabled={saving} onClick={()=>setForm(null)}>Cancel</button></div>
   </form>
  </section>}
  <section className="glass-card food-panel food-filter">
   <div className="food-head"><h3><Filter size={18}/> Reporting period</h3><small className="food-muted">{shortRange}</small></div>
   <form onSubmit={e=>{e.preventDefault();setApplied({...filters});}}>
    <Label title="From"><input type="date" required className="input-field" value={filters.from} onChange={e=>setFilters({...filters,from:e.target.value})}/></Label>
    <Label title="To"><input type="date" required className="input-field" value={filters.to} onChange={e=>setFilters({...filters,to:e.target.value})}/></Label>
    <Label title="Waste category"><select className="input-field" value={filters.category} onChange={e=>setFilters({...filters,category:e.target.value})}><option value="">All waste categories</option>{choices(categories)}</select></Label>
    <button className="btn btn-primary" disabled={loading}>Apply filters</button>
   </form>
  </section>
  {loading?<p className="food-muted" role="status">Loading food records…</p>:summary&&<>
   <div className="food-grid">
    {metric(ClipboardCheck,'Quality checks recorded',summary.checks,'In the selected period')}
    {metric(AlertTriangle,'Action-required observations',summary.actionRequired,'Reported outcomes, not unresolved counts')}
    {metric(Scale,'Food waste measured',formatKg(summary.wasteGrams),summary.wasteEntries+' recorded measurements')}
   </div>
   <section className="glass-card food-panel"><h3>Waste by source</h3><p className="food-muted">Recorded weights only. Use the largest sources to prioritize reduction efforts.</p>{summary.categories.length?summary.categories.map(c=><div className="food-bar-row" key={c.category}><span>{c.category}</span><div className="food-bar" aria-hidden="true"><div style={{width:100*c.grams/summary.wasteGrams+'%'}}/></div><strong>{formatKg(c.grams)}</strong></div>):<Empty text="No measured waste in this reporting period."/>}</section>
   <div className="food-log-grid">
    <section className="glass-card food-panel"><h3>Quality check log</h3><p className="food-muted">Latest {Math.min(summary.checks,report.rowLimit)} of {summary.checks} matching checks.</p>
     {!report.checks.length?<Empty text="No checks recorded for this period."/>:report.checks.map(c=><details className="food-log-row" key={c._id}><summary><div><strong>{c.item}</strong><small>{c.date} · {c.time} · {c.checkType}</small></div><span className={'badge '+(c.outcome==='Action required'?'badge-pending':'badge-mess')}>{c.outcome==='Action required'?'Action required':'Recorded acceptable'}</span><ChevronDown size={17}/></summary>{c.temperature!==null&&<p>Measured: <strong>{c.temperature} °{c.unit}</strong></p>}<p>{c.observation}</p>{c.correctiveAction&&<p><strong>Follow-up: </strong>{c.correctiveAction}</p>}</details>)}
    </section>
    <section className="glass-card food-panel"><h3>Waste measurement log</h3><p className="food-muted">Latest {Math.min(summary.wasteEntries,report.rowLimit)} of {summary.wasteEntries} matching measurements.</p>
     {!report.waste.length?<Empty text="No waste measurements recorded for this period."/>:report.waste.map(w=><details className="food-log-row" key={w._id}><summary><div><strong>{w.item}</strong><small>{w.date} · {w.category}</small></div><strong>{formatKg(w.grams)}</strong><ChevronDown size={17}/></summary><p><strong>Destination: </strong>{w.destination}</p>{w.note&&<p>{w.note}</p>}</details>)}
    </section>
   </div>
  </>}
 </div>;
}
