import { useCallback, useEffect, useRef, useState } from "react";
import { checkBackendHealth } from "../../../services/api/candidateApi";

export function usePreCheckDevices() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const healthTimerRef = useRef(null);
  const mountedRef = useRef(true);
  const runningRef = useRef(false);
  const trackCleanupRef = useRef(null);

  const [checks, setChecks] = useState({
    camera: null,
    microphone: null,
    internet: null,
  });
  const [running, setRunning] = useState(false);

  const clearDeviceTimer = useCallback(() => {
    if (healthTimerRef.current) {
      window.clearInterval(healthTimerRef.current);
      healthTimerRef.current = null;
    }
  }, []);

  const detachTrackListeners = useCallback(() => {
    if (trackCleanupRef.current) {
      trackCleanupRef.current();
      trackCleanupRef.current = null;
    }
  }, []);

  const stopDeviceMedia = useCallback(() => {
    clearDeviceTimer();
    detachTrackListeners();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      try {
        videoRef.current.srcObject = null;
      } catch (error) {
        console.warn("Unable to clear precheck video source:", error);
      }
    }
  }, [clearDeviceTimer, detachTrackListeners]);

  const getTrackState = useCallback(() => {
    const mediaStream = streamRef.current;
    const videoTrack = mediaStream?.getVideoTracks?.()[0];
    const audioTrack = mediaStream?.getAudioTracks?.()[0];
    const video = videoRef.current;

    const camera = Boolean(
      videoTrack &&
        videoTrack.readyState === "live" &&
        videoTrack.enabled &&
        video &&
        video.videoWidth > 0 &&
        video.videoHeight > 0,
    );

    const microphone = Boolean(
      audioTrack && audioTrack.readyState === "live" && audioTrack.enabled,
    );

    return { camera, microphone };
  }, []);

  const checkInternet = useCallback(async () => {
    const online = await checkBackendHealth();
    if (mountedRef.current) {
      setChecks((previous) => ({ ...previous, internet: online }));
    }
    return online;
  }, []);

  const attachTrackListeners = useCallback(
    (mediaStream) => {
      detachTrackListeners();
      const videoTrack = mediaStream.getVideoTracks()[0];
      const audioTrack = mediaStream.getAudioTracks()[0];

      const updateTrackState = () => {
        if (!mountedRef.current) return;
        const video = videoRef.current;
        setChecks((previous) => ({
          ...previous,
          camera: Boolean(
            videoTrack &&
              videoTrack.readyState === "live" &&
              videoTrack.enabled &&
              video &&
              video.videoWidth > 0 &&
              video.videoHeight > 0,
          ),
          microphone: Boolean(
            audioTrack && audioTrack.readyState === "live" && audioTrack.enabled,
          ),
        }));
      };

      const events = ["ended", "mute", "unmute"];
      events.forEach((evt) => {
        videoTrack?.addEventListener(evt, updateTrackState);
        audioTrack?.addEventListener(evt, updateTrackState);
      });

      trackCleanupRef.current = () => {
        events.forEach((evt) => {
          videoTrack?.removeEventListener(evt, updateTrackState);
          audioTrack?.removeEventListener(evt, updateTrackState);
        });
      };
    },
    [detachTrackListeners],
  );

  const startContinuousMonitoring = useCallback(() => {
    clearDeviceTimer();
    healthTimerRef.current = window.setInterval(() => {
      const state = getTrackState();
      setChecks((previous) => ({
        ...previous,
        camera: state.camera,
        microphone: state.microphone,
      }));
      void checkInternet();
    }, 1500);
  }, [checkInternet, clearDeviceTimer, getTrackState]);

  const startChecks = useCallback(async () => {
    if (runningRef.current) return;
    runningRef.current = true;
    setRunning(true);
    clearDeviceTimer();
    setChecks({ camera: null, microphone: null, internet: null });

    await checkInternet();

    try {
      detachTrackListeners();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }

      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: "user",
        },
        audio: true,
      });

      if (!mountedRef.current) {
        mediaStream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = mediaStream;
      attachTrackListeners(mediaStream);

      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        await videoRef.current.play().catch((playError) => {
          console.warn("PreCheck video autoplay was prevented:", playError);
        });
      }

      await new Promise((resolve) => window.setTimeout(resolve, 1200));
      if (!mountedRef.current) return;

      const trackState = getTrackState();
      setChecks((previous) => ({
        ...previous,
        camera: trackState.camera,
        microphone: trackState.microphone,
      }));
      startContinuousMonitoring();
    } catch (deviceError) {
      console.warn("PreCheck media device check failed:", deviceError);
      if (mountedRef.current) {
        setChecks((previous) => ({
          ...previous,
          camera: false,
          microphone: false,
        }));
      }
    } finally {
      runningRef.current = false;
      if (mountedRef.current) setRunning(false);
    }
  }, [
    attachTrackListeners,
    checkInternet,
    clearDeviceTimer,
    detachTrackListeners,
    getTrackState,
    startContinuousMonitoring,
  ]);

  useEffect(() => {
    mountedRef.current = true;
    const kickOffTimer = window.setTimeout(() => {
      void startChecks();
    }, 0);
    return () => {
      window.clearTimeout(kickOffTimer);
      mountedRef.current = false;
      stopDeviceMedia();
    };
  }, [startChecks, stopDeviceMedia]);

  return {
    videoRef,
    streamRef,
    checks,
    running,
    startChecks,
    stopDeviceMedia,
  };
}
