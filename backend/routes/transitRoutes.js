const router=require('express').Router();
const {verifyToken,authorizeRoles}=require('../middleware/auth');
const transit=require('../controllers/transitController');
router.get('/',verifyToken,transit.list);
router.post('/',verifyToken,authorizeRoles('admin'),transit.create);
router.put('/:id',verifyToken,authorizeRoles('admin'),transit.edit);
router.patch('/:id/archive',verifyToken,authorizeRoles('admin'),transit.archive);
module.exports=router;
