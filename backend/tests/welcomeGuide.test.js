const {test,mock}=require('node:test');
const assert=require('node:assert/strict');
const {ACCESS_CATEGORY,normalizeGuide,validReviewDate,demoGuideEntries,seedDemoWelcomeGuide}=require('../utils/welcomeGuide');
const {createRegionConfig}=require('../utils/hostelRegion');
const {authorizeRoles}=require('../middleware/auth');
const GuideEntry=require('../models/GuideEntry');
const guide=require('../controllers/welcomeGuideController');
const sample={title:'Local shop',category:'Everyday essentials',summary:'Verified address and hours.',url:'https://example.invalid/info'};
const response=()=>({statusCode:200,body:null,status(code){this.statusCode=code;return this},json(body){this.body=body;return this}});
test('guide normalization accepts only expected public fields and optional link',()=>{
 const row=normalizeGuide({...sample,active:false,isExample:true,secret:'abc'});
 assert.equal(row.title,sample.title);assert.equal(row.url,sample.url);assert.equal(row.active,undefined);assert.equal(row.secret,undefined);
 assert.equal(normalizeGuide({...sample,url:''}).url,'');
 assert.throws(()=>normalizeGuide({...sample,title:' '}));
 assert.throws(()=>normalizeGuide({...sample,category:'misc'}));
});
test('guide rejects unsafe URLs, obviously assigned credentials and invalid input',()=>{
 for(const url of ['http://example.invalid','javascript:alert(1)','https://user:pass@example.invalid','data:text/plain,abc'])assert.throws(()=>normalizeGuide({...sample,url}));
 assert.throws(()=>normalizeGuide({...sample,summary:'Wi-Fi password: 12345678'}));
 assert.throws(()=>normalizeGuide({...sample,summary:['bad']}));
});
test('demo guide entries are marked and city links match configured sample city',()=>{
 const toronto=demoGuideEntries(createRegionConfig({HOSTEL_REGION:'CA',ENABLE_DEMO_SEED:'true'}));
 const india=demoGuideEntries(createRegionConfig({HOSTEL_REGION:'IN',ENABLE_DEMO_SEED:'true'}));
 assert.ok(toronto.every(r=>r.active&&r.isExample));assert.ok(india.every(r=>r.active&&r.isExample));
 assert.ok(toronto.some(r=>r.url.startsWith('https://www.toronto.ca/')));
 assert.ok(india.some(r=>r.url.startsWith('https://communityservice.ahmedabadcity.gov.in/')));
 const other=demoGuideEntries(createRegionConfig({HOSTEL_REGION:'CA',HOSTEL_DISTRICT:'Vancouver',ENABLE_DEMO_SEED:'true'}));
 assert.ok(other.every(r=>!r.url));
});
test('seed is restricted to demo and does not republish archived sample entries',async()=>{
 const count=mock.method(GuideEntry,'countDocuments',async()=>1);
 const insert=mock.method(GuideEntry,'insertMany',async()=>[]);
 try{assert.equal(await seedDemoWelcomeGuide({demo:false}),0);assert.equal(count.mock.callCount(),0);
 assert.equal(await seedDemoWelcomeGuide({demo:true}),0);assert.equal(insert.mock.callCount(),0);}
 finally{count.mock.restore();insert.mock.restore();}
});
test('resident cannot edit the guide',()=>{
 const res=response();let continued=false;authorizeRoles('admin')({user:{role:'student'}},res,()=>continued=true);assert.equal(res.statusCode,403);assert.equal(continued,false);
});
test('list reads active entries only and strips internal fields',async()=>{
 const spy=mock.method(GuideEntry,'find',()=>({sort:()=>({limit:async()=>[{...sample,_id:'demo',active:true,privateField:'secret'}]})}));
 try{const r=response();await guide.list({},r);assert.deepEqual(spy.mock.calls[0].arguments[0],{active:true});assert.equal(r.body.entries[0].privateField,undefined);assert.equal(r.body.entries[0].title,sample.title);}
 finally{spy.mock.restore();}
});
test('create validates before persistence and returns saved entry',async()=>{
 const spy=mock.method(GuideEntry,'create',async entry=>({...entry,_id:'new'}));
 try{const bad=response();await guide.create({body:{...sample,url:'javascript:alert(1)'}},bad);assert.equal(bad.statusCode,400);assert.equal(spy.mock.callCount(),0);
 const ok=response();await guide.create({body:sample},ok);assert.equal(ok.statusCode,201);assert.equal(ok.body._id,'new');assert.equal(spy.mock.calls[0].arguments[0].active,true);}
 finally{spy.mock.restore();}
});
test('edit changes active entry only and archives without deleting',async()=>{
 const spy=mock.method(GuideEntry,'findOneAndUpdate',async()=>({...sample,_id:'demo'}));
 try{const edit=response();await guide.edit({params:{id:'demo'},body:sample},edit);assert.equal(edit.statusCode,200);assert.deepEqual(spy.mock.calls[0].arguments[0],{_id:'demo',active:true});assert.equal(spy.mock.calls[0].arguments[1].$set.isExample,false);
 const archive=response();await guide.archive({params:{id:'demo'}},archive);assert.equal(archive.statusCode,200);assert.deepEqual(spy.mock.calls[1].arguments[1],{$set:{active:false}});}
 finally{spy.mock.restore();}
});
test('new demo database receives marked example content',async()=>{
 const count=mock.method(GuideEntry,'countDocuments',async()=>0);
 const insert=mock.method(GuideEntry,'insertMany',async()=>[]);
 try{const config=createRegionConfig({HOSTEL_REGION:'CA',ENABLE_DEMO_SEED:'true'});assert.equal(await seedDemoWelcomeGuide(config),9);
 assert.equal(insert.mock.callCount(),1);assert.ok(insert.mock.calls[0].arguments[0].every(row=>row.isExample===true&&row.active===true));}
 finally{count.mock.restore();insert.mock.restore();}
});
const accessible={title:'Entrance access information',category:ACCESS_CATEGORY,summary:'The property team reviewed the entrance. Confirm your specific access needs before arriving.',location:'Main entrance',accessTopic:'Step-free access',accessStatus:'limited',accessSource:'Property staff location review',accessCheckedOn:'2026-12-01'};
test('accessibility entries require a topic, explicit availability, scoped location, dated public review source',()=>{
 const options={today:'2026-12-26'};
 const row=normalizeGuide(accessible,options);
 assert.equal(row.accessTopic,'Step-free access');assert.equal(row.accessStatus,'limited');assert.equal(row.accessSource,'Property staff location review');assert.equal(row.accessCheckedOn,'2026-12-01');
 for(const field of ['accessTopic','accessStatus','location','accessSource','accessCheckedOn'])assert.throws(()=>normalizeGuide({...accessible,[field]:''},options));
 assert.throws(()=>normalizeGuide({...accessible,accessStatus:'certified'},options));
 assert.throws(()=>normalizeGuide({...accessible,accessCheckedOn:'2026-12-27'},options));
 assert.throws(()=>normalizeGuide({...accessible,accessCheckedOn:'2026-02-30'},options));
 assert.equal(validReviewDate('2024-02-29','2026-12-26'),true);
 assert.equal(validReviewDate('2025-02-29','2026-12-26'),false);
 assert.throws(()=>normalizeGuide({...accessible,accessSource:'access code: 1234'},options));
 // Switching a guide entry back to ordinary content clears stale accessibility claims.
 const ordinary=normalizeGuide({...accessible,category:'Getting settled'},options);
 assert.equal(ordinary.accessTopic,'');assert.equal(ordinary.accessStatus,'');assert.equal(ordinary.accessSource,'');assert.equal(ordinary.accessCheckedOn,'');
});
test('demo accessibility information stays unknown without a fabricated verification date or source',()=>{
 const config=createRegionConfig({HOSTEL_REGION:'CA',ENABLE_DEMO_SEED:'true'});
 const entries=demoGuideEntries(config).filter(x=>x.category===ACCESS_CATEGORY);
 assert.equal(entries.length,1);assert.equal(entries[0].isExample,true);assert.equal(entries[0].accessStatus,'unknown');
 assert.equal(entries[0].accessCheckedOn,'');assert.equal(entries[0].accessSource,'');assert.match(entries[0].summary,/No accessibility feature has been confirmed/);
 assert.throws(()=>normalizeGuide({...entries[0],accessStatus:'available'},{demoExample:true}));
 // Request JSON cannot select the seed bypass.
 assert.throws(()=>normalizeGuide({...entries[0],demoExample:true}));
});
test('dedicated accessibility list filters active records and exposes only public metadata',async()=>{
 const spy=mock.method(GuideEntry,'find',()=>({sort:()=>({limit:async()=>[{...accessible,_id:'access-1',privateNote:'secret'}]})}));
 try{const r=response();await guide.list({query:{category:ACCESS_CATEGORY}},r);
 assert.deepEqual(spy.mock.calls[0].arguments[0],{active:true,category:ACCESS_CATEGORY});
 assert.equal(r.body.entries[0].accessStatus,'limited');assert.equal(r.body.entries[0].accessSource,'Property staff location review');assert.equal(r.body.entries[0].privateNote,undefined);
 const bad=response();await guide.list({query:{category:['invalid']}},bad);assert.equal(bad.statusCode,400);assert.equal(spy.mock.callCount(),1);}
 finally{spy.mock.restore();}
});
test('accessibility creation validates before storing and rejects fabricated demo bypass',async()=>{
 const spy=mock.method(GuideEntry,'create',async row=>({...row,_id:'created'}));
 try{const bad=response();await guide.create({body:{title:'Test',summary:'Unverified',category:ACCESS_CATEGORY,isExample:true,demoExample:true,accessTopic:'Step-free access',accessStatus:'available'}},bad);assert.equal(bad.statusCode,400);assert.equal(spy.mock.callCount(),0);
 const ok=response();await guide.create({body:accessible},ok);assert.equal(ok.statusCode,201);assert.equal(ok.body.accessStatus,'limited');assert.equal(ok.body.isExample,false);}
 finally{spy.mock.restore();}
});
test('Mongoose direct document validation blocks unreviewed or misleading accessibility records',async()=>{
 const valid=new GuideEntry({...accessible,active:true});await valid.validate();
 await assert.rejects(new GuideEntry({...accessible,accessSource:'',isExample:false}).validate(),/review source/);
 await assert.rejects(new GuideEntry({...accessible,isExample:true,accessStatus:'available'}).validate(),/must not claim availability/);
});
