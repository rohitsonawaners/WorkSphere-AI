export function formatInrFromPaise(paise = 0) {
  return `₹${Math.round(Number(paise || 0) / 100).toLocaleString('en-IN')}`;
}

/**
 * Formats dates in "12 Mar 2027" format.
 */
export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Formats times in 12-hour format (e.g. "9:30 AM").
 */
export function formatTime12h(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'WS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function extractErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  const apiMessage = err?.response?.data?.message;
  const firstFieldErr = err?.response?.data?.errors?.[0]?.message;
  if (firstFieldErr && apiMessage) return `${apiMessage}: ${firstFieldErr}`;
  return apiMessage || err?.message || fallback;
}

export function extractFieldErrors(err) {
  const list = err?.response?.data?.errors;
  if (!Array.isArray(list)) return {};
  return list.reduce((acc, item) => {
    if (item?.field && !acc[item.field]) {
      acc[item.field] = item.message;
    }
    return acc;
  }, {});
}
