const router = require('express').Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const reportController = require('../controllers/report.controller');

router.use(authenticate);

router.get('/overview', reportController.getOverview);
router.get(
  '/analytics',
  authorize('super_admin', 'hr_manager', 'dept_manager'),
  reportController.getAnalytics
);
router.get(
  '/export',
  authorize('super_admin', 'hr_manager', 'dept_manager'),
  reportController.exportReportCsv
);

module.exports = router;
