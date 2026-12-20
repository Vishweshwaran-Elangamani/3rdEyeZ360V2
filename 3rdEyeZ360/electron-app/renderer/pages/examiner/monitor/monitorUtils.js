import { STATUS_KEY, normalizeStatusKey } from "../utils/examinerUtils";

export const LIVE_CATEGORIES = [
  { key: "ONLINE", label: "Online", modifier: "online" },
  { key: "CRITICAL", label: "Critical", modifier: "critical" },
  { key: "COMPLETED", label: "Completed", modifier: "completed" },
  { key: "DISQUALIFIED", label: "Disqualified", modifier: "disqualified" },
  { key: "OFFLINE", label: "Offline", modifier: "offline" },
];

const STATUS_MODIFIER_MAP = {
  success: "success",
  accent: "accent",
  accent2: "secondary",
  warning: "warning",
  danger: "danger",
  textMuted: "muted",
  textFaint: "faint",
};

export function getCandidateStatusModifier(status) {
  const key = STATUS_KEY[String(status || "").toUpperCase()];
  return STATUS_MODIFIER_MAP[key] || "muted";
}

export function buildAttendanceIdSets(attendanceData) {
  const neverAttendedIds = new Set();
  const attendedIds = new Set();

  for (const row of attendanceData?.never_attended_candidates || []) {
    if (row?.assessment_id) neverAttendedIds.add(String(row.assessment_id));
    if (row?.candidate_id) neverAttendedIds.add(String(row.candidate_id));
  }
  for (const session of attendanceData?.sessions || []) {
    for (const row of session?.attended_candidates || []) {
      if (row?.assessment_id) attendedIds.add(String(row.assessment_id));
      if (row?.candidate_id) attendedIds.add(String(row.candidate_id));
    }
  }
  return { neverAttendedIds, attendedIds };
}

export function classifyCandidateCategory({
  candidate,
  violationLimit,
  candidateCameraStreams,
  candidateCameraStates,
  attendanceData,
  attendanceSets,
}) {
  const { neverAttendedIds, attendedIds } = attendanceSets;
  const status = normalizeStatusKey(candidate?.status);
  const violationCount = Number(candidate?.violationcount ?? 0) || 0;
  const assessmentKey = String(candidate?.assessmentid || "");
  const key = String(candidate?.candidateid || "");
  const stream = candidateCameraStreams[key];
  const connectionState = String(candidateCameraStates[key] || "").toLowerCase();
  const hasLiveVideo = Boolean(
    stream?.getVideoTracks?.().some((track) => track.readyState === "live"),
  );
  const isConnected = hasLiveVideo || ["connected", "completed"].includes(connectionState);
  const finalStatus = normalizeStatusKey(candidate?.finalstatus ?? candidate?.final_status);
  const finalizedReason = normalizeStatusKey(
    candidate?.finalizedreason ?? candidate?.finalized_reason,
  );
  const thresholdReached = Boolean(candidate?.thresholdreached ?? candidate?.threshold_reached);
  const attendanceStatus = normalizeStatusKey(
    candidate?.attendancestatus ?? candidate?.attendance_status,
  );
  const hasEnteredField = candidate?.hasenteredexam ?? candidate?.has_entered_exam;

  const hasParticipationEvidence = Boolean(
    attendedIds.has(assessmentKey) ||
      attendedIds.has(key) ||
      hasEnteredField === true ||
      ["PRESENT", "ATTENDED"].includes(attendanceStatus) ||
      candidate?.starttime ||
      candidate?.start_time ||
      candidate?.startedat ||
      candidate?.started_at ||
      candidate?.joinedat ||
      candidate?.joined_at ||
      candidate?.attendedsessionnumber ||
      candidate?.attended_session_number,
  );

  const neverAttended =
    neverAttendedIds.has(assessmentKey) ||
    neverAttendedIds.has(key) ||
    hasEnteredField === false ||
    ["NOTATTENDED", "NEVERATTENDED", "ABSENT"].includes(attendanceStatus) ||
    (Boolean(attendanceData) && !hasParticipationEvidence);

  const isReenteredActive =
    ["ACTIVE", "RUNNING", "REENTRYAPPROVED", "REENTRY_APPROVED"].includes(status) ||
    ["ACTIVE", "RUNNING", "REENTRYAPPROVED", "REENTRY_APPROVED"].includes(finalStatus) ||
    isConnected;

  const disqualifiedByReason = [
    "VIOLATIONTHRESHOLD",
    "VIOLATIONTHRESHOLDREACHED",
    "THRESHOLDREACHED",
  ].includes(finalizedReason);

  const isDisqualified =
    !isReenteredActive &&
    (thresholdReached ||
      status === "LOCKED" ||
      finalStatus === "LOCKED" ||
      disqualifiedByReason ||
      violationCount >= violationLimit);

  if (isDisqualified) return "DISQUALIFIED";
  if (neverAttended && !isConnected && !isReenteredActive) return "OFFLINE";

  const isCompleted =
    !isReenteredActive &&
    (Boolean(candidate?.isfinalized ?? candidate?.is_finalized) ||
      ["COMPLETED", "TERMINATED"].includes(status) ||
      ["COMPLETED", "TERMINATED"].includes(finalStatus));

  if (isCompleted) return "COMPLETED";

  const violationPct = (violationCount / violationLimit) * 100;
  if (violationPct >= 80 || violationCount >= Math.max(1, violationLimit - 2)) {
    return "CRITICAL";
  }
  if (isConnected || isReenteredActive) return "ONLINE";
  return "OFFLINE";
}

export function getReasonMeta(action, t) {
  if (action === "terminate") {
    return {
      title: "Terminate assessment",
      label: "Terminate",
      gradient: t.dangerGradient,
      glow: t.glowDanger,
    };
  }
  if (action === "pause") {
    return {
      title: "Pause assessment",
      label: "Pause",
      gradient: t.warningGradient,
      glow: t.glowWarning,
    };
  }
  return {
    title: "Resume assessment",
    label: "Resume",
    gradient: t.successGradient,
    glow: t.glowSuccess,
  };
}
