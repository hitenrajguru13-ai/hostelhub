// Calculations reconcile recorded portions and weighed waste, never assume
// a no-show or opt-out means food was wasted or saved.
const MEALS = ['breakfast', 'lunch', 'dinner'];
const validDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
};
const validateKitchenLog = (input, today) => {
  if (!input || typeof input !== 'object') return 'Invalid log';
  if (!validDate(input.date) || input.date > today) return 'Enter a valid date, no later than today.';
  if (!MEALS.includes(input.mealType)) return 'Choose a meal.';
  if (!Number.isInteger(input.preparedPortions) || input.preparedPortions < 0 || input.preparedPortions > 100000) return 'Prepared portions must be a whole number between 0 and 100,000.';
  for (const key of ['leftoverWasteKg', 'plateWasteKg']) {
    if (typeof input[key] !== 'number' || !Number.isFinite(input[key]) || input[key] < 0 || input[key] > 10000) return 'Enter a measured, non-negative weight for both waste categories (up to 10,000 kg).';
  }
  return null;
};
const roundKg = n => Math.round(n * 1000) / 1000;
function dailyMetrics({date, registeredStudents, optOutCount, scans, kitchenLogs}) {
  const projectedMeals = Math.max(0, registeredStudents * 3 - optOutCount);
  return {
    date,
    projectedMeals,
    actualScans: scans,
    optedOutCount: optOutCount,
    preparedPortions: kitchenLogs.length ? kitchenLogs.reduce((n, x) => n + x.preparedPortions, 0) : null,
    measuredWasteKg: kitchenLogs.length ? roundKg(kitchenLogs.reduce((n,x) => n+x.leftoverWasteKg+x.plateWasteKg,0)) : null,
    mealsLogged: kitchenLogs.length,
  };
}
module.exports = { validDate, validateKitchenLog, dailyMetrics, MEALS };
