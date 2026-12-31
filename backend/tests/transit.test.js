const {test}=require('node:test');const assert=require('node:assert/strict');
const {normalizeTransit,demoServices,validHttps}=require('../utils/transitDirectory');
const {createRegionConfig}=require('../utils/hostelRegion');
const {authorizeRoles}=require('../middleware/auth');
const sample={provider:'Example public bus',district:'Example district',mode:'Bus',plannerUrl:'https://example.invalid/routes',routeNumbers:'10, 42'};
test('normalizes public transport entry, excludes unexpected fields',()=>{
 const r=normalizeTransit({...sample,isExample:true,owner:'untrusted'});
 assert.equal(r.routeNumbers,'10, 42');assert.equal(r.stopName,'');assert.equal(r.owner,undefined);assert.equal(r.isExample,undefined);
});
test('rejects unsafe protocol and missing district; optional stop is not fabricated',()=>{
 for(const value of ['javascript:alert(1)','http://example.invalid','https://user:pass@example.invalid','file:///etc/passwd']){
  assert.equal(validHttps(value),false);assert.throws(()=>normalizeTransit({...sample,plannerUrl:value}));
 }
 assert.throws(()=>normalizeTransit({...sample,district:' '}));
});
test('Canada and India use different sample provider directories without pretending they are nearby',()=>{
 for(const region of ['CA','IN']){
  const data=demoServices(createRegionConfig({HOSTEL_REGION:region,ENABLE_DEMO_SEED:'true'}));
  assert.ok(data.length>=2);assert.ok(data.every(x=>x.isExample&&x.stopName===''&&x.plannerUrl.startsWith('https://')));
 }
 assert.notEqual(demoServices(createRegionConfig({HOSTEL_REGION:'CA'}))[0].district,demoServices(createRegionConfig({HOSTEL_REGION:'IN'}))[0].district);
});
test('resident cannot edit transit services',()=>{
 const res={statusCode:0,status(code){this.statusCode=code;return this;},json(){}};
 let continued=false;authorizeRoles('admin')({user:{role:'student'}},res,()=>continued=true);assert.equal(res.statusCode,403);assert.equal(continued,false);
});
const {mock}=require('node:test');
const TransitService=require('../models/TransitService');
const transit=require('../controllers/transitController');
const response=()=>({statusCode:200,body:null,status(n){this.statusCode=n;return this},json(body){this.body=body;return this}});
test('directory lists active entries only, omitting private fields',async()=>{
 const spy=mock.method(TransitService,'find',()=>({sort:()=>({limit:async()=>[{...sample,_id:'demo',active:true,internalSecret:'not returned'}]})}));
 try{const r=response();await transit.list({},r);assert.deepEqual(spy.mock.calls[0].arguments[0],{active:true});assert.equal(r.body.services[0].internalSecret,undefined);assert.equal(r.body.services[0].provider,sample.provider);}
 finally{spy.mock.restore();}
});
test('create returns configured link only after persistence and rejects invalid data before write',async()=>{
 const spy=mock.method(TransitService,'create',async entry=>({...entry,_id:'new'}));
 try{const r=response();await transit.create({body:{...sample,plannerUrl:'javascript:alert(1)'}},r);assert.equal(r.statusCode,400);assert.equal(spy.mock.callCount(),0);
 const ok=response();await transit.create({body:sample},ok);assert.equal(ok.statusCode,201);assert.equal(ok.body._id,'new');assert.equal(spy.mock.calls[0].arguments[0].active,true);}
 finally{spy.mock.restore();}
});
test('archive retains source record but removes it from active directory',async()=>{
 const spy=mock.method(TransitService,'findOneAndUpdate',async()=>({_id:'example'}));
 try{const r=response();await transit.archive({params:{id:'example'}},r);assert.equal(r.statusCode,200);assert.deepEqual(spy.mock.calls[0].arguments[1],{$set:{active:false}});}
 finally{spy.mock.restore();}
});
