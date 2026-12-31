const {test}=require('node:test');const assert=require('node:assert/strict');
const {normalizeContact,publicContact,validateAsk,catalogue,search,aiEnabled,selectWithAI,answerQuestion,makeRateLimit}=require('../utils/concierge');
const entries=catalogue({localDate:'2026-12-26',district:'Toronto',features:{facilities:true},guides:[
 {title:'Local grocery services',category:'Everyday essentials',summary:'Ask reception for verified local shop details.',isExample:true},
 {title:'Arrival and Wi-Fi',category:'Getting settled',summary:'Ask reception for access instructions.'},
 {title:'Archived',category:'Everyday essentials',summary:'Hidden',active:false},
],facilities:[{_id:'pool',name:'Indoor swimming pool',type:'Swimming pool',status:'Open',opensAt:'08:00',closesAt:'20:00',location:'Level 1',isExample:true}],
sessions:[{facilityId:'pool',title:'Morning lap swim',date:'2026-12-26',startTime:'10:00',endTime:'12:00'},{facilityId:'pool',title:'Tomorrow session',date:'2026-12-27',startTime:'10:00',endTime:'12:00'}],
transit:[{provider:'TTC',mode:'Bus',district:'Toronto',plannerUrl:'https://www.ttc.ca/trip-planner',isExample:true},{provider:'Invalid link',mode:'Rail',plannerUrl:'javascript:alert(1)'}]});
test('representative contact validates international phone and rejects malicious email',()=>{
 assert.deepEqual(publicContact(null),{label:'Property reception',phone:'',email:'',hours:'',location:''});
 assert.equal(normalizeContact({phone:'+1 (416) 555-0123',email:'desk@example.com'}).phone,'+14165550123');
 assert.throws(()=>normalizeContact({phone:'javascript:alert(1)'}));assert.throws(()=>normalizeContact({email:'x@a.com?body=x'}));
});
test('validates explicit AI preference and bounded question',()=>{
 assert.deepEqual(validateAsk({question:' hello ',useAI:'true'}),{question:'hello',useAI:false,language:'en'});
 assert.deepEqual(validateAsk({question:'bonjour',useAI:true,language:'fr'}),{question:'bonjour',useAI:false,language:'fr'});
 assert.throws(()=>validateAsk({question:'hello',language:'xx'}));
 assert.throws(()=>validateAsk({question:'x'.repeat(501)}));assert.throws(()=>validateAsk({question:{text:'foo'}}));
});
test('catalogue contains only published current sources and sanitizes URLs',()=>{
 assert.ok(!entries.some(x=>x.title==='Archived'||x.title==='Tomorrow session'));
 assert.ok(entries.some(x=>x.title==='Morning lap swim'&&x.details.includes('10:00–12:00')));
 assert.equal(entries.find(x=>x.title.includes('Invalid link')).url,'');
 assert.ok(entries.find(x=>x.title==='Local grocery services').example);
});
test('disabled facility module excludes facilities and activity records',()=>{
 const disabled=catalogue({features:{facilities:false},facilities:[{name:'Pool'}],sessions:[{title:'swim'}]});
 assert.ok(!disabled.some(x=>x.tab==='facilities'));
});
test('guide-only chat matches local transit and local essentials; no invented answer',async()=>{
 assert.equal(search('Where can I catch a bus?',entries)[0].title,'TTC · Bus');
 const result=await answerQuestion('Where to buy groceries?',entries);
 assert.equal(result.mode,'guide');assert.ok(result.sources.some(x=>x.title==='Local grocery services'));
 const no=await answerQuestion('astronaut astrophysics',entries);assert.equal(no.handoff,true);assert.deepEqual(no.sources,[]);
});
test('emergency and human requests immediately hand off and do not use AI',async()=>{
 const env={CONCIERGE_AI_ENABLED:'true',OPENAI_API_KEY:'mock',OPENAI_CONCIERGE_MODEL:'mock'};
 let calls=0;const fetchImpl=()=>{calls++;throw Error('not allowed')};
 for(const q of ['call a representative','there is a fire','my passport number is 1234','the lamp is broken','my contact is a@example.com']){
  const r=await answerQuestion(q,entries,{env,useAI:true,fetchImpl});assert.equal(r.handoff,true);assert.deepEqual(r.sources,[]);
 }
 assert.equal(calls,0);
});
test('AI mode disabled without explicit server enable and both credentials',()=>{assert.equal(aiEnabled({OPENAI_API_KEY:'key',OPENAI_CONCIERGE_MODEL:'model'}),false);assert.equal(aiEnabled({CONCIERGE_AI_ENABLED:'true',OPENAI_API_KEY:'key',OPENAI_CONCIERGE_MODEL:'model'}),true);});
test('AI selection only returns published source IDs and no invented prose',async()=>{
 const env={CONCIERGE_AI_ENABLED:'true',OPENAI_API_KEY:'mock',OPENAI_CONCIERGE_MODEL:'test'};
 const selected=entries.find(x=>x.title==='TTC · Bus');
 let called=0;const fetchImpl=async(url,options)=>{called++;assert.equal(url,'https://api.openai.com/v1/responses');const body=JSON.parse(options.body);assert.equal(body.store,false);assert.equal(body.text.format.strict,true);assert.ok(!body.input.includes('https://www.ttc.ca'));
 return {ok:true,json:async()=>({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({ids:[selected.id]})}]}]})};};
 const r=await answerQuestion('Transit please',entries,{useAI:true,env,fetchImpl});assert.equal(called,1);assert.equal(r.mode,'ai');assert.deepEqual(r.sources,[selected]);assert.ok(!r.message.includes('mock'));
});
test('invalid or unavailable AI response falls back to verified local search',async()=>{
 const env={CONCIERGE_AI_ENABLED:'true',OPENAI_API_KEY:'mock',OPENAI_CONCIERGE_MODEL:'test'};
 const fetchImpl=async()=>({ok:true,json:async()=>({status:'completed',output:[{type:'message',content:[{type:'output_text',text:'{"ids":["invented"]}'}]}]})});
 const r=await answerQuestion('Where can I catch a bus?',entries,{useAI:true,env,fetchImpl});assert.equal(r.mode,'guide');assert.equal(r.aiUnavailable,true);assert.ok(r.sources.some(x=>x.title==='TTC · Bus'));
});
test('rate limit is per account, bounded and resets',()=>{
 let now=100;const allowed=makeRateLimit({max:2,windowMs:1000,now:()=>now});assert.equal(allowed('a'),true);assert.equal(allowed('a'),true);assert.equal(allowed('a'),false);assert.equal(allowed('b'),true);now=1100;assert.equal(allowed('a'),true);
});

