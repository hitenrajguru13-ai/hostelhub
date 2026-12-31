const {test} = require('node:test');
const assert = require('node:assert/strict');
const {dailyMetrics,validateKitchenLog,validDate} = require('../utils/mealMetrics');
test('zero attendance is not replaced with sample data',()=>{
  const r=dailyMetrics({date:'2026-12-26',registeredStudents:10,optOutCount:2,scans:0,kitchenLogs:[]});
  assert.equal(r.actualScans,0);assert.equal(r.projectedMeals,28);assert.equal(r.measuredWasteKg,null);assert.equal(r.preparedPortions,null);
});
test('measured zero is distinct from missing data',()=>{
  const r=dailyMetrics({date:'2026-12-26',registeredStudents:0,optOutCount:0,scans:0,kitchenLogs:[{preparedPortions:0,leftoverWasteKg:0,plateWasteKg:0}]});
  assert.equal(r.measuredWasteKg,0);assert.equal(r.mealsLogged,1);
});
test('only weighed waste is counted and opt-outs do not become kilograms',()=>{
  const r=dailyMetrics({date:'2026-12-26',registeredStudents:20,optOutCount:8,scans:9,kitchenLogs:[{preparedPortions:15,leftoverWasteKg:0.45,plateWasteKg:0.15},{preparedPortions:12,leftoverWasteKg:0.3,plateWasteKg:0.1}]});
  assert.equal(r.measuredWasteKg,1);assert.equal(r.preparedPortions,27);assert.equal(r.mealsLogged,2);
});
test('past date, valid meal and numeric fields accepted',()=>{
  assert.equal(validateKitchenLog({date:'2026-12-25',mealType:'lunch',preparedPortions:45,leftoverWasteKg:1.5,plateWasteKg:0},'2026-12-26'),null);
});
test('invalid inputs rejected',()=>{
  const input={date:'2026-12-26',mealType:'lunch',preparedPortions:5,leftoverWasteKg:1,plateWasteKg:0};
  for(const fields of [{date:'2026-02-30'},{date:'2026-12-27'},{mealType:'snack'},{preparedPortions:1.1},{plateWasteKg:-1},{plateWasteKg:''},{leftoverWasteKg:NaN},{leftoverWasteKg:null}]) assert.ok(validateKitchenLog({...input,...fields},'2026-12-26'));
  assert.equal(validDate('2024-02-29'),true);
});
