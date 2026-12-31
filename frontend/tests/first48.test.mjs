import {test} from 'node:test';import assert from 'node:assert/strict';
import {GOALS,WINDOWS,normalizeArrivalState,arrivalStateKey,loadArrivalState,saveArrivalState,toggleArrivalTask,resetArrivalProgress,verifiedHttps,buildArrivalPlan,arrivalProgress} from '../src/utils/first48.js';
const hotel={region:'CA',propertyType:'hotel',hostelName:'Demo',district:'Toronto',features:{facilities:true,residence:false}};
const student={...hotel,propertyType:'residence',features:{facilities:true,residence:true}};
const tasks=p=>p.flatMap(g=>g.tasks);
test('arrival plan uses relative phases and differs by property type',()=>{
 const h=tasks(buildArrivalPlan(hotel)),r=tasks(buildArrivalPlan(student));
 assert.equal(h[0].tab,'requests');assert.equal(r[0].tab,'rooms');
 assert.ok(h.some(t=>t.tab==='facilities'));
 assert.ok(!tasks(buildArrivalPlan({...student,features:{facilities:false,residence:true}})).some(t=>t.tab==='facilities'));
 assert.equal(new Set(h.map(t=>t.id)).size,h.length);
});
test('late arrival avoids invented opening times; all goals produce a valid plan',()=>{
 for(const goal of GOALS){for(const window of WINDOWS){
   const plan=buildArrivalPlan(hotel,{goal:goal.id,window:window.id});
   assert.equal(plan.length,3);assert.ok(tasks(plan).every(t=>t.detail&&t.action));
   if(window.id==='late')assert.equal(plan[1].title,'Next waking period');
   assert.ok(tasks(plan).some(t=>t.id==='goal-'+goal.id));
 }}
 assert.match(tasks(buildArrivalPlan(hotel,{goal:'study'})).find(t=>t.id==='transit').detail,/campus/);
 assert.match(tasks(buildArrivalPlan(hotel,{goal:'work'})).find(t=>t.id==='transit').detail,/work/);
 assert.ok(!tasks(buildArrivalPlan(hotel,{goal:'rest'})).some(t=>t.tab==='facilities'));
});
test('uses actual published guide, transit and reception fields; never invents resources',()=>{
 const guide=[{title:'Sample shop',category:'Everyday essentials',isExample:true,summary:'Sample',url:'https://example.test'},{title:'Real published grocery',category:'Everyday essentials',location:'Public area',hours:'Check website',url:'https://shops.example.test'},{title:'Unsafe link',category:'Health & support',url:'javascript:alert(1)'}];
 const source={guide,transit:[{provider:'Published operator',mode:'Bus',plannerUrl:'https://operator.example.test',isExample:true}],contact:{label:'Reception',location:'Main floor',hours:'Published hours'}};
 const plan=tasks(buildArrivalPlan(hotel,{},source));
 const essentials=plan.find(t=>t.id==='essentials').resources;
 assert.equal(essentials[0].title,'Real published grocery');assert.equal(essentials[0].hours,'Check website');assert.equal(essentials[1].isExample,true);
 assert.equal(plan.find(t=>t.id==='transit').resources[0].url,'https://operator.example.test/');
 assert.equal(plan.find(t=>t.id==='reception').resources[0].title,'Reception');
 assert.equal(plan.find(t=>t.id==='support').resources[0].url,'');
 assert.ok(tasks(buildArrivalPlan(hotel)).every(t=>t.resources.length===0));
});
test('public planner links reject non-HTTPS and embedded credentials',()=>{
 for(const value of ['javascript:alert(1)','http://test.invalid','https://a:b@example.invalid',{},null])assert.equal(verifiedHttps(value),'');
 assert.equal(verifiedHttps('https://example.invalid/plan'),'https://example.invalid/plan');
});
test('local state isolates user/property; invalid fields are dropped',()=>{
 const a=arrivalStateKey({_id:'a'},hotel),b=arrivalStateKey({_id:'b'},hotel),other=arrivalStateKey({_id:'a'},student);
 assert.notEqual(a,b);assert.notEqual(a,other);assert.equal(arrivalStateKey({},hotel),null);
 const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
 saveArrivalState(storage,a,{goal:'study',window:'late',completed:['arrival','arrival','not-a-task'],phone:'private'});
 assert.deepEqual(loadArrivalState(storage,a),{goal:'study',window:'late',completed:['arrival']});
 assert.deepEqual(loadArrivalState(storage,b),{goal:'general',window:'flexible',completed:[]});
 assert.deepEqual(loadArrivalState(storage,other),{goal:'general',window:'flexible',completed:[]});
 assert.ok(!store.get(a).includes('private'));
 store.set(a,'malformed');assert.deepEqual(loadArrivalState(storage,a),normalizeArrivalState(null));
});
test('progress counts active tasks only; changing preferences preserves completed tasks and can reset',()=>{
 let state=toggleArrivalTask({goal:'study'},'arrival');
 state=toggleArrivalTask(state,'goal-study');
 const p=buildArrivalPlan(hotel,state);
 assert.equal(arrivalProgress(p,state.completed).done,2);
 const changed=buildArrivalPlan(hotel,{...state,goal:'explore'});
 assert.equal(arrivalProgress(changed,state.completed).done,1);
 state=toggleArrivalTask(state,'arrival');assert.deepEqual(state.completed,['goal-study']);
 assert.deepEqual(resetArrivalProgress(state),{goal:'study',window:'flexible',completed:[]});
});
