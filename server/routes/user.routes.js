const router = require('express').Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const userController = require('../controllers/user.controller');
const { createUserSchema, updateUserSchema } = require('../utils/validators');

router.use(authenticate, authorize('super_admin'));

router.get('/', userController.listUsers);
router.post('/', validate(createUserSchema), userController.createUser);
router.put('/:id', validate(updateUserSchema), userController.updateUser);
router.delete('/:id', userController.deactivateUser);

module.exports = router;
