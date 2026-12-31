/**
 * FILE PURPOSE:
 * Mongoose data model schema for Student Leave Applications.
 * Stores dates, reason, approval status (pending/approved/rejected), and reviewer notes.
 * 
 * CONNECTIONS & ROUTING:
 * - Used by `leaveController.js` and `seedData.js`.
 */

const mongoose = require('mongoose');

const leaveSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    studentId: { type: String, required: true },
    studentName: { type: String, required: true },
    roomNumber: { type: String, default: '' },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    reason: { type: String, required: true },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewerName: { type: String, default: '' },
    comments: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Leave', leaveSchema);
