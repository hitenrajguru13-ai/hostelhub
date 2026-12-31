const {test, mock} = require('node:test');
const assert = require('node:assert/strict');

const User = require('../models/User');
const MessAttendance = require('../models/MessAttendance');
const MessOptOut = require('../models/MessOptOut');
const KitchenMealLog = require('../models/KitchenMealLog');
const {getFoodWastageReport,recordKitchenMealLog} = require('../controllers/analyticsController');
const {syncAuthUser} = require('../controllers/authController');
const {authorizeRoles} = require('../middleware/auth');

function response() {
  return {statusCode:200, body:null,status(code){this.statusCode=code;return this;},json(body){this.body=body;return this;}};
}
test('report confirms recorded zeros and missing waste, not generated metrics',async()=>{
  const today=new Date().toISOString().slice(0,10);
  const mocks=[
    mock.method(User,'countDocuments',async()=>4),
    mock.method(MessOptOut,'find',()=>({select:()=>({lean:async()=>[{date:today,meals:['lunch']}]})})),
    mock.method(MessAttendance,'aggregate',async()=>[]),
    mock.method(KitchenMealLog,'find',()=>({sort:()=>({select:()=>({lean:async()=>[]})})})),
  ];
  try {
    const res=response();await getFoodWastageReport({},res);
    assert.equal(res.statusCode,200);assert.equal(res.body.report.length,7);
    const row=res.body.report.at(-1);
    assert.equal(row.actualScans,0);assert.equal(row.projectedMeals,11);
    assert.equal(row.measuredWasteKg,null);assert.equal(row.partial,true);
  }finally{mocks.forEach(m=>m.mock.restore());}
});
test('negative or missing waste does not reach database',async()=>{
  const spy=mock.method(KitchenMealLog,'findOneAndUpdate',()=>{throw new Error('should not save')});
  try {
    const res=response();
    await recordKitchenMealLog({body:{date:'2020-01-01',mealType:'lunch',preparedPortions:3,leftoverWasteKg:-1,plateWasteKg:0},user:{id:'test'}},res);
    assert.equal(res.statusCode,400);assert.equal(spy.mock.callCount(),0);
  }finally{spy.mock.restore();}
});
test('measurement uses one upsert key and discards unapproved client fields',async()=>{
  const today=new Date().toISOString().slice(0,10);
  const spy=mock.method(KitchenMealLog,'findOneAndUpdate',()=>({select:async()=>({date:today,mealType:'lunch'})}));
  try {
    const res=response();await recordKitchenMealLog({body:{date:today,mealType:'lunch',preparedPortions:10,leftoverWasteKg:0,plateWasteKg:1,recordedBy:'untrusted'},user:{id:'authorized-user'}},res);
    assert.equal(res.statusCode,200);
    const [key,update,options]=spy.mock.calls[0].arguments;
    assert.deepEqual(key,{date:today,mealType:'lunch'});
    assert.equal(update.$set.recordedBy,'authorized-user');
    assert.equal(update.$set.leftoverWasteKg,0);
    assert.equal(options.upsert,true);
  }finally{spy.mock.restore();}
});
test('student cannot access staff-only kitchen report',()=>{
  const res=response();
  let continued=false;
  authorizeRoles('admin','mess_staff')({user:{role:'student'}},res,()=>{continued=true;});
  assert.equal(res.statusCode,403);assert.equal(continued,false);
});
test('client-supplied role and email no longer establish a session',async()=>{
  const res=response();
  await syncAuthUser({headers:{},body:{email:'example@example.invalid',role:'admin'}},res);
  assert.equal(res.statusCode,401);assert.equal(res.body.token,undefined);
});
