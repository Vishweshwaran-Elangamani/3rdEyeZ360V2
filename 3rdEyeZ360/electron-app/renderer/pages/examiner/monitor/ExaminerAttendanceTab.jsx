import React from "react";
import { formatSystemDateTime, formatParticipationTime } from "../utils/examinerUtils";
import "../../../styles/examiner/ExaminerAttendanceTab.css";

const TABLE_HEADERS = [
  "Candidate",
  "Candidate ID",
  "Status",
  "Session",
  "Joined At",
  "Left At",
  "Participation Time",
];

export default function ExaminerAttendanceTab({
  attendanceLoading,
  attendanceData,
  attendanceError,
  candidates,
  attendanceSessions,
  attendanceSession,
  setAttendanceSession,
  selectedAttendanceSession,
  attendanceSearch,
  setAttendanceSearch,
  filteredAttendanceRows,
  clock,
}) {
  const isNeverAttended = attendanceSession === "NEVER_ATTENDED";

  const metrics = [
    {
      label: "Total Assigned",
      value: attendanceData?.total_assigned ?? candidates.length,
      tone: "accent",
    },
    {
      label: "Attended",
      value: attendanceData?.total_attended ?? 0,
      tone: "success",
    },
    {
      label: "Never Attended",
      value: attendanceData?.never_attended_count ?? 0,
      tone: "danger",
    },
  ];

  return (
    <div className="ex-attendance">
      {attendanceLoading && !attendanceData ? (
        <div className="ex-attendance__loading">Loading attendance...</div>
      ) : attendanceError ? (
        <div className="ex-attendance__error">{attendanceError}</div>
      ) : (
        <div className="ex-attendance__content">
          <div className="ex-attendance__metrics">
            {metrics.map((metric) => (
              <div key={metric.label} className="ex-attendance__metric-card">
                <div className="ex-attendance__metric-label">{metric.label}</div>
                <div
                  className={`ex-attendance__metric-value ex-attendance__metric-value--${metric.tone}`}
                >
                  {metric.value}
                </div>
              </div>
            ))}
          </div>

          <div className="ex-attendance__session-bar">
            {attendanceSessions.map((session) => {
              const key = `SESSION_${session.session_number}`;
              const isActive = attendanceSession === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setAttendanceSession(key)}
                  className={`ex-attendance__session-btn ${
                    isActive ? "ex-attendance__session-btn--active" : ""
                  }`}
                >
                  Session {session.session_number} • {session.attended_count}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setAttendanceSession("NEVER_ATTENDED")}
              className={`ex-attendance__session-btn ${
                isNeverAttended ? "ex-attendance__session-btn--danger-active" : ""
              }`}
            >
              Never Attended • {attendanceData?.never_attended_count ?? 0}
            </button>
          </div>

          <div className="ex-attendance__toolbar">
            <div>
              <h3 className="ex-attendance__heading">
                {isNeverAttended
                  ? "Never Attended"
                  : `Session ${selectedAttendanceSession?.session_number || 1} Attendance`}
              </h3>
              <div className="ex-attendance__subheading">
                {isNeverAttended
                  ? "Candidates who did not participate in any session."
                  : "Candidates who attended this session. A candidate can attend only one session."}
              </div>
            </div>
            <input
              value={attendanceSearch}
              onChange={(event) => setAttendanceSearch(event.target.value)}
              placeholder="Search candidate, ID or email..."
              className="ex-attendance__search"
            />
          </div>

          <div className="ex-attendance__table-wrap">
            <table className="ex-attendance__table">
              <thead>
                <tr>
                  {TABLE_HEADERS.map((label) => (
                    <th key={label} className="ex-attendance__th">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredAttendanceRows.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="ex-attendance__empty">
                      No candidates in this attendance section.
                    </td>
                  </tr>
                ) : (
                  filteredAttendanceRows.map((item) => (
                    <tr key={item.assessment_id}>
                      <td className="ex-attendance__cell">
                        <b>{item.candidate_name}</b>
                        <div className="ex-attendance__email">{item.candidate_email}</div>
                      </td>
                      <td className="ex-attendance__cell">{item.candidate_id}</td>
                      <td
                        className={`ex-attendance__cell--strong ${
                          item.attended
                            ? "ex-attendance__cell--attended"
                            : "ex-attendance__cell--missed"
                        }`}
                      >
                        {item.attended ? "Attended" : "Never Attended"}
                      </td>
                      <td className="ex-attendance__cell">
                        {item.session_number ? `Session ${item.session_number}` : "—"}
                      </td>
                      <td className="ex-attendance__cell">
                        {formatSystemDateTime(item.joined_at)}
                      </td>
                      <td className="ex-attendance__cell">
                        {formatSystemDateTime(item.left_at)}
                      </td>
                      <td
                        className={`ex-attendance__cell--strong ${
                          item.attended
                            ? "ex-attendance__cell--duration"
                            : "ex-attendance__cell--muted"
                        }`}
                      >
                        {item.attended
                          ? formatParticipationTime(
                              item.participation_seconds,
                              item.joined_at,
                              item.left_at,
                              clock.getTime(),
                            )
                          : "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
