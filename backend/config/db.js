/**
 * FILE PURPOSE:
 * Connects the backend application to the MongoDB database using Mongoose.
 * 
 * CONNECTIONS & ROUTING:
 * - Imported and executed by `backend/server.js` during server startup.
 */

const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const connStr = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/hms_smart_mess';
    const conn = await mongoose.connect(connStr, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`[MongoDB] Connected successfully to ${conn.connection.host}/${conn.connection.name}`);
    return true;
  } catch (error) {
    console.warn('[MongoDB] Connection failed:',process.env.NODE_ENV==='production'?'Database unavailable. Check settings securely.':error.message);
    return false;
  }
};

module.exports = connectDB;
