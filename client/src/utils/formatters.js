export function formatInrFromPaise(paise = 0) {
  return `₹${Math.round(Number(paise || 0) / 100).toLocaleString('en-IN')}`;
}

export function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function extractErrorMessage(err, fallback = 'Something went wrong') {
  const apiMessage = err?.response?.data?.message;
  const firstFieldErr = err?.response?.data?.errors?.[0]?.message;
  if (firstFieldErr && apiMessage) return `${apiMessage}: ${firstFieldErr}`;
  return apiMessage || err?.message || fallback;
}
