const router = require('express').Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const recruitmentController = require('../controllers/recruitment.controller');
const { createJobSchema, updateJobSchema } = require('../utils/validators');

router.use(authenticate);

router.get('/', recruitmentController.listJobs);
router.post(
  '/',
  authorize('super_admin', 'hr_manager'),
  validate(createJobSchema),
  recruitmentController.createJob
);
router.put(
  '/:id',
  authorize('super_admin', 'hr_manager'),
  validate(updateJobSchema),
  recruitmentController.updateJob
);
router.delete(
  '/:id',
  authorize('super_admin', 'hr_manager'),
  recruitmentController.closeJob
);

module.exports = router;
