import { ymd } from "../../../components/common/schedule/SchedulePickers";

/* ============= Date/time helpers ============= */

export function toMinutes(hhmm) {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(String(hhmm).trim())) return null;
  const [h, m] = String(hhmm).trim().split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function extractScheduledSlots(item) {
  const slots = [];
  const rawSessions = Array.isArray(item?.sessions) ? item.sessions : [];
  for (const s of rawSessions) {
    const startRaw = s?.start_at || s?.startAt;
    const endRaw = s?.end_at || s?.endAt;
    if (startRaw && endRaw) {
      const sd = new Date(startRaw);
      const ed = new Date(endRaw);
      if (!Number.isNaN(sd.getTime()) && !Number.isNaN(ed.getTime())) {
        const y = sd.getFullYear();
        const mo = String(sd.getMonth() + 1).padStart(2, "0");
        const da = String(sd.getDate()).padStart(2, "0");
        const sMin = sd.getHours() * 60 + sd.getMinutes();
        const eMin = ed.getHours() * 60 + ed.getMinutes();
        const sLabel = `${String(sd.getHours()).padStart(2, "0")}:${String(sd.getMinutes()).padStart(2, "0")}`;
        const eLabel = `${String(ed.getHours()).padStart(2, "0")}:${String(ed.getMinutes()).padStart(2, "0")}`;
        if (eMin > sMin) {
          slots.push({
            date: `${y}-${mo}-${da}`,
            startMin: sMin,
            endMin: eMin,
            label: `${sLabel} - ${eLabel}`,
          });
        }
      }
    }
  }
  if (slots.length === 0) {
    const iv = item?.interview || item || {};
    const dStr = String(iv?.date || item?.date || "").trim();
    const sStr = String(iv?.start_time || iv?.starttime || item?.start_time || "").trim();
    const eStr = String(iv?.end_time || iv?.endtime || item?.end_time || "").trim();
    const sMin = toMinutes(sStr);
    const eMin = toMinutes(eStr);
    if (dStr && sMin !== null && eMin !== null && eMin > sMin) {
      slots.push({ date: dStr, startMin: sMin, endMin: eMin, label: `${sStr} - ${eStr}` });
    }
  }
  return slots;
}

export const defaultForm = {
  candidate_id: "",
  name: "",
  description: "",
  date: "",
  start_time: "",
  end_time: "",
  duration_minutes: 0,
  violation_threshold: 10,
  instructions: "",
  allowed_websites: [],
  interview_mode: "EXTERNAL",
  exam_type: "SINGLE_SESSION",
  stop_mode: "MANUAL",
  timeframes: [{ date: "", start_time: "", end_time: "" }],
};

export const todayStr = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

