/**
 * Escapes special regular-expression characters in user search strings
 * to prevent ReDoS or unintended regex matching.
 */
module.exports = function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};