test('curated language prompts find verified transit and groceries without translating source facts',async()=>{
 for(const [language,bus,grocery] of [
  ['fr','Où prendre le bus ?','Où faire mes courses ?'],
  ['hi','बस कहाँ से मिलेगी?','किराने का सामान कहाँ मिलेगा?'],
  ['gu','બસ ક્યાંથી મળશે?','કરિયાણું ક્યાંથી મળશે?']
 ]){
  const transit=await answerQuestion(bus,entries,{language});
  assert.equal(transit.language,language);assert.equal(transit.mode,'guide');assert.equal(transit.sourceLanguage,'as-published');
  assert.ok(transit.sources.some(x=>x.title==='TTC · Bus'));assert.notEqual(transit.message,'Here is what the published property guide says.');
  const shops=await answerQuestion(grocery,entries,{language});assert.ok(shops.sources.some(x=>x.title==='Local grocery services'));
 }
});
test('non-English assistant never sends raw text or records to configured external AI',async()=>{
 const env={CONCIERGE_AI_ENABLED:'true',OPENAI_API_KEY:'mock',OPENAI_CONCIERGE_MODEL:'mock'};
 let calls=0;const fetchImpl=()=>{calls++;throw Error('must not call external AI')};
 const r=await answerQuestion('બસ ક્યાંથી મળશે?',entries,{language:'gu',useAI:true,env,fetchImpl});
 assert.equal(r.mode,'guide');assert.ok(r.sources.length);assert.equal(calls,0);
});
test('multilingual practical handover, privacy and emergency responses avoid AI and invented facts',async()=>{
 for(const [language,q,flag] of [
  ['fr','Il y a un incendie','urgent'],['hi','आग लगी है','urgent'],['gu','આગ લાગી છે','urgent'],
  ['fr','Mon passeport','private'],['hi','मेरा पासपोर्ट','private'],['gu','મારો પાસપોર્ટ','private'],
  ['fr','La lampe ne fonctionne pas','requestCategory'],['hi','कमरे की सफाई','requestCategory'],['gu','રૂમ સાફ કરો','requestCategory'],
  ['fr','Statut de ma demande','track'],['hi','मेरे अनुरोध','track'],['gu','મારી વિનંતીઓ','track']
 ]){
  const r=await answerQuestion(q,entries,{language});assert.equal(r.handoff,true,q);assert.ok(r[flag],q);assert.equal(r.sources.length,0,q);
 }
});
test('unmatched localized questions explicitly offer reception instead of guessing',async()=>{
 const r=await answerQuestion('અજ્ઞાત વિષય',entries,{language:'gu'});
 assert.equal(r.handoff,true);assert.equal(r.sources.length,0);assert.equal(r.language,'gu');
});
