/**
 * FILE PURPOSE:
 * Mongoose data model schema for Hostel Gym Memberships.
 * Stores membership plan type (Monthly, Quarterly, Annual), slot time, start/end dates, status, and fee amount.
 * 
 * CONNECTIONS & ROUTING:
 * - Used by `gymController.js` and `seedData.js`.
 */

const mongoose = require('mongoose');

const gymMembershipSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    studentId: { type: String, required: true },
    studentName: { type: String, required: true },
    planType: { type: String, enum: ['Monthly', 'Quarterly', 'Annual'], default: 'Monthly' },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    slotTime: { type: String, default: 'Evening (5:00 PM - 7:00 PM)' },
    status: { type: String, enum: ['active', 'expired', 'pending', 'cancelled'], default: 'active' },
    amount: { type: Number, default: 500 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('GymMembership', gymMembershipSchema);
