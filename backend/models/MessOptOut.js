/**
 * FILE PURPOSE:
 * Mongoose data model schema for Student Meal Opt-Outs.
 * Records when a student chooses to skip a meal (breakfast, lunch, or dinner) to reduce food wastage.
 * 
 * CONNECTIONS & ROUTING:
 * - Used by `messController.js` and `analyticsController.js`.
 */

const mongoose = require('mongoose');

const messOptOutSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    studentId: { type: String, required: true },
    date: { type: String, required: true }, // YYYY-MM-DD
    meals: [{ type: String, enum: ['breakfast', 'lunch', 'dinner'] }],
    reason: { type: String, default: 'Eating outside / Personal' },
  },
  { timestamps: true }
);

messOptOutSchema.index({ studentId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('MessOptOut', messOptOutSchema);
