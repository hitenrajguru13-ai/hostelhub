const {test}=require('node:test');const assert=require('node:assert/strict');
const {propertyConfig,requireFeature}=require('../utils/propertyConfig');
test('three modes share hospitality workflows; hotel excludes long-term residence',()=>{
 for(const mode of ['hostel','hotel','residence']){
  const p=propertyConfig({HOSTEL_TYPE:mode});
  assert.equal(p.propertyType,mode);
  assert.equal(p.features.residence,mode!=='hotel');
  assert.equal(p.features.foodQuality,true);assert.equal(p.features.facilities,true);
 }
});
test('optional modules can be disabled independently and invalid settings fail closed',()=>{
 assert.deepEqual(propertyConfig({HOSTEL_FEATURE_FOOD_QUALITY:'false',HOSTEL_FEATURE_FACILITIES:'true'}).features,{residence:true,foodQuality:false,facilities:true});
 assert.throws(()=>propertyConfig({HOSTEL_TYPE:'invalid'}));
 assert.throws(()=>propertyConfig({HOSTEL_FEATURE_FACILITIES:'yes'}));
});
test('disabled module API is blocked even if called directly',()=>{
 const before=process.env.HOSTEL_FEATURE_FACILITIES;process.env.HOSTEL_FEATURE_FACILITIES='false';
 let status=null,called=false;const res={status(code){status=code;return this},json(){}};
 try{requireFeature('facilities')({},res,()=>called=true);assert.equal(status,404);assert.equal(called,false);}
 finally{if(before===undefined)delete process.env.HOSTEL_FEATURE_FACILITIES;else process.env.HOSTEL_FEATURE_FACILITIES=before;}
});
