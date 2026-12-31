import React,{createContext,useContext,useEffect,useState} from 'react';
import {Download,Smartphone} from 'lucide-react';
import './PwaInstall.css';

const PwaContext=createContext(null);
function standalone(){
  return !!(window.navigator.standalone||window.matchMedia('(display-mode: standalone)').matches);
}
export function BrandMark({className=''}) {
  return <img className={'hh-logo-image '+className} src="/icons/hostelhub-mark.svg" width="48" height="48" aria-hidden="true" alt=""/>;
}
export function StartupScreen({offline=false}) {
  // Match the static document's first-paint timing. Hydration/loading does
  // not restart its brand arrival animation; subsequent loads skip it.
  const [elapsed]=useState(()=>Math.min(550,performance.now()));
  return <div className={'hh-startup'+(offline?' hh-startup--offline':' hh-startup--loading')} style={{'--hh-motion-elapsed':`-${elapsed}ms`}}>
    <div className="hh-startup-brand">
      <div className="hh-startup-mark" aria-hidden="true"><BrandMark/>{!offline&&<span className="hh-startup-pulse"/>}</div>
      <strong className="hh-startup-wordmark">HostelHub</strong>
      <p className="hh-startup-tagline">Arrive. Explore. Belong.</p>
    </div>
    {offline?<>
      <h1>You’re offline.</h1>
      <p role="status" aria-live="polite">Reconnect to access your property workspace, weather, transit and concierge.</p>
      <button type="button" onClick={()=>window.location.reload()}>Try again</button>
      <p className="hh-offline-privacy">Private workspace content isn't stored in the offline cache. Requests aren't queued while offline.</p>
    </>:<p className="hh-startup-message" role="status" aria-live="polite">Preparing your stay…</p>}
  </div>;
}
export function PwaProvider({children}){
  const [online,setOnline]=useState(()=>navigator.onLine);
  const [installed,setInstalled]=useState(standalone);
  const [prompt,setPrompt]=useState(null);
  const [notice,setNotice]=useState('');
  useEffect(()=>{
    const status=()=>setOnline(navigator.onLine);
    const media=window.matchMedia('(display-mode: standalone)');
    const checkInstalled=()=>setInstalled(standalone());
    const onPrompt=event=>{event.preventDefault();setPrompt(event);};
    const onInstalled=()=>{setInstalled(true);setPrompt(null);setNotice('HostelHub was installed.');};
    window.addEventListener('online',status);
    window.addEventListener('offline',status);
    window.addEventListener('beforeinstallprompt',onPrompt);
    window.addEventListener('appinstalled',onInstalled);
    media.addEventListener?.('change',checkInstalled);
    // Synchronize in case connectivity changed between initial render and mount.
    status();checkInstalled();
    return ()=>{
      window.removeEventListener('online',status);
      window.removeEventListener('offline',status);
      window.removeEventListener('beforeinstallprompt',onPrompt);
      window.removeEventListener('appinstalled',onInstalled);
      media.removeEventListener?.('change',checkInstalled);
    };
  },[]);
  async function install(){
    if(!prompt)return;
    setPrompt(null);
    setNotice('');
    try{
      await prompt.prompt();
      const choice=await prompt.userChoice;
      if(choice?.outcome==='accepted')setNotice('Installation accepted. Open HostelHub from your app launcher when your browser finishes.');
      else setNotice('Installation was dismissed. You can use your browser menu to install later.');
    }catch{setNotice('Use your browser menu to install HostelHub.');}
  }
  // Private screens are unmounted immediately on the browser's offline event.
  // Reconnection remounts the app and refetches its server-side data.
  return <PwaContext.Provider value={{installed,prompt,install,notice}}>{online?children:<StartupScreen offline/>}</PwaContext.Provider>;
}
export function InstallAppControl({header=false}){
  const ctx=useContext(PwaContext);
  if(!ctx||ctx.installed)return null;
  return <details className={'hh-install-control'+(header?' hh-install-header':'')}>
    <summary aria-label="Install app" title="Install app"><Download size={17} aria-hidden="true"/><span>Install app</span></summary>
    <section className="hh-install-panel" aria-label="How to install HostelHub">
      <h3><Smartphone size={19} aria-hidden="true"/> Install HostelHub</h3>
      <p>Add the web app to your home screen or desktop. It opens in an app-like window.</p>
      {ctx.prompt&&<button type="button" className="btn btn-primary hh-install-now" onClick={ctx.install}>Install now</button>}
      <ul>
        <li><b>iPhone or iPad:</b> Safari → Share → Add to Home Screen → Open as Web App, if shown.</li>
        <li><b>Android:</b> Chrome menu → Add to Home screen or Install app.</li>
        <li><b>Computer:</b> Chrome or Edge → install icon or menu → Install app or Install this site as an app.</li>
      </ul>
      <p className="hh-install-caveat">Requires a supported browser and a secure HTTPS address (localhost works on your own computer). Internet access and a running HostelHub server are required to use property data. This is a web app, not an App Store or Play Store release.</p>
      {ctx.notice&&<p role="status" className="hh-install-notice">{ctx.notice}</p>}
    </section>
  </details>;
}
