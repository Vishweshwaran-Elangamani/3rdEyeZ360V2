import { useCallback, useEffect, useRef, useState } from "react";
import { autoEndCandidateExam } from "../../../services/api/candidateApi";
import {
  getAssessmentTimerStorageKey,
  parseServerDateMs,
  pick,
  toUpper,
} from "./activeExamUtils";

const FIVE_MINUTE_MS = 5 * 60 * 1000;

function readPersistedStart(assessmentId) {
  const key = getAssessmentTimerStorageKey(assessmentId);
  if (!key) return null;
  try {
    const stored = Number(localStorage.getItem(key));
    return Number.isFinite(stored) && stored > 0 ? stored : null;
  } catch (error) {
    console.warn("Unable to restore assessment timer:", error);
    return null;
  }
}

export function useActiveExamTimer({
  examId,
  assessmentId,
  accessToken,
  merged,
  normalizedExam,
  liveExam,
  liveAssessment,
  isExamRunning,
  isPaused,
  isTemporaryInterview,
  completedRef,
  finishExam,
}) {
  const [now, setNow] = useState(() => Date.now());
  const [timerStartedAt, setTimerStartedAt] = useState(() => readPersistedStart(assessmentId));
  const [fiveMinuteAlertOpen, setFiveMinuteAlertOpen] = useState(false);

  const fiveMinuteAlertShownRef = useRef(false);
  const automaticEndRef = useRef(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const ensureTimerStarted = useCallback(() => {
    setTimerStartedAt((current) => {
      if (current) return current;
      const key = getAssessmentTimerStorageKey(assessmentId);
      let startedAt = Date.now();
      if (key) {
        try {
          const stored = Number(localStorage.getItem(key));
          if (Number.isFinite(stored) && stored > 0) {
            startedAt = stored;
          } else {
            localStorage.setItem(key, String(startedAt));
          }
        } catch (error) {
          console.warn("Unable to persist assessment timer:", error);
        }
      }
      return startedAt;
    });
    setNow(Date.now());
  }, [assessmentId]);

  const clearPersistedTimer = useCallback(() => {
    try {
      const key = getAssessmentTimerStorageKey(assessmentId);
      if (key) localStorage.removeItem(key);
    } catch (error) {
      console.warn("Unable to clear assessment timer:", error);
    }
    setTimerStartedAt(null);
  }, [assessmentId]);

  const baseDurationMinutes = Number(merged.durationminutes || normalizedExam?.durationminutes || 0);
  const extensionMinutes = Number(
    pick(
      liveExam?.timeextensionminutes,
      liveExam?.time_extension_minutes,
      normalizedExam?.timeextensionminutes,
      0,
    ) || 0,
  );
  const durationMinutes = Math.max(0, baseDurationMinutes + extensionMinutes);
  const baseTotalMs = durationMinutes > 0 ? durationMinutes * 60 * 1000 : 0;

  const deadlineValue = pick(
    liveExam?.sessiondeadlineat,
    liveExam?.session_deadline_at,
    normalizedExam?.sessiondeadlineat,
    normalizedExam?.session_deadline_at,
    liveAssessment?.sessiondeadlineat,
    liveAssessment?.session_deadline_at,
  );
  const authoritativeDeadlineMs = parseServerDateMs(deadlineValue);
  const startedAtMs = parseServerDateMs(
    pick(
      liveExam?.startedat,
      liveExam?.started_at,
      normalizedExam?.startedat,
      normalizedExam?.started_at,
    ),
  );

  const pausedRemainingRaw = pick(
    liveExam?.pausedremainingseconds,
    liveExam?.paused_remaining_seconds,
    normalizedExam?.pausedremainingseconds,
    normalizedExam?.paused_remaining_seconds,
  );
  const hasPausedRemaining =
    pausedRemainingRaw !== undefined &&
    pausedRemainingRaw !== null &&
    pausedRemainingRaw !== "" &&
    Number.isFinite(Number(pausedRemainingRaw));

  useEffect(() => {
    if (!isExamRunning || authoritativeDeadlineMs > 0 || baseTotalMs <= 0 || timerStartedAt) {
      return undefined;
    }
    const fallbackStart = startedAtMs > 0 ? startedAtMs : Date.now();
    const key = getAssessmentTimerStorageKey(assessmentId);
    if (key) {
      try {
        localStorage.setItem(key, String(fallbackStart));
      } catch (error) {
        console.warn("Unable to persist fallback timer:", error);
      }
    }
    const syncTimer = window.setTimeout(() => {
      setTimerStartedAt(fallbackStart);
      setNow(Date.now());
    }, 0);
    return () => window.clearTimeout(syncTimer);
  }, [
    isExamRunning,
    authoritativeDeadlineMs,
    baseTotalMs,
    startedAtMs,
    assessmentId,
    timerStartedAt,
  ]);

  const elapsedMs = timerStartedAt ? Math.max(0, now - timerStartedAt) : 0;
  const remainingMs =
    isPaused && hasPausedRemaining
      ? Math.max(0, Number(pausedRemainingRaw) * 1000)
      : authoritativeDeadlineMs > 0
        ? Math.max(0, authoritativeDeadlineMs - now)
        : baseTotalMs > 0
          ? timerStartedAt
            ? Math.max(0, baseTotalMs - elapsedMs)
            : baseTotalMs
          : 0;
  const totalMs = Math.max(baseTotalMs, remainingMs);
  const sessionNumber = Number(pick(merged.sessionnumber, merged.session_number, 1) || 1);

  useEffect(() => {
    if (fiveMinuteAlertShownRef.current || totalMs <= FIVE_MINUTE_MS) return undefined;
    if (
      (!timerStartedAt && authoritativeDeadlineMs <= 0) ||
      remainingMs <= 0 ||
      remainingMs > FIVE_MINUTE_MS
    ) {
      return undefined;
    }

    const key = assessmentId ? `3rdeyez360.five-minute-alert.${assessmentId}.${sessionNumber}` : null;
    try {
      if (key && localStorage.getItem(key) === "shown") {
        fiveMinuteAlertShownRef.current = true;
        return undefined;
      }
      if (key) localStorage.setItem(key, "shown");
    } catch (error) {
      console.warn("Unable to persist five-minute alert state:", error);
    }
    fiveMinuteAlertShownRef.current = true;
    const showTimer = window.setTimeout(() => setFiveMinuteAlertOpen(true), 0);
    return () => window.clearTimeout(showTimer);
  }, [remainingMs, totalMs, timerStartedAt, authoritativeDeadlineMs, assessmentId, sessionNumber]);

  const stopMode = isTemporaryInterview
    ? "MANUAL"
    : toUpper(pick(merged.stopmode, merged.stop_mode, "BOTH"));
  const automaticSessionEndEnabled =
    !isTemporaryInterview && (stopMode === "AUTOMATIC" || stopMode === "BOTH");

  useEffect(() => {
    if (
      !automaticSessionEndEnabled ||
      !isExamRunning ||
      isPaused ||
      totalMs <= 0 ||
      remainingMs > 0
    ) {
      return;
    }
    if (!examId || !accessToken || automaticEndRef.current || completedRef.current) return;
    automaticEndRef.current = true;
    const endAtTimerExpiry = async () => {
      try {
        await autoEndCandidateExam(examId);
        await finishExam();
      } catch (error) {
        automaticEndRef.current = false;
        console.warn("Automatic session end failed:", error);
      }
    };
    void endAtTimerExpiry();
  }, [
    automaticSessionEndEnabled,
    isExamRunning,
    isPaused,
    totalMs,
    remainingMs,
    examId,
    accessToken,
    completedRef,
    finishExam,
  ]);

  return {
    remainingMs,
    totalMs,
    fiveMinuteAlertOpen,
    setFiveMinuteAlertOpen,
    ensureTimerStarted,
    clearPersistedTimer,
  };
}
