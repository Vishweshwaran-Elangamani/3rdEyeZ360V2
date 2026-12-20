import React from "react";
import { ExamCard, ExamListRow, ViewToggle } from "../ui";

export function AdminExamsTab({
  exams,
  filteredExams,
  pagedExams,
  examSearch,
  onExamSearchChange,
  examFilter,
  onExamFilterChange,
  examView,
  onChangeExamView,
}) {
  const runningCount = exams.filter((e) => String(e.status).toUpperCase() === "RUNNING").length;
  const upcomingCount = exams.filter((e) => {
    const s = String(e.status).toUpperCase();
    return s === "PUBLISHED" || s === "DRAFT";
  }).length;
  const completedCount = exams.filter((e) =>
    ["COMPLETED", "TERMINATED"].includes(String(e.status).toUpperCase()),
  ).length;

  const examChips = [
    { key: "all", label: "All", count: exams.length, tone: "accent" },
    { key: "running", label: "Running", count: runningCount, tone: "success" },
    { key: "published", label: "Upcoming", count: upcomingCount, tone: "info" },
    { key: "completed", label: "Completed", count: completedCount, tone: "neutral" },
  ];

  return (
    <div>
      <div className="adm-panel__exams-head">
        <h2 className="adm-panel__page-title">
          Exams
          <span className="adm-panel__count-badge">
            {filteredExams.length}
            {filteredExams.length !== exams.length ? ` of ${exams.length}` : ""}
          </span>
        </h2>
        <p className="adm-panel__page-sub">
          Overview of every exam on the platform and its current status.
        </p>
      </div>

      <div className="adm-panel__toolbar">
        <div className="adm-panel__search-wrap">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="adm-panel__search-icon">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            value={examSearch}
            onChange={(event) => onExamSearchChange(event.target.value)}
            placeholder="Search exams by name or date..."
            className="adm-panel__search-input"
          />
        </div>

        <div className="adm-panel__chips">
          {examChips.map((chip) => {
            const isActive = examFilter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => onExamFilterChange(chip.key)}
                className={`adm-panel__chip adm-panel__chip--${chip.tone} ${
                  isActive ? "adm-panel__chip--active" : ""
                }`}
              >
                {chip.label}
                <span className="adm-panel__chip-count">{chip.count}</span>
              </button>
            );
          })}
        </div>

        <ViewToggle value={examView} onChange={onChangeExamView} />
      </div>

      {filteredExams.length === 0 ? (
        <div className="adm-panel__card adm-panel__empty-box">
          {exams.length === 0
            ? "No exams created yet."
            : "No exams match your search or filter."}
        </div>
      ) : examView === "grid" ? (
        <div className="adm-panel__exams-grid">
          {pagedExams.map((exam, idx) => (
            <ExamCard key={exam.examid || idx} exam={exam} />
          ))}
        </div>
      ) : (
        <div className="adm-panel__card adm-panel__card--visible">
          <div className="adm-panel__list-scroll">
            <div className="adm-panel__exams-thead">
              <span>Exam</span>
              <span>Date</span>
              <span>Schedule</span>
              <span>Duration</span>
              <span className="adm-panel__align-right">Status</span>
            </div>
            {pagedExams.map((exam, idx) => (
              <ExamListRow key={exam.examid || idx} exam={exam} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
