export function to12h(value24) {
  if (!value24 || !/^\d{1,2}:\d{2}$/.test(value24)) return null;
  const [hh, mm] = value24.split(":").map(Number);
  const period = hh >= 12 ? "PM" : "AM";
  let h12 = hh % 12;
  if (h12 === 0) h12 = 12;
  return { h12, mm, period };
}

export function to24h(h12, mm, period) {
  let hh = h12 % 12;
  if (period === "PM") hh += 12;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

export function formatDisplay(value24) {
  const parsed = to12h(value24);
  if (!parsed) return "";
  return `${parsed.h12}:${String(parsed.mm).padStart(2, "0")} ${parsed.period}`;
}

export function pad2(n) {
  return String(n).padStart(2, "0");
}

export function ymd(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseYmd(str) {
  if (!str || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
  const [y, m, d] = str.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function formatDateDisplay(str) {
  const d = parseYmd(str);
  if (!d) return "";
  return d.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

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

export const timeframeDuration = (frame) =>
  calculateDuration(frame?.start_time, frame?.end_time);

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
