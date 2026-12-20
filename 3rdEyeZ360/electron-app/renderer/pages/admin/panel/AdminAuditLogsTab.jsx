import React from "react";
import { safeText } from "../utils/adminUtils";

const AUDIT_HEADERS = ["Timestamp", "User ID", "Name", "Action", "Reason"];

export function AdminAuditLogsTab({ auditLogs, pagedAuditLogs }) {
  return (
    <div>
      <h2 className="adm-panel__audit-title">Audit Logs</h2>
      <div className="adm-panel__card adm-panel__card--visible">
        <div className="adm-panel__audit-scroll">
          <table className="adm-panel__audit-table">
            <thead>
              <tr className="adm-panel__audit-head-row">
                {AUDIT_HEADERS.map((heading) => (
                  <th key={heading} className="adm-panel__audit-th">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pagedAuditLogs.map((log, idx) => (
                <tr key={log.log_id || log.audit_id || idx} className="row-hover adm-panel__audit-row">
                  <td className="adm-panel__audit-time">
                    {log.timestamp ? new Date(log.timestamp).toLocaleString() : "—"}
                  </td>
                  <td className="adm-panel__audit-uid">
                    {safeText(log.user_id || log.userid || "—")}
                  </td>
                  <td className="adm-panel__audit-name">
                    {safeText(log.user_name || log.username || "Unknown User")}
                  </td>
                  <td className="adm-panel__audit-action-cell">
                    <span className="adm-panel__audit-action">{safeText(log.action)}</span>
                  </td>
                  <td className="adm-panel__audit-reason">{safeText(log.reason || "—")}</td>
                </tr>
              ))}
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="adm-panel__audit-empty">
                    No audit logs yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
