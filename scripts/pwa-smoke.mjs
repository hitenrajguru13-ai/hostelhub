/* Optional real-browser smoke test against a localhost fixture server.
 * Does not use a live database, real account, or internet connection.
 * Install Playwright separately if needed: npm install --no-save playwright
 */
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {createServer} from 'node:http';
import {readFile,stat,mkdir} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const dist=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../frontend/dist');
const icon=await readFile(path.join(dist,'icons/hostelhub-512.png'));
assert.equal(icon.readUInt32BE(16),512);
assert.equal(icon.readUInt32BE(20),512);
const smallIcon=await readFile(path.join(dist,'icons/hostelhub-192.png'));
assert.equal(smallIcon.readUInt32BE(16),192);
assert.equal(smallIcon.readUInt32BE(20),192);
const manifest=JSON.parse(await readFile(path.join(dist,'manifest.webmanifest'),'utf8'));
assert.equal(manifest.name,'HostelHub — Arrive. Explore. Belong.');
assert.equal(manifest.start_url,'/');assert.equal(manifest.scope,'/');assert.equal(manifest.display,'standalone');
assert.ok(manifest.icons.some(i=>i.sizes==='192x192'));
assert.ok(manifest.icons.some(i=>i.sizes==='512x512'&&i.purpose==='maskable'));
const mime={'.html':'text/html;charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.js':'text/javascript','.css':'text/css','.webmanifest':'application/manifest+json','.webp':'image/webp'};
const settings={region:'CA',country:'Canada',currency:'CAD',locale:'en-CA',timezone:'America/Toronto',district:'Toronto',hostelName:'HostelHub',localDate:'2026-12-26',demo:true,propertyType:'hotel',propertyLabel:'Hotel',features:{residence:false,facilities:true,foodQuality:true},gymRates:{}};
const sampleUser={_id:'fixture-only',name:'Private Demo Guest',role:'student',roomNumber:'Unassigned'};
let probeCount=0;
const fixtures={'/api/public-config':{registrationEnabled:false},'/api/auth/login':{user:sampleUser,token:'fixture-only'},'/api/settings':settings,'/api/weather':{status:'unavailable',message:'Fixture weather unavailable'}};
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1'),pathname=url.pathname;
  if(pathname.startsWith('/api/')){
    res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json');
    if(pathname==='/api/private-probe'){res.end(JSON.stringify({privateFixture:true,request:++probeCount}));return;}
    if(pathname in fixtures){res.end(JSON.stringify(fixtures[pathname]));return;}
    res.statusCode=404;res.end(JSON.stringify({message:'No fixture'}));return;
  }
  const file=path.resolve(dist,'.'+(pathname==='/'?'/index.html':pathname));
  if(!file.startsWith(dist+path.sep)){res.statusCode=404;res.end();return;}
  try{
    if(!(await stat(file)).isFile())throw Error('Not a file');
    res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
    res.end(await readFile(file));
  }catch{res.statusCode=404;res.end('Not found');}
});
const screenshots=process.env.HOSTELHUB_PWA_SCREENSHOTS;
async function capture(page,name){if(screenshots)await page.screenshot({path:path.join(screenshots,name),animations:'disabled'});}
let browser;
try{
 await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{})});
 if(screenshots)await mkdir(screenshots,{recursive:true});
 // Hold the real initial document only for this test: the actual product
 // never forces a delay before rendering its loaded screen.
 const splashContext=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'no-preference'});
 const splash=await splashContext.newPage();
 await splash.route('**/assets/*.js',route=>route.abort());
 await splash.goto(origin);await splash.getByText('Preparing your stay…',{exact:true}).waitFor();
 await splash.getByText('Arrive. Explore. Belong.',{exact:true}).waitFor();
 assert.equal(await splash.locator('.hh-startup-mark').evaluate(el=>getComputedStyle(el).animationName),'hhLogoArrival');
 assert.equal(await splash.locator('.hh-startup-pulse').evaluate(el=>getComputedStyle(el).animationName),'hhWarmPulse');
 await capture(splash,'HostelHub App Startup.png');
 await splash.emulateMedia({reducedMotion:'reduce'});
 assert.equal(await splash.locator('.hh-startup-mark').evaluate(el=>getComputedStyle(el).animationName),'none');
 assert.equal(await splash.locator('.hh-startup-pulse').evaluate(el=>getComputedStyle(el).display),'none');
 await splashContext.close();
 const context=await browser.newContext({viewport:{width:1280,height:900},reducedMotion:'no-preference'});
 const p=await context.newPage();
 await p.clock.install();
 await p.goto(origin);
 await p.getByRole('heading',{name:'Sign in to your property'}).waitFor();
 await p.getByRole('heading',{name:'Arrive. Explore. Belong.'}).waitFor();
 await p.getByRole('button',{name:'Sign in',exact:true}).last().waitFor();
 const installControl=p.locator('summary[aria-label="Install app"]');
 assert.equal(await installControl.count(),1);
 await installControl.click();
 await p.getByRole('heading',{name:'Install HostelHub'}).waitFor();
 await capture(p,'HostelHub Desktop Installation.png');
 await installControl.click();
 await p.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:15000});
 assert.equal(await p.evaluate(()=>window.isSecureContext),true);
 const cacheAudit=async()=>p.evaluate(async()=>{
   const names=(await caches.keys()).filter(n=>n.startsWith('hostelhub-public-'));
   const entries=[];for(const n of names){const c=await caches.open(n);for(const r of await c.keys())entries.push(new URL(r.url).pathname);}
   return {names,entries:entries.sort()};
 });
 const publicOnly=['/favicon.svg','/icons/apple-touch-icon.png','/icons/hostelhub-192.png','/icons/hostelhub-512.png','/icons/hostelhub-mark.svg','/icons/hostelhub-maskable-512.png','/manifest.webmanifest','/offline.html'].sort();
 assert.deepEqual((await cacheAudit()).entries,publicOnly);
 const session=await context.newCDPSession(p);
 try{
   const parsed=await session.send('Page.getAppManifest');
   assert.equal(parsed.errors?.filter(x=>x.critical).length,0);
   await session.detach();
 }catch(error){if(error.name==='AssertionError')throw error;console.warn('CDP manifest diagnostics unavailable:',error.message);}
 await p.getByLabel('Email address').fill('example@fixture.test');await p.getByLabel('Password',{exact:true}).fill('fixturepass');
 await p.getByRole('button',{name:'Sign in',exact:true}).last().click();
 await p.getByRole('heading',{name:'Welcome, Private'}).waitFor();
 await p.getByText('Arrive. Explore. Belong.',{exact:true}).waitFor();
 assert.equal(await p.locator('.hh-view-enter').evaluate(el=>getComputedStyle(el).animationName),'hhViewArrival');
 // RegionContext refreshes every minute: the same keyed view must survive
 // the update rather than re-running the entry animation on every poll.
 await p.evaluate(()=>{window.__hhTestEntry=document.querySelector('.hh-view-enter');});
 const refreshed=p.waitForResponse(r=>new URL(r.url()).pathname==='/api/settings');
 await p.clock.fastForward(61000);
 await refreshed;
 assert.equal(await p.evaluate(()=>window.__hhTestEntry===document.querySelector('.hh-view-enter')),true);
 await p.emulateMedia({reducedMotion:'reduce'});
 assert.equal(await p.locator('.hh-view-enter').evaluate(el=>getComputedStyle(el).animationName),'none');
 await p.emulateMedia({reducedMotion:'no-preference'});
 const before=await p.evaluate(async()=>Promise.all([fetch('/api/private-probe',{headers:{Authorization:'Bearer fixture-only'}}).then(r=>r.json()),fetch('/api/private-probe').then(r=>r.json())]));
 assert.notEqual(before[0].request,before[1].request);
 assert.deepEqual((await cacheAudit()).entries,publicOnly);
 await p.setViewportSize({width:390,height:844});
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
 // Browser loses connection while signed in: private workspace must unmount.
 await context.setOffline(true);
 await p.getByRole('heading',{name:'You’re offline.'}).waitFor();
 assert.equal(await p.locator('.hh-startup-pulse').count(),0);
 assert.equal(await p.getByText('Private Demo Guest').count(),0);
 // A cold offline navigation independently exercises the service worker.
 await p.reload();
 await p.getByRole('heading',{name:"You're offline."}).waitFor();
 assert.equal(await p.locator('[data-hostelhub-offline="v3.5.0"]').count(),1);
 await capture(p,'HostelHub Mobile Offline.png');
 assert.equal(await p.getByText('Private Demo Guest').count(),0);
 const fails=await p.evaluate(async()=>{try{await fetch('/api/private-probe');return false;}catch{return true;}});
 assert.equal(fails,true);
 assert.deepEqual((await cacheAudit()).entries,publicOnly);
 await context.setOffline(false);
 await p.getByRole('link',{name:'Try again'}).click();
 await p.getByRole('heading',{name:'Welcome, Private'}).waitFor();
 assert.deepEqual((await cacheAudit()).entries,publicOnly);
 console.log('PWA fixture browser PASS: manifest, app icons, branded splash motion, reduced-motion opt-out, stable view refresh, install instructions, controlled service worker, exact public-only cache, signed-in offline gate, cold offline fallback, API not cached, reconnect, mobile overflow.');
}finally{
 await browser?.close();await new Promise(resolve=>server.close(resolve));
}
