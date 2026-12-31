const {test,mock}=require('node:test');
const assert=require('node:assert/strict');
const {normalizeEntryUrl,normalizeArrivalCard,publicArrivalCard}=require('../utils/arrivalCard');
const Model=require('../models/ArrivalCardConfig');
const controller=require('../controllers/arrivalCardController');
const {authorizeRoles}=require('../middleware/auth');
const DOMAIN='https://portal.guest-hostel-demo.ca/';
const res=()=>({statusCode:200,body:null,status(n){this.statusCode=n;return this;},json(b){this.body=b;return this;}});

test('valid public HTTPS domain root normalized and no fallback to localhost',()=>{
 assert.equal(normalizeEntryUrl('  HTTPS://Portal.Guest-Hostel-Demo.CA  '),DOMAIN);
 assert.equal(normalizeEntryUrl(DOMAIN),DOMAIN);
 assert.equal(normalizeEntryUrl('  '),'');
 assert.deepEqual(publicArrivalCard(null),{entryUrl:'',updatedAt:null,configured:false});
});
test('rejects private, local, placeholder, IP, insecure, credential and token links',()=>{
 for(const bad of [
  'http://portal.guest-hostel-demo.ca','https://localhost/','http://localhost:5001','https://127.0.0.1/','https://10.0.0.1/',
  'https://[::1]','https://192.168.1.1','https://property.local','https://property.internal','https://property.test',
  'https://a.example.com','https://example.org','https://host.invalid','https://host.onion',
  'https://admin:secret@portal.guest-hostel-demo.ca','https://portal.guest-hostel-demo.ca/guests/123',
  'https://portal.guest-hostel-demo.ca/../','https://portal.guest-hostel-demo.ca?token=secret',
  'https://portal.guest-hostel-demo.ca/#guest-123','https://portal.guest-hostel-demo.ca/?',
  'https://portal.guest-hostel-demo.ca:8080','https://portal.guest-hostel-demo.ca:443',
  'https://portal.guest-hostel-demo.ca/%2f','javascript:alert(1)','https://portal.guest-hostel-demo.ca./',
 ])assert.throws(()=>normalizeEntryUrl(bad),bad);
});
test('saving requires explicit confirmation, accepts only entryUrl and can be cleared',()=>{
 assert.throws(()=>normalizeArrivalCard({entryUrl:DOMAIN}));
 assert.deepEqual(normalizeArrivalCard({entryUrl:DOMAIN,confirmPublic:true,guestId:'abc',token:'secret',password:'private'}),{entryUrl:DOMAIN});
 assert.deepEqual(normalizeArrivalCard({entryUrl:''}),{entryUrl:''});
});
test('invalid historical saved values cannot become QR',()=>{
 assert.deepEqual(publicArrivalCard({entryUrl:'https://localhost/'}),{entryUrl:'',updatedAt:null,configured:false,invalid:true});
});
test('admin role required for changing and reading welcome card config',()=>{
 const response=res();let proceeded=false;
 authorizeRoles('admin')({user:{role:'student'}},response,()=>proceeded=true);
 assert.equal(response.statusCode,403);assert.equal(proceeded,false);
});
test('invalid or unconfirmed entry link cannot persist, valid saves only canonical URL',async()=>{
 const save=mock.method(Model,'findOneAndUpdate',async(filter,update)=>({...update.$set,updatedAt:new Date()}));
 try{
  const bad=res();await controller.save({body:{entryUrl:'https://localhost/',confirmPublic:true}},bad);assert.equal(bad.statusCode,400);assert.equal(save.mock.callCount(),0);
  const unconfirmed=res();await controller.save({body:{entryUrl:DOMAIN}},unconfirmed);assert.equal(unconfirmed.statusCode,400);assert.equal(save.mock.callCount(),0);
  const good=res();await controller.save({body:{entryUrl:'https://PORTAL.GUEST-HOSTEL-DEMO.CA',confirmPublic:true,secret:'not stored'}},good);
  assert.equal(good.body.entryUrl,DOMAIN);assert.equal(good.body.configured,true);assert.deepEqual(save.mock.calls[0].arguments[1],{$set:{entryUrl:DOMAIN}});
  const removed=res();await controller.save({body:{entryUrl:''}},removed);assert.equal(removed.body.configured,false);assert.equal(removed.body.entryUrl,'');
 }finally{save.mock.restore();}
});
