// Usage: router.get('/', authenticate, authorize('hr_manager', 'super_admin'), handler)
module.exports = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  next();
};
