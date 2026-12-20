export function getAssignmentMeta(assignment, t) {
  const setupDone = assignment?.profile_setup_status === "COMPLETED";
  const status = String(assignment?.interview_status || "").toUpperCase();

  if (status === "COMPLETED") {
    return {
      label: "Completed",
      tone: "completed",
      color: t?.textSecondary,
      gradient: t ? `linear-gradient(135deg, ${t.textSecondary}, ${t.textMuted})` : undefined,
      bucket: "completed",
      isLive: false,
      canEnter: false,
    };
  }
  if (status === "TERMINATED") {
    return {
      label: "Terminated",
      tone: "danger",
      color: t?.danger,
      gradient: t?.dangerGradient,
      bucket: "completed",
      isLive: false,
      canEnter: false,
    };
  }
  if (!setupDone) {
    return {
      label: "Action Required",
      tone: "warning",
      color: t?.warning,
      gradient: t?.warningGradient,
      bucket: "action-required",
      isLive: false,
      canEnter: false,
    };
  }
  if (status === "STARTED") {
    return {
      label: "Live Now",
      tone: "success",
      color: t?.success,
      gradient: t?.successGradient,
      bucket: "live",
      isLive: true,
      canEnter: true,
    };
  }
  if (status === "PAUSED") {
    return {
      label: "Paused",
      tone: "warning",
      color: t?.warning,
      gradient: t?.warningGradient,
      bucket: "live",
      isLive: false,
      canEnter: true,
    };
  }
  return {
    label: "Setup Complete",
    tone: "success",
    color: t?.success,
    gradient: t?.successGradient,
    bucket: "ready",
    isLive: false,
    canEnter: true,
  };
}
