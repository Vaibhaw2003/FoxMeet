export function getApiErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  if (typeof error === 'string') return error;

  const responseData = error.response?.data;
  if (responseData) {
    if (typeof responseData.message === 'string' && responseData.message) {
      return responseData.message;
    }
    if (typeof responseData.error === 'string' && responseData.error) {
      return responseData.error;
    }
    if (Array.isArray(responseData.errors) && responseData.errors.length > 0) {
      return responseData.errors[0].message || responseData.errors[0].msg || fallback;
    }
  }

  if (error.message === 'Network Error') {
    return 'Unable to reach FoxMeet server. Check your connection or backend status.';
  }

  return error.message || fallback;
}
