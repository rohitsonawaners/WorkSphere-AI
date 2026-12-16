const router = require('express').Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const attendanceController = require('../controllers/attendance.controller');
const {
  checkInSchema,
  checkOutSchema,
  attendanceExceptionSchema,
} = require('../utils/validators');

router.use(authenticate);

router.get('/', attendanceController.listAttendance);
router.post('/check-in', validate(checkInSchema), attendanceController.checkIn);
router.post('/check-out', validate(checkOutSchema), attendanceController.checkOut);
router.put(
  '/:id/exception',
  authorize('super_admin', 'hr_manager', 'dept_manager'),
  validate(attendanceExceptionSchema),
  attendanceController.reviewException
);

module.exports = router;
