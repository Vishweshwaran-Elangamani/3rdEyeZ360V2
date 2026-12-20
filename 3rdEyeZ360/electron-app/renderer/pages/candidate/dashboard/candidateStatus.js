import { firstValue, toUpper } from "./candidateNormalizers";

export function isApprovedStatus(status) {
  const s = toUpper(status);
  return ["REENTRYAPPROVED", "REENTRY_APPROVED", "LATEENTRYAPPROVED", "LATEENTRY_APPROVED"].includes(
    s,
  );
}

const PENDING_REQUEST_STATUSES = [
  "REENTRYREQUESTED",
  "REENTRY_REQUESTED",
  "LATEENTRYREQUESTED",
  "LATEENTRY_REQUESTED",
  "PENDING",
];

const REJECTED_STATUSES = [
  "REENTRYREJECTED",
  "REENTRY_REJECTED",
  "LATEENTRYREJECTED",
  "LATEENTRY_REJECTED",
  "REJECTED",
];

export function isPendingRequestStatus(status) {
  return PENDING_REQUEST_STATUSES.includes(toUpper(status));
}

export function isRejectedStatus(status) {
  return REJECTED_STATUSES.includes(toUpper(status));
}

export function isExamRunningStatus(examStatus) {
  return toUpper(examStatus) === "RUNNING";
}

export function getRejectionReason(exam, request) {
  return String(
    firstValue(
      request?.reviewreason,
      request?.review_reason,
      request?.rejectionreason,
      request?.rejection_reason,
      exam?.rejectionreason,
      exam?.rejection_reason,
      exam?.reviewreason,
      exam?.review_reason,
      exam?.requestreviewreason,
      exam?.request_review_reason,
      "",
    ) || "",
  ).trim();
}

export function getRequestType(exam) {
  const s = toUpper(exam?.status);
  const hasEntered = Boolean(exam?.hasenteredexam);
  const requiresReentry = Boolean(exam?.requiresreentryapproval);
  const thresholdReached = Boolean(exam?.thresholdreached);

  if (
    s.includes("REENTRY") ||
    s === "LOCKED" ||
    s === "INTERRUPTED" ||
    hasEntered ||
    requiresReentry ||
    thresholdReached
  ) {
    return "REENTRY";
  }

  return "LATEENTRY";
}

