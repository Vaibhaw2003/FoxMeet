/**
 * Strips MongoDB operator injection keys (keys starting with '$' or containing '.')
 * recursively from incoming request objects.
 */
function sanitizeObject(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeObject);

  const cleaned = {};
  for (const [key, value] of Object.entries(obj)) {
    if (key.startsWith('$') || key.includes('.')) {
      continue;
    }
    cleaned[key] = typeof value === 'object' && value !== null ? sanitizeObject(value) : value;
  }
  return cleaned;
}

function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = {
  sanitizeObject,
  escapeRegex,
};