export const nowTimeStr = () => {
  const d = new Date();
  const h = String(d.getHours()).padStart(2, "0");
  const m = String(d.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
};

export const calculateDuration = (start, end) => {
  if (!start || !end) return 0;
  const [startH, startM] = start.split(":").map(Number);
  const [endH, endM] = end.split(":").map(Number);
  const startMinutes = startH * 60 + startM;
  const endMinutes = endH * 60 + endM;
  return endMinutes > startMinutes ? endMinutes - startMinutes : 0;
};

export const timeframeDuration = (frame) => calculateDuration(frame?.start_time, frame?.end_time);
export const addMinutesToTime = (startTime, durationMinutes) => {
  if (!startTime || !durationMinutes) return "";
  const [hours, minutes] = startTime.split(":").map(Number);
  const total = hours * 60 + minutes + Number(durationMinutes);
  if (total >= 24 * 60) return "";
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};
export const intervalsOverlap = (left, right) => {
  if (!left?.date || !right?.date || left.date !== right.date) return false;
  return left.start_time < right.end_time && right.start_time < left.end_time;
};

export const minutesToHHMM = (totalMinutes) => {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, Math.floor(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

export const formatMinutes12h = (totalMinutes) => {
  const h24 = Math.floor(totalMinutes / 60) % 24;
  const m = totalMinutes % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
};

export const buildConflictDetails = (sched, slot, currentInterviewerId = "") => {
  const interviewName = sched?.interviewName || sched?.title || "Scheduled Interview";
  const candidateName = sched?.candidateName || sched?.candidateId || "Assigned Candidate";
  const durationMinutes =
    Number(slot?.durationMinutes) || Math.max(0, (slot?.endMin || 0) - (slot?.startMin || 0));
  const timeRange =
    slot?.label ||
    (slot?.startMin !== undefined && slot?.endMin !== undefined
      ? `${formatMinutes12h(slot.startMin)} - ${formatMinutes12h(slot.endMin)}`
      : `${slot?.startTime || ""} - ${slot?.endTime || ""}`);
  const dateStr = slot?.date || "";
  const isOwnSchedule =
    !currentInterviewerId ||
    String(sched?.interviewerId || "").trim() === String(currentInterviewerId).trim();
  const message = isOwnSchedule
    ? `The interview "${interviewName}" has been assigned to candidate ${candidateName} for this time frame ${dateStr}, ${timeRange} (${durationMinutes} min).`
    : `Candidate ${candidateName} is already assigned to interview "${interviewName}" (with another interviewer) for this time frame ${dateStr}, ${timeRange} (${durationMinutes} min).`;
  return {
    interviewName,
    candidateName,
    date: dateStr,
    timeRange,
    durationMinutes,
    isOwnSchedule,
    message,
  };
};

export const filterRelevantSchedules = (
  existingSchedules,
  currentInterviewerId,
  selectedCandidateId,
) => {
  const myId = String(currentInterviewerId || "").trim();
  const candId = String(selectedCandidateId || "").trim();
  return (existingSchedules || []).filter((sched) => {
    const schedInterviewerId = String(sched?.interviewerId || "").trim();
    const schedCandidateId = String(sched?.candidateId || "").trim();
    const matchesInterviewer = Boolean(myId) && schedInterviewerId === myId;
    const matchesCandidate = Boolean(candId) && schedCandidateId === candId;
    return matchesInterviewer || matchesCandidate;
  });
};

export const findGlobalConflictInSchedules = (
  existingSchedules,
  date,
  startTime,
  endTime,
  currentInterviewerId = "",
  selectedCandidateId = "",
) => {
  if (!date || !startTime || !endTime) return null;
  const rMin = toMinutes(startTime);
  const eMin = toMinutes(endTime);
  if (rMin === null || eMin === null || eMin <= rMin) return null;

  const scoped = filterRelevantSchedules(
    existingSchedules,
    currentInterviewerId,
    selectedCandidateId,
  );
  for (const sched of scoped) {
    for (const slot of sched?.slots || []) {
      if (slot.date === date && rMin < slot.endMin && slot.startMin < eMin) {
        return buildConflictDetails(sched, slot, currentInterviewerId);
      }
    }
  }
  return null;
};

export const computeFreeWindowsForDate = (
  reservedSlots,
  dayStartMin,
  dayEndMin,
  minStartMin = 0,
) => {
  const effectiveStart = Math.max(dayStartMin, minStartMin);
  if (effectiveStart >= dayEndMin) return [];

  const intervals = (reservedSlots || [])
    .map((s) => ({
      startMin: Math.max(effectiveStart, s.startMin),
      endMin: Math.min(dayEndMin, s.endMin),
    }))
    .filter((s) => s.endMin > s.startMin)
    .sort((a, b) => a.startMin - b.startMin);

  const merged = [];
  for (const cur of intervals) {
    if (!merged.length || cur.startMin > merged[merged.length - 1].endMin) {
      merged.push({ ...cur });
    } else {
      merged[merged.length - 1].endMin = Math.max(merged[merged.length - 1].endMin, cur.endMin);
    }
  }

  const free = [];
  let cursor = effectiveStart;
  for (const occ of merged) {
    if (occ.startMin > cursor) {
      free.push({ startMin: cursor, endMin: occ.startMin });
    }
    cursor = Math.max(cursor, occ.endMin);
  }
  if (cursor < dayEndMin) {
    free.push({ startMin: cursor, endMin: dayEndMin });
  }
  return free;
};

export const getNextDays = (count = 7) => {
  const days = [];
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  for (let i = 0; i < count; i += 1) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    days.push({
      ymd: ymd(d),
      weekday:
        i === 0
          ? "Today"
          : i === 1
            ? "Tomorrow"
            : d.toLocaleDateString(undefined, { weekday: "short" }),
      shortDate: d.toLocaleDateString(undefined, { day: "numeric", month: "short" }),
    });
  }
  return days;
};
