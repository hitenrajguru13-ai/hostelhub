import React from 'react';
import {useAuth} from '../context/AuthContext';
import {useRegion} from '../context/RegionContext';
import {LogOut, MapPin} from 'lucide-react';
import {BrandMark,InstallAppControl} from './PwaInstall';
import './GuestShell.css';
const roles={admin:'Administrator',student:'Resident',mess_staff:'Operations staff',gym_staff:'Fitness staff'};
export function Navbar(){
  const {currentUser,activeRole,logout}=useAuth(),{settings}=useRegion();
  const label=(activeRole==='student'&&settings?.propertyType==='hotel'?'Guest':roles[activeRole])||'Resident';
  const initials=(currentUser?.name||'User').trim().split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase();
  return <header className={'hostel-topbar hh-topbar'+(activeRole==='student'?' hh-guest-topbar':'')}>
    <div className="hostel-brand hh-brand">
      <div className="hh-brand-mark"><BrandMark/></div>
      <div><h1>{settings?.hostelName||'HostelHub'}</h1><p>{settings?.district?<><MapPin size={12}/><span>{settings.district} · {settings.propertyLabel}</span></>:<span>Property workspace</span>}{settings?.demo&&<span className="hh-demo-chip">{settings?.previewOnly?'UI preview':'Demo'}</span>}</p></div>
    </div>
    <div className="hostel-topbar-profile hh-top-profile">
      <span className="hh-user-avatar" aria-hidden="true">{initials}</span>
      <div className="hh-user-copy"><strong>{currentUser?.name||'User'}</strong><span>{label}</span></div>
      <InstallAppControl header/>
      <button type="button" className="hh-signout" onClick={logout} aria-label="Sign out" title="Sign out"><LogOut size={18}/><span>Sign out</span></button>
    </div>
  </header>;
}
