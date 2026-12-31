import React,{useState,useEffect} from 'react';
import {useAuth} from '../context/AuthContext';
import {apiFetch} from '../services/api';
import './LoginTravel.css';
import {MapPin,Bus,Users} from 'lucide-react';
import {BrandMark,InstallAppControl} from '../components/PwaInstall';

export function Login(){
  const {loginWithPassword,registerStudent,loading}=useAuth();
  const [mode,setMode]=useState('login');
  const [canRegister,setCanRegister]=useState(false),[previewOnly,setPreviewOnly]=useState(false);
  useEffect(()=>{apiFetch('/public-config').then(r=>{setPreviewOnly(r.previewOnly===true);setCanRegister(r.registrationEnabled===true&&r.previewOnly!==true);}).catch(()=>{});},[]);
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [name,setName]=useState('');
  const [phone,setPhone]=useState('');
  const [error,setError]=useState('');
  async function submit(event){
    event.preventDefault();setError('');
    try{
      if(mode==='login')await loginWithPassword(email,password);
      else await registerStudent({name,email,password,phone});
    }catch(err){setError(err.message||'We could not sign you in.');}
  }
  async function openPreview(role){
    setError('');
    try{await loginWithPassword(role+'@preview.invalid','preview123');}
    catch(err){setError(err.message||'Preview could not open.');}
  }
  return <div className="login-shell">
    <section className="login-brand-panel">
      <div className="hostel-brand"><div className="hostel-logo"><BrandMark/></div><span>HostelHub</span></div>
      <div><p style={{fontWeight:600,color:'#176650'}}>YOUR LOCAL COMPANION</p><h1>Arrive. Explore. Belong.</h1><p>Discover what’s nearby, make plans and get help from the property team, all in one place.</p><div className="login-travel-photos" aria-label="Representative travel scenes"><div role="img" aria-label="Illustrative neighborhood" className="login-travel-scene login-travel-neighborhood"/><div role="img" aria-label="Illustrative pool" className="login-travel-scene login-travel-pool"/><div role="img" aria-label="Illustrative lounge" className="login-travel-scene login-travel-lounge"/></div><p className="login-travel-caption">Representative imagery</p><ul><li><Users size={20}/> Manage rooms, stays and guest services</li><li><Bus size={20}/> Find buses, metros and regional transit</li><li><MapPin size={20}/> Discover facilities and daily activities</li></ul></div>
      <p className="login-footnote">HostelHub · India &amp; Canada configurable</p>
    </section>
    <main className="login-main"><div className="login-form"><h2>{mode==='login'?'Sign in to your property':'Register as a guest or resident'}</h2><p className="login-subtitle">{previewOnly?'Choose a fictional demo account to review the app. No database or live service is connected.':'Use your property account to continue.'}</p>
      {previewOnly&&<section className="login-preview-choices" aria-label="Private UI review accounts"><strong>PRIVATE UI REVIEW</strong><p>Changes are temporary. Do not enter real guest details.</p><button className="btn btn-primary" type="button" disabled={loading} onClick={()=>openPreview('guest')}>Explore as guest</button><button className="btn btn-secondary" type="button" disabled={loading} onClick={()=>openPreview('admin')}>Explore as administrator</button></section>}
      <div className="login-tabs"><button type="button" className={mode==='login'?'active':''} onClick={()=>{setMode('login');setError('');}}>Sign in</button>{canRegister&&<button type="button" className={mode==='register'?'active':''} onClick={()=>{setMode('register');setError('');}}>Register</button>}</div>
      <form className="login-fields" onSubmit={submit}>
        {mode==='register'&&<label>Full name<input className="input-field" value={name} onChange={e=>setName(e.target.value)} required autoComplete="name"/></label>}
        <label>Email address<input className="input-field" type="email" required value={email} onChange={e=>setEmail(e.target.value)} autoComplete="username" placeholder="you@example.com"/></label>
        <label>Password<input className="input-field" type="password" required value={password} onChange={e=>setPassword(e.target.value)} autoComplete={mode==='login'?'current-password':'new-password'} minLength={mode==='register'?8:undefined}/></label>
        {mode==='register'&&<label>Phone (optional)<input className="input-field" type="tel" value={phone} onChange={e=>setPhone(e.target.value)} autoComplete="tel"/></label>}
        {error&&<p className="login-error" role="alert">{error}</p>}
        <button className="btn btn-primary" disabled={loading} type="submit">{loading?'Please wait…':mode==='login'?'Sign in':'Create account'}</button>
      </form>
      <InstallAppControl/>
      <p className="login-footnote">{previewOnly?'UI review mode uses fictional data only, not a real login system.':'If you are using the local demonstration, use the sample account details shown in your terminal.'}</p>
    </div></main>
  </div>;
}
