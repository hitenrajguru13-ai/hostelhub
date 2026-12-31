/**
 * FILE PURPOSE:
 * Express router mapping HTTP endpoints for Smart Mess Operations (`/api/mess`).
 * Handles daily menus, meal attendance scans, student meal opt-outs, and food wastage logs.
 * 
 * CONNECTIONS & ROUTING:
 * - Mounted by `backend/server.js` at endpoint prefix `/api/mess`.
 * - Calls controller functions in `backend/controllers/messController.js`.
 */

const express = require('express');
const router = express.Router();
const {
  getMessMenu,
  updateMessMenu,
  recordAttendance,
  getAttendanceHistory,
  toggleOptOut,
  getStudentOptOut,
} = require('../controllers/messController');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

router.get('/menu', verifyToken, getMessMenu);
router.put('/menu', verifyToken, authorizeRoles('admin', 'mess_staff'), updateMessMenu);

router.post('/scan', verifyToken, authorizeRoles('admin', 'mess_staff'), recordAttendance);
router.get('/attendance', verifyToken, authorizeRoles('admin', 'mess_staff'), getAttendanceHistory);

router.post('/opt-out', verifyToken, authorizeRoles('student'), toggleOptOut);
router.get('/opt-out/my', verifyToken, authorizeRoles('student'), getStudentOptOut);

module.exports = router;
