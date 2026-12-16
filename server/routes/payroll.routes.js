const router = require('express').Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const payrollController = require('../controllers/payroll.controller');
const {
  salaryStructureSchema,
  generatePayrollSchema,
  updatePayrollStatusSchema,
} = require('../utils/validators');

router.use(authenticate);

router.get('/structures', authorize('super_admin', 'hr_manager'), payrollController.listStructures);
router.put(
  '/structures/:employeeId',
  authorize('super_admin', 'hr_manager'),
  validate(salaryStructureSchema),
  payrollController.upsertStructure
);
router.post(
  '/generate',
  authorize('super_admin', 'hr_manager'),
  validate(generatePayrollSchema),
  payrollController.generatePayroll
);
router.get('/', payrollController.listPayrolls);
router.get('/:id', payrollController.getPayroll);
router.put(
  '/:id/status',
  authorize('super_admin', 'hr_manager'),
  validate(updatePayrollStatusSchema),
  payrollController.updatePayrollStatus
);
router.get('/:id/payslip', payrollController.downloadPayslip);

module.exports = router;
