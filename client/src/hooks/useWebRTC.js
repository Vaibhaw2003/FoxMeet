import { useCallback, useEffect, useRef, useState } from 'react';
import { getRTCConfiguration } from '@/config/webrtc';
import { measureConnectionQuality } from '@/utils/media';

export function useWebRTC({ onIceCandidate, onConnectionStateChange } = {}) {
  const peerConnectionRef = useRef(null);
  const iceCandidateQueueRef = useRef([]);
  const [remoteStream, setRemoteStream] = useState(null);
  const [connectionState, setConnectionState] = useState('new');
  const [connectionQuality, setConnectionQuality] = useState('unknown');

  const onIceCandidateRef = useRef(onIceCandidate);
  const onConnectionStateChangeRef = useRef(onConnectionStateChange);

  useEffect(() => {
    onIceCandidateRef.current = onIceCandidate;
    onConnectionStateChangeRef.current = onConnectionStateChange;
  }, [onIceCandidate, onConnectionStateChange]);

  const closePeerConnection = useCallback(() => {
    const pc = peerConnectionRef.current;
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.onconnectionstatechange = null;
      pc.oniceconnectionstatechange = null;
      try {
        pc.close();
      } catch {
        // Ignore already-closed peer connection
      }
      peerConnectionRef.current = null;
    }
    iceCandidateQueueRef.current = [];
    setRemoteStream(null);
    setConnectionState('closed');
    setConnectionQuality('unknown');
  }, []);

  const createPeerConnection = useCallback(
    (localStream) => {
      closePeerConnection();

      const pc = new RTCPeerConnection(getRTCConfiguration());
      const inboundStream = new MediaStream();

      if (localStream) {
        localStream.getTracks().forEach((track) => {
          pc.addTrack(track, localStream);
        });
      }

      pc.ontrack = (event) => {
        if (event.streams && event.streams[0]) {
          event.streams[0].getTracks().forEach((track) => {
            if (!inboundStream.getTracks().some((t) => t.id === track.id)) {
              inboundStream.addTrack(track);
            }
          });
        } else if (event.track) {
          if (!inboundStream.getTracks().some((t) => t.id === event.track.id)) {
            inboundStream.addTrack(event.track);
          }
        }
        setRemoteStream(new MediaStream(inboundStream.getTracks()));
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          onIceCandidateRef.current?.(event.candidate);
        }
      };

      pc.onconnectionstatechange = () => {
        const state = pc.connectionState;
        setConnectionState(state);
        onConnectionStateChangeRef.current?.(state);
      };

      peerConnectionRef.current = pc;
      setConnectionState(pc.connectionState);
      return pc;
    },
    [closePeerConnection]
  );

  const flushIceQueue = useCallback(async () => {
    const pc = peerConnectionRef.current;
    if (!pc || !pc.remoteDescription) return;
    const queue = [...iceCandidateQueueRef.current];
    iceCandidateQueueRef.current = [];
    for (const candidate of queue) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // Ignore stale ICE candidate
      }
    }
  }, []);

  const createOffer = useCallback(async () => {
    const pc = peerConnectionRef.current;
    if (!pc) throw new Error('Peer connection not initialized.');
    const offer = await pc.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: true,
    });
    await pc.setLocalDescription(offer);
    return pc.localDescription;
  }, []);

  const createAnswer = useCallback(
    async (remoteOffer) => {
      const pc = peerConnectionRef.current;
      if (!pc) throw new Error('Peer connection not initialized.');
      await pc.setRemoteDescription(new RTCSessionDescription(remoteOffer));
      await flushIceQueue();
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      return pc.localDescription;
    },
    [flushIceQueue]
  );

  const setRemoteAnswer = useCallback(
    async (remoteAnswer) => {
      const pc = peerConnectionRef.current;
      if (!pc) return;
      if (pc.signalingState === 'have-local-offer') {
        await pc.setRemoteDescription(new RTCSessionDescription(remoteAnswer));
        await flushIceQueue();
      }
    },
    [flushIceQueue]
  );

  const addIceCandidate = useCallback(async (candidate) => {
    if (!candidate) return;
    const pc = peerConnectionRef.current;
    if (!pc || !pc.remoteDescription) {
      iceCandidateQueueRef.current.push(candidate);
      return;
    }
    try {
      await pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch {
      // Ignore invalid or duplicate ICE candidate
    }
  }, []);

  const replaceTrack = useCallback(async (kind, newTrack) => {
    const pc = peerConnectionRef.current;
    if (!pc) return false;
    const sender = pc.getSenders().find((s) => s.track?.kind === kind);
    if (sender) {
      await sender.replaceTrack(newTrack);
      return true;
    }
    return false;
  }, []);

  // Poll WebRTC stats for connection quality indicator while connected
  useEffect(() => {
    if (connectionState !== 'connected') return undefined;
    const interval = setInterval(async () => {
      const quality = await measureConnectionQuality(peerConnectionRef.current);
      setConnectionQuality(quality);
    }, 4000);
    return () => clearInterval(interval);
  }, [connectionState]);

  useEffect(() => {
    return () => {
      closePeerConnection();
    };
  }, [closePeerConnection]);

  return {
    peerConnection: peerConnectionRef.current,
    remoteStream,
    connectionState,
    connectionQuality,
    createPeerConnection,
    createOffer,
    createAnswer,
    setRemoteAnswer,
    addIceCandidate,
    replaceTrack,
    closePeerConnection,
  };
}

export default useWebRTC;
