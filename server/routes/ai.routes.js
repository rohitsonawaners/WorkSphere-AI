const router = require('express').Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const { aiLimiter } = require('../middleware/rateLimiters');
const aiController = require('../controllers/ai.controller');
const {
  aiChatSchema,
  aiResumeAnalyzeSchema,
  aiReportSummarySchema,
  aiFeedbackDraftSchema,
} = require('../utils/validators');

router.use(authenticate);

router.get('/conversations', aiController.getConversations);
router.delete('/conversations', aiController.clearConversations);

router.post('/chat', aiLimiter, validate(aiChatSchema), aiController.chat);
router.post(
  '/resume-analyze',
  aiLimiter,
  authorize('super_admin', 'hr_manager'),
  validate(aiResumeAnalyzeSchema),
  aiController.analyzeResume
);
router.post(
  '/report-summary',
  aiLimiter,
  authorize('super_admin', 'hr_manager', 'dept_manager'),
  validate(aiReportSummarySchema),
  aiController.reportSummary
);
router.post(
  '/feedback-draft',
  aiLimiter,
  authorize('super_admin', 'hr_manager', 'dept_manager'),
  validate(aiFeedbackDraftSchema),
  aiController.feedbackDraft
);

module.exports = router;
