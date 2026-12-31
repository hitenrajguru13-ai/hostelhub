/**
 * FILE PURPOSE:
 * Express router mapping HTTP endpoints for Hostel Room Management (`/api/rooms`).
 * Handles getting rooms, creating rooms, allocating rooms, and unassigning occupants.
 * 
 * CONNECTIONS & ROUTING:
 * - Mounted by `backend/server.js` at endpoint prefix `/api/rooms`.
 * - Calls controller functions in `backend/controllers/roomController.js`.
 */

const express = require('express');
const router = express.Router();
const {
  getRooms,
  createRoom,
  assignStudentToRoom,
  unassignStudentFromRoom,
  deleteRoom,
} = require('../controllers/roomController');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

router.get('/', verifyToken, getRooms);
router.post('/', verifyToken, authorizeRoles('admin'), createRoom);
router.post('/assign', verifyToken, authorizeRoles('admin'), assignStudentToRoom);
router.post('/unassign', verifyToken, authorizeRoles('admin'), unassignStudentFromRoom);
router.delete('/:id', verifyToken, authorizeRoles('admin'), deleteRoom);

module.exports = router;
