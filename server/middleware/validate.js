/**
 * Validates req[target] against a Zod schema and replaces it with parsed data.
 */
module.exports = function validate(schema, target = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[target]);
    if (!result.success) {
      const issues = result.error?.issues || result.error?.errors || [];
      return res.status(400).json({
        message: 'Validation failed',
        errors: issues.map((issue) => ({
          field: Array.isArray(issue.path) ? issue.path.join('.') : '',
          message: issue.message,
        })),
      });
    }
    req[target] = result.data;
    return next();
  };
};
