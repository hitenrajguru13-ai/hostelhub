/**
 * FILE PURPOSE:
 * Mongoose data model schema for Daily Mess Menus.
 * Stores date, day of week, breakfast items, lunch items, dinner items, and special notes.
 * 
 * CONNECTIONS & ROUTING:
 * - Used by `messController.js` and `seedData.js`.
 */

const mongoose = require('mongoose');

const messMenuSchema = new mongoose.Schema(
  {
    date: { type: String, required: true }, // Format: YYYY-MM-DD
    dayOfWeek: { type: String, required: true }, // e.g. Monday
    breakfast: [{ type: String }],
    lunch: [{ type: String }],
    dinner: [{ type: String }],
    specialNote: { type: String, default: '' },
    updatedBy: { type: String, default: 'Mess Manager' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('MessMenu', messMenuSchema);
