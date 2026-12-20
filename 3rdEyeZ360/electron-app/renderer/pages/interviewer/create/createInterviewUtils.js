import {
  findGlobalConflictInSchedules,
  intervalsOverlap,
  nowTimeStr,
  timeframeDuration,
  todayStr,
} from "../schedule/interviewScheduleUtils";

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

export function validateCreateInterviewForm({
  form,
  candidateGroups,
  selectedExistingInterview,
  existingSchedules,
  currentInterviewerId,
}) {
  const errors = {};
  let conflict = null;

  if (!form.candidate_id) {
    errors.candidate_id = "Choose a candidate is required (one candidate per interview)";
  }
  if (!form.name.trim()) {
    errors.name = "Interview name is required";
  }

  if (form.exam_type === "MULTI_SESSION") {
    const frames = form.timeframes || [];
    if (frames.length < 1 || frames.length > 4) {
      errors.timeframes = "Add between 1 and 4 timeframes";
    } else {
      frames.forEach((frame, index) => {
        if (!frame.date || !frame.start_time || !frame.end_time) {
          errors.timeframes = `Complete all fields in timeframe ${index + 1}`;
        } else if (frame.date < todayStr()) {
          errors.timeframes = `Timeframe ${index + 1} cannot be in the past`;
        } else if (frame.end_time <= frame.start_time) {
          errors.timeframes = `Timeframe ${index + 1} end must be after start`;
        } else if (frame.date === todayStr() && frame.start_time < nowTimeStr()) {
          errors.timeframes = `Timeframe ${index + 1} cannot start in the past`;
        }
      });

      const baseDuration = timeframeDuration(frames[0]);
      if (baseDuration > 0) {
        frames.slice(1).forEach((frame, index) => {
          if (frame.start_time && !frame.end_time) {
            errors.timeframes = `Timeframe ${index + 2} calculated end crosses midnight. Choose an earlier start time`;
          } else if (
            frame.start_time &&
            frame.end_time &&
            timeframeDuration(frame) !== baseDuration
          ) {
            errors.timeframes = "All multi-session timeframes must use the same duration";
          }
        });
      }

      for (let i = 0; i < frames.length; i += 1) {
        for (let j = i + 1; j < frames.length; j += 1) {
          if (intervalsOverlap(frames[i], frames[j])) {
            errors.timeframes = "Flexible timeframes cannot overlap";
          }
        }
      }
    }
  } else {
    if (!form.date) errors.date = "Date is required";
    else if (form.date < todayStr()) errors.date = "Date cannot be in the past";
    if (!form.start_time) errors.start_time = "Start time is required";
    if (!form.end_time) errors.end_time = "End time is required";
    if (form.start_time && form.end_time && form.end_time <= form.start_time) {
      errors.end_time = "End must be after start";
    }
    if (form.date === todayStr() && form.start_time && form.start_time < nowTimeStr()) {
      errors.start_time = "Cannot be in the past";
    }
  }

  const effectiveDuration =
    form.exam_type === "MULTI_SESSION"
      ? timeframeDuration(form.timeframes?.[0])
      : form.duration_minutes;
  if (effectiveDuration < 1) errors.duration_minutes = "Min 1 minute";
  if (form.violation_threshold < 1) errors.violation_threshold = "Min 1";
  if (form.interview_mode !== "NATIVE_LIVE" && form.allowed_websites.length === 0) {
    errors.websites = "Add at least one website";
  }

  if (
    !errors.candidate_id &&
    !errors.date &&
    !errors.start_time &&
    !errors.end_time &&
    !errors.timeframes
  ) {
    const candidateFrames =
      form.exam_type === "MULTI_SESSION"
        ? form.timeframes || []
        : [{ date: form.date, start_time: form.start_time, end_time: form.end_time }];

    let selectedCandName = form.candidate_id;
    for (const grp of candidateGroups) {
      const hit = grp.candidates.find((c) => c.id === form.candidate_id);
      if (hit) {
        selectedCandName = hit.name;
        break;
      }
    }

    if (
      selectedExistingInterview &&
      (selectedExistingInterview.assigned_candidate_ids || []).includes(form.candidate_id)
    ) {
      errors.candidate_id = `${selectedCandName} is already assigned to "${selectedExistingInterview.name}".`;
    }

    for (const frame of candidateFrames) {
      const foundConflict = findGlobalConflictInSchedules(
        existingSchedules,
        frame.date,
        frame.start_time,
        frame.end_time,
        currentInterviewerId,
        form.candidate_id,
      );
      if (foundConflict) {
        if (form.exam_type === "MULTI_SESSION") {
          errors.timeframes = foundConflict.message;
        } else {
          errors.start_time = foundConflict.message;
        }
        conflict = foundConflict;
        break;
      }
    }
  }

  return { errors, conflict };
}
