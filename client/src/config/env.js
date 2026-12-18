/**
 * Centralized environment configuration for FoxMeet.
 * Reads all runtime settings from Vite environment variables.
 */
const trimTrailingSlash = (url) => (url ? url.replace(/\/+$/, '') : '');

export const ENV = {
  API_URL: trimTrailingSlash(import.meta.env.VITE_API_URL || 'http://localhost:5000/api'),
  SOCKET_URL: trimTrailingSlash(import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000'),
  APP_NAME: import.meta.env.VITE_APP_NAME || 'FoxMeet',
  APP_URL: trimTrailingSlash(import.meta.env.VITE_APP_URL || window.location.origin),
  WEBRTC_STUN_URLS: import.meta.env.VITE_WEBRTC_STUN_URLS || 'stun:stun.l.google.com:19302,stun:stun1.l.google.com:19302',
  WEBRTC_TURN_URLS: import.meta.env.VITE_WEBRTC_TURN_URLS || '',
  WEBRTC_TURN_USERNAME: import.meta.env.VITE_WEBRTC_TURN_USERNAME || '',
  WEBRTC_TURN_CREDENTIAL: import.meta.env.VITE_WEBRTC_TURN_CREDENTIAL || '',
  MAX_UPLOAD_MB: Number(import.meta.env.VITE_MAX_UPLOAD_MB || 15),
  MAX_MESH_PARTICIPANTS: Number(import.meta.env.VITE_MAX_MESH_PARTICIPANTS || 8),
};

export default ENV;
