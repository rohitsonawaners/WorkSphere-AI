const router = require('express').Router();
const authenticate = require('../middleware/authenticate');
const notificationController = require('../controllers/notification.controller');

router.use(authenticate);

router.get('/', notificationController.listNotifications);
router.put('/read-all', notificationController.markAllAsRead);
router.put('/:id/read', notificationController.markAsRead);

module.exports = router;
