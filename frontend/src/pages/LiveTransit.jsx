import React,{useEffect,useMemo,useRef,useState,useCallback} from 'react';
import {Radar,RefreshCw,MapPin,ExternalLink,Search,Clock,ChevronLeft,ChevronRight} from 'lucide-react';
import {apiFetch} from '../services/api';
import {useRegion} from '../context/RegionContext';
import './LiveTransit.css';

const PAGE_SIZE=20;
const OFFICIAL_PLANNER='https://www.ttc.ca/trip-planner';
const mapUrl=row=>'https://www.openstreetmap.org/?mlat='+encodeURIComponent(row.latitude)+'&mlon='+encodeURIComponent(row.longitude)+'#map=17/'+encodeURIComponent(row.latitude)+'/'+encodeURIComponent(row.longitude);
function coordinate(value,positive,negative){return Math.abs(value).toFixed(4)+'° '+(value>=0?positive:negative);}
const dateTime=(date,timezone)=>{
 if(!date)return 'Unavailable';
 return new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'medium',timeZone:timezone||'UTC'}).format(new Date(date));
};
function statusFor(data,elapsedMs){
 if(!data)return null;
 if(data.status==='unsupported'||data.status==='unavailable'||data.status==='empty')return data;
 const serverNow=Date.parse(data.checkedAt)+elapsedMs;
 const freshness=(data.freshnessSeconds||90)*1000;
 const vehicles=(data.vehicles||[]).filter(v=>serverNow-Date.parse(v.measuredAt)<=600000).map(v=>({...v,fresh:v.fresh&&serverNow-Date.parse(v.measuredAt)<=freshness&&serverNow-Date.parse(data.feedTimestamp)<=freshness}));
 const freshCount=vehicles.filter(v=>v.fresh).length;
 return {...data,vehicles,freshCount,status:freshCount?'live':vehicles.length?'stale':'unavailable'};
}
// WGS84 coordinate overview uses an equirectangular local projection and a latitude/
// longitude grid, not an implied street map or a third-party map tile service.
function VehiclePlot({rows,selected,onSelect,preview=false}){
 const width=620,height=300,padding=44;
 const latitudes=rows.map(v=>v.latitude), longitudes=rows.map(v=>v.longitude);
 const centerLat=(Math.min(...latitudes)+Math.max(...latitudes))/2;
 const centerLon=(Math.min(...longitudes)+Math.max(...longitudes))/2;
 const ratio=Math.cos(centerLat*Math.PI/180);
 const xValues=longitudes.map(lon=>(lon-centerLon)*ratio),yValues=latitudes.map(lat=>lat-centerLat);
 const spanX=Math.max(.014,Math.max(...xValues)-Math.min(...xValues))+.006;
 const spanY=Math.max(.014,Math.max(...yValues)-Math.min(...yValues))+.006;
 const scale=Math.min((width-padding*2)/spanX,(height-padding*2)/spanY);
 const x=lon=>width/2+(lon-centerLon)*ratio*scale;
 const y=lat=>height/2-(lat-centerLat)*scale;
 const axes=[.15,.325,.5,.675,.85];
 return <div className="live-plot"><svg role="img" aria-label={'Coordinate overview of '+rows.length+(preview?' illustrative sample positions.':' agency-reported vehicle positions.')+' Use vehicle rows below for an accessible list.'} viewBox={'0 0 '+width+' '+height}>
  <rect width={width} height={height} fill="#f4f7f5" rx="9"/>
  {axes.map((fraction,i)=>{
   const gridX=width*fraction,gridY=height*fraction;
   const lon=centerLon+(gridX-width/2)/(ratio*scale),lat=centerLat-(gridY-height/2)/scale;
   return <g key={i}><line stroke="#dbe5e0" strokeDasharray="3 4" x1={gridX} x2={gridX} y1={15} y2={height-24}/><text x={gridX} y={height-8} textAnchor="middle" className="live-axis">{Math.abs(lon).toFixed(2)}°W</text><line stroke="#dbe5e0" strokeDasharray="3 4" x1={30} x2={width-16} y1={gridY} y2={gridY}/><text x={31} y={gridY-5} className="live-axis">{Math.abs(lat).toFixed(2)}°N</text></g>;
  })}
  <g transform={'translate('+(width-30)+',20)'}><text textAnchor="middle" className="live-axis">N</text><path d="M 0 6 L-4 17 L 0 13 L4 17 Z" fill="#405650"/></g>
  {rows.map(v=><circle key={v.vehicleId} cx={x(v.longitude)} cy={y(v.latitude)} r={selected===v.vehicleId?7:rows.length>300?2.7:5} fill={v.fresh?'#176650':'#976415'} fillOpacity={rows.length>300?.7:.92} stroke={selected===v.vehicleId?'#173a2d':'#fff'} strokeWidth={selected===v.vehicleId?2:rows.length>300?.2:1.2} onClick={()=>onSelect(v.vehicleId)} style={{cursor:'pointer'}}><title>Route {v.routeId} · Vehicle {v.vehicleId} · {v.fresh?'recent position':'old position'}</title></circle>)}
 </svg><div className="live-legend"><span><i className="live-dot live-recent"/>Recent position</span><span><i className="live-dot live-old"/>Older report</span><span>Coordinates only · No street basemap</span></div></div>;
}
export function LiveTransit(){
 const {settings}=useRegion();
 const [raw,setRaw]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const [selectedRoute,setSelectedRoute]=useState(''),[query,setQuery]=useState(''),[selected,setSelected]=useState(null),[page,setPage]=useState(0);
 const [elapsed,setElapsed]=useState(0);const received=useRef(Date.now()),inflight=useRef(null),mounted=useRef(false);
 const refresh=useCallback(async()=>{
  if(inflight.current)return;
  const controller=new AbortController();inflight.current=controller;
  setLoading(true);setError('');
  try{
   const result=await apiFetch('/transit-live',{signal:controller.signal});
   if(!mounted.current||controller.signal.aborted)return;
   received.current=Date.now();setElapsed(0);setRaw(result);
  }catch(err){if(mounted.current&&!controller.signal.aborted){setRaw(null);setError(err.message||'Live vehicle feed unavailable.');}}
  finally{if(inflight.current===controller){inflight.current=null;if(mounted.current&&!controller.signal.aborted)setLoading(false);}}
 },[]);
 useEffect(()=>{
  mounted.current=true;refresh();
  return()=>{mounted.current=false;inflight.current?.abort();inflight.current=null;};
 },[refresh,settings?.district,settings?.region]);
 const supported=raw?.status!=='unsupported';
 useEffect(()=>{
  if(!supported)return;
  const timer=setInterval(()=>{if(!document.hidden)refresh();},30000);
  const tick=setInterval(()=>setElapsed(Math.max(0,Date.now()-received.current)),5000);
  const visibility=()=>{setElapsed(Math.max(0,Date.now()-received.current));if(!document.hidden)refresh();};
  document.addEventListener('visibilitychange',visibility);
  return()=>{clearInterval(timer);clearInterval(tick);document.removeEventListener('visibilitychange',visibility);};
 },[supported,refresh]);
 const data=useMemo(()=>statusFor(raw,elapsed),[raw,elapsed]);
 const vehicles=data?.vehicles||[];
 const routes=useMemo(()=>[...new Set(vehicles.map(v=>v.routeId))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})),[vehicles]);
 const rows=useMemo(()=>vehicles.filter(v=>(!selectedRoute||v.routeId===selectedRoute)&&(!query||v.vehicleId.toLowerCase().includes(query.trim().toLowerCase()))).sort((a,b)=>a.routeId.localeCompare(b.routeId,undefined,{numeric:true})||a.vehicleId.localeCompare(b.vehicleId,undefined,{numeric:true})),[vehicles,selectedRoute,query]);
 const selectedRow=rows.find(r=>r.vehicleId===selected),pages=Math.max(1,Math.ceil(rows.length/PAGE_SIZE)),pageIndex=Math.min(page,pages-1);
 const shown=rows.slice(pageIndex*PAGE_SIZE,(pageIndex+1)*PAGE_SIZE);
 const labels={live:'Recent agency feed',stale:'Stale reports',empty:'No positions reported',unavailable:'Feed unavailable',unsupported:'Live coverage unavailable'};
 const state=data?.status||'unavailable';
 const isTtc=!!data?.source,preview=settings?.previewOnly===true;
 function pick(v){setSelected(v);const idx=rows.findIndex(r=>r.vehicleId===v);if(idx>=0)setPage(Math.floor(idx/PAGE_SIZE));}
 return <section className="glass-card live-panel" aria-label="Live public transit vehicle tracking">
  <header className="live-header"><div><p className="live-kicker"><Radar size={16}/> Public transport tracker</p><h3>{preview?'Illustrative vehicle tracker':isTtc?'TTC surface vehicle positions':'Live vehicle positions'}</h3><p>{preview?'Fictional sample coordinates. These are not real agency vehicles or current positions.':isTtc?'Agency-reported buses and streetcars in the Toronto network. Not a subway tracker or arrival prediction.':'Check whether a verified real-time transit feed is available at this property.'}</p></div><button type="button" className="btn btn-secondary" onClick={refresh} disabled={loading}><RefreshCw size={16} className={loading?'live-spinner':''}/>{loading?'Refreshing…':'Refresh'}</button></header>
  {loading&&!data&&!error?<div role="status" className="live-message"><Clock size={18}/> {preview?'Loading fictional positions…':'Connecting to verified transit feed…'}</div>:<div className={'live-message '+(state==='live'?'live-ok':'live-warning')} role="status"><span className={'live-dot '+(state==='live'?'live-recent':'live-old')}/><div><strong>{preview?'Sample data only':labels[state]}</strong><p>{error?'The live feed could not load. '+error:data?.status==='stale'?'Last reported positions are not live. Use the operator planner for current travel.':data?.status==='unavailable'?'Vehicle locations are unavailable right now. Use the operator planner.':data?.message||'No verified vehicle feed is currently available.'}</p></div></div>}
  {isTtc&&<div className="live-meta"><span>{preview?'Sample timestamp:':'Agency feed timestamp:'} <strong>{dateTime(data.feedTimestamp,settings?.timezone)}</strong></span><span>Recent positions: <strong>{data.freshCount}</strong> / {vehicles.length}</span><span>Refreshes every 30 seconds while visible</span></div>}
  {vehicles.length>0&&<><div className="live-toolbar"><label>Filter route<select className="input-field" value={selectedRoute} onChange={e=>{setSelectedRoute(e.target.value);setSelected(null);setPage(0);}}><option value="">All reported routes</option>{selectedRoute&&!routes.includes(selectedRoute)&&<option value={selectedRoute}>{selectedRoute} (not reported)</option>}{routes.map(route=><option key={route} value={route}>{route}</option>)}</select></label><label>Find vehicle ID<div className="live-search"><Search size={16}/><input aria-label="Find vehicle by ID" value={query} placeholder="e.g. 3638" onChange={e=>{setQuery(e.target.value);setSelected(null);setPage(0);}}/></div></label><div className="live-result-count"><strong>{rows.length}</strong> matching positions</div></div>
   {rows.length===0?<p className="live-empty">No vehicles match this filter. A missing vehicle does not mean its route has stopped running.</p>:<>
    <VehiclePlot rows={rows} selected={selected} onSelect={pick} preview={preview}/>
    {selectedRow&&<div className="live-selected"><div><strong>Route {selectedRow.routeId} · Vehicle {selectedRow.vehicleId}</strong><p>Reported {dateTime(selectedRow.measuredAt,settings?.timezone)} · {selectedRow.fresh?'Recent position':'Older report'} · {coordinate(selectedRow.latitude,'N','S')}, {coordinate(selectedRow.longitude,'E','W')}</p></div>{!preview&&<a className="btn btn-secondary" href={mapUrl(selectedRow)} target="_blank" rel="noopener noreferrer">Open point on map <ExternalLink size={15}/></a>}</div>}
    <div className="live-table-wrap"><table><thead><tr><th>Route / vehicle</th><th>Position</th><th>Reported time</th><th>Map</th></tr></thead><tbody>{shown.map(v=><tr key={v.vehicleId} className={selected===v.vehicleId?'live-active-row':''}><td><button className="live-row-select" type="button" onClick={()=>pick(v.vehicleId)}><strong>Route {v.routeId}</strong><span>Vehicle {v.vehicleId}</span></button></td><td><span>{coordinate(v.latitude,'N','S')}</span><br/><span>{coordinate(v.longitude,'E','W')}</span></td><td><span className={'live-row-status '+(v.fresh?'live-text-ok':'live-text-old')}><i className={'live-dot '+(v.fresh?'live-recent':'live-old')}/>{v.fresh?'Recent':'Older'}</span><br/><span>{dateTime(v.measuredAt,settings?.timezone)}</span></td><td>{preview?<span>Sample only</span>:<a href={mapUrl(v)} target="_blank" rel="noopener noreferrer" aria-label={'Open route '+v.routeId+' vehicle '+v.vehicleId+' position in OpenStreetMap'} className="live-location-link"><MapPin size={16}/> Map <ExternalLink size={13}/></a>}</td></tr>)}</tbody></table></div>
    <div className="live-pagination"><span>{pageIndex*PAGE_SIZE+1}–{Math.min(rows.length,(pageIndex+1)*PAGE_SIZE)} of {rows.length}</span><div><button className="btn btn-secondary" type="button" aria-label="Previous vehicle page" disabled={pageIndex===0} onClick={()=>setPage(pageIndex-1)}><ChevronLeft size={17}/></button><button className="btn btn-secondary" type="button" aria-label="Next vehicle page" disabled={pageIndex>=pages-1} onClick={()=>setPage(pageIndex+1)}><ChevronRight size={17}/></button></div></div>
   </>}
  </>}
  <footer className="live-footer">{preview?<p>Example coordinates are generated for UI review. No agency feed, real vehicle location or current route prediction is used.</p>:isTtc?<><a href={data.source?.planner||OFFICIAL_PLANNER} target="_blank" rel="noopener noreferrer">Plan with TTC <ExternalLink size={14}/></a><p>Source: <a href={data.source.dataset} target="_blank" rel="noopener noreferrer">TTC data via Toronto Open Data.</a> <a href={data.source.licence} target="_blank" rel="noopener noreferrer">{data.source.attribution}</a> No official endorsement. Vehicle positions may differ from on-the-ground conditions.</p></>:<p>Use this property's official bus, metro or rail operator links when a live feed is not connected. No simulated vehicle positions are shown.</p>}</footer>
 </section>;
}
