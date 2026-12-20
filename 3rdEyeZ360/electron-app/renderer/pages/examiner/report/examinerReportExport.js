import { formatReportDateTime, formatReportDuration, formatStatus } from "../utils/examinerUtils";

export function sanitizeReportFileName(value) {
  return (
    String(value || "assessment-report")
      .trim()
      .replace(/[^a-z0-9_-]+/gi, "-")
      .replace(/^-+|-+$/g, "") || "assessment-report"
  );
}

export function downloadReportFile(content, mimeType, fileName) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function csvValue(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export function reportExportColumns() {
  return [
    "Candidate Name",
    "Candidate ID",
    "Candidate Email",
    "Start Time",
    "End Time",
    "Duration",
    "Status",
    "Credibility Score (%)",
    "Violation Count",
    "Violation Timings",
    "Violation Details",
  ];
}

export function createReportExportRows(reportData) {
  return (Array.isArray(reportData?.candidates) ? reportData.candidates : []).map((candidate) => ({
    "Candidate Name": candidate.candidatename || "",
    "Candidate ID": candidate.candidateid || "",
    "Candidate Email": candidate.candidateemail || "",
    "Start Time": formatReportDateTime(candidate.starttime),
    "End Time": candidate.endtime ? formatReportDateTime(candidate.endtime) : "In progress",
    Duration: formatReportDuration(candidate.starttime, candidate.endtime),
    Status: formatStatus(candidate.status),
    "Credibility Score (%)": candidate.credibilityscore,
    "Violation Count": candidate.violationcount,
    "Violation Timings": candidate.violations
      .map((item) => formatReportDateTime(item.timestamp))
      .join(" | "),
    "Violation Details": candidate.violations
      .map(
        (item) =>
          `${String(item.type || item.detail || "Violation").replaceAll("_", " ")}: ${item.message || item.detail || "Violation recorded"}`,
      )
      .join(" | "),
  }));
}

export function exportCumulativeReportCsv(reportData) {
  if (!reportData) return;
  const columns = reportExportColumns();
  const rows = createReportExportRows(reportData);
  const csv = [
    columns.map(csvValue).join(","),
    ...rows.map((row) => columns.map((column) => csvValue(row[column])).join(",")),
  ].join("\r\n");
  downloadReportFile(
    `\uFEFF${csv}`,
    "text/csv;charset=utf-8",
    `${sanitizeReportFileName(reportData?.exam?.name)}-cumulative-report.csv`,
  );
}

export function escapeExcelHtml(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character],
  );
}

export function exportCumulativeReportExcel(reportData) {
  if (!reportData) return;
  const columns = reportExportColumns();
  const rows = createReportExportRows(reportData);
  const summary = reportData?.summary || {};
  const examName = reportData?.exam?.name || "Assessment";
  const summaryRows = [
    ["Assessment", examName],
    ["Total Candidates", summary.total_candidates ?? rows.length],
    ["Total Violations", summary.total_violations ?? 0],
    ["Average Credibility", `${summary.average_credibility ?? 0}%`],
    [
      "Assessment Window",
      `${formatReportDateTime(summary.started_at)} to ${formatReportDateTime(summary.ended_at)}`,
    ],
  ];
  const html = `<!DOCTYPE html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="UTF-8"><!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>Cumulative Report</x:Name><x:WorksheetOptions><x:FreezePanes/><x:FrozenNoSplit/><x:SplitHorizontal>8</x:SplitHorizontal><x:TopRowBottomPane>8</x:TopRowBottomPane></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]--><style>body{font-family:Calibri,Arial,sans-serif}table{border-collapse:collapse}th,td{border:1px solid #aab3c2;padding:7px 9px;vertical-align:top;white-space:normal}h2{color:#1f3c88}.summary td:first-child{font-weight:700;background:#eef3f8}.data th{font-weight:700;background:#dce6f1}.data td:nth-child(10),.data td:nth-child(11){min-width:280px}.number{text-align:right}</style></head><body><h2>${escapeExcelHtml(examName)} - Cumulative Assessment Report</h2><table class="summary">${summaryRows.map(([label, value]) => `<tr><td>${escapeExcelHtml(label)}</td><td>${escapeExcelHtml(value)}</td></tr>`).join("")}</table><br><table class="data"><thead><tr>${columns.map((column) => `<th>${escapeExcelHtml(column)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${columns.map((column) => `<td${["Credibility Score (%)", "Violation Count"].includes(column) ? ' class="number"' : ""}>${escapeExcelHtml(row[column])}</td>`).join("")}</tr>`).join("")}</tbody></table></body></html>`;
  downloadReportFile(
    `\uFEFF${html}`,
    "application/vnd.ms-excel;charset=utf-8",
    `${sanitizeReportFileName(examName)}-cumulative-report.xls`,
  );
}
