import React, {useState, useEffect, useCallback} from 'react';
import {apiService} from '../services/api';
import {BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer} from 'recharts';
import {Scale, UtensilsCrossed, ClipboardCheck} from 'lucide-react';
import './FoodWastageReports.css';

const MEALS = ['breakfast', 'lunch', 'dinner'];
const blank = {preparedPortions:'',leftoverWasteKg:'',plateWasteKg:''};
const numberFormat = new Intl.NumberFormat('en', {maximumFractionDigits:3});
const kg = n => n == null ? 'Not recorded' : numberFormat.format(n) + ' kg';

export function FoodWastageReports() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [date,setDate] = useState('');
  const [meal,setMeal] = useState('lunch');
  const [form,setForm] = useState(blank);
  const [saving,setSaving] = useState(false);
  const [notice,setNotice] = useState('');
  const [saveError,setSaveError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await apiService.getFoodWastageReport();
      setData(result);
      setDate(previous => previous || result.today);
      return true;
    } catch (err) {
      setError(err.message || 'Unable to load kitchen records.');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(()=>{refresh();},[refresh]);

  const existing = data?.logs?.find(log => log.date===date && log.mealType===meal);
  useEffect(()=>{
    setForm(existing ? {preparedPortions:String(existing.preparedPortions),leftoverWasteKg:String(existing.leftoverWasteKg),plateWasteKg:String(existing.plateWasteKg)} : {...blank});
  },[date,meal,existing?.updatedAt]);
  useEffect(()=>{setNotice('');setSaveError('');},[date,meal]);

  async function save(event) {
    event.preventDefault();
    if (!data || saving) return;
    if(Object.values(form).some(v => v.trim()==='')) {
      setSaveError('Enter all three measurements. Use 0 only if zero was actually measured.');
      return;
    }
    setSaving(true);setNotice('');setSaveError('');
    try {
      await apiService.saveKitchenLog({date,mealType:meal,
        preparedPortions:Number(form.preparedPortions),leftoverWasteKg:Number(form.leftoverWasteKg),plateWasteKg:Number(form.plateWasteKg)});
      const ok = await refresh();
      setNotice(ok ? 'Kitchen measurement saved.' : 'Saved, but the report could not be refreshed.');
    } catch(err) {
      setSaveError(err.message || 'Measurement was not saved. Try again.');
    } finally {setSaving(false);}
  }

  const report = data?.report || [];
  const logged = report.reduce((n,r)=>n+r.mealsLogged,0);
  const measuredWaste = logged ? report.reduce((n,r)=>n+(r.measuredWasteKg??0),0) : null;
  const scans = data ? report.reduce((n,r)=>n+r.actualScans,0) : null;
  const prepared = logged ? report.reduce((n,r)=>n+(r.preparedPortions??0),0) : null;
  const fields = [
    ['preparedPortions','Portions prepared','1','100000'],
    ['leftoverWasteKg','Discarded kitchen leftovers (kg)','0.001','10000'],
    ['plateWasteKg','Discarded plate waste (kg)','0.001','10000']
  ];

  return <div className="kitchen-report animate-fade-in">
    <header className="kitchen-heading">
      <p className="kitchen-eyebrow">HOSTELHUB / SMART MESS</p>
      <h2>Kitchen operations & food waste</h2>
      <p>Record portions and weighed food waste after each meal. Attendance and opt-outs are demand signals, not proof of food savings.</p>
      <span className="kitchen-period">Past 7 days · {data?.reportingTimezone || "Loading time zone"} · Today is incomplete</span>
    </header>
    {error && <div role="alert" className="kitchen-alert">Report unavailable: {error}. <button className="btn btn-secondary" type="button" onClick={refresh} disabled={loading}>Retry</button></div>}
    {loading && <p role="status">Loading measurements…</p>}
    {data && <>
      <div className="kitchen-metrics">
        <article className="glass-card kitchen-metric"><Scale size={23}/><span>Weighed waste</span><strong>{kg(measuredWaste)}</strong><small>{logged}/21 meal logs recorded this week</small></article>
        <article className="glass-card kitchen-metric"><UtensilsCrossed size={23}/><span>Prepared portions</span><strong>{prepared??'Not recorded'}</strong><small>Sum of submitted kitchen logs</small></article>
        <article className="glass-card kitchen-metric"><ClipboardCheck size={23}/><span>Meal check-ins</span><strong>{scans}</strong><small>Recorded QR and manual attendance</small></article>
      </div>
      <div className="glass-card kitchen-section">
        <h3>{existing?'Edit meal measurement':'Log a meal measurement'}</h3>
        <p>Choose a date in the reporting period. Only count food actually discarded, not leftovers safely retained. Separate kitchen and plate waste.</p>
        <form onSubmit={save}>
          <div className="kitchen-fields">
            <label>Report date ({data.reportingTimezone})<input className="input-field" type="date" value={date} min={report[0]?.date} max={data.today} required onChange={e=>setDate(e.target.value)} disabled={saving}/></label>
            <label>Meal<select className="input-field" value={meal} onChange={e=>setMeal(e.target.value)} disabled={saving}>{MEALS.map(m=><option key={m} value={m}>{m[0].toUpperCase()+m.slice(1)}</option>)}</select></label>
            {fields.map(([key,label,step,max])=><label key={key}>{label}<input className="input-field" type="number" min="0" max={max} step={step} required value={form[key]} onChange={e=>setForm(current=>({...current,[key]:e.target.value}))} disabled={saving}/></label>)}
          </div>
          {existing && <p className="kitchen-muted">A measurement already exists for this meal; saving updates that record rather than adding a duplicate.</p>}
          <button className="btn btn-primary" type="submit" disabled={saving||loading||!!error}>{saving?'Saving…':existing?'Update measurement':'Save measurement'}</button>
          {notice && <p role="status" className="kitchen-success">{notice}</p>}
          {saveError && <p role="alert" className="kitchen-error">{saveError}</p>}
        </form>
      </div>
      <div className="glass-card kitchen-section">
        <h3>Meal demand and recorded attendance</h3>
        <p>Projection uses today's active student count × 3 minus recorded opt-outs. Historical enrolment and approved leave are not accounted for yet, so this is a rough planning scenario, not a historical forecast. No missing scans are invented.</p>
        <div className="kitchen-chart" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={report} margin={{top:12,right:8,left:0,bottom:0}}>
              <CartesianGrid strokeDasharray="3 3" stroke="#dce5e1"/>
              <XAxis dataKey="day" stroke="#4c6260"/><YAxis stroke="#4c6260" allowDecimals={false}/><Tooltip contentStyle={{background:'#fff',border:'1px solid #dce5e1',color:'#172b2a'}}/><Legend/>
              <Bar dataKey="projectedMeals" name="Rough planning scenario" fill="#93ada0" radius={[4,4,0,0]}/>
              <Bar dataKey="actualScans" name="Recorded check-ins" fill="#176650" radius={[4,4,0,0]}/>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="kitchen-table-wrap" tabIndex={0} aria-label="Daily attendance and measured waste data">
          <table><thead><tr><th>Local date</th><th>Projected</th><th>Check-ins</th><th>Opt-outs</th><th>Prepared</th><th>Waste</th><th>Logs</th></tr></thead><tbody>{report.map(r=><tr key={r.date}><td>{r.date}{r.partial?' (today)':''}</td><td>{r.projectedMeals}</td><td>{r.actualScans}</td><td>{r.optedOutCount}</td><td>{r.preparedPortions??'Not recorded'}</td><td>{kg(r.measuredWasteKg)}</td><td>{r.mealsLogged}/3</td></tr>)}</tbody></table>
        </div>
      </div>
    </>}
  </div>;
}
