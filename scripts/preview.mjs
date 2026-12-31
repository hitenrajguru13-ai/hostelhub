/**
 * Loopback-only, no-database UI reviewer. Builds the real React app in a
 * temporary directory with fictional Firebase config and same-origin API.
 * No application data is read/written from files or external services.
 */
import {createServer} from 'node:http';
import {mkdtemp,readFile,rm,stat} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createPreviewApi,PREVIEW_ACCOUNTS} from './preview-api.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),frontend=path.join(root,'frontend');
const port=Number(process.env.HOSTEL_PREVIEW_PORT||5002);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('HOSTEL_PREVIEW_PORT must be an integer between 1024 and 65535.');
// The preview must not consume any real .env API url or Firebase credentials.
const buildEnv={...process.env,VITE_API_URL:'/api',VITE_ENABLE_DEMO_ROLE:'false',
 VITE_FIREBASE_API_KEY:'FictionalPreviewKeyNotForRealService',VITE_FIREBASE_AUTH_DOMAIN:'preview.invalid',VITE_FIREBASE_PROJECT_ID:'hostelhub-ui-preview',
 VITE_FIREBASE_STORAGE_BUCKET:'preview.invalid',VITE_FIREBASE_MESSAGING_SENDER_ID:'1234567890',VITE_FIREBASE_APP_ID:'1:1234567890:web:fictional'};
const npm=process.env.npm_execpath?process.execPath:(process.platform==='win32'?'npm.cmd':'npm');
const npmPrefix=process.env.npm_execpath?[process.env.npm_execpath]:[];
function run(args){const r=spawnSync(npm,[...npmPrefix,...args],{cwd:frontend,stdio:'inherit',env:buildEnv,shell:process.platform==='win32'&&!process.env.npm_execpath});if(r.error||r.status!==0)throw Error('Frontend setup/build failed. Run the documented npm install from the frontend if needed.');}
const dist=await mkdtemp(path.join(tmpdir(),'hostelhub-preview-'));
let server;
const cleanup=async()=>{if(server?.listening)await new Promise(resolve=>server.close(resolve));await rm(dist,{recursive:true,force:true});};
try{
 if(!existsSync(path.join(frontend,'node_modules','vite','package.json')))run(['install','--no-audit','--no-fund','--ignore-scripts']);
 console.log('Building the real HostelHub interface for local fictional review…');
 run(['run','build','--','--outDir',dist,'--emptyOutDir']);
 const api=createPreviewApi(),hostnames=new Set(['localhost:'+port,'127.0.0.1:'+port]),origins=new Set([...hostnames].map(h=>'http://'+h));
 const type={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.ico':'image/x-icon','.woff2':'font/woff2'};
 function error(res,status,message){res.writeHead(status,{'Content-Type':'application/json;charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify({message,previewOnly:true}));}
 server=createServer(async(req,res)=>{
  // Literal loopback listener plus Host/Origin validation prevents serving on
  // a public interface or accepting simple cross-origin/rebinding attempts.
  if(!hostnames.has(String(req.headers.host||'')))return error(res,403,'This preview permits only its localhost address.');
  if(req.headers.origin&&!origins.has(req.headers.origin))return error(res,403,'Cross-origin preview requests are disabled.');
  if(req.headers['sec-fetch-site']==='cross-site')return error(res,403,'Cross-site preview requests are disabled.');
  // Keep all scripted network calls local. Published links may be opened
  // intentionally by the reviewer; the preview app itself fetches no live data.
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data: blob:; font-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; worker-src 'self'");
  res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-store');
  let url;try{url=new URL(req.url,'http://127.0.0.1:'+port)}catch{return error(res,400,'Invalid preview URL.');}
  if(url.pathname==='/api'||url.pathname.startsWith('/api/'))return api(req,res,url);
  if(req.method!=='GET'&&req.method!=='HEAD')return error(res,405,'Unsupported preview method.');
  try{
   let segment;try{segment=decodeURIComponent(url.pathname)}catch{return error(res,400,'Bad preview path.');}
   const file=path.resolve(dist,'.'+(segment==='/'?'/index.html':segment));
   if(!file.startsWith(dist+path.sep))return error(res,404,'File not found.');
   if(!(await stat(file)).isFile())return error(res,404,'File not found.');
   const body=await readFile(file);res.setHeader('Content-Type',type[path.extname(file)]||'application/octet-stream');
   if(req.method==='HEAD')res.end();else res.end(body);
  }catch{return error(res,404,'Preview file not found.');}
 });
 await new Promise((resolve,reject)=>server.once('error',reject).listen(port,'127.0.0.1',resolve));
 console.log('\nHOSTELHUB LOCAL UI PREVIEW — FICTIONAL DATA ONLY');
 console.log('Open http://127.0.0.1:'+port+' (this computer only; no public deployment).');
 for(const a of PREVIEW_ACCOUNTS)console.log(a.label+': '+a.email+' / '+a.password);
 console.log('No MongoDB, real sign-in, live TTC/weather, external AI, messages, or durable server writes. Server changes reset when stopped; device checklist progress may persist in browser storage.');
 console.log('Use npm start separately for the full database-backed app. Ctrl+C stops this preview.');
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{cleanup().finally(()=>process.exit(0));});
}catch(error){console.error('Local preview could not start:',error.message);await cleanup();process.exitCode=1;}
