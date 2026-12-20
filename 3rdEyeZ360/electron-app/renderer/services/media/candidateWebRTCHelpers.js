export const CANDIDATE_RTC_CONFIG = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

export const rtcLog = (...args) => console.log("[Candidate WebRTC]", ...args);
export const rtcLogError = (...args) => console.error("[Candidate WebRTC]", ...args);

export async function configureVideoSenderQuality(sender) {
  if (!sender || sender.track?.kind !== "video") return;

  try {
    const parameters = sender.getParameters();
    const encodings = parameters.encodings?.length ? parameters.encodings : [{}];

    parameters.encodings = encodings.map((encoding) => ({
      ...encoding,
      maxBitrate: 2500000,
      maxFramerate: 30,
    }));
    parameters.degradationPreference = "maintain-resolution";
    await sender.setParameters(parameters);
  } catch (error) {
    rtcLogError("Could not apply preferred video sender quality", error);
  }
}

export const examinerKey = (payload = {}) =>
  String(payload.examinerid ?? payload.examiner_id ?? "examiner");

export const readField = (payload, compactName, snakeName) =>
  payload?.[compactName] ?? payload?.[snakeName];

const sameValue = (left, right) =>
  left !== undefined &&
  left !== null &&
  right !== undefined &&
  right !== null &&
  String(left) === String(right);

export function matchesCandidateIdentity(identity, payload = {}) {
  const payloadExamId = readField(payload, "examid", "exam_id");
  const payloadCandidateId = readField(payload, "candidateid", "candidate_id");
  return Boolean(
    identity &&
      sameValue(payloadExamId, identity.examid) &&
      sameValue(payloadCandidateId, identity.candidateid),
  );
}

export function isCameraStreamLive(mediaStream) {
  const videoTracks = mediaStream?.getVideoTracks?.() || [];
  return Boolean(mediaStream?.active && videoTracks.some((track) => track.readyState === "live"));
}

export function getCameraSnapshot(mediaStream) {
  return {
    streamActive: mediaStream?.active,
    tracks: (mediaStream?.getTracks?.() || []).map((track) => ({
      kind: track.kind,
      enabled: track.enabled,
      muted: track.muted,
      readyState: track.readyState,
      label: track.label,
    })),
  };
}
