import React,{useCallback,useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {QRCodeSVG} from 'qrcode.react';
import {ExternalLink,Info,Printer,QrCode,RefreshCw,ShieldCheck,Smartphone} from 'lucide-react';
import {apiFetch} from '../services/api';
import {BrandMark} from '../components/PwaInstall';
import './ArrivalWelcomeCard.css';

// Defence in depth: the server validates and canonicalizes again. No URL from
// drafts, location.href, session storage, user account or login credentials
// reaches the QR component. Accept only the exact root returned by the API.
export function safeSavedArrivalUrl(value){
 if(typeof value!=='string'||value.length>251||!/^https:\/\/[a-z0-9.-]+\/$/.test(value))return '';
 try{
  const url=new URL(value),host=url.hostname;
  if(url.username||url.password||url.port||url.origin+'/'!==value||url.pathname!=='/'||url.search||url.hash||
    host.length>253||host.endsWith('.')||! /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)||
    /(?:^|\.)(?:localhost|local|internal|test|invalid|example|home|lan|arpa|onion)$/.test(host)||
    /(?:^|\.)example\.(?:com|org|net)$/.test(host))return '';
  return value;
 }catch{return '';}
}
function Card({settings,url,print=false}){
 const property=settings?.hostelName||'HostelHub';
 return <div className={'arrival-card-sheet'+(print?' arrival-print-sheet':'')} data-testid={print?'arrival-print-card':'arrival-card-preview'}>
  <div className="arrival-brand"><span className="arrival-brand-icon"><BrandMark/></span><span><strong>HostelHub</strong><small>Guest welcome</small></span></div>
  <header><p>WELCOME TO</p><h2>{property}</h2>{settings?.district&&settings.district!=='Not configured'&&<p className="arrival-property-area">{settings.district}</p>}</header>
  <div className="arrival-card-qr">
   {url?<QRCodeSVG value={url} size={208} level="M" marginSize={4} title={'Scan to open '+property+' sign-in page'} data-testid={print?'arrival-print-qr':'arrival-welcome-qr'}/>:<div className="arrival-qr-placeholder"><QrCode size={52} strokeWidth={1.25}/><span>No QR generated</span><small>Configure a public HTTPS domain</small></div>}
  </div>
  <div className="arrival-card-instructions"><strong>Scan with your phone camera</strong><p>Open the property sign-in page and use your own account. Check the arrival guide, local transport and help desk.</p></div>
  {url?<div className="arrival-card-address"><span>Check the web address before signing in</span><strong>{url}</strong></div>:<p className="arrival-demo-label">PREVIEW ONLY · NOT A SCANNABLE CARD</p>}
  <footer><span><ShieldCheck size={16}/> No personal access information in this card</span><span>Need help? Ask property reception.</span></footer>
 </div>;
}
export function ArrivalWelcomeCard({settings}){
 const [saved,setSaved]=useState(''),[draft,setDraft]=useState(''),[ack,setAck]=useState(false),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[ready,setReady]=useState(false);
 const load=useCallback(async()=>{
  setLoading(true);setError('');setNotice('');setReady(false);
  try{
   const result=await apiFetch('/hospitality/arrival-card');
   const url=safeSavedArrivalUrl(result.entryUrl);
   setSaved(url);setDraft(url);setAck(false);
   if(result.invalid||result.entryUrl&&!url)setError('The saved link is invalid. Replace it before printing.');
   setReady(true);
  }catch(err){setSaved('');setDraft('');setError(err.message||'Arrival card settings could not load.');}
  finally{setLoading(false);}
 },[]);
 useEffect(()=>{load();},[load]);
 async function save(e){
  e.preventDefault();if(saving||!ready)return;
  if(draft.trim()&&!ack){setError('Confirm this is your public sign-in domain before saving.');return;}
  setSaving(true);setError('');setNotice('');
  try{
   const result=await apiFetch('/hospitality/arrival-card',{method:'PUT',body:JSON.stringify({entryUrl:draft,confirmPublic:ack})});
   const url=safeSavedArrivalUrl(result.entryUrl);
   if(draft.trim()&&!url)throw Error('The saved link was not returned as a valid public HTTPS domain.');
   setSaved(url);setDraft(url);setAck(false);
   setNotice(url?'Public entry link saved. Test the link on a guest phone before printing.':'Public entry link removed. The welcome card is now a preview.');
  }catch(err){setError(err.message||'The entry link was not saved.');}
  finally{setSaving(false);}
 }
 const clean=draft===saved,url=ready&&!loading&&!saving&&clean?saved:'',printable=!!url;
 function printCard(){if(printable)window.print();}
 return <section className="glass-card arrival-admin" aria-label="Arrival welcome QR">
  <header className="arrival-heading"><div><p><QrCode size={16}/> Arrival onboarding</p><h3>Make guests feel at home from the first scan</h3><span>Create a branded QR welcome card for reception, room information packs or orientation.</span></div><button className="btn btn-primary" type="button" disabled={!printable} onClick={printCard}><Printer size={18}/> Print welcome card</button></header>
  <div className="arrival-layout">
   <div className="arrival-editor">
    <div className="arrival-caution"><Info size={19}/><div><strong>{settings?.previewOnly?'Fictional UI review — not publicly deployed':settings?.demo?'Local demo — not publicly deployed':'Verify your deployment before printing'}</strong><p>{settings?.previewOnly?'The review runs locally and changes are fictional and temporary. No public app domain is deployed or verified. Use only your own deployed HTTPS sign-in domain when preparing a real card.':settings?.demo?'The local localhost address cannot be scanned successfully from another phone. A card becomes scannable only after you save a real deployed HTTPS app domain. Demo settings are temporary.':'The QR sends guests to the configured domain. HostelHub does not deploy or test the address; make sure guests can reach your app securely.'}</p></div></div>
    {loading?<p role="status">Loading welcome card settings…</p>:<>
     <form className="arrival-form" onSubmit={save}>
      <label htmlFor="arrival-entry-url">Public property app URL</label>
      <input id="arrival-entry-url" className="input-field" type="url" maxLength={250} value={draft} onChange={e=>{setDraft(e.target.value);setAck(false);setNotice('');setError('');}} placeholder="https://your-property-app.your-domain.ca" autoComplete="off" spellCheck={false} disabled={!ready||saving}/>
      <p>Use the HTTPS domain root only. No login tokens, access codes, guest IDs, paths or query parameters.</p>
      {draft.trim()&&<label className="arrival-confirm"><input type="checkbox" checked={ack} onChange={e=>setAck(e.target.checked)} disabled={saving||!ready}/><span>I confirm this is the intended public property sign-in domain and contains no personal or private access details.</span></label>}
      <div className="arrival-actions"><button className="btn btn-primary" type="submit" disabled={!ready||saving||clean||!!draft.trim()&&!ack}>{saving?'Saving…':draft.trim()?'Save entry link':'Remove entry link'}</button><button className="btn btn-secondary" type="button" onClick={load} disabled={saving}><RefreshCw size={15}/> Reload</button></div>
     </form>
     {error&&<div role="alert" className="arrival-error">{error}</div>}
     {notice&&<div role="status" className="arrival-notice">{notice}</div>}
     {!clean&&<p className="arrival-note">The QR preview and print action are paused while the link has unsaved changes.</p>}
     {printable&&<a href={url} target="_blank" rel="noopener noreferrer" className="arrival-test"><ExternalLink size={15}/> Open saved entry link</a>}
    </>}
    <div className="arrival-launch-check"><Smartphone size={20}/><div><strong>Reception check before putting up cards</strong><ul><li>Open the saved link on another phone using mobile data.</li><li>Make sure the property sign-in page is correct.</li><li>Print and scan one copy before distributing more.</li></ul></div></div>
   </div>
   <div className="arrival-preview"><div className="arrival-preview-label"><span>{printable?'Print-ready preview':'Card design preview'}</span><span>{printable?'Configured link':'QR disabled'}</span></div><Card settings={settings} url={url}/></div>
  </div>
  {printable&&createPortal(<div className="arrival-print-portal" aria-hidden="true"><Card settings={settings} url={url} print/></div>,document.body)}
 </section>;
}
