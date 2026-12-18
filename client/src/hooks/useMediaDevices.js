import { useCallback, useEffect, useRef, useState } from 'react';
import { MEDIA_CONSTRAINTS } from '@/config/webrtc';
import { getMediaErrorMessage, stopMediaStream } from '@/utils/media';

export function useMediaDevices() {
  const [devices, setDevices] = useState({
    audioInputs: [],
    videoInputs: [],
    audioOutputs: [],
  });
  const [selectedAudioId, setSelectedAudioId] = useState('');
  const [selectedVideoId, setSelectedVideoId] = useState('');
  const [localStream, setLocalStream] = useState(null);
  const [screenStream, setScreenStream] = useState(null);
  const [mediaError, setMediaError] = useState('');
  const [permissionStatus, setPermissionStatus] = useState('prompt'); // prompt | granted | denied

  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const audioInputs = list.filter((d) => d.kind === 'audioinput');
      const videoInputs = list.filter((d) => d.kind === 'videoinput');
      const audioOutputs = list.filter((d) => d.kind === 'audiooutput');

      setDevices({ audioInputs, videoInputs, audioOutputs });

      if (audioInputs.length > 0 && !selectedAudioId) {
        setSelectedAudioId(audioInputs[0].deviceId);
      }
      if (videoInputs.length > 0 && !selectedVideoId) {
        setSelectedVideoId(videoInputs[0].deviceId);
      }
    } catch {
      // Device enumeration failed
    }
  }, [selectedAudioId, selectedVideoId]);

  useEffect(() => {
    refreshDevices();
    const mediaDevices = navigator.mediaDevices;
    if (!mediaDevices?.addEventListener) return undefined;
    mediaDevices.addEventListener('devicechange', refreshDevices);
    return () => {
      mediaDevices.removeEventListener('devicechange', refreshDevices);
    };
  }, [refreshDevices]);

  const startLocalStream = useCallback(
    async ({ audio = true, video = true, audioDeviceId, videoDeviceId } = {}) => {
      setMediaError('');
      try {
        const constraints = {
          audio: audio
            ? {
                ...MEDIA_CONSTRAINTS.audio,
                ...(audioDeviceId || selectedAudioId
                  ? { deviceId: { ideal: audioDeviceId || selectedAudioId } }
                  : {}),
              }
            : false,
          video: video
            ? {
                ...MEDIA_CONSTRAINTS.video,
                ...(videoDeviceId || selectedVideoId
                  ? { deviceId: { ideal: videoDeviceId || selectedVideoId } }
                  : {}),
              }
            : false,
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        stopMediaStream(localStreamRef.current);
        localStreamRef.current = stream;
        setLocalStream(stream);
        setPermissionStatus('granted');
        await refreshDevices();
        return stream;
      } catch (err) {
        const msg = getMediaErrorMessage(err);
        setMediaError(msg);
        if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
          setPermissionStatus('denied');
        }
        throw new Error(msg);
      }
    },
    [refreshDevices, selectedAudioId, selectedVideoId]
  );

  const stopLocalStream = useCallback(() => {
    stopMediaStream(localStreamRef.current);
    localStreamRef.current = null;
    setLocalStream(null);
  }, []);

  const stopScreenShare = useCallback(() => {
    stopMediaStream(screenStreamRef.current);
    screenStreamRef.current = null;
    setScreenStream(null);
  }, []);

  const startScreenShare = useCallback(async () => {
    setMediaError('');
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia(MEDIA_CONSTRAINTS.screen);
      stopMediaStream(screenStreamRef.current);
      screenStreamRef.current = stream;
      setScreenStream(stream);
      return stream;
    } catch (err) {
      if (err?.name === 'AbortError' || err?.name === 'NotAllowedError') {
        throw new Error('Screen sharing was cancelled or permission was denied.');
      }
      const msg = getMediaErrorMessage(err);
      setMediaError(msg);
      throw new Error(msg);
    }
  }, []);

  const toggleAudio = useCallback((muted) => {
    const stream = localStreamRef.current;
    if (!stream) return false;
    const tracks = stream.getAudioTracks();
    const nextMuted = typeof muted === 'boolean' ? muted : tracks.some((t) => t.enabled);
    tracks.forEach((t) => {
      t.enabled = !nextMuted;
    });
    return nextMuted;
  }, []);

  const toggleVideo = useCallback((disabled) => {
    const stream = localStreamRef.current;
    if (!stream) return false;
    const tracks = stream.getVideoTracks();
    const nextOff = typeof disabled === 'boolean' ? disabled : tracks.some((t) => t.enabled);
    tracks.forEach((t) => {
      t.enabled = !nextOff;
    });
    return nextOff;
  }, []);

  const switchCamera = useCallback(async () => {
    const currentStream = localStreamRef.current;
    if (!currentStream) return null;

    const currentVideoTrack = currentStream.getVideoTracks()[0];
    const currentDeviceId = currentVideoTrack?.getSettings?.()?.deviceId;
    const videoDevices = devices.videoInputs;

    let nextConstraints = { ...MEDIA_CONSTRAINTS.video };

    if (videoDevices.length > 1) {
      const currentIdx = videoDevices.findIndex((d) => d.deviceId === currentDeviceId);
      const nextDevice = videoDevices[(currentIdx + 1) % videoDevices.length];
      setSelectedVideoId(nextDevice.deviceId);
      nextConstraints = { ...nextConstraints, deviceId: { exact: nextDevice.deviceId } };
    } else {
      const currentFacing = currentVideoTrack?.getSettings?.()?.facingMode;
      nextConstraints = {
        ...nextConstraints,
        facingMode: currentFacing === 'environment' ? 'user' : 'environment',
      };
    }

    const newVideoStream = await navigator.mediaDevices.getUserMedia({
      video: nextConstraints,
      audio: false,
    });
    const newVideoTrack = newVideoStream.getVideoTracks()[0];

    if (currentVideoTrack) {
      newVideoTrack.enabled = currentVideoTrack.enabled;
      currentStream.removeTrack(currentVideoTrack);
      currentVideoTrack.stop();
    }
    currentStream.addTrack(newVideoTrack);

    const cloned = new MediaStream(currentStream.getTracks());
    localStreamRef.current = cloned;
    setLocalStream(cloned);

    return newVideoTrack;
  }, [devices.videoInputs]);

  useEffect(() => {
    return () => {
      stopMediaStream(localStreamRef.current);
      stopMediaStream(screenStreamRef.current);
    };
  }, []);

  return {
    devices,
    selectedAudioId,
    selectedVideoId,
    setSelectedAudioId,
    setSelectedVideoId,
    localStream,
    screenStream,
    mediaError,
    permissionStatus,
    refreshDevices,
    startLocalStream,
    stopLocalStream,
    startScreenShare,
    stopScreenShare,
    toggleAudio,
    toggleVideo,
    switchCamera,
  };
}

export default useMediaDevices;
