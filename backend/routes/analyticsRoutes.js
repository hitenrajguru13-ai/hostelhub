const express=require('express');
const router=express.Router();
const {getDashboardStats}=require('../controllers/analyticsController');
const {verifyToken,authorizeRoles}=require('../middleware/auth');
router.get('/stats',verifyToken,authorizeRoles('admin'),getDashboardStats);
module.exports=router;
