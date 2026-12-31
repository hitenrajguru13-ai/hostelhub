import React,{useEffect,useState} from 'react';
import {Users,Home,FileSpreadsheet,Bus,MapPin,ConciergeBell,CalendarDays,ClipboardCheck,MessageSquare,BookOpen,ArrowUpRight,ArrowRight,Compass,DoorOpen,CalendarCheck,Map,Accessibility,Megaphone} from 'lucide-react';
import {useAuth} from '../context/AuthContext';
import {useRegion} from '../context/RegionContext';
import {apiService,apiFetch} from '../services/api';
import './DashboardTravel.css';

function Scene({scene,className=''}){return <div aria-hidden="true" className={'hh-scene hh-scene--'+scene+' '+className}/>;}
function ImageCard({title,description,scene,tag,icon:Icon,onClick}){
 return <button type="button" className="hh-image-card" onClick={onClick}>
   <div className="hh-card-photo"><Scene scene={scene}/><span className="hh-card-tag">{Icon&&<Icon size={13}/>} {tag}</span><span className="hh-card-arrow"><ArrowUpRight size={19}/></span></div>
   <div className="hh-card-copy"><h3>{title}</h3><p>{description}</p></div>
 </button>;
}
function StaffAction({item,onClick}){const Icon=item.icon;return <button type="button" className="hh-staff-action" onClick={onClick}><span className="hh-staff-action-icon"><Icon size={21}/></span><span><strong>{item.label}</strong><small>{item.description}</small></span><ArrowUpRight size={17} className="hh-action-arrow"/></button>;}
function StaffDashboard({firstName,settings,admin,residence,stats,error,weather,onNavigate}){
 const metrics=[{label:'Active guest/resident accounts',value:stats?.students,icon:Users,tab:'users'},{label:'Currently checked-in guests',value:stats?.shortStay?.registeredGuests,icon:Users,tab:'desk'},{label:'Occupied short-stay rooms',value:stats?.shortStay?(stats.shortStay.occupiedRooms+' / '+stats.shortStay.totalRooms):null,icon:ConciergeBell,tab:'desk'},{label:'Open service requests',value:stats?.openRequests,icon:MessageSquare,tab:'requests'},...(residence?[{label:'Occupied resident beds',value:stats?.rooms?(stats.rooms.occupiedBeds+' / '+stats.rooms.totalCapacity):null,icon:Home,tab:'rooms'},{label:'Pending leave requests',value:stats?.leaves?.pending,icon:FileSpreadsheet,tab:'leaves'}]:[]),{label:'Published transit services',value:stats?.transitServices,icon:Bus,tab:'transit'}];
 const work=[{label:admin?'Property notices':'Property updates',description:admin?'Publish building updates and notices for guests':'Read the latest property updates',icon:Megaphone,tab:'notices'},{label:'Accessibility & inclusion',description:'Access information and support around the property',icon:Accessibility,tab:'accessibility'},{label:'Welcome & local guide',description:'Getting settled, nearby essentials and local support',icon:BookOpen,tab:'guide'},...(admin?[{label:'Front desk',description:'Arrivals, departures and room readiness',icon:ConciergeBell,tab:'desk'}]:[]),{label:'Service requests',description:'Guest concierge, reception contacts and service requests',icon:MessageSquare,tab:'requests'},...(settings?.features?.facilities?[{label:'Facilities & activities',description:'Daily schedule and property amenities',icon:CalendarDays,tab:'facilities'}]:[]),...(admin&&settings?.features?.foodQuality?[{label:'Food quality & waste',description:'Record checks and measured food waste',icon:ClipboardCheck,tab:'foodQuality'}]:[]),{label:'Transportation',description:'Local routes and official journey planners',icon:Bus,tab:'transit'}];
 return <div className="hh-dashboard hh-staff">
  <header className="hh-staff-heading"><div><span className="hh-kicker">Property workspace</span><h2>Welcome, {firstName}</h2><p>Arrive. Explore. Belong. Your team makes it possible.</p></div><div className="hh-location-chip"><MapPin size={17}/><span>{settings?.district||'Local area'} · {settings?.propertyLabel||'Property'}</span></div></header>
  {error&&<p role="alert" className="transit-error">Dashboard data unavailable: {error}</p>}
  {admin&&<section className="hh-section"><div className="hh-section-heading"><div><h3>Property at a glance</h3><p>Active accounts, checked-in guests and assigned beds are separate measures; not a physical headcount.</p></div></div><div className="hh-metrics">{metrics.map(m=><button type="button" className="hh-metric" key={m.label} onClick={()=>onNavigate(m.tab)}><span><m.icon size={20}/><ArrowUpRight size={15}/></span><strong>{m.value??'—'}</strong><small>{m.label}</small></button>)}</div></section>}
  <section className="hh-section"><div className="hh-section-heading"><div><h3>Daily operations</h3><p>Everything your property team needs, in one place.</p></div></div><div className="hh-staff-actions">{work.map(w=><StaffAction key={w.tab} item={w} onClick={()=>onNavigate(w.tab)}/>)}</div></section>
  <section className="hh-staff-preview"><Scene scene="welcome"/><div><span className="hh-kicker">Guest experience</span><h3>Help guests discover a new neighbourhood.</h3><p>Share local essentials, transit information and things to do.</p><button type="button" className="hh-inline" onClick={()=>onNavigate('guide')}>Explore local guide <ArrowRight size={16}/></button></div></section>
  <p className="hh-image-note">Representative travel photography, not a photo of this property.</p>
  {weather&&<section className="hh-weather-slot" aria-label="Local weather">{weather}</section>}
 </div>;
}
export function Dashboard({setActiveTab,weather=null}){
 const {currentUser,activeRole}=useAuth(),{settings}=useRegion();
 const [stats,setStats]=useState(null),[error,setError]=useState('');
 const [noticeSummary,setNoticeSummary]=useState({loading:true,items:[],error:false});
 const admin=activeRole==='admin',residence=!!settings?.features?.residence;
 useEffect(()=>{let active=true;if(admin){setError('');apiService.getStats().then(s=>{if(active)setStats(s);}).catch(e=>{if(active)setError(e.message);});}return()=>{active=false;};},[admin]);
 useEffect(()=>{let live=true;if(activeRole==='student'){setNoticeSummary({loading:true,items:[],error:false});apiFetch('/notices').then(data=>{if(live)setNoticeSummary({loading:false,items:Array.isArray(data?.notices)?data.notices.filter(n=>n.status==='current'):[],error:false});}).catch(()=>{if(live)setNoticeSummary({loading:false,items:[],error:true});});}return()=>{live=false;};},[activeRole,settings?.hostelName,settings?.region]);
 const newest=noticeSummary.items.find(n=>n.importance==='important')||noticeSummary.items[0];
 const firstName=currentUser?.name?.split(' ')[0]||'guest',district=settings?.district||'the area';
 if(activeRole!=='student')return <StaffDashboard {...{firstName,settings,admin,residence,stats,error,weather}} onNavigate={setActiveTab}/>;
 const cards=[
  {title:'Get around the city',description:'Bus, metro and train resources',scene:'transit',tag:'Transportation',icon:Bus,tab:'transit'},
  ...(settings?.features?.facilities?[{title:'Find your next activity',description:'Explore on-site facilities and schedules',scene:'pool',tag:'Things to do',icon:CalendarDays,tab:'facilities'}]:[]),
  {title:'Discover local essentials',description:'Helpful services in your neighbourhood',scene:'welcome',tag:'Local guide',icon:Compass,tab:'guide'},
 ];
 return <div className="hh-dashboard hh-guest">
  <header className="hh-guest-hero" aria-label="Your local welcome">
   <div className="hh-hero-content">
     <span className="hh-hero-place"><MapPin size={15}/>{settings?.district||'Local area'}{settings?.country?' · '+settings.country:''}</span>
     <p className="hh-kicker">Arrive. Explore. Belong.</p>
     <h2>Welcome, {firstName}</h2>
     <p className="hh-hero-intro">Explore {district} with confidence. A little local knowledge makes a big difference.</p>
     <button type="button" className="hh-hero-button" onClick={()=>setActiveTab('arrival')}>Start my arrival plan <ArrowRight size={18}/></button>
   </div>
   <div className="hh-hero-image"><Scene scene="welcome"/><small>Representative imagery</small></div>
  </header>
  {(newest||noticeSummary.error)&&<section className="hh-notice-preview" aria-label="Property updates">
   <span className={'hh-quick-icon'+(newest?.importance==='important'?' hh-warm':'')}><Megaphone size={21}/></span>
   <div><span className="hh-kicker">From the property team</span><h3>{newest?.title||'Property updates'}{newest?.isExample&&<span className="hh-demo-chip">Sample</span>}</h3><p>{noticeSummary.loading?'Checking the notice board…':newest?newest.message:noticeSummary.error?'Updates are unavailable. Ask reception for current information.':'No current notices are published.'}</p></div>
   <button type="button" className="hh-inline" onClick={()=>setActiveTab('notices')}>View notices <ArrowRight size={16}/></button>
  </section>}
  <section className="hh-quick-row" aria-label="Your stay shortcuts">
   <button type="button" onClick={()=>setActiveTab('arrival')}><span className="hh-quick-icon"><CalendarCheck size={21}/></span><span><strong>First 48 hours</strong><small>Settle in at your pace</small></span><ArrowRight size={16}/></button>
   <button type="button" onClick={()=>setActiveTab('planner')}><span className="hh-quick-icon"><Map size={21}/></span><span><strong>Plan my day</strong><small>Make time for what you love</small></span><ArrowRight size={16}/></button>
   <button type="button" onClick={()=>setActiveTab('requests')}><span className="hh-quick-icon hh-warm"><MessageSquare size={21}/></span><span><strong>Need a hand?</strong><small>Chat or reach reception</small></span><ArrowRight size={16}/></button>
   <button type="button" onClick={()=>setActiveTab('accessibility')}><span className="hh-quick-icon"><Accessibility size={21}/></span><span><strong>Access & comfort</strong><small>Accessibility information</small></span><ArrowRight size={16}/></button>
   {residence&&<button type="button" onClick={()=>setActiveTab('rooms')}><span className="hh-quick-icon"><DoorOpen size={21}/></span><span><strong>My room</strong><small>{currentUser?.roomNumber||'Unassigned'}</small></span><ArrowRight size={16}/></button>}
  </section>
  <section className="hh-section">
   <div className="hh-section-heading"><div><span className="hh-kicker">Make the most of your stay</span><h3>Discover your surroundings</h3><p>One place to plan your day and get where you need to go.</p></div></div>
   <div className="hh-image-grid">{cards.map(c=><ImageCard key={c.tab+ c.title} {...c} onClick={()=>setActiveTab(c.tab)}/>)}</div>
   <p className="hh-image-note">Images are representative, not photos of this property or actual facilities.</p>
  </section>
  {weather&&<section className="hh-weather-slot" aria-label="Local weather">{weather}</section>}
  {residence&&<section className="hh-residence-note"><span className="hh-quick-icon"><Home size={22}/></span><div><h3>My residence</h3><p>{currentUser?.name||'Resident'} · Room {currentUser?.roomNumber||'Unassigned'}</p></div><button type="button" className="hh-inline" onClick={()=>setActiveTab('rooms')}>Room details <ArrowRight size={17}/></button></section>}
 </div>;
}
