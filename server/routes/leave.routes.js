const router = require('express').Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const leaveController = require('../controllers/leave.controller');
const { createLeaveSchema, reviewLeaveSchema } = require('../utils/validators');

router.use(authenticate);

router.get('/balances', leaveController.getBalances);
router.get('/', leaveController.listLeaves);
router.post('/', validate(createLeaveSchema), leaveController.createLeave);
router.put(
  '/:id/approve',
  authorize('super_admin', 'hr_manager', 'dept_manager'),
  validate(reviewLeaveSchema),
  leaveController.reviewLeave
);
router.put('/:id/cancel', leaveController.cancelLeave);

module.exports = router;
