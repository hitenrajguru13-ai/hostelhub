import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ArrowRight,Bot,CalendarDays,CheckCircle2,ChevronRight,ClipboardList,Compass,ExternalLink,Globe2,Headphones,Info,LifeBuoy,Mail,MapPin,MessageCircle,Phone,Send,Settings,ShieldCheck,UserRound,Wifi,Bus,Clock} from 'lucide-react';
import {useAuth} from '../context/AuthContext';
import {useRegion} from '../context/RegionContext';
import {apiFetch} from '../services/api';
import {ServiceRequests} from './ServiceRequests';
import './HelpDesk.css';
import {helpLanguages} from './helpLanguages';
const blank={label:'Property reception',phone:'',email:'',hours:'',location:''};
const starterFor=language=>({role:'assistant',mode:'guide',language,message:helpLanguages[language].starter,sources:[]});
const questionIcons=[Bus,CalendarDays,Wifi,Compass];
const tabs={guide:'Open local guide',facilities:'View activities',transit:'View transportation',dashboard:'View dashboard'};
const safeHttps=url=>{try{const x=new URL(url);return x.protocol==='https:'&&!x.username&&!x.password;}catch{return false;}};
function ContactPanel({config,error,loading,admin,refresh,onRequest}){
 const [edit,setEdit]=useState(null),[saving,setSaving]=useState(false),[formError,setFormError]=useState(''),[notice,setNotice]=useState('');
 const contact=config?.contact||blank;
 const phone=/^\+[1-9]\d{7,14}$/.test(contact.phone)?contact.phone:'';
 const email=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)?contact.email:'';
 async function save(e){e.preventDefault();setSaving(true);setFormError('');setNotice('');try{await apiFetch('/concierge/config',{method:'PUT',body:JSON.stringify(edit)});setEdit(null);await refresh();setNotice('Published reception contact saved.');}catch(err){setFormError(err.message);}finally{setSaving(false);}}
 return <aside className="help-contact" id="help-reception" tabIndex={-1}>
  <div className="help-contact-top"><span className="help-contact-avatar"><Headphones size={26}/></span><span className="help-overline">Human support</span><h3>{contact.label||'Property reception'}</h3><p>Need a real person? Reach the property team directly, or send a non-urgent request.</p></div>
  {loading?<p className="help-muted" role="status">Loading reception details…</p>:error?<div className="help-warning" role="alert">Reception details could not load. <button type="button" onClick={refresh} className="help-link">Retry</button></div>:<>
   {contact.hours&&<p className="help-contact-detail"><Clock size={16}/><span>{contact.hours} · property local</span></p>}
   {contact.location&&<p className="help-contact-detail"><MapPin size={16}/><span>{contact.location}</span></p>}
   <div className="help-contact-actions">
    {phone?<a className="btn btn-primary" href={'tel:'+phone}><Phone size={17}/> Call representative</a>:<p className="help-muted">No public reception number has been configured.</p>}
    {email&&<a className="btn btn-secondary" href={'mailto:'+encodeURIComponent(email).replace(/%40/g,'@')}><Mail size={17}/> Email reception</a>}
    <button className="btn btn-secondary" type="button" onClick={onRequest}><ClipboardList size={17}/> Open service requests <ChevronRight size={16}/></button>
   </div>
   <p className="help-small">Calls use your phone’s dialer. Requests are not instant messaging; staff can respond through the property workflow.</p>
  </>}
  {admin&&<><button className="btn btn-secondary help-configure" disabled={loading||saving} onClick={()=>{setEdit({...blank,...contact});setNotice('');}}><Settings size={17}/> Configure reception</button>
   {edit&&<form className="help-contact-form" onSubmit={save}><p>Publish a verified business contact that guests may use. Do not enter personal or private numbers.</p>
    {[['label','Representative / team name',80,'Property reception'],['phone','Public phone (international +country code)',40,'+14165550123'],['email','Public email (optional)',150,''],['hours','Staffed hours (optional)',160,'e.g. Mon–Fri, 9 am–5 pm'],['location','Reception location (optional)',160,'e.g. Main entrance']].map(([key,label,max,placeholder])=><label key={key}>{label}<input className="input-field" value={edit[key]} required={key==='label'} maxLength={max} type={key==='email'?'email':key==='phone'?'tel':'text'} placeholder={placeholder} onChange={e=>setEdit(old=>({...old,[key]:e.target.value}))}/></label>)}
    {formError&&<p className="help-warning" role="alert">{formError}</p>}<div className="help-contact-actions"><button className="btn btn-primary" disabled={saving}>{saving?'Saving…':'Save reception details'}</button><button className="btn btn-secondary" type="button" onClick={()=>setEdit(null)}>Cancel</button></div>
   </form>}
   {notice&&<p className="help-success" role="status"><CheckCircle2 size={16}/>{notice}</p>}
  </>}
  <div className="help-emergency"><Info size={17}/><p>In an emergency, contact local emergency services directly. This chat is not an emergency line.</p></div>
 </aside>;
}
export function HelpDesk({onNavigate}){
 const {activeRole}=useAuth(),{settings}=useRegion();const admin=activeRole==='admin';
 const [view,setView]=useState(admin?'requests':'chat'),[config,setConfig]=useState(null),[configError,setConfigError]=useState(''),[configLoading,setConfigLoading]=useState(true);
 const [language,setLanguage]=useState('en'),[messages,setMessages]=useState([starterFor('en')]),[question,setQuestion]=useState(''),[busy,setBusy]=useState(false),[useAI,setUseAI]=useState(false),[error,setError]=useState(''),[requestDraft,setRequestDraft]=useState(null);
 const strings=helpLanguages[language];
 const supportedLanguages=config?.languages?.filter(item=>helpLanguages[item.code])||Object.entries(helpLanguages).map(([code,data])=>({code,name:data.name}));
 const logRef=useRef(null),inputRef=useRef(null);
 const refresh=useCallback(async()=>{setConfigLoading(true);setConfigError('');try{setConfig(await apiFetch('/concierge/config'));return true;}catch(e){setConfigError(e.message);return false;}finally{setConfigLoading(false);}},[]);
 useEffect(()=>{refresh();},[refresh]);
 useEffect(()=>{if(logRef.current)logRef.current.scrollTop=logRef.current.scrollHeight;},[messages,busy]);
 async function ask(text){
  const q=text.trim();if(!q||q.length>500||busy)return;
  const questionLanguage=language;
  setBusy(true);setError('');setQuestion('');setMessages(old=>[...old.slice(-20),{role:'user',message:q,language:questionLanguage}]);
  try{
   const answer=await apiFetch('/concierge/ask',{method:'POST',body:JSON.stringify({question:q,language:questionLanguage,useAI:!!(questionLanguage==='en'&&config?.aiAvailable&&useAI)})});
   setMessages(old=>[...old.slice(-20),{role:'assistant',...answer}]);
  }catch(e){
   setError(e.message||'The assistant is unavailable.');
   setMessages(old=>[...old.slice(-20),{role:'assistant',mode:'handoff',message:helpLanguages[questionLanguage].failure,language:questionLanguage,sources:[],handoff:true,requestCategory:'guest_services'}]);
  }finally{setBusy(false);inputRef.current?.focus();}
 }
 const showRequests=()=>{setRequestDraft(null);setView('requests');};
 const createRequest=(category='guest_services')=>{setRequestDraft({category,key:Date.now()});setView('requests');};
 const switchLanguage=e=>{const code=e.target.value;if(!helpLanguages[code]||busy)return;setLanguage(code);setUseAI(false);setQuestion('');setError('');setMessages([starterFor(code)]);};
 const talkToStaff=()=>{const panel=document.getElementById('help-reception');panel?.scrollIntoView({block:'start',behavior:'auto'});panel?.focus({preventScroll:true});};
 function go(tab){if(typeof onNavigate==='function'&&tabs[tab])onNavigate(tab);}
 return <div className="help-page">
  <header className="help-hero"><div><span className="help-overline"><LifeBuoy size={15}/> Your stay, made easier</span><h2>How can we help?</h2><p>Multilingual local guide, reception handover and service request tracking in one place.</p></div><div className="help-hero-icon"><MessageCircle size={40} strokeWidth={1.5}/></div></header>
  <div className="help-tabs" role="group" aria-label="Help desk options"><button type="button" className={view==='chat'?'active':''} aria-pressed={view==='chat'} onClick={()=>setView('chat')}><Bot size={19}/> Concierge chat</button><button type="button" className={view==='requests'?'active':''} aria-pressed={view==='requests'} onClick={showRequests}><ClipboardList size={19}/>{admin?'Staff service requests':'My service requests'}</button><button type="button" className="help-human-jump" onClick={talkToStaff}><Headphones size={18}/> Talk to staff</button></div>
  <div className="help-grid">
   <div className="help-main">
    {view==='chat'?<section className="help-chat" aria-label="Concierge chat">
     <header className="help-chat-heading"><span className="help-bot-icon"><Bot size={25}/></span><div><h3>HostelHub concierge</h3><p>{language==='en'&&config?.aiAvailable&&useAI?'AI-assisted guide matching':'Property guide assistant'}</p></div><span className="help-status"><ShieldCheck size={14}/> Guide based</span></header>
     <div className="help-language"><label><Globe2 size={17}/> Assistant language<select className="input-field" aria-label="Assistant language" value={language} onChange={switchLanguage} disabled={busy}>{supportedLanguages.map(item=><option key={item.code} value={item.code}>{item.name}</option>)}</select></label><div lang={language}><p>{strings.limited}</p><small>{strings.clear}</small></div></div>
     <div className="help-messages" role="log" aria-live="polite" aria-label="Chat conversation" ref={logRef}>
      {messages.map((m,i)=><article className={'help-message '+(m.role==='user'?'help-user':'help-assistant')} key={i}>
       {m.role!=='user'&&<span className="help-bubble-avatar"><Bot size={16}/></span>}
       <div className="help-bubble" lang={m.language||language}><p>{m.message}</p>{m.role==='assistant'&&m.mode==='ai'&&<small className="help-mode">AI assisted · published records</small>}{m.aiUnavailable&&<small className="help-mode">AI matching unavailable; showing local guide matches.</small>}
        {!!m.sources?.length&&<div className="help-sources"><small className="help-mode">{helpLanguages[m.language||language]?.published}</small>{m.sources.map(s=><section key={s.id} className="help-source"><div><strong>{s.title}</strong>{s.example&&<span className="help-example">Illustrative sample</span>}</div><p>{s.details}</p><div className="help-source-links">{tabs[s.tab]&&<button type="button" className="help-link" onClick={()=>go(s.tab)}>{tabs[s.tab]} <ArrowRight size={14}/></button>}{safeHttps(s.url)&&<a href={s.url} target="_blank" rel="noopener noreferrer" className="help-link">Official / published site <ExternalLink size={13}/></a>}</div></section>)}</div>}
        {m.handoff&&<div className="help-handoff-actions"><button type="button" className="btn btn-secondary help-handoff" onClick={talkToStaff}><UserRound size={16}/> {helpLanguages[m.language||language]?.reception}</button>{!m.urgent&&!m.private&&<><button type="button" className="btn btn-primary help-handoff" onClick={()=>m.track?showRequests():createRequest(m.requestCategory)}><ClipboardList size={16}/> {helpLanguages[m.language||language]?.[m.track?'track':'request']}</button>{!m.track&&<button type="button" className="help-link" onClick={showRequests}>{helpLanguages[m.language||language]?.track}</button>}</>}</div>}
       </div>
      </article>)}
      {busy&&<p className="help-thinking" role="status">{strings.looking}</p>}
     </div>
     <div className="help-suggestions" aria-label="Suggested questions">{strings.questions.map((q,i)=>({q,i,Icon:questionIcons[i]})).filter(({i})=>i!==1||settings?.features?.facilities).map(({q,Icon})=><button key={q} type="button" lang={language} disabled={busy} onClick={()=>ask(q)}><Icon size={15}/>{q}</button>)}</div>
     {error&&<p className="help-warning help-chat-error" role="alert">{error}</p>}
     <form className="help-compose" onSubmit={e=>{e.preventDefault();ask(question);}}><input ref={inputRef} className="input-field" aria-label="Your question" value={question} onChange={e=>setQuestion(e.target.value)} maxLength={500} placeholder={strings.placeholder} lang={language} disabled={busy}/><button className="btn btn-primary" type="submit" aria-label="Send question" title="Send question" disabled={busy||!question.trim()}><Send size={18}/></button></form>
     <div className="help-privacy">{config?.aiAvailable&&language==='en'?<label><input type="checkbox" checked={useAI} onChange={e=>setUseAI(e.target.checked)}/><span>Use AI matching (sends your question and relevant public-guide records to OpenAI).</span></label>:<p><Info size={14}/> {language==='en'?'Guide-only mode. The property can enable AI matching with its own API configuration.':'Local multilingual matching; your question is not sent to an external AI service.'}</p>}<p>Don't include identity documents, passwords, health or payment information. Chats aren't saved by HostelHub.</p></div>
    </section>:<ServiceRequests initialDraft={requestDraft}/>}
   </div><ContactPanel config={config} loading={configLoading} error={configError} refresh={refresh} admin={admin} onRequest={showRequests}/>
  </div>
 </div>;
}
