/**
 * Build a browser-only portfolio demonstration from the REAL HostelHub UI and
 * the local preview fixture. Never publish the database-backed API.
 * Usage from the repository: npm --prefix frontend ci; node scripts/build-browser-demo.mjs
 * Outputs browser-demo-dist/ (upload only this directory to static hosting).
 */
import {readFileSync,writeFileSync,cpSync,mkdtempSync,rmSync,symlinkSync,existsSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const target=resolve(root,'browser-demo-dist');
const tmp=mkdtempSync(join(root,'.browser-demo-'));
const orig=join(root,'frontend');
const f=join(tmp,'frontend');
const read=p=>readFileSync(p,'utf8');
const write=(p,s)=>writeFileSync(p,s);
const edit=(p,fn)=>write(join(f,p),fn(read(join(f,p))));
const replace=(s,from,to)=>{if(!s.includes(from))throw Error('Expected source fragment missing: '+from.slice(0,100));return s.replace(from,to);};
try {
 if(!existsSync(join(orig,'node_modules','vite')))throw Error('Run npm --prefix frontend ci first.');
 cpSync(orig,f,{recursive:true,filter:p=>!['node_modules','dist','.env','.env.local','.env.production'].includes(p.split('/').pop())&&!p.split('/').pop().startsWith('.env.')});
 symlinkSync(join(orig,'node_modules'),join(f,'node_modules'),'dir');
 const utils=['propertyConfig','hostelRegion','transitDirectory','hospitalityDesk','facilities','welcomeGuide','foodQuality','conciergeLanguages','concierge','notices'];
 let code='// Generated from the audited local fixture and normalizers. No network or database.\nconst registry=Object.create(null);\nconst process={env:{}};\n';
 for(const name of utils){
  const source=read(join(root,'backend/utils',name+'.js'));
  code+='registry['+JSON.stringify(name)+']=(function(){const module={exports:{}}; const require=key=>{if(!Object.hasOwn(registry,key.replace(/^\\.\\//,"")))throw Error("Unavailable in browser demo");return registry[key.replace(/^\\.\\//,"")];};\n'+source+'\nreturn module.exports;})();\n';
 }
 let preview=read(join(root,'scripts/preview-api.mjs'));
 preview=replace(preview,"import {createRequire} from 'node:module';\nimport {randomBytes} from 'node:crypto';\nconst require=createRequire(import.meta.url);","const require=key=>{const name=key.split('/').pop().replace(/\\.js$/,'');if(!Object.hasOwn(registry,name))throw Error('Unavailable in browser demo');return registry[name];};");
 // Original local preview uses a server-side byte stream; browser-only input is JSON from the UI.
 const start=preview.indexOf('const readJSON=async req=>{'),end=preview.indexOf('\nfunction write(',start);
 if(start<0||end<0)throw Error('Preview adapter signature changed');
 preview=preview.slice(0,start)+`const readJSON=async req=>{
 if(!String(req.headers['content-type']||'').toLowerCase().startsWith('application/json'))fail(415,'Send JSON only to the demo API.');
 if(new TextEncoder().encode(req.body||'').length>32768)fail(413,'Preview request is too large.');
 try{const result=JSON.parse(req.body||'{}');if(!result||typeof result!=='object'||Array.isArray(result))fail(400,'Expected an object.');return result;}catch(e){if(e.status)throw e;fail(400,'Invalid JSON request.');}
};`+preview.slice(end);
 preview=preview.replaceAll("randomBytes(12).toString('hex')","Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('')");
 preview=preview.replaceAll('Restart to reset.','Refresh this page to reset.').replaceAll('local UI preview','browser demo').replaceAll('Fictional local visual review; no external services or real data.','Public portfolio demo; fictional data only. Changes reset on refresh.');
 code+=preview+`\nconst handler=createPreviewApi();
export async function demoFetch(endpoint,options={}){
 if(options.signal?.aborted)throw new DOMException('Aborted','AbortError');
 if(typeof endpoint!=='string'||!endpoint.startsWith('/api/')||endpoint.startsWith('//'))throw Error('Demo API only.');
 const url=new URL(endpoint,'https://preview.invalid');
 if(url.origin!=='https://preview.invalid')throw Error('External API requests disabled.');
 const headers={};for(const [k,v] of Object.entries(options.headers||{}))headers[k.toLowerCase()]=v;
 const req={headers,method:options.method||'GET',body:options.body||''};
 let status=500,body='{}';
 await handler(req,{writeHead(code){status=code;},end(value){body=value;}},url);
 if(options.signal?.aborted)throw new DOMException('Aborted','AbortError');
 return {ok:status>=200&&status<300,status,json:async()=>JSON.parse(body)};
}
`;
 write(join(f,'src/services/browser-demo-api.js'),code);
 write(join(f,'src/services/demo-memory.js'),"const entries=new Map(); export const demoStorage={getItem:k=>entries.has(k)?entries.get(k):null,setItem:(k,v)=>entries.set(k,String(v)),removeItem:k=>entries.delete(k),clear:()=>entries.clear()};\n");
 for(const p of ['context/AuthContext.jsx','context/RegionContext.jsx','pages/First48Hours.jsx','pages/WelcomeGuide.jsx','services/api.js']){
  edit('src/'+p,s=>"import {demoStorage} from '"+(p.startsWith('services/')?'./':'../services/')+"demo-memory.js';\n"+s.replaceAll('window.localStorage','demoStorage').replaceAll('localStorage','demoStorage'));
 }
 edit('src/services/api.js',s=>replace(replace(s,"const API_BASE = import.meta.env.VITE_API_URL || '/api';","import {demoFetch} from './browser-demo-api.js';\nconst API_BASE = '/api';"),'await fetch(','await demoFetch('));
 edit('src/context/AuthContext.jsx',s=>replace(s,"import { auth, googleProvider } from '../firebase';\nimport { signInWithPopup, signOut as fbSignOut, signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';","const auth=null, googleProvider=null;\nconst fbSignOut=async()=>{}; const signInWithPopup=async()=>{throw Error('External authentication is disabled in this demo.');};"));
 edit('src/main.jsx',s=>s.slice(0,s.indexOf('// Register only built apps'))+'\n// No service worker: this demo must never affect other portfolio pages.\n');
 edit('src/components/PwaInstall.jsx',s=>replace(s,'src="/icons/hostelhub-mark.svg"',"src={import.meta.env.BASE_URL+'icons/hostelhub-mark.svg'}").replace(/  if\(!ctx\|\|ctx\.installed\)return null;/,'  return null; // Installation intentionally disabled in the public demo.'));
 edit('src/App.jsx',s=>replace(s,'<strong>Private UI review</strong><span>Fictional data only · Changes reset when the preview server stops · No live tracking, weather or real database</span>','<strong>Interactive portfolio demo</strong><span>Fictional data only (do not enter real details) · Changes reset on refresh · No live tracking, weather or real database</span><a href="../hostelhub.html" style={{color:"inherit",textDecoration:"underline"}}>Back to case study</a>'));
 edit('src/pages/Login.jsx',s=>s.replaceAll('Private UI review accounts','Public demo roles').replaceAll('PRIVATE UI REVIEW','INTERACTIVE PORTFOLIO DEMO').replaceAll('Changes are temporary. Do not enter real guest details.','Choose either role. Changes reset when you refresh. Please use fictional information only.').replaceAll('Sign in to your property','Explore HostelHub').replaceAll('UI review mode uses fictional data only, not a real login system.','Public demo · No real accounts, bookings or external services.').replace('<div className="login-tabs">','<div hidden style={{display:"none"}} className="login-tabs">').replace('<form className="login-fields" onSubmit={submit}>','<form hidden style={{display:"none"}} className="login-fields" onSubmit={submit}>').replace('<InstallAppControl/>','<p><a style={{color:"#176650",fontWeight:600}} href="../hostelhub.html">Back to portfolio case study</a></p>'));
 edit('src/pages/HelpDesk.jsx',s=>s.replaceAll("href={'tel:'+phone}","aria-disabled=\"true\"").replaceAll("href={'mailto:'+encodeURIComponent(email).replace(/%40/g,'@')}","aria-disabled=\"true\"").replaceAll('Call representative</a>','Call representative (demo only)</a>').replaceAll('Email reception</a>','Email reception (demo only)</a>'));
 edit('src/pages/WelcomeGuide.jsx',s=>s.replaceAll('Progress is stored on this device.','Progress is temporary and resets on refresh.'));
 edit('src/pages/First48Hours.jsx',s=>s.replaceAll('saved on this device','temporary for this visit').replaceAll('stored on this device','temporary for this visit'));
 edit('index.html',s=>s.replace(/\s*<link rel="manifest"[^>]*>/,'').replace('<title>HostelHub | Arrive. Explore. Belong.</title>','<meta http-equiv="Content-Security-Policy" content="default-src \'self\'; script-src \'self\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data: blob:; font-src \'self\' data:; connect-src \'self\'; object-src \'none\'; base-uri \'none\'; form-action \'none\'; worker-src \'none\'"/>\n    <title>HostelHub | Interactive portfolio demo</title>'));
 // Remove installation artifacts entirely from static hosting.
 for(const name of ['sw.js','manifest.webmanifest','offline.html'])rmSync(join(f,'public',name),{force:true});
 const built=spawnSync(process.execPath,[join(orig,'node_modules/vite/bin/vite.js'),'build','--base','./','--outDir',target,'--emptyOutDir'],{cwd:f,stdio:'inherit',env:{...process.env,VITE_API_URL:'',VITE_ENABLE_DEMO_ROLE:'false'}});
 if(built.status!==0)throw Error('Demo build failed.');
 write(join(target,'.nojekyll'),'');
 console.log('Browser demo built:',target);
}finally{rmSync(tmp,{recursive:true,force:true});}
