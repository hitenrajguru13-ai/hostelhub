const {test}=require('node:test');const assert=require('node:assert/strict');
const {createRegionConfig,localClock,currentMeal}=require('../utils/hostelRegion');
test('Canada and India presets use distinct currencies and regional defaults',()=>{
 const ca=createRegionConfig({HOSTEL_REGION:'CA'}), ind=createRegionConfig({HOSTEL_REGION:'IN'});
 assert.equal(ca.currency,'CAD');assert.equal(ca.timezone,'America/Toronto');assert.equal(ind.currency,'INR');assert.equal(ind.timezone,'Asia/Kolkata');
 assert.deepEqual(ca.gymRates,{});
});
test('local calendar date accounts for time zones',()=>{
 const instant=new Date('2026-12-26T21:00:00Z');
 assert.equal(localClock(instant,'Asia/Kolkata').date,'2026-12-27');
 assert.equal(localClock(instant,'America/Toronto').date,'2026-12-26');
});
test('Toronto daylight-saving transition applies correct local time',()=>{
 assert.equal(localClock(new Date('2027-03-14T07:30:00Z'),'America/Toronto').minutes,210);
});
test('meal windows close at boundaries and reject overlap',()=>{
 const ca=createRegionConfig({HOSTEL_REGION:'CA',HOSTEL_BREAKFAST_HOURS:'06:00-10:00'});
 assert.equal(currentMeal(ca,new Date('2026-12-26T11:00:00Z')),'breakfast');
 assert.equal(currentMeal(ca,new Date('2026-12-26T15:00:00Z')),null);
 assert.throws(()=>createRegionConfig({HOSTEL_LUNCH_HOURS:'08:00-13:00'}));
});
test('gym prices must be configured outside demo; zero remains valid',()=>{
 const ca=createRegionConfig({HOSTEL_REGION:'CA',HOSTEL_GYM_MONTHLY:'0'});
 assert.equal(ca.gymRates.Monthly,0);
 assert.throws(()=>createRegionConfig({HOSTEL_GYM_MONTHLY:'-5'}));
});
