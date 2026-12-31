/**
 * FILE PURPOSE:
 * Mongoose data model schema for Hostel Rooms.
 * Stores room number, block, capacity, occupancy status, price, type (AC/Non-AC), and assigned occupants.
 * 
 * CONNECTIONS & ROUTING:
 * - Used by `roomController.js` and `seedData.js`.
 */

const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema(
  {
    roomNumber: { type: String, required: true },
    block: { type: String, required: true, default: 'A-Block' },
    capacity: { type: Number, required: true, default: 2 },
    price: { type: Number, required: true, default: 4500 },
    type: { type: String, enum: ['AC', 'Non-AC'], default: 'Non-AC' },
    floor: { type: Number, default: 1 },
    status: { type: String, enum: ['available', 'occupied', 'full', 'maintenance'], default: 'available' },
    occupants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    amenities: [{ type: String }],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Room', roomSchema);
