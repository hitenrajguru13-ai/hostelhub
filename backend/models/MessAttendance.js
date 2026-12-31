/**
 * FILE PURPOSE:
 * Mongoose data model schema for Mess Attendance logs.
 * Records meal scans (breakfast, lunch, dinner), scan method (QR code / manual), student details, and timestamp.
 * 
 * CONNECTIONS & ROUTING:
 * - Used by `messController.js` and `seedData.js`.
 */

const mongoose = require('mongoose');

const messAttendanceSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    studentId: { type: String, required: true },
    studentName: { type: String, required: true },
    date: { type: String, required: true }, // Format: YYYY-MM-DD
    mealType: { type: String, enum: ['breakfast', 'lunch', 'dinner'], required: true },
    scanMethod: { type: String, enum: ['qr', 'manual_id'], default: 'qr' },
    markedBy: { type: String, default: 'Mess Scanner System' },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// Ensure unique record per student per date per mealType
messAttendanceSchema.index({ studentId: 1, date: 1, mealType: 1 }, { unique: true });

module.exports = mongoose.model('MessAttendance', messAttendanceSchema);