export function getCardState(exam, pendingRequest) {
  const assessmentStatus = toUpper(exam?.status);
  const requestStatus = toUpper(pendingRequest?.status);
  const examStatus = toUpper(exam?.examstatus);
  const examRunning = isExamRunningStatus(examStatus);
  const hasEntered = Boolean(exam?.hasenteredexam);
  const reentryStatus = assessmentStatus.includes("REENTRY");
  const isReentryApproved = ["REENTRYAPPROVED", "REENTRY_APPROVED"].includes(assessmentStatus);
  const isLateEntryApproved = ["LATEENTRYAPPROVED", "LATEENTRY_APPROVED"].includes(assessmentStatus);
  const isMultiSession = exam?.examtype === "MULTI_SESSION";
  const permanentlyCompleted = Boolean(exam?.permanentlystopped) || examStatus === "STOPPED";
  const violationCount = Number(exam?.violationcount ?? 0) || 0;
  const violationThreshold = Number(exam?.violationthreshold ?? 10) || 10;
  const thresholdLocked =
    assessmentStatus === "LOCKED" ||
    Boolean(exam?.thresholdreached) ||
    violationCount >= violationThreshold;
  const explicitFinalStatus = toUpper(exam?.finalstatus);
  const finalized =
    Boolean(exam?.isfinalized) ||
    ["COMPLETED", "TERMINATED"].includes(assessmentStatus) ||
    ["COMPLETED", "TERMINATED"].includes(explicitFinalStatus);

  if (isMultiSession && permanentlyCompleted) {
    return {
      mode: "completed",
      cta: "Exam Completed",
      disabled: true,
      helper: "The examiner permanently completed this multi-session exam.",
    };
  }
  if (isMultiSession && finalized && !thresholdLocked) {
    return {
      mode: "completed",
      cta: "Assessment Finalized",
      disabled: true,
      helper: "This assessment was finalized by the examiner. You cannot enter another session.",
    };
  }
  if (isMultiSession && examStatus === "COMPLETED" && !finalized) {
    return {
      mode: "enter",
      cta: "Enter Assessment Waiting Window",
      disabled: false,
      helper:
        "The current session has ended. Complete the instructions and pre-check now, then wait for the examiner to start the next session.",
    };
  }

  const requiresReentry =
    hasEntered &&
    !isReentryApproved &&
    (exam?.requiresreentryapproval ||
      exam?.thresholdreached ||
      assessmentStatus === "LOCKED" ||
      [
        "ACTIVE",
        "PAUSED",
        "INTERRUPTED",
        "REENTRY_REQUIRED",
        "REENTRYREQUESTED",
        "REENTRY_REQUESTED",
        "REENTRYREJECTED",
        "REENTRY_REJECTED",
      ].includes(assessmentStatus) ||
      isLateEntryApproved);

  if (assessmentStatus === "COMPLETED") {
    return { mode: "completed", cta: "Completed", disabled: true };
  }
  if (assessmentStatus === "TERMINATED") {
    return { mode: "terminated", cta: "Terminated", disabled: true };
  }
  if (assessmentStatus === "LOCKED") {
    return {
      mode: "request",
      cta: "Request Re-entry",
      disabled: false,
      helper:
        "The violation limit was reached and this secured session was closed. Submit a reason for examiner review before re-entry.",
    };
  }

  if (isPendingRequestStatus(requestStatus) || isPendingRequestStatus(assessmentStatus)) {
    return {
      mode: "pending-request",
      cta: reentryStatus || hasEntered ? "Re-entry Request Pending" : "Request Pending",
      disabled: true,
      helper: "Your request is pending examiner approval.",
    };
  }

  if (isRejectedStatus(assessmentStatus) || isRejectedStatus(requestStatus)) {
    const rejectedReentry = reentryStatus || hasEntered;
    const rejectionReason = getRejectionReason(exam, pendingRequest);
    return {
      mode: "request",
      cta: rejectedReentry ? "Request Re-entry Again" : "Request Permission Again",
      disabled: false,
      helperLabel: "Rejection reason",
      helperTone: "danger",
      helper:
        rejectionReason || "The examiner rejected this request without providing a reason.",
    };
  }

  if (requiresReentry) {
    return {
      mode: "request",
      cta: "Request Re-entry",
      disabled: false,
      helper:
        "A previous secured session existed for this assessment. Examiner approval is required before a new session can be created.",
    };
  }

  if (isReentryApproved || isLateEntryApproved) {
    return {
      mode: "enter",
      cta: isReentryApproved ? "Re-enter Assessment" : "Enter Assessment Page",
      disabled: false,
      helper: isReentryApproved
        ? "Re-entry approved. This approval can be used once to create a new secured session."
        : "Permission granted. Continue to precheck and enter the assessment.",
    };
  }

  if (assessmentStatus === "ACTIVE") {
    return {
      mode: "enter",
      cta: "Enter Assessment",
      disabled: false,
      helper: "Your approved assessment session is available.",
    };
  }

  if (assessmentStatus === "PAUSED") {
    return {
      mode: "waiting",
      cta: "Assessment Paused",
      disabled: true,
      helper: "The examiner has paused this assessment.",
    };
  }

  if (["ASSIGNED", "AVAILABLE", "READY"].includes(assessmentStatus)) {
    if (examRunning) {
      return {
        mode: "request",
        cta: "Request Late Entry",
        disabled: false,
        helper:
          "The exam is already running. You must request late-entry permission before entry.",
      };
    }
    return {
      mode: "enter",
      cta: "Enter Assessment Waiting Window",
      disabled: false,
      helper:
        "You may enter early, complete precheck, read instructions, and wait in the waiting window.",
    };
  }

  return {
    mode: "waiting",
    cta: "Not Available",
    disabled: true,
    helper: "This assessment is not available right now.",
  };
}

export function getStatusMeta(status, examStatus, pendingRequest, t, exam = null) {
  const s = toUpper(status);
  const e = toUpper(examStatus);
  const cardState = getCardState(exam || { status: s, examstatus: e }, pendingRequest);

  const build = (label, tone, color, gradient, bucket) => ({
    label,
    tone,
    color,
    gradient,
    bucket,
  });

  if (cardState.mode === "completed" || s === "COMPLETED") {
    return build("Completed", "success", t?.success, t?.successGradient, "other");
  }
  if (s === "TERMINATED") {
    return build("Terminated", "danger", t?.danger, t?.dangerGradient, "terminated");
  }
  if (
    isPendingRequestStatus(pendingRequest?.status) ||
    isPendingRequestStatus(s) ||
    cardState.mode === "pending-request"
  ) {
    return build("Awaiting Review", "warning", t?.warning, t?.warningGradient, "awaiting-review");
  }
  if (isApprovedStatus(s)) {
    return build("Approved", "success", t?.success, t?.successGradient, "approved");
  }
  if (cardState.mode === "request") {
    return build(
      "Re-entry Required",
      "info",
      t?.info,
      t ? `linear-gradient(135deg, ${t.info}, ${t.accent2})` : undefined,
      "reentry-required",
    );
  }
  if (["ASSIGNED", "AVAILABLE", "READY", "ACTIVE"].includes(s)) {
    return build("Ready", "accent", t?.accent, t?.accentGradient, "ready");
  }
  if (s === "LOCKED") {
    return build("Re-entry Required", "danger", t?.danger, t?.dangerGradient, "reentry-required");
  }
  if (isRejectedStatus(s)) {
    return build("Declined", "danger", t?.danger, t?.dangerGradient, "reentry-required");
  }
  if (s === "PAUSED") {
    return build("Paused", "warning", t?.warning, t?.warningGradient, "other");
  }
  return build(
    status || "Unknown",
    "muted",
    t?.textMuted,
    t ? `linear-gradient(135deg, ${t.textMuted}, ${t.textFaint})` : undefined,
    "other",
  );
}
