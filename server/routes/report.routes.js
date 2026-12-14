const router = require('express').Router();
const authenticate = require('../middleware/authenticate');
const reportController = require('../controllers/report.controller');

router.get('/overview', authenticate, reportController.getOverview);

module.exports = router;
