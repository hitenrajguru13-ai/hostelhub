/**
 * FILE PURPOSE:
 * Express router mapping HTTP endpoints for Authentication (`/api/auth`).
 * Handles login (`/login`), registration (`/register`), and fetching current profile (`/me`).
 * 
 * CONNECTIONS & ROUTING:
 * - Mounted by `backend/server.js` at endpoint prefix `/api/auth`.
 * - Calls controller functions in `backend/controllers/authController.js`.
 */

const express = require('express');
const router = express.Router();
const { login, register, syncAuthUser, getProfile } = require('../controllers/authController');
const { verifyToken } = require('../middleware/auth');

const {makeLoginGuard}=require('../utils/productionLaunch');
const loginGuard=makeLoginGuard();
router.post('/login', loginGuard, login);
router.post('/register', register);
router.post('/sync', syncAuthUser);
router.get('/me', verifyToken, getProfile);

module.exports = router;
