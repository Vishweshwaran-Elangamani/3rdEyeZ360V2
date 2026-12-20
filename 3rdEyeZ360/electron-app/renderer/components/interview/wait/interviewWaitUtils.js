export const WAIT_BUBBLES = [
  { top: "12%", left: "8%", size: 22, dur: 14, delay: 0 },
  { top: "18%", left: "72%", size: 14, dur: 12, delay: 2 },
  { top: "30%", left: "4%", size: 30, dur: 16, delay: 4 },
  { top: "36%", left: "88%", size: 24, dur: 15, delay: 3 },
  { top: "50%", left: "6%", size: 16, dur: 12, delay: 5 },
  { top: "54%", left: "92%", size: 26, dur: 18, delay: 2 },
  { top: "68%", left: "8%", size: 20, dur: 14, delay: 6 },
  { top: "74%", left: "82%", size: 28, dur: 17, delay: 3 },
  { top: "80%", left: "4%", size: 18, dur: 13, delay: 5 },
  { top: "86%", left: "90%", size: 14, dur: 12, delay: 4 },
  { top: "42%", left: "50%", size: 12, dur: 11, delay: 1 },
  { top: "90%", left: "48%", size: 16, dur: 13, delay: 3 },
];

export function safeHost(url) {
  try {
    const normalized = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    return new URL(normalized).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function getInterviewWaitStatusMeta(status) {
  const value = String(status || "")
    .trim()
    .toUpperCase();
  if (["APPROVED", "ADMITTED", "ACTIVE", "SCHEDULED", "READY"].includes(value)) {
    return { label: value.replaceAll("_", " "), tone: "success", isLive: false };
  }
  if (["STARTED", "RUNNING"].includes(value)) {
    return { label: value, tone: "info", isLive: true };
  }
  if (["WAITING_FOR_START", "REJOIN_PENDING", "PENDING", "PAUSED"].includes(value)) {
    return { label: value.replaceAll("_", " "), tone: "warning", isLive: false };
  }
  if (["REJECTED", "TERMINATED", "COMPLETED", "DISCONNECTED", "REJOIN_REQUIRED"].includes(value)) {
    return { label: value.replaceAll("_", " "), tone: "danger", isLive: false };
  }
  return { label: value ? value.replaceAll("_", " ") : "—", tone: "muted", isLive: false };
}

export function buildInterviewWaitHero({ interviewStatus, admissionStatus }) {
  if (["COMPLETED", "TERMINATED"].includes(interviewStatus)) {
    return {
      tone: "danger",
      icon: "cross",
      headline: "This interview session has ended.",
      sub: "You can safely return to your interview dashboard.",
    };
  }
  if (admissionStatus === "APPROVED") {
    return {
      tone: "success",
      icon: "check",
      headline: "You're approved — opening your interview workspace.",
      sub: "Permission granted. Moving you into the live interview session now.",
    };
  }
  if (admissionStatus === "REJECTED") {
    return {
      tone: "danger",
      icon: "cross",
      headline: "Entry declined — please contact your interviewer.",
      sub: "Your re-entry request was declined. Remain here or return to the dashboard.",
    };
  }
  if (admissionStatus === "REJOIN_PENDING") {
    return {
      tone: "warning",
      icon: "clock",
      headline: "Waiting for interviewer approval.",
      sub: "Your re-entry request is being reviewed. You will be moved into the interview automatically once approved.",
    };
  }
  return {
    tone: "success",
    icon: "check",
    headline: "You're ready — waiting for the interviewer to start.",
    sub: "You'll be moved into the interview workspace automatically when the interviewer begins the session.",
  };
}
