import React from "react";
import { useExaminerMonitorContext } from "./ExaminerMonitorContext";

export function MonitorThresholdControl() {
  const {
    selectedExam,
    thresholdEditing,
    setThresholdEditing,
    thresholdInput,
    setThresholdInput,
    thresholdSaving,
    thresholdError,
    setThresholdError,
    saveViolationThreshold,
    isExamEnded,
  } = useExaminerMonitorContext();

  const currentLimit = selectedExam?.violationthreshold ?? 10;

  return (
    <div
      className={`ex-monitor__threshold ${
        thresholdEditing ? "ex-monitor__threshold--editing" : ""
      } ${isExamEnded ? "ex-monitor__threshold--ended" : ""}`}
      title={
        isExamEnded
          ? "Violation limit cannot be edited after the exam has ended"
          : "Confirmed violation limit before automatic candidate exit"
      }
    >
      <div className="ex-monitor__threshold-meta">
        <span className="ex-monitor__threshold-label">Violation Limit</span>
        {!thresholdEditing ? (
          <span className="ex-monitor__threshold-value">{currentLimit}</span>
        ) : null}
      </div>

      {thresholdEditing ? (
        <>
          <input
            autoFocus
            type="number"
            min="1"
            step="1"
            value={thresholdInput}
            disabled={thresholdSaving}
            onChange={(event) => {
              setThresholdInput(event.target.value);
              setThresholdError("");
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void saveViolationThreshold();
              }
              if (event.key === "Escape") {
                setThresholdInput(String(currentLimit));
                setThresholdEditing(false);
                setThresholdError("");
              }
            }}
            aria-label="Violation threshold"
            className={`ex-monitor__threshold-input ${
              thresholdError ? "ex-monitor__threshold-input--error" : ""
            }`}
          />
          <button
            type="button"
            disabled={thresholdSaving}
            onClick={() => void saveViolationThreshold()}
            title="Save violation threshold"
            className="ex-monitor__threshold-save"
          >
            {thresholdSaving ? (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                <path d="M21 3v6h-6" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m5 12 4 4L19 6" />
              </svg>
            )}
          </button>
          <button
            type="button"
            disabled={thresholdSaving}
            onClick={() => {
              setThresholdInput(String(currentLimit));
              setThresholdEditing(false);
              setThresholdError("");
            }}
            title="Cancel threshold edit"
            className="ex-monitor__threshold-cancel"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </>
      ) : (
        <button
          type="button"
          disabled={isExamEnded}
          onClick={() => {
            if (isExamEnded) return;
            setThresholdInput(String(currentLimit));
            setThresholdEditing(true);
            setThresholdError("");
          }}
          title={
            isExamEnded
              ? "Violation limit cannot be edited after the exam has ended"
              : "Edit violation threshold"
          }
          className="ex-monitor__threshold-edit"
        >
          <svg width="16" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
          </svg>
        </button>
      )}
    </div>
  );
}
