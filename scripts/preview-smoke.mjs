/* Launch the actual no-database preview in a subprocess, verify its API and
 * built React screens on real loopback Chromium. Optional Playwright needed.
 * No real login, data or database. Stops preview and resets fixtures afterward. */
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const port=5123,origin='http://127.0.0.1:'+port;
const child=spawn(process.execPath,[path.join(root,'scripts/preview.mjs')],{cwd:root,env:{...process.env,HOSTEL_PREVIEW_PORT:String(port)},stdio:['ignore','pipe','pipe']});
let output='';
child.stdout.on('data',chunk=>output+=chunk);child.stderr.on('data',chunk=>output+=chunk);
async function call(route,{token,method='GET',body,originHeader}={}){
 const headers={...(token?{Authorization:'Bearer '+token}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{}),...(originHeader?{Origin:originHeader}:{})};
 const res=await fetch(origin+'/api'+route,{method,headers,...(body!==undefined?{body:JSON.stringify(body)}:{})});
 assert.match(res.headers.get('cache-control')||'',/no-store/);return {status:res.status,data:await res.json()};
}
const loginAPI=async role=>{
 const r=await call('/auth/login',{method:'POST',body:{email:role+'@preview.invalid',password:'preview123'}});
 assert.equal(r.status,200);assert.equal(r.data.user.role,role==='guest'?'student':'admin');return r.data.token;
};
let browser;
try{
 for(let i=0;i<300&&!output.includes('HOSTELHUB LOCAL UI PREVIEW');i++){
  if(child.exitCode!==null)throw Error('Preview failed: '+output);
  await new Promise(r=>setTimeout(r,100));
 }
 assert.ok(output.includes('HOSTELHUB LOCAL UI PREVIEW'),output);
 assert.equal((await call('/settings')).status,401);
 assert.equal((await call('/public-config',{originHeader:'https://example.invalid'})).status,403);
 assert.equal((await call('/auth/login',{method:'POST',body:{email:'guest@preview.invalid',password:'wrong'}})).status,401);
 const guest=await loginAPI('guest'),admin=await loginAPI('admin');
 const s=(await call('/settings',{token:guest})).data;assert.equal(s.previewOnly,true);
 assert.equal((await call('/hospitality/rooms',{token:guest})).status,403);
 assert.equal((await call('/food-quality',{token:guest})).status,403);
 assert.equal((await call('/auth/register',{method:'POST',body:{}})).status,403);
 assert.equal((await call('/auth/sync',{method:'POST',body:{}})).status,403);
 assert.equal((await call('/weather',{token:guest})).data.previewOnly,true);
 const tracker=(await call('/transit-live',{token:guest})).data;assert.equal(tracker.previewOnly,true);assert.ok(tracker.vehicles.every(v=>v.vehicleId.startsWith('SIM-')));
 const access=(await call('/welcome-guide?category='+encodeURIComponent('Accessibility & inclusion'),{token:guest})).data.entries;assert.ok(access.length&&access.every(r=>r.isExample&&r.category==='Accessibility & inclusion'&&r.accessStatus==='unknown'));
 assert.equal((await call('/hospitality/arrival-card',{token:admin})).data.configured,false);
 assert.equal((await call('/hospitality/arrival-card',{token:admin,method:'PUT',body:{entryUrl:'https://example.invalid'}})).status,409);
 const form={title:'Fictional future notice',message:'Local preview test.',importance:'info',publishedDate:s.localDate,expiresDate:''};
 assert.equal((await call('/notices',{token:guest,method:'POST',body:form})).status,403);
 const created=(await call('/notices',{token:admin,method:'POST',body:form})).data;
 assert.equal(created.isExample,true);assert.equal(created.status,'current');
 assert.ok((await call('/notices',{token:guest})).data.notices.some(n=>n._id===created._id));
 assert.equal((await call('/notices/'+created._id+'/archive',{token:admin,method:'PATCH',body:{}})).status,200);
 assert.ok(!(await call('/notices',{token:guest})).data.notices.some(n=>n._id===created._id));
 assert.equal((await call('/concierge/config',{token:admin,method:'PUT',body:{label:'Example',phone:'+14166661234',email:'',hours:'',location:''}})).status,400);
 const sample=(await call('/concierge/ask',{token:guest,method:'POST',body:{question:'Where can I catch a bus?',language:'en',useAI:true}})).data;
 assert.equal(sample.mode,'guide');assert.ok(sample.sources.length&&sample.sources.every(x=>x.example));
 const r=(await call('/hospitality/requests',{token:guest,method:'POST',body:{category:'maintenance',subject:'Fictional API smoke lamp',description:'A synthetic test observation.',location:'Demo room'}}));
 assert.equal(r.status,201);
 assert.equal((await call('/hospitality/requests/'+r.data._id+'/status',{token:guest,method:'PATCH',body:{status:'resolved'}})).status,403);
 assert.equal((await call('/hospitality/requests/'+r.data._id+'/status',{token:admin,method:'PATCH',body:{status:'in_progress'}})).status,200);
 assert.ok((await call('/hospitality/requests',{token:guest})).data.requests.some(x=>x._id===r.data._id&&x.status==='in_progress'));
 console.log('Preview API smoke: fictional login/role isolation, preview labels, no-store, cross-origin blocked, notice archive, QR restricted, local-only concierge, request transitions PASS.');
 browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{})});
 const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),p=await ctx.newPage(),errors=[],external=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('request',r=>{if(!r.url().startsWith(origin)&&!r.url().startsWith('data:')&&!r.url().startsWith('blob:'))external.push(r.url());});
 await p.goto(origin);
 await p.getByRole('button',{name:'Explore as guest'}).click();
 await p.getByRole('heading',{name:'Welcome, Demo'}).waitFor();
 await p.getByText('Private UI review',{exact:true}).waitFor();
 await p.getByRole('heading',{name:'Illustrative weather'}).waitFor();
 const nav=id=>p.getByRole('combobox',{name:'Workspace page'}).selectOption(id);
 await nav('arrival');await p.getByLabel('Stay priority').selectOption('study');await p.getByLabel('Arrival window').selectOption('late');
 await p.getByRole('checkbox',{name:'Mark Confirm your check-in complete'}).check();await p.getByText('1 of 8 completed',{exact:true}).waitFor();
 await nav('planner');await p.getByRole('heading',{name:'Make a day of it.'}).waitFor();await p.getByRole('checkbox',{name:'Fitness & sports'}).check();await p.getByRole('button',{name:'Build my day'}).click();await p.getByRole('region',{name:'Your suggested day'}).waitFor();
 await p.getByText('Illustrative forecast, not current conditions.',{exact:true}).waitFor();
 await nav('accessibility');await p.getByRole('heading',{name:'Main entrance — access information'}).waitFor();
 await nav('notices');await p.getByRole('heading',{name:'Example: common room arrangements'}).waitFor();
 await nav('transit');await p.getByRole('heading',{name:'Illustrative vehicle tracker'}).waitFor();await p.getByRole('img',{name:/illustrative sample positions/}).waitFor();
 assert.equal(await p.getByRole('link',{name:/position in OpenStreetMap/}).count(),0);
 await nav('requests');await p.getByRole('button',{name:'Where can I catch a bus?'}).click();
 await p.getByText(/Here is what the published property guide says/).waitFor();
 await p.getByRole('textbox',{name:'Your question'}).fill('My desk lamp is broken');await p.getByRole('button',{name:'Send question'}).click();await p.getByRole('button',{name:'Create service request'}).click();
 await p.getByLabel('Subject',{exact:true}).fill('Fictional browser smoke request');await p.getByLabel('Description',{exact:true}).fill('A synthetic observation.');await p.getByRole('button',{name:'Submit request',exact:true}).click();await p.getByRole('heading',{name:'Fictional browser smoke request'}).waitFor();
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await p.getByRole('button',{name:'Sign out'}).click();
 await p.getByRole('button',{name:'Explore as administrator'}).click();await p.getByRole('heading',{name:'Welcome, Demo'}).waitFor();
 await nav('requests');await p.getByRole('heading',{name:'Fictional browser smoke request'}).waitFor();
 await nav('desk');const room=p.locator('.desk-room').filter({has:p.getByRole('heading',{name:'G-101',exact:true})});await room.getByRole('button',{name:'Check in',exact:true}).click();await p.getByLabel('Guest name').fill('Fictional Check In');await p.getByRole('button',{name:'Confirm check-in'}).click();await p.getByText('Fictional Check In',{exact:true}).waitFor();
 await nav('foodQuality');await p.getByText('Demo fridge',{exact:true}).waitFor();
 await nav('notices');await p.getByRole('button',{name:'New notice'}).click();await p.getByLabel('Title',{exact:true}).fill('Fictional browser notice');await p.getByLabel('Notice message').fill('Synthetic fixture only.');await p.getByRole('button',{name:'Save notice'}).click();await p.getByRole('heading',{name:'Fictional browser notice'}).waitFor();
 // A restarted local server invalidates the old dummy marker. Reloading
 // with an invalid marker must return the real preview login, not strand
 // the reviewer on a failed settings screen or preserve the old account.
 await p.evaluate(()=>localStorage.setItem('hms_token','expired-preview-marker'));await p.reload();
 await p.getByRole('button',{name:'Explore as guest'}).waitFor();
 assert.equal(await p.evaluate(()=>localStorage.getItem('hms_token')),null);
 assert.equal(errors.length,0,errors.join('\n'));assert.deepEqual(external,[]);
 console.log('Preview real Chromium mobile/guest/admin workflow smoke PASS: arrival checklist, planner, accessibility, notices, simulated transit, multilingual-capable local help, guest request and admin visibility, room check-in, food records, notice publish, expired dummy session recovery; no external scripted requests and no page errors.');
 await ctx.close();
}finally{
 await browser?.close();
 if(child.exitCode===null){child.kill('SIGTERM');await Promise.race([once(child,'exit'),new Promise(r=>setTimeout(r,3000))]);}
}
