import ENV from './env';

/**
 * Build ICE server array from environment variables for RTCPeerConnection.
 */
export function getIceServers() {
  const iceServers = [];

  const stunList = ENV.WEBRTC_STUN_URLS.split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  if (stunList.length > 0) {
    iceServers.push({ urls: stunList });
  }

  const turnList = ENV.WEBRTC_TURN_URLS.split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  if (turnList.length > 0) {
    const turnConfig = { urls: turnList };
    if (ENV.WEBRTC_TURN_USERNAME) {
      turnConfig.username = ENV.WEBRTC_TURN_USERNAME;
    }
    if (ENV.WEBRTC_TURN_CREDENTIAL) {
      turnConfig.credential = ENV.WEBRTC_TURN_CREDENTIAL;
    }
    iceServers.push(turnConfig);
  }

  return iceServers;
}

export function getRTCConfiguration() {
  return {
    iceServers: getIceServers(),
    iceCandidatePoolSize: 10,
    bundlePolicy: 'max-bundle',
    rtcpMuxPolicy: 'require',
  };
}

export const MEDIA_CONSTRAINTS = {
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  },
  video: {
    width: { ideal: 1280, max: 1920 },
    height: { ideal: 720, max: 1080 },
    frameRate: { ideal: 30, max: 60 },
  },
  screen: {
    video: {
      cursor: 'always',
      displaySurface: 'monitor',
    },
    audio: true,
  },
};
