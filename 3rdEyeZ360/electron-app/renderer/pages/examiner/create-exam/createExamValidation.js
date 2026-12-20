import {
  intervalsOverlap,
  nowTimeStr,
  timeframeDuration,
  todayStr,
} from "../../../components/common/schedule/SchedulePickers";

export const ALL_PROJECTS_ID = "ALL";

export const DEFAULT_CREATE_EXAM_FORM = {
  project_id: "",
  name: "",
  description: "",
  date: "",
  start_time: "",
  end_time: "",
  duration_minutes: 0,
  violation_threshold: 10,
  instructions: "",
  allowed_websites: [],
  exam_type: "SINGLE_SESSION",
  stop_mode: "BOTH",
  timeframes: [{ date: "", start_time: "", end_time: "" }],
};

export function normalizeWebsiteUrl(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed) return "";
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    return new URL(withProtocol).toString();
  } catch {
    return "";
  }
}

export function getWebsiteHost(value) {
  try {
    return new URL(normalizeWebsiteUrl(value)).hostname.replace(/^www\./i, "");
  } catch {
    return value;
  }
}

export function validateCreateExamForm(form) {
  const nextErrors = {};
  if (!form.project_id) nextErrors.project_id = "Select Project is required";
  if (!form.name.trim()) nextErrors.name = "Exam name is required";

  if (form.exam_type === "MULTI_SESSION") {
    const frames = form.timeframes || [];
    if (frames.length < 1 || frames.length > 4) {
      nextErrors.timeframes = "Add between 1 and 4 timeframes";
    } else {
      frames.forEach((frame, index) => {
        if (!frame.date || !frame.start_time || !frame.end_time) {
          nextErrors.timeframes = `Complete all fields in timeframe ${index + 1}`;
        } else if (frame.date < todayStr()) {
          nextErrors.timeframes = `Timeframe ${index + 1} cannot be in the past`;
        } else if (frame.end_time <= frame.start_time) {
          nextErrors.timeframes = `Timeframe ${index + 1} end must be after start`;
        } else if (frame.date === todayStr() && frame.start_time < nowTimeStr()) {
          nextErrors.timeframes = `Timeframe ${index + 1} cannot start in the past`;
        }
      });

      const baseDuration = timeframeDuration(frames[0]);
      if (baseDuration > 0) {
        frames.slice(1).forEach((frame, index) => {
          if (frame.start_time && !frame.end_time) {
            nextErrors.timeframes = `Timeframe ${index + 2} calculated end crosses midnight. Choose an earlier start time`;
          } else if (
            frame.start_time &&
            frame.end_time &&
            timeframeDuration(frame) !== baseDuration
          ) {
            nextErrors.timeframes = "All multi-session timeframes must use the same duration";
          }
        });
      }

      for (let i = 0; i < frames.length; i += 1) {
        for (let j = i + 1; j < frames.length; j += 1) {
          if (intervalsOverlap(frames[i], frames[j])) {
            nextErrors.timeframes = "Flexible timeframes cannot overlap";
          }
        }
      }
    }
  } else {
    if (!form.date) nextErrors.date = "Date is required";
    else if (form.date < todayStr()) nextErrors.date = "Date cannot be in the past";
    if (!form.start_time) nextErrors.start_time = "Start time is required";
    if (!form.end_time) nextErrors.end_time = "End time is required";
    if (form.start_time && form.end_time && form.end_time <= form.start_time) {
      nextErrors.end_time = "End must be after start";
    }
    if (form.date === todayStr() && form.start_time && form.start_time < nowTimeStr()) {
      nextErrors.start_time = "Cannot be in the past";
    }
  }

  const effectiveDuration =
    form.exam_type === "MULTI_SESSION"
      ? timeframeDuration(form.timeframes?.[0])
      : form.duration_minutes;
  if (effectiveDuration < 1) nextErrors.duration_minutes = "Min 1 minute";
  if (form.violation_threshold < 1) nextErrors.violation_threshold = "Min 1";
  if (form.allowed_websites.length === 0) nextErrors.websites = "Add at least one website";

  return nextErrors;
}
