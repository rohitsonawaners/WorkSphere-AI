const router = require('express').Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const uploadResume = require('../middleware/uploadResume');
const recruitmentController = require('../controllers/recruitment.controller');
const { applyJobSchema, updateStageSchema } = require('../utils/validators');

router.post(
  '/apply',
  uploadResume,
  validate(applyJobSchema),
  recruitmentController.applyToJob
);

router.use(authenticate);

router.get(
  '/applications',
  authorize('super_admin', 'hr_manager', 'dept_manager'),
  recruitmentController.listApplications
);
router.put(
  '/applications/:id/stage',
  authorize('super_admin', 'hr_manager'),
  validate(updateStageSchema),
  recruitmentController.updateStage
);
router.get(
  '/applications/:id/resume',
  authorize('super_admin', 'hr_manager', 'dept_manager'),
  recruitmentController.downloadResume
);

module.exports = router;
