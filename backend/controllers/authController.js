/**
 * FILE PURPOSE:
 * Controller logic for user authentication (Login, Register student, Get logged-in user profile).
 * Generates JWT tokens and student QR code credentials upon registration.
 * 
 * CONNECTIONS & ROUTING:
 * - Connected to HTTP routes defined in `backend/routes/authRoutes.js`.
 */

const User = require('../models/User');
const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../middleware/auth');
const QRCode = require('qrcode');
const firebaseAdmin = require('../config/firebase');

// Helper to generate QR code string for student
const generateStudentQR = async (studentId, email) => {
  try {
    const payload = JSON.stringify({ studentId, email, system: 'HMS_SMART_MESS' });
    return await QRCode.toDataURL(payload);
  } catch (err) {
    return '';
  }
};

// Username & Password Login
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email/Username and Password are required' });
    }

    if(typeof email!=='string'||typeof password!=='string'||email.length>254||Buffer.byteLength(password)>128) return res.status(400).json({message:'Invalid credentials.'});
    const cleanEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail }).select('+password');

    if (!user || user.status !== 'active') {
      return res.status(401).json({ message: 'Invalid email/username or password' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email/username or password' });
    }

    const token = jwt.sign(
      {
        id: user._id,
        email: user.email,
        role: user.role,
        studentId: user.studentId,
        name: user.name,
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    const userObj = user.toObject();
    delete userObj.password;

    return res.status(200).json({
      message: 'Login successful',
      token,
      user: userObj,
    });
  } catch (error) {
    console.error('[Auth Controller] Login error:', error);
    return res.status(500).json({ message: 'Server error during login' });
  }
};

// Register New Student
const register = async (req, res) => {
  if(!require('../utils/hostelRegion').getRegion().demo)return res.status(403).json({message:'Public registration is disabled. Contact the property administrator for account access.'});
  try {
    const { name, email, password, phone } = req.body;

    if (typeof name!=='string'||!name.trim()||name.length>120||typeof email!=='string'||!email.includes('@')||email.length>254||typeof password!=='string'||password.length<8||password.length>128||typeof (phone??'')!=='string') {
      return res.status(400).json({ message: 'Enter a name, valid email and password of at least 8 characters.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({ email: cleanEmail });

    if (existingUser) {
      return res.status(400).json({ message: 'An account with this email already exists' });
    }

    const assignedId = `STU-${Math.floor(1000 + Math.random() * 9000)}`;
    const qrData = await generateStudentQR(assignedId, cleanEmail);

    const user = new User({
      name,
      email: cleanEmail,
      password,
      role: 'student',
      studentId: assignedId,
      hostelBlock: 'Pending Assignment',
      roomNumber: 'Unassigned',
      phone: phone || '',
      dietaryPreference: 'veg',
      qrCodeData: qrData,
    });

    await user.save();

    const token = jwt.sign(
      {
        id: user._id,
        email: user.email,
        role: user.role,
        studentId: user.studentId,
        name: user.name,
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    const userObj = user.toObject();
    delete userObj.password;

    return res.status(201).json({
      message: 'Registration successful',
      token,
      user: userObj,
    });
  } catch (error) {
    console.error('[Auth Controller] Register error:', error);
    return res.status(500).json({ message: 'Server error during registration', error: error.message });
  }
};

// Exchange a verified Firebase token for a local session. The client never supplies
// a trusted identity, role, password or student ID. Account linking/provisioning
// requires a separate administrator-controlled workflow.
const syncAuthUser = async (req, res) => {
  const header = req.headers.authorization || '';
  if (!firebaseAdmin || !header.startsWith('Bearer ')) {
    return res.status(401).json({message:'Verified Firebase authentication is required.'});
  }
  try {
    let identity;
    try {
      identity = await firebaseAdmin.auth().verifyIdToken(header.slice(7), true);
    } catch {
      return res.status(401).json({message:'Firebase session is invalid or expired.'});
    }
    if (!identity.email_verified || !identity.email || !identity.uid) {
      return res.status(403).json({message:'A verified email and linked account are required.'});
    }
    const user = await User.findOne({firebaseUid:identity.uid, email:identity.email.toLowerCase(), status:'active'});
    if (!user) return res.status(403).json({message:'No active linked account. Contact your administrator.'});
    const token = jwt.sign({id:user._id,email:user.email,role:user.role,studentId:user.studentId,name:user.name}, JWT_SECRET,{expiresIn:'7d'});
    const userObj = user.toObject();
    delete userObj.password;
    return res.json({message:'Authentication successful',token,user:userObj});
  } catch (err) {
    console.error('[Auth Sync]',err);
    return res.status(500).json({message:'Unable to authenticate account.'});
  }
};

// Get current profile
const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id || req.user._id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    return res.status(200).json(user);
  } catch (error) {
    return res.status(500).json({ message: 'Server error retrieving profile' });
  }
};

module.exports = {
  login,
  register,
  syncAuthUser,
  getProfile,
};
