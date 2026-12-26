const router = require('express').Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const performanceController = require('../controllers/performance.controller');
const {
  createPerformanceSchema,
  updatePerformanceSchema,
} = require('../utils/validators');

router.use(authenticate);

router.get('/', performanceController.listPerformances);
router.post(
  '/',
  authorize('super_admin', 'hr_manager', 'dept_manager'),
  validate(createPerformanceSchema),
  performanceController.createPerformance
);
router.put('/:id', validate(updatePerformanceSchema), performanceController.updatePerformance);
router.delete(
  '/:id',
  authorize('super_admin', 'hr_manager'),
  performanceController.deletePerformance
);

module.exports = router;
