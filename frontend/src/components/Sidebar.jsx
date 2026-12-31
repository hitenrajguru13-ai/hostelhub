import React from 'react';
import {useAuth} from '../context/AuthContext';
import {useRegion} from '../context/RegionContext';
import {LayoutDashboard,Home,FileSpreadsheet,Dumbbell,Users,Bus,Settings,ConciergeBell,CalendarDays,ClipboardCheck,MessageSquare,BookOpen,Compass,ChevronDown,Map,CalendarCheck,Accessibility,Megaphone} from 'lucide-react';
import './GuestShell.css';
export function navigationFor(role,settings){
 const f=settings?.features||{};
 const access=['accessibility','Accessibility guide',Accessibility],notices=['notices',role==='admin'?'Property notices':'Property updates',Megaphone];
 const dashboard=['dashboard','Overview',LayoutDashboard],guide=['guide','Welcome & local guide',BookOpen],transit=['transit','Transportation',Bus],facilities=['facilities','Facilities & activities',CalendarDays],requests=['requests',role==='admin'?'Help desk & requests':'Help desk',MessageSquare];
 if(!settings)return [dashboard];
 if(role==='admin')return [dashboard,notices,guide,access,['desk','Front desk',ConciergeBell],requests,...(f.facilities?[facilities]:[]),transit,...(f.foodQuality?[['foodQuality','Food quality & waste',ClipboardCheck]]:[]),['users','Accounts & staff',Users],...(f.residence?[['rooms','Resident rooms',Home],['leaves','Leave requests',FileSpreadsheet],['gym','Gym memberships',Dumbbell]]:[]),['settings','Property settings',Settings]];
 if(role==='student')return [dashboard,['arrival','First 48 hours',CalendarCheck],notices,guide,access,['planner','Smart day planner',Map],requests,...(f.facilities?[facilities]:[]),transit,...(f.residence?[['rooms','My room',Home],['leaves','Leave requests',FileSpreadsheet],['gym','Gym membership',Dumbbell]]:[])];
 return [dashboard,notices,guide,access,requests,...(f.facilities?[facilities]:[]),transit,...(role==='gym_staff'&&f.residence?[['gym_members','Gym memberships',Dumbbell]]:[])];
}
const dock=[['dashboard','Home',Home],['guide','Explore',Compass],['transit','Transit',Bus],['facilities','Activities',CalendarDays],['requests','Help',MessageSquare]];
const splitStaff=(entries)=>[
 ['Workspace',entries.filter(([id])=>['dashboard','notices','guide','accessibility','desk','requests'].includes(id))],
 ['Property services',entries.filter(([id])=>['facilities','transit','foodQuality','rooms','leaves','gym','gym_members'].includes(id))],
 ['Administration',entries.filter(([id])=>['users','settings'].includes(id))]
].filter(([,rows])=>rows.length);
export function Sidebar({activeTab,setActiveTab}){
 const {activeRole}=useAuth(),{settings}=useRegion();
 const entries=navigationFor(activeRole,settings),guest=activeRole==='student';
 const selected=entries.some(([id])=>id===activeTab)?activeTab:'dashboard',groups=guest?[['Your stay',entries.filter(([id])=>['dashboard','arrival','notices','planner','requests'].includes(id))],['Explore & get around',entries.filter(([id])=>['guide','accessibility','facilities','transit'].includes(id))],['Residence',entries.filter(([id])=>['rooms','leaves','gym'].includes(id))]].filter(([,items])=>items.length):splitStaff(entries);
 const click=(id)=>{setActiveTab(id);if(typeof window!=='undefined'&&window.matchMedia('(max-width:760px)').matches)window.scrollTo({top:0,behavior:'auto'});};
 return <aside className={'hostel-sidebar hh-sidebar'+(guest?' hh-guest-sidebar':'')}>
  <div className="hh-sidebar-mobile"><label className="hh-page-select"><span className="sr-only">Workspace page</span><span className="hh-page-select-label">{guest?'Explore your stay':'Workspace'}</span><select aria-label="Workspace page" className="input-field" value={selected} onChange={e=>click(e.target.value)}>{entries.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select><ChevronDown size={17} className="hh-page-chevron" aria-hidden="true"/></label></div>
  <nav className="hh-desktop-nav" aria-label="Property navigation">
    {groups.map(([label,rows])=><div key={label} className="hh-nav-group"><p>{label}</p>{rows.map(([id,title,Icon])=><button key={id} type="button" onClick={()=>click(id)} aria-current={selected===id?'page':undefined} className={'hh-nav-item'+(selected===id?' hh-nav-current':'')}><Icon size={18} aria-hidden="true"/><span>{title}</span></button>)}</div>)}
  </nav>
  {guest&&<nav className="hh-mobile-dock" aria-label="Quick guest navigation">{dock.filter(([id])=>entries.some(([entry])=>id===entry)).map(([id,label,Icon])=><button key={id} type="button" aria-current={selected===id?'page':undefined} className={'hh-dock-item'+(selected===id?' hh-dock-current':'')} onClick={()=>click(id)}><span><Icon size={21} aria-hidden="true"/></span><span>{label}</span></button>)}</nav>}
  <div className="hh-sidebar-foot"><span className="hh-sidebar-foot-dot"/><p>{settings?.district||'Your local area'}<small>{guest?'Your guide to a better stay':'Property services workspace'}</small></p></div>
 </aside>;
}
