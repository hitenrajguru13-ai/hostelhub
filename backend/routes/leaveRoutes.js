/**
 * FILE PURPOSE:
 * Express router mapping HTTP endpoints for Student Leave Management (`/api/leaves`).
 * Handles applying for leave, viewing leave applications, and approving/rejecting leave applications.
 * 
 * CONNECTIONS & ROUTING:
 * - Mounted by `backend/server.js` at endpoint prefix `/api/leaves`.
 * - Calls controller functions in `backend/controllers/leaveController.js`.
 */

const express = require('express');
const router = express.Router();
const { applyLeave, getLeaves, updateLeaveStatus } = require('../controllers/leaveController');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

router.get('/', verifyToken, getLeaves);
router.post('/apply', verifyToken, authorizeRoles('student'), applyLeave);
router.put('/:id/status', verifyToken, authorizeRoles('admin'), updateLeaveStatus);

module.exports = router;
