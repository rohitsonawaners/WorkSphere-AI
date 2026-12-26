const router = require('express').Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const taskController = require('../controllers/task.controller');
const { createTaskSchema, updateTaskSchema } = require('../utils/validators');

router.use(authenticate);

router.get('/', taskController.listTasks);
router.post(
  '/',
  authorize('super_admin', 'hr_manager', 'dept_manager'),
  validate(createTaskSchema),
  taskController.createTask
);
router.put('/:id', validate(updateTaskSchema), taskController.updateTask);
router.delete(
  '/:id',
  authorize('super_admin', 'hr_manager', 'dept_manager'),
  taskController.deleteTask
);

module.exports = router;
