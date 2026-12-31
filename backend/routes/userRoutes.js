/**
 * FILE PURPOSE:
 * Express router mapping HTTP endpoints for User Management (`/api/users`).
 * Handles fetching all users, updating user details, and deleting user accounts (Admin only).
 * 
 * CONNECTIONS & ROUTING:
 * - Mounted by `backend/server.js` at endpoint prefix `/api/users`.
 * - Calls controller functions in `backend/controllers/userController.js`.
 */

const express = require('express');
const router = express.Router();
const { getAllUsers, createUser, updateUser, deleteUser } = require('../controllers/userController');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

router.get('/', verifyToken, authorizeRoles('admin'), getAllUsers);
router.post('/', verifyToken, authorizeRoles('admin'), createUser);
router.put('/:id', verifyToken, authorizeRoles('admin'), updateUser);
router.delete('/:id', verifyToken, authorizeRoles('admin'), deleteUser);

module.exports = router;
