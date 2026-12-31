const router=require('express').Router();
const {verifyToken,authorizeRoles}=require('../middleware/auth');
const notices=require('../controllers/noticeController');
router.get('/',verifyToken,notices.list);
router.post('/',verifyToken,authorizeRoles('admin'),notices.create);
router.put('/:id',verifyToken,authorizeRoles('admin'),notices.edit);
router.patch('/:id/archive',verifyToken,authorizeRoles('admin'),notices.archive);
module.exports=router;
