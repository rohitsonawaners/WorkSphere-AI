const router = require('express').Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const departmentController = require('../controllers/department.controller');
const { createDepartmentSchema, updateDepartmentSchema } = require('../utils/validators');

router.use(authenticate);

router.get('/', departmentController.listDepartments);
router.get('/:id', departmentController.getDepartment);
router.post(
  '/',
  authorize('super_admin', 'hr_manager'),
  validate(createDepartmentSchema),
  departmentController.createDepartment
);
router.put(
  '/:id',
  authorize('super_admin', 'hr_manager'),
  validate(updateDepartmentSchema),
  departmentController.updateDepartment
);
router.delete(
  '/:id',
  authorize('super_admin', 'hr_manager'),
  departmentController.deleteDepartment
);

module.exports = router;
