/**
 * FILE PURPOSE:
 * Mongoose data model schema for User accounts (students, admins, mess staff, gym staff).
 * Stores credentials, roles, profile info, room assignment, and student QR code data.
 * 
 * CONNECTIONS & ROUTING:
 * - Used by `authController.js`, `userController.js`, `roomController.js`, `leaveController.js`, `messController.js`, `gymController.js`, and `seedData.js`.
 */

const mongoose = require('mongoose');

const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    firebaseUid: { type: String, default: '' },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true, select:false },
    role: {
      type: String,
      enum: ['admin', 'student', 'mess_staff', 'gym_staff'],
      default: 'student',
    },
    studentId: { type: String, default: '' },
    hostelBlock: { type: String, default: 'A-Block' },
    roomNumber: { type: String, default: 'Unassigned' },
    phone: { type: String, default: '' },
    dietaryPreference: { type: String, enum: ['veg', 'non_veg', 'jain'], default: 'veg' },
    qrCodeData: { type: String, default: '' },
    status: { type: String, enum: ['active', 'inactive', 'pending'], default: 'active' },
    avatar: { type: String, default: '' },
  },
  { timestamps: true }
);

// Hash password before saving if modified
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (err) {
    next(err);
  }
});

// Compare password method
userSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
