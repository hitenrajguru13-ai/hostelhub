// Operational observations only; this module does not determine regulatory compliance.
const CHECK_TYPES = ['Temperature', 'Storage condition', 'Delivery condition', 'Preparation hygiene', 'Cleaning / sanitation', 'Other'];
const WASTE_CATEGORIES = ['Preparation trim', 'Spoilage / expired stock', 'Unserved surplus', 'Plate waste', 'Other'];
const WASTE_DESTINATIONS = ['Compost / organics', 'Landfill / residual waste', 'Other / unknown'];
const OUTCOMES = ['Acceptable per local procedure', 'Action required'];
function text(value, field, max, required = true) {
  if (value == null && !required) return '';
  if (typeof value !== 'string') throw Error(field + ' must be text.');
  const result = value.trim();
  if ((required && !result) || result.length > max) throw Error(field + ' must be ' + (required ? '1–' : '0–') + max + ' characters.');
  return result;
}
function oneOf(value, options, field) {
  if (!options.includes(value)) throw Error('Choose a valid ' + field + '.');
  return value;
}
function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const dt = new Date(value+'T00:00:00Z');
  return !isNaN(dt.valueOf()) && dt.toISOString().slice(0,10) === value;
}
function actualDate(value, today) {
  if (!validDate(value) || value > today) throw Error('Enter a valid date no later than today in the property time zone.');
  return value;
}
function normalizeCheck(input, today) {
  const data = input || {};
  const checkType = oneOf(data.checkType,CHECK_TYPES,'check type');
  const outcome = oneOf(data.outcome,OUTCOMES,'observation outcome');
  const time = text(data.time,'Local time',5);
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) throw Error('Enter a valid local time.');
  let temperature = null, unit = null;
  if (checkType === 'Temperature') {
    if(typeof data.temperature !== 'number' || !Number.isFinite(data.temperature)) throw Error('Record the measured temperature as a number.');
    unit = oneOf(data.unit,['C','F'],'temperature unit');
    if(data.temperature < (unit === 'C' ? -100 : -148) || data.temperature > (unit === 'C' ? 350 : 662)) throw Error('Temperature appears outside the recording range. Check the measurement and unit.');
    temperature = data.temperature;
  }
  return {
    date: actualDate(data.date,today), time, checkType, outcome, temperature, unit,
    item: text(data.item,'Item / station',100),
    observation: text(data.observation,'Observation',500),
    correctiveAction: text(data.correctiveAction,'Corrective action / follow-up',500,outcome==='Action required'),
  };
}
function normalizeWaste(input,today) {
  const data = input || {};
  const kg = data.kg;
  const grams = Math.round(kg * 1000);
  if(typeof kg !== 'number' || !Number.isFinite(kg) || kg <= 0 || kg > 10000 || Math.abs(grams - kg*1000)>1e-6) throw Error('Enter a positive measured weight in kg, with up to 3 decimal places (maximum 10,000 kg).');
  return {
    date: actualDate(data.date,today),
    category: oneOf(data.category,WASTE_CATEGORIES,'waste category'),
    grams, destination: oneOf(data.destination,WASTE_DESTINATIONS,'disposal destination'),
    item:text(data.item,'Food / batch',100),
    note:text(data.note,'Waste reason / notes',500,false),
  };
}
function shiftDays(date, days) {
  const d = new Date(date+'T00:00:00Z');
  d.setUTCDate(d.getUTCDate()+days);
  return d.toISOString().slice(0,10);
}
function normalizeRange(query,today) {
  const from = query.from || shiftDays(today,-29), to = query.to || today;
  actualDate(from,today); actualDate(to,today);
  if(from > to || shiftDays(from,365) < to) throw Error('Choose a date range of up to 366 days.');
  const category = query.category ? oneOf(query.category,WASTE_CATEGORIES,'waste category') : null;
  return {from,to,category};
}
module.exports={CHECK_TYPES,WASTE_CATEGORIES,WASTE_DESTINATIONS,OUTCOMES,normalizeCheck,normalizeWaste,normalizeRange,validDate};
