/**
 * FILE PURPOSE:
 * Express router mapping HTTP endpoints for Gym Management (`/api/gym`).
 * Handles registering gym memberships, listing members, and updating status.
 * 
 * CONNECTIONS & ROUTING:
 * - Mounted by `backend/server.js` at endpoint prefix `/api/gym`.
 * - Calls controller functions in `backend/controllers/gymController.js`.
 */

const express = require('express');
const router = express.Router();
const { registerGym, getGymMemberships, updateGymMembershipStatus } = require('../controllers/gymController');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

router.get('/', verifyToken, getGymMemberships);
router.post('/register', verifyToken, authorizeRoles('student'), registerGym);
router.put('/:id/status', verifyToken, authorizeRoles('admin', 'gym_staff'), updateGymMembershipStatus);

module.exports = router;
