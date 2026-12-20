import { stopCandidateWebRTC } from "../services/media/candidateWebRTC";
import { stopCameraStream } from "../services/media/cameraStream";
import { firstValue, normalizeAssessment, toUpper } from "./appNormalizers";

export {
  firstValue,
  mergeExamAssessment,
  normalizeAssessment,
  normalizeExam,
  toUpper,
} from "./appNormalizers";

const STARTUP_SPLASH_SESSION_KEY = "3rdeyez360-startup-splash-shown";

const TERMINAL_ASSESSMENT_STATUSES = new Set(["COMPLETED", "TERMINATED", "LOCKED"]);
const TERMINAL_EXAM_STATUSES = new Set(["COMPLETED", "TERMINATED"]);

const APPROVED_ENTRY_STATUSES = new Set([
  "ASSIGNED",
  "READY",
  "ACTIVE",
  "REENTRYAPPROVED",
  "REENTRY_APPROVED",
  "LATEENTRYAPPROVED",
  "LATEENTRY_APPROVED",
]);

const WAITING_ENTRY_STATUSES = new Set([
  "ASSIGNED",
  "AVAILABLE",
  "READY",
  "REENTRYREQUESTED",
  "REENTRY_REQUESTED",
  "LATEENTRYREQUESTED",
  "LATEENTRY_REQUESTED",
  "PENDING",
]);

const REJECTED_ENTRY_STATUSES = new Set([
  "REENTRYREJECTED",
  "REENTRY_REJECTED",
  "LATEENTRYREJECTED",
  "LATEENTRY_REJECTED",
  "REJECTED",
]);

export const DIRECT_EXAM_STATUSES = new Set([
  "ACTIVE",
  "PAUSED",
  "LATEENTRYAPPROVED",
  "LATEENTRY_APPROVED",
  "REENTRYAPPROVED",
  "REENTRY_APPROVED",
]);

export const RETRY_APPROVED_STATUSES = new Set([
  "LATEENTRYAPPROVED",
  "LATEENTRY_APPROVED",
  "REENTRYAPPROVED",
  "REENTRY_APPROVED",
]);

export function shouldShowStartupSplash() {
  try {
    if (sessionStorage.getItem(STARTUP_SPLASH_SESSION_KEY) === "true") {
      document.documentElement.dataset.windowTheme = "app";
      return false;
    }
    sessionStorage.setItem(STARTUP_SPLASH_SESSION_KEY, "true");
    document.documentElement.dataset.windowTheme = "splash";
    return true;
  } catch (error) {
    console.warn("Unable to access startup splash session state:", error);
    return true;
  }
}

export function resolveRoleScreen(roleValue) {
  const role = toUpper(roleValue);
  if (role === "ADMIN") return "admin";
  if (role === "INTERVIEWER") return "interviewer";
  if (role === "TEMPORARYCANDIDATE") return "temporary-candidate";
  if (role === "EXAMINER") return "examiner";
  if (role === "CANDIDATE") return "candidate-dashboard";
  return "login";
}

export function getAssessmentStatus(source) {
  return toUpper(firstValue(source?.assessmentstatus, source?.status));
}

export function getFinalStatus(source) {
  return toUpper(firstValue(source?.finalstatus));
}

export function getExamStatus(source) {
  return toUpper(firstValue(source?.examstatus, source?.status));
}

export function isTerminalAssessmentState(source) {
  const assessmentStatus = getAssessmentStatus(source);
  const finalStatus = getFinalStatus(source);
  return (
    TERMINAL_ASSESSMENT_STATUSES.has(assessmentStatus) ||
    TERMINAL_ASSESSMENT_STATUSES.has(finalStatus)
  );
}

export function isTerminalExamState(source) {
  return TERMINAL_EXAM_STATUSES.has(getExamStatus(source));
}

export function isExamRunning(source) {
  return getExamStatus(source) === "RUNNING";
}

