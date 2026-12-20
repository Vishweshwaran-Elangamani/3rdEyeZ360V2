export const TABS = [
  "Dashboard",
  "Candidates",
  "Examiners",
  "Interviewers",
  "Temporary Candidates",
  "Project Management",
  "Exams",
  "Audit Logs",
];

export function extractErrorMessage(err, fallback = "Something went wrong") {
  const detail = err?.response?.data?.detail;
  if (!detail) return err?.message || fallback;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((d) => {
        const field = Array.isArray(d.loc) ? d.loc[d.loc.length - 1] : "";
        const msg = d.msg || "Invalid value";
        return field ? `${field}: ${msg}` : msg;
      })
      .join(", ");
  }
  if (typeof detail === "object") {
    return detail.msg || JSON.stringify(detail);
  }
  return String(detail);
}

export function safeText(val) {
  if (val == null) return "";
  if (typeof val === "string" || typeof val === "number") return val;
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

export function normalizeExam(exam) {
  if (!exam) return null;
  return {
    ...exam,
    examid: exam.examid ?? exam.exam_id ?? null,
    name: exam.name ?? "Untitled Exam",
    status: exam.status ?? exam.examstatus ?? exam.exam_status ?? "Draft",
    date: exam.date ?? "—",
    starttime: exam.starttime ?? exam.start_time ?? "—",
    endtime: exam.endtime ?? exam.end_time ?? "—",
    durationminutes: exam.durationminutes ?? exam.duration_minutes ?? 0,
  };
}

export function examStatusTone(status) {
  const s = String(status || "").toUpperCase();
  if (s === "RUNNING") return { label: "Running", tone: "success" };
  if (s === "DRAFT") return { label: "Draft", tone: "muted" };
  if (s === "PUBLISHED") return { label: "Published", tone: "accent" };
  if (s === "COMPLETED") return { label: "Completed", tone: "completed" };
  if (s === "TERMINATED") return { label: "Terminated", tone: "danger" };
  return { label: status || "Unknown", tone: "completed" };
}

export function examStatusMeta(status, t) {
  const s = String(status || "").toUpperCase();
  if (s === "RUNNING") {
    return { label: "Running", tone: "success", color: t?.success, gradient: t?.successGradient };
  }
  if (s === "DRAFT") {
    return {
      label: "Draft",
      tone: "muted",
      color: t?.textMuted,
      gradient: t ? `linear-gradient(135deg, ${t.textMuted}, ${t.textFaint})` : undefined,
    };
  }
  if (s === "PUBLISHED") {
    return { label: "Published", tone: "accent", color: t?.accent, gradient: t?.accentGradient };
  }
  if (s === "COMPLETED") {
    return {
      label: "Completed",
      tone: "completed",
      color: t?.textSecondary,
      gradient: t ? `linear-gradient(135deg, ${t.textSecondary}, ${t.textMuted})` : undefined,
    };
  }
  if (s === "TERMINATED") {
    return { label: "Terminated", tone: "danger", color: t?.danger, gradient: t?.dangerGradient };
  }
  return {
    label: status || "Unknown",
    tone: "completed",
    color: t?.textSecondary,
    gradient: t ? `linear-gradient(135deg, ${t.textSecondary}, ${t.textMuted})` : undefined,
  };
}
