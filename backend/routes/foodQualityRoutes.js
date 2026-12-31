const router=require('express').Router();
const {verifyToken,authorizeRoles}=require('../middleware/auth');
const c=require('../controllers/foodQualityController');
router.use(verifyToken,authorizeRoles('admin'));
router.get('/',c.list);
router.post('/checks',c.createCheck);
router.post('/waste',c.createWaste);
module.exports=router;
