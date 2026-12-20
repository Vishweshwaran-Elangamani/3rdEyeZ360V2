import { useCallback, useEffect, useRef, useState } from "react";

export function usePreCheckVoice({ streamRef, setPrecheckError }) {
  const voiceTimerRef = useRef(null);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [voiceState, setVoiceState] = useState("idle");
  const [voiceSample, setVoiceSample] = useState(null);

  const stopVoiceTimer = useCallback(() => {
    if (voiceTimerRef.current) {
      window.clearTimeout(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => stopVoiceTimer(), [stopVoiceTimer]);

  const toggleVoice = useCallback(() => {
    if (!import.meta.env.DEV) return;
    setVoiceEnabled((current) => {
      const next = !current;
      setVoiceSample(null);
      setVoiceState(next ? "idle" : "bypassed");
      setPrecheckError("");
      return next;
    });
  }, [setPrecheckError]);

  const recordVoice = useCallback(() => {
    const track = streamRef.current?.getAudioTracks?.()[0];
    if (!track) return;
    const recorder = new MediaRecorder(new MediaStream([track]));
    const chunks = [];
    setVoiceState("recording");
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
      if (blob.size < 10000) {
        setVoiceState("error");
        return;
      }
      setVoiceSample(blob);
      setVoiceState("passed");
    };
    recorder.start(500);
    stopVoiceTimer();
    voiceTimerRef.current = window.setTimeout(() => {
      if (recorder.state === "recording") recorder.stop();
    }, 20000);
  }, [streamRef, stopVoiceTimer]);

  return {
    voiceEnabled,
    voiceState,
    voiceSample,
    toggleVoice,
    recordVoice,
    stopVoiceTimer,
  };
}
