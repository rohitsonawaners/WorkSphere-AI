const router = require('express').Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const employeeController = require('../controllers/employee.controller');
const { createEmployeeSchema, updateEmployeeSchema } = require('../utils/validators');

router.use(authenticate);

router.get('/', employeeController.listEmployees);
router.get('/:id', employeeController.getEmployee);
router.post(
  '/',
  authorize('super_admin', 'hr_manager'),
  validate(createEmployeeSchema),
  employeeController.createEmployee
);
router.put('/:id', validate(updateEmployeeSchema), employeeController.updateEmployee);
router.delete(
  '/:id',
  authorize('super_admin', 'hr_manager'),
  employeeController.deactivateEmployee
);

module.exports = router;