export function shouldWait(source) {
  const assessmentStatus = getAssessmentStatus(source);
  if (REJECTED_ENTRY_STATUSES.has(assessmentStatus)) return false;
  if (assessmentStatus === "PAUSED") return false;
  if (APPROVED_ENTRY_STATUSES.has(assessmentStatus) && isExamRunning(source)) return false;
  return WAITING_ENTRY_STATUSES.has(assessmentStatus) || !isExamRunning(source);
}

export function canGoDirectToExam(source) {
  const assessmentStatus = getAssessmentStatus(source);
  return isExamRunning(source) && APPROVED_ENTRY_STATUSES.has(assessmentStatus);
}

export function choosePrimaryAssessment(list) {
  if (!Array.isArray(list) || !list.length) return null;

  const normalized = list.map(normalizeAssessment).filter(Boolean);

  const active = normalized.find((item) => canGoDirectToExam(item));
  if (active) return active;

  const paused = normalized.find((item) => getAssessmentStatus(item) === "PAUSED");
  if (paused) return paused;

  const waiting = normalized.find((item) => {
    const status = getAssessmentStatus(item);
    return (
      !isTerminalAssessmentState(item) &&
      !isTerminalExamState(item) &&
      (WAITING_ENTRY_STATUSES.has(status) ||
        APPROVED_ENTRY_STATUSES.has(status) ||
        status === "ASSIGNED" ||
        status === "AVAILABLE" ||
        status === "READY")
    );
  });
  if (waiting) return waiting;

  const nonTerminal = normalized.find((item) => !isTerminalAssessmentState(item));
  if (nonTerminal) return nonTerminal;

  return normalized[0] || null;
}

export function routeFromLiveState(merged, currentScreen, waitingSessionId) {
  if (!merged) return "candidate-dashboard";

  const terminalAssessment = isTerminalAssessmentState(merged);
  const terminalExam = isTerminalExamState(merged);
  const assessmentStatus = getAssessmentStatus(merged);

  if (currentScreen === "precheck" || currentScreen === "instructions") {
    if (terminalAssessment || terminalExam) return "candidate-dashboard";
    return currentScreen;
  }

  if (currentScreen === "wait") {
    if (terminalAssessment || terminalExam) return "complete";
    if (REJECTED_ENTRY_STATUSES.has(assessmentStatus)) return "candidate-dashboard";
    if (assessmentStatus === "PAUSED") return "exam";
    if (
      canGoDirectToExam(merged) &&
      (waitingSessionId || DIRECT_EXAM_STATUSES.has(assessmentStatus))
    ) {
      return "exam";
    }
    return "wait";
  }

  if (currentScreen === "exam") {
    if (terminalAssessment || terminalExam) return "complete";
    if (assessmentStatus === "PAUSED") return "exam";
    if (canGoDirectToExam(merged)) return "exam";
    return "wait";
  }

  if (terminalAssessment || terminalExam) return "candidate-dashboard";
  if (REJECTED_ENTRY_STATUSES.has(assessmentStatus)) return "candidate-dashboard";
  if (assessmentStatus === "PAUSED") return "exam";
  if (canGoDirectToExam(merged)) return "exam";
  if (shouldWait(merged)) return "wait";
  return "candidate-dashboard";
}

async function runCleanupOp(name, fn) {
  try {
    await fn?.();
  } catch (error) {
    console.warn(`${name} cleanup failed:`, error);
  }
}

export async function cleanupElectronSession() {
  await runCleanupOp("stopCandidateWebRTC", () => stopCandidateWebRTC());
  await runCleanupOp("stopCameraStream", () => stopCameraStream());
  await runCleanupOp("stopCapture", () => window.electronAPI?.stopCapture?.());
  await runCleanupOp("closeBrowser", () => window.electronAPI?.closeBrowser?.());
  await runCleanupOp("disableLockdown", () => window.electronAPI?.disableLockdown?.());
  await runCleanupOp("setClosable", () => window.electronAPI?.setClosable?.(true));
}
