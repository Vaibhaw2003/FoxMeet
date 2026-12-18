/**
 * Safely stop all tracks on a MediaStream.
 */
export function stopMediaStream(stream) {
  if (!stream) return;
  try {
    stream.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // Track already stopped
      }
    });
  } catch {
    // Ignore invalid stream
  }
}

/**
 * Format WebRTC permission errors into actionable user messages.
 */
export function getMediaErrorMessage(error) {
  if (!error) return 'Unable to access camera or microphone.';
  switch (error.name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'Camera or microphone permission was denied. Please allow access in your browser settings.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'No camera or microphone was detected on this device.';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'Camera or microphone is currently in use by another application.';
    case 'OverconstrainedError':
      return 'The selected media device does not meet the requested resolution constraints.';
    case 'AbortError':
      return 'Media device access was interrupted.';
    default:
      return error.message || 'Failed to access media devices.';
  }
}

/**
 * Compute connection quality label from RTCPeerConnection stats.
 */
export async function measureConnectionQuality(peerConnection) {
  if (!peerConnection || peerConnection.connectionState !== 'connected') {
    return 'unknown';
  }
  try {
    const stats = await peerConnection.getStats();
    let rttMs = null;
    let packetsLost = 0;
    let packetsReceived = 0;

    stats.forEach((report) => {
      if (report.type === 'candidate-pair' && report.state === 'succeeded' && report.currentRoundTripTime) {
        rttMs = report.currentRoundTripTime * 1000;
      }
      if (report.type === 'inbound-rtp') {
        packetsLost += report.packetsLost || 0;
        packetsReceived += report.packetsReceived || 0;
      }
    });

    const totalPackets = packetsLost + packetsReceived;
    const lossRate = totalPackets > 0 ? packetsLost / totalPackets : 0;

    if ((rttMs !== null && rttMs > 350) || lossRate > 0.08) return 'poor';
    if ((rttMs !== null && rttMs > 150) || lossRate > 0.03) return 'fair';
    return 'good';
  } catch {
    return 'good';
  }
}
