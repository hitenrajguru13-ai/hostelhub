const router=require('express').Router();
const {verifyToken,authorizeRoles}=require('../middleware/auth');
const guide=require('../controllers/welcomeGuideController');
router.get('/',verifyToken,guide.list);
router.post('/',verifyToken,authorizeRoles('admin'),guide.create);
router.put('/:id',verifyToken,authorizeRoles('admin'),guide.edit);
router.patch('/:id/archive',verifyToken,authorizeRoles('admin'),guide.archive);
module.exports=router;
