/**
 * FILE PURPOSE:
 * Express middleware for authentication and authorization.
 * Verifies JWT tokens / Firebase tokens in request headers and checks user roles (admin, student, mess_staff, gym_staff).
 * 
 * CONNECTIONS & ROUTING:
 * - Imported and used in route files (`backend/routes/`) to protect endpoints.
 */

const firebaseAdmin = require('../config/firebase');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const crypto = require('node:crypto');
if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET) < 32)) {
  throw new Error('Production needs a strong, externally provisioned JWT_SECRET.');
}
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');

// Authenticate token middleware
const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'No authorization token provided' });
  }

  const token = authHeader.split(' ')[1];

  try {
    // 1. Try Firebase token verification if Firebase Admin is active
    if (firebaseAdmin) {
      try {
        const decodedFirebaseUser = await firebaseAdmin.auth().verifyIdToken(token,true);
        req.firebaseUser = decodedFirebaseUser;
        const user = decodedFirebaseUser.email_verified && typeof decodedFirebaseUser.email==='string' ? await User.findOne({firebaseUid:decodedFirebaseUser.uid,email:decodedFirebaseUser.email.toLowerCase(),status:'active'}):null;
        if (user) {
          req.user = user;
          return next();
        }
      } catch (fbErr) {
        // Fallback to local JWT if firebase fails (for local testing/demo)
      }
    }

    // 2. Local JWT Fallback verification
    const decoded = jwt.verify(token, JWT_SECRET,{algorithms:['HS256']});
    if(typeof decoded.id!=='string') return res.status(401).json({message:'Invalid session'});
    const user=await User.findOne({_id:decoded.id,status:'active'}).select('-password');
    if(!user)return res.status(401).json({message:'Account inactive or session revoked.'});
    req.user=user;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid or expired authorization token' });
  }
};

// Role-based authorization middleware
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return res.status(403).json({ message: 'Access denied: User role unspecified' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ 
        message: `Access denied: Role '${req.user.role}' is not authorized for this resource` 
      });
    }
    next();
  };
};

module.exports = {
  verifyToken,
  authorizeRoles,
  JWT_SECRET
};
