const {test}=require('node:test'),assert=require('node:assert/strict');
const {validateProduction,normalizeAccount,bootstrapOwner,makeLoginGuard}=require('../utils/productionLaunch');
const prod={NODE_ENV:'production',MONGO_URI:'mongodb+srv://example.invalid/hostelhub',JWT_SECRET:'x'.repeat(40),FRONTEND_ORIGIN:'https://example.invalid'};
test('production requires HTTPS, durable connection and strong externally set secret',()=>{
 assert.doesNotThrow(()=>validateProduction(prod));
 for(const change of [{ENABLE_DEMO_SEED:'true'},{HOSTEL_LOCAL_COMPOSE_DEMO:'true'},{MONGO_URI:''},{FRONTEND_ORIGIN:'http://example.invalid'},{JWT_SECRET:'abc'}])assert.throws(()=>validateProduction({...prod,...change}));
});
test('account provisioning rejects weak, oversized passwords and invalid roles',()=>{
 const good={name:'Sample Owner',email:'OWNER@example.invalid',password:'A unique strong 123!',role:'admin'};
 assert.equal(normalizeAccount(good).email,'owner@example.invalid');
 for(const change of [{password:'admin123'},{password:'A'.repeat(80)},{role:'root'},{email:'not-email'}])assert.throws(()=>normalizeAccount({...good,...change}));
});
test('one-time provisioning never resets an existing owner or creates a second admin',async()=>{
 const env={...prod,BOOTSTRAP_ADMIN_EMAIL:'owner@example.invalid',BOOTSTRAP_ADMIN_PASSWORD:'Unique sample password 8!'};
 let users=[],created=0;
 const Model={init:async()=>{},findOne:query=>({select:async()=>users.find(u=>u.email===query.email)||null}),exists:async query=>users.some(u=>u.role===query.role),create:async data=>{created++;users.push(data);}};
 assert.equal((await bootstrapOwner(Model,env)).status,'created');
 assert.equal((await bootstrapOwner(Model,{...env,BOOTSTRAP_ADMIN_PASSWORD:'Other unique password 9!'})).status,'exists');
 await assert.rejects(()=>bootstrapOwner(Model,{...env,BOOTSTRAP_ADMIN_EMAIL:'other@example.invalid'}),/already exists/);
 assert.equal(created,1);
});
test('login limiter bounds bursts and releases expired slots',()=>{
 let now=0,next=0,code=0;const req={ip:'127.0.0.1'},res={set(){},status(s){code=s;return this;},json(){}};
 const middleware=makeLoginGuard({now:()=>now,maxPerIp:2,windowMs:1000});
 middleware(req,res,()=>next++);middleware(req,res,()=>next++);middleware(req,res,()=>next++);
 assert.equal(next,2);assert.equal(code,429);now=1001;middleware(req,res,()=>next++);assert.equal(next,3);
});
