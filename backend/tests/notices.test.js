const {test,mock}=require('node:test');
const assert=require('node:assert/strict');
const {normalizeNotice,statusFor,currentFilter}=require('../utils/notices');
const {createRegionConfig,localDate}=require('../utils/hostelRegion');
const Notice=require('../models/PropertyNotice');
const controller=require('../controllers/noticeController');
const routes=require('../routes/noticeRoutes');
const response=()=>({statusCode:200,body:null,status(code){this.statusCode=code;return this;},json(body){this.body=body;return this;}});
const sample={title:'Shared lounge maintenance',message:'The shared lounge will close for cleaning. Please use the other common area.',importance:'info',publishedDate:'2026-12-26',expiresDate:'2026-12-28'};
test('validates plain public notice fields, discards hidden and untrusted properties',()=>{
 const x=normalizeNotice({...sample,title:' Shared lounge maintenance ',active:false,isExample:true,createdBy:'private'});
 assert.deepEqual(x,sample);
 for(const input of [{...sample,title:' '},{...sample,message:'x'.repeat(1201)},{...sample,importance:'emergency'},{...sample,message:{text:'not text'}},{...sample,publishedDate:'2026-02-30'},{...sample,expiresDate:'2026-12-25'}])assert.throws(()=>normalizeNotice(input));
 assert.equal(normalizeNotice({...sample,expiresDate:''}).expiresDate,'');
});
test('obvious private contact details, identifying labels and credentials are rejected',()=>{
 for(const message of ['Contact someone@example.test','phone: 4165551234','Call 416-555-0123','Password: hunter2','passport: A12345678','Room number: 201'])assert.throws(()=>normalizeNotice({...sample,message}));
 assert.doesNotThrow(()=>normalizeNotice({...sample,message:'Cleaning is scheduled from 10 am to 12 pm on 2026-12-28.'}));
});
test('property local day controls schedule and inclusive expiry independent of UTC',()=>{
 const ca=createRegionConfig({HOSTEL_REGION:'CA'}),ind=createRegionConfig({HOSTEL_REGION:'IN'});
 const crossing=new Date('2026-12-27T02:00:00Z');
 assert.equal(localDate(crossing,ca),'2026-12-26');assert.equal(localDate(crossing,ind),'2026-12-27');
 const row={publishedDate:'2026-12-26',expiresDate:'2026-12-26'};
 assert.equal(statusFor(row,localDate(crossing,ca)),'current');
 assert.equal(statusFor(row,localDate(crossing,ind)),'expired');
 assert.equal(statusFor(row,'2026-12-25'),'scheduled');
 assert.equal(statusFor({...row,expiresDate:''},'2027-01-01'),'current');
 assert.deepEqual(currentFilter('2026-12-26'),{active:true,publishedDate:{$lte:'2026-12-26'},$or:[{expiresDate:''},{expiresDate:{$gte:'2026-12-26'}}]});
});
test('guest list query is constrained to current records while admin sees active schedule and expiry',async()=>{
 const spy=mock.method(Notice,'find',()=>({sort:()=>({limit:async()=>[{...sample,_id:'n1',adminNotes:'secret',active:true}]})}));
 try{
   const guest=response();await controller.list({user:{role:'student'}},guest);
   assert.equal(guest.statusCode,200);assert.deepEqual(spy.mock.calls[0].arguments[0],currentFilter(guest.body.today));
   assert.equal(guest.body.notices[0].adminNotes,undefined);
   const admin=response();await controller.list({user:{role:'admin'}},admin);assert.deepEqual(spy.mock.calls[1].arguments[0],{active:true});
 }finally{spy.mock.restore();}
});
test('create persists normalized notice; invalid create does not write',async()=>{
 const spy=mock.method(Notice,'create',async values=>({...values,_id:'n1'}));
 try{
   const bad=response();await controller.create({body:{...sample,publishedDate:'2026-13-01'}},bad);assert.equal(bad.statusCode,400);assert.equal(spy.mock.callCount(),0);
   const ok=response();await controller.create({body:{...sample,active:false,author:'guest'}},ok);assert.equal(ok.statusCode,201);assert.deepEqual(spy.mock.calls[0].arguments[0],{...sample,active:true,isExample:false});
 }finally{spy.mock.restore();}
});
test('edit and archive affect only active rows and preserve records',async()=>{
 const spy=mock.method(Notice,'findOneAndUpdate',async()=>({...sample,_id:'n1'}));
 try{
   const edit=response();await controller.edit({params:{id:'n1'},body:sample},edit);assert.equal(edit.statusCode,200);assert.deepEqual(spy.mock.calls[0].arguments[0],{_id:'n1',active:true});assert.equal(spy.mock.calls[0].arguments[2].runValidators,true);
   const archive=response();await controller.archive({params:{id:'n1'}},archive);assert.equal(archive.statusCode,200);assert.deepEqual(spy.mock.calls[1].arguments.slice(0,2),[{_id:'n1',active:true},{$set:{active:false}}]);
 }finally{spy.mock.restore();}
});
test('routes require sign-in; all mutations are administrator-only',()=>{
 for(const layer of routes.stack){
   const handlers=layer.route.stack;
   const noAuth=response();handlers[0].handle({headers:{}},noAuth,()=>assert.fail('Anonymous request allowed'));assert.equal(noAuth.statusCode,401);
   if(!layer.route.methods.get){const resident=response();handlers[1].handle({user:{role:'student'}},resident,()=>assert.fail('Guest mutation allowed'));assert.equal(resident.statusCode,403);}
 }
});
test('demo seed never populates a real property, examples all explicitly marked fictional',async()=>{
 const {seedDemoNotices}=require('../utils/notices');
 const count=mock.method(Notice,'countDocuments',async()=>0),insert=mock.method(Notice,'insertMany',async()=>[]);
 try{
   assert.equal(await seedDemoNotices({demo:false},'2026-12-26'),0);
   assert.equal(count.mock.callCount(),0);assert.equal(insert.mock.callCount(),0);
   assert.equal(await seedDemoNotices({demo:true},'2026-12-26'),2);
   assert.ok(insert.mock.calls[0].arguments[0].every(r=>r.isExample===true&&r.message.includes('Illustrative notice only')));
   count.mock.mockImplementation(async()=>1);assert.equal(await seedDemoNotices({demo:true},'2026-12-26'),0);
   assert.equal(insert.mock.callCount(),1);
 }finally{count.mock.restore();insert.mock.restore();}
});
