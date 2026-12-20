export const CHECKBOX_DELAY_SECONDS = 0.5;
export const LAUNCH_TIMEOUT_MS = 12000;

export const INSTRUCTIONS = [
  "Keep your face clearly visible in the camera at all times throughout the assessment.",
  "Mobile phones and any additional electronic devices must not be present on your desk.",
  "Ensure you are alone in the room. No other person should be visible or audible on the stream.",
  "Stay in a silent environment. Background voices and conversations will be flagged as violations.",
  "Only the pre-approved exam websites will be accessible during the session. All other sites are blocked.",
  "Keep your laptop connected to its charger throughout the assessment to avoid unexpected shutdowns.",
  "Do not attempt to close, minimize, or switch away from the exam window at any point.",
  "Keep your eyes focused on the screen. Looking away repeatedly may trigger proctoring alerts.",
  "Use the built-in chat feature to contact the examiner if you need assistance during the exam.",
  "You will receive a friendly on-screen warning before any violation is officially recorded on your report.",
];

export const INTERVIEW_INSTRUCTIONS = [
  "Keep your face clearly visible in the camera at all times throughout the interview.",
  "Mobile phones and any additional electronic devices must not be present on your desk.",
  "Ensure you are alone in the room. No other person should be visible or audible on the stream.",
  "Stay in a silent environment. Background voices and conversations will be flagged as violations.",
  "Only the pre-approved interview websites will be accessible during the session. All other sites are blocked.",
  "Keep your laptop connected to its charger throughout the interview to avoid unexpected shutdowns.",
  "Do not attempt to close, minimize, or switch away from the interview window at any point.",
  "Keep your eyes focused on the screen. Looking away repeatedly may trigger proctoring alerts.",
  "Use the built-in chat feature to contact the interviewer if you need assistance during the interview.",
  "You will receive a friendly on-screen warning before any violation is officially recorded on your report.",
];

export const LAUNCH_PHASES = [
  "Verifying agreement",
  "Locking down environment",
  "Establishing secure channel",
  "Opening exam workspace",
];

export const INTERVIEW_LAUNCH_PHASES = [
  "Verifying agreement",
  "Locking down environment",
  "Establishing secure channel",
  "Opening interview workspace",
];

export const BUBBLE_VARIANTS = [
  "alpha",
  "beta",
  "gamma",
  "delta",
  "epsilon",
  "zeta",
  "eta",
  "theta",
  "iota",
  "kappa",
  "lambda",
  "mu",
];

export function firstValue(...values) {
  return (
    values.find((value) => value !== undefined && value !== null && String(value) !== "") ?? ""
  );
}

export function isInterviewSession(exam, assessment) {
  return Boolean(
    String(exam?.source_type || assessment?.source_type || "").toUpperCase() === "INTERVIEW" ||
      String(exam?.examid || exam?.exam_id || assessment?.examid || assessment?.exam_id || "")
        .toUpperCase()
        .startsWith("INTEX-") ||
      String(
        assessment?.assessmentid ||
          assessment?.assessment_id ||
          exam?.assessmentid ||
          exam?.assessment_id ||
          "",
      )
        .toUpperCase()
        .startsWith("INTASM-"),
  );
}
