export const ALL_PROJECTS_ID = "ALL";

export function formatResumeSize(bytes) {
  const n = Number(bytes) || 0;
  if (!n) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDob(dobStr) {
  if (!dobStr) return "Not provided";
  const parsed = new Date(`${dobStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dobStr;
  const formatted = parsed.toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const today = new Date();
  let age = today.getFullYear() - parsed.getFullYear();
  const m = today.getMonth() - parsed.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < parsed.getDate())) age -= 1;
  return age >= 0 && age < 130 ? `${formatted} (${age} yrs)` : formatted;
}

export function dataUrlToBlob(dataUrl) {
  const parts = String(dataUrl).split(",");
  const header = parts[0] || "";
  const body = parts.slice(1).join(",");
  const mimeMatch = header.match(/data:([^;]+)(?:;base64)?/i);
  const mime = mimeMatch?.[1] || "application/octet-stream";

  if (/;base64/i.test(header)) {
    const binary = window.atob(body);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  }
  return new Blob([decodeURIComponent(body)], { type: mime });
}

export function flattenEligibleCandidates(data) {
  const groups = Array.isArray(data?.groups) ? data.groups : [];
  const flat = [];
  const seen = new Set();
  for (const grp of groups) {
    for (const candidate of grp.candidates || []) {
      if (candidate.id && !seen.has(candidate.id)) {
        seen.add(candidate.id);
        flat.push({ user_id: candidate.id, name: candidate.name, email: candidate.email });
      }
    }
  }
  return flat;
}
