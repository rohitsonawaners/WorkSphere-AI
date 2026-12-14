const AuditLog = require('../models/AuditLog');

/**
 * Persists an audit trail entry for sensitive HR or auth actions.
 * Never throws so primary requests do not fail if audit logging fails.
 */
async function recordAudit({ userId = null, action, entityType, entityId = null, details = {} }) {
  try {
    await AuditLog.create({
      userId,
      action,
      entityType,
      entityId,
      details,
      timestamp: new Date(),
    });
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('Audit log error:', err.message);
    }
  }
}

module.exports = { recordAudit };
