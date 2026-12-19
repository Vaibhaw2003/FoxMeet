/**
 * Builds ICE server list for WebRTC clients from environment configuration.
 * Never exposes TURN credentials in git — read strictly from process.env.
 */
function getIceServers() {
  const iceServers = [];

  const stunUrls = (process.env.STUN_URL || 'stun:stun.l.google.com:19302')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean);

  if (stunUrls.length > 0) {
    iceServers.push({ urls: stunUrls });
  }

  const turnUrls = (process.env.TURN_URL || '')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean);

  if (turnUrls.length > 0) {
    const turnConfig = { urls: turnUrls };
    if (process.env.TURN_USERNAME) turnConfig.username = process.env.TURN_USERNAME;
    if (process.env.TURN_CREDENTIAL) turnConfig.credential = process.env.TURN_CREDENTIAL;
    iceServers.push(turnConfig);
  }

  return iceServers;
}

module.exports = {
  getIceServers,
};
