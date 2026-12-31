import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildDayPlan,validPlannerDate,safePlannerLink} from '../src/utils/dayPlanner.mjs';
const now=new Date('2026-12-26T14:30:00Z'); // 09:30 Toronto
const date='2026-12-26';
const facilities={date,facilities:[
 {_id:'pool',name:'Indoor pool',type:'Swimming pool',status:'Open',location:'Level 1',opensAt:'08:00',closesAt:'20:00'},
 {_id:'gym',name:'Fitness studio',type:'Gym',status:'Open',location:'Ground floor',opensAt:'06:00',closesAt:'18:00'},
 {_id:'court',name:'Outdoor court',type:'Sports court',status:'Open',location:'Courtyard',opensAt:'09:00',closesAt:'19:00'},
 {_id:'closed',name:'Closed gym',type:'Gym',status:'Maintenance',location:'Level 3',opensAt:'08:00',closesAt:'20:00'},
 {_id:'lounge',name:'Shared lounge',type:'Lounge',status:'Open',location:'Level 2',opensAt:'',closesAt:''}
],sessions:[
 {_id:'past',facilityId:'pool',date,title:'Already started',startTime:'08:30',endTime:'10:00'},
 {_id:'swim',facilityId:'pool',date,title:'Lap swimming',startTime:'10:00',endTime:'12:00',isExample:true},
 {_id:'overlap',facilityId:'gym',date,title:'Overlapping fitness',startTime:'11:00',endTime:'12:30'},
 {_id:'sport',facilityId:'court',date,title:'Badminton',startTime:'15:00',endTime:'16:00'},
 {_id:'bad',facilityId:'gym',date,title:'Outside opening hours',startTime:'17:30',endTime:'19:00'},
 {_id:'closed',facilityId:'closed',date,title:'Unavailable facility',startTime:'12:00',endTime:'13:00'},
 {_id:'wrongDay',facilityId:'gym',date:'2026-12-27',title:'Other date',startTime:'12:00',endTime:'13:00'}
]};
const guide={entries:[
 {_id:'arrive',title:'Check-in information',category:'Getting settled',summary:'Ask reception',hours:'Staffed hours vary'},
 {_id:'park',title:'Local park',category:'Explore & connect',summary:'See published visitor guide',url:'https://example.invalid/park',isExample:true},
 {_id:'health',title:'Emergency support',category:'Health & support',summary:'Not a leisure activity'},
 {_id:'unsafe',title:'Local links',category:'Explore & connect',url:'javascript:bad()'}
]};
const transit={services:[{_id:'t',provider:'Local transit',mode:'Bus',plannerUrl:'https://example.invalid/planner'},{_id:'unsafe',provider:'Unsafe link',plannerUrl:'file:///etc/passwd'}]};
function sample(extra={}){return buildDayPlan({date,now,timezone:'America/Toronto',facilities,guide,transit,currency:'CAD',...extra});}
test('keeps published, non-overlapping, still upcoming sessions at open facilities only',()=>{
 const plan=sample({interests:['move']});
 assert.deepEqual(plan.scheduled.map(s=>s.title),['Lap swimming','Badminton']);assert.deepEqual(plan.scheduled.map(s=>s.start),['10:00','15:00']);assert.equal(plan.scheduled[0].example,true);
 assert.equal(plan.scheduled.every(s=>s.price===null),true);
});
test('interests filter both amenities and guide without treating health support as leisure',()=>{
 const plan=sample({interests:['essentials']});
 assert.equal(plan.scheduled.length,0);assert.deepEqual(plan.flexible.map(s=>s.title),['Check-in information']);
 assert.equal(plan.flexible[0].hours,'Staffed hours vary');
});
test('cost-conscious preferences prioritize on-site options but prices remain unknown',()=>{
 const plan=sample({interests:['explore','relax'],budgetMode:'cost-conscious',budgetAmount:'0'});
 assert.equal(plan.budgetAmount,0);assert.equal(plan.conscious,true);assert.equal(plan.flexible[0].source,'Property facility directory');assert.ok(plan.flexible.every(x=>x.price===null));
 assert.equal(plan.unknownCostCount,plan.scheduled.length+plan.flexible.length);
 assert.throws(()=>sample({budgetAmount:'-5'}));assert.throws(()=>sample({budgetAmount:'1.235'}));assert.throws(()=>sample({budgetAmount:'not a number'}));
});
test('weather only influences alternatives within an unexpired exact-date forecast',()=>{
 const weather={available:true,location:{label:'Toronto',approximate:true},validUntil:'2026-12-26T15:30:00Z',daily:[{date,high:3,low:-1,weatherCode:71,precipitationProbability:80}]};
 const plan=sample({weather,interests:['move','relax']});assert.equal(plan.wet,true);assert.equal(plan.forecast.approximate,true);assert.equal(plan.forecast.rain,80);
 assert.equal(sample({weather:{...weather,validUntil:'2026-12-26T14:00:00Z'}}).forecast,null);
 assert.equal(sample({weather:{...weather,daily:[{date:'2026-12-27'}]}}).forecast,null);
});
test('uses official safe transit and guide URLs; does not synthesize routes',()=>{
 const plan=sample({interests:['explore']});assert.equal(plan.operators.length,1);
 assert.equal(plan.operators[0].url,'https://example.invalid/planner');
 assert.equal(plan.flexible.find(x=>x.title==='Local links').url,'');
 for(const u of ['http://example.invalid','https://user:pass@example.invalid','javascript:alert(1)'])assert.equal(safePlannerLink(u),'');
});
test('invalid and historical dates reject; empty data gives honest empty plan',()=>{
 for(const d of ['2026-02-30','2026-13-01','0000-01-01','bogus'])assert.equal(validPlannerDate(d),false);
 assert.throws(()=>sample({date:'2026-12-25'}));
 const empty=sample({guide:null,facilities:null,transit:null,weather:null});assert.equal(empty.hasSuggestions,false);assert.equal(empty.unknownCostCount,0);assert.equal(empty.forecast,null);
});
test('facility records for a different date cannot create scheduled suggestions',()=>{
 const plan=sample({date:'2026-12-27'});assert.equal(plan.scheduled.length,0);
});
