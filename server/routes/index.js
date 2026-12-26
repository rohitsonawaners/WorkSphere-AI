const router = require('express').Router();

router.get('/health', (req, res) => res.json({ status: 'ok' }));

router.use('/auth', require('./auth.routes'));
router.use('/users', require('./user.routes'));
router.use('/departments', require('./department.routes'));
router.use('/employees', require('./employee.routes'));
router.use('/reports', require('./report.routes'));
router.use('/attendance', require('./attendance.routes'));
router.use('/leaves', require('./leave.routes'));
router.use('/notifications', require('./notification.routes'));
router.use('/payroll', require('./payroll.routes'));
router.use('/jobs', require('./job.routes'));
router.use('/recruitment', require('./recruitment.routes'));
router.use('/performances', require('./performance.routes'));
router.use('/tasks', require('./task.routes'));
router.use('/ai', require('./ai.routes'));

module.exports = router;
