exports.notFound = (req, res) => res.status(404).json({ message: 'Route not found' });

exports.errorHandler = (err, req, res, next) => {
  if (process.env.NODE_ENV !== 'test') {
    console.error(err);
  }

  if (err.code === 11000) {
    const duplicateFields = err.keyValue ? Object.keys(err.keyValue).join(', ') : 'field';
    return res.status(409).json({
      message: `Duplicate value for ${duplicateFields}`,
    });
  }

  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return res.status(400).json({ message: 'Validation failed', errors });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid JSON payload' });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ message: `Invalid ${err.path || 'identifier'}` });
  }

  const status = err.status || 500;
  const message =
    status >= 500 && process.env.NODE_ENV === 'production'
      ? 'Server error'
      : err.message || 'Server error';

  return res.status(status).json({ message });
};
