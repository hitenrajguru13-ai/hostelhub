const mongoose = require('mongoose');
const { MEALS, validDate } = require('../utils/mealMetrics');

const kitchenMealLogSchema = new mongoose.Schema({
  date: { type: String, required: true, validate: validDate },
  mealType: { type: String, enum: MEALS, required: true },
  preparedPortions: { type: Number, min: 0, max: 100000, required: true, validate: Number.isInteger },
  leftoverWasteKg: { type: Number, min: 0, max: 10000, required: true },
  plateWasteKg: { type: Number, min: 0, max: 10000, required: true },
  recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });
kitchenMealLogSchema.index({ date: 1, mealType: 1 }, {unique: true});
module.exports = mongoose.model('KitchenMealLog', kitchenMealLogSchema);
