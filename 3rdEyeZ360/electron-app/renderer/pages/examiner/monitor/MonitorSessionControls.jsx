import React from "react";
import { GradientButton } from "../ui";
import { useExaminerMonitorContext } from "./ExaminerMonitorContext";
import { MonitorThresholdControl } from "./MonitorThresholdControl";

const STOP_MODE_OPTIONS = [
  { value: "MANUAL", label: "Manual End", modifier: "info" },
  { value: "AUTOMATIC", label: "Automatic End", modifier: "warning" },
  { value: "BOTH", label: "Manual + Auto", modifier: "success" },
];

function getStopModeModifier(stopMode) {
  if (stopMode === "AUTOMATIC") return "warning";
  if (stopMode === "MANUAL") return "info";
  return "success";
}

function getStopModeLabel(stopMode) {
  if (stopMode === "AUTOMATIC") return "Automatic End";
  if (stopMode === "MANUAL") return "Manual End";
  return "Manual + Auto";
}

export function MonitorSessionControls() {
  const {
    theme,
    canStartExam,
    startExam,
    startingExam,
    isMultiSessionExam,
    isExamCompleted,
    isExamRunning,
    extendTimeMenuRef,
    extendTimeOpen,
    setExtendTimeOpen,
    extendSessionTime,
    extendTimeInput,
    setExtendTimeInput,
    extendTimeSaving,
    reduceSessionTime,
    reduceTimeInput,
    setReduceTimeInput,
    reduceTimeSaving,
    sessionRemainingMs,
    sessionTimerText,
    sessionExtensionMinutes,
    stopModeMenuRef,
    stopMode,
    stopModeSaving,
    stopModeOpen,
    setStopModeOpen,
    sessionModeLocked,
    showStopModeLockedMessage,
    updateStopMode,
  } = useExaminerMonitorContext();

  const stopModeModifier = getStopModeModifier(stopMode);
  const isTimeWarning = sessionRemainingMs <= 300000;
  const isAdjustBusy = extendTimeSaving || reduceTimeSaving;

  return (
    <>
      <MonitorThresholdControl />

      {canStartExam ? (
        <GradientButton theme={theme} tone="success" onClick={startExam} disabled={startingExam}>
          {startingExam
            ? "Starting..."
            : isMultiSessionExam && isExamCompleted
              ? "Start Next Session"
              : isMultiSessionExam
                ? "Start First Session"
                : "Start Exam"}
        </GradientButton>
      ) : isExamRunning ? (
        <GradientButton theme={theme} tone="success" disabled>
          Running
        </GradientButton>
      ) : null}

      <div ref={extendTimeMenuRef} className="ex-monitor__timer-wrap">
        <button
          type="button"
          onClick={() =>
            isExamRunning ? setExtendTimeOpen((open) => !open) : void extendSessionTime(0)
          }
          className={`ex-monitor__timer-btn ${extendTimeOpen ? "ex-monitor__timer-btn--open" : ""} ${
            isTimeWarning ? "ex-monitor__timer-btn--warning" : ""
          } ${!isExamRunning ? "ex-monitor__timer-btn--locked" : ""}`}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <circle cx="12" cy="12" r="9" />
            <polyline points="12 7 12 12 15 14" />
          </svg>
          <span>{sessionTimerText}</span>
          <span className="ex-monitor__timer-plus">+</span>
        </button>

        {extendTimeOpen ? (
          <div className="ex-monitor__timer-popover">
            <div className="ex-monitor__popover-title">Adjust current session</div>
            <div className="ex-monitor__popover-section">Add time</div>
            <div className="ex-monitor__preset-grid">
              {[5, 10, 15].map((minutes) => (
                <button
                  key={`add-${minutes}`}
                  type="button"
                  disabled={isAdjustBusy}
                  onClick={() => void extendSessionTime(minutes)}
                  className="ex-monitor__preset-add"
                >
                  +{minutes}
                </button>
              ))}
            </div>
            <div className="ex-monitor__custom-row">
              <input
                type="number"
                min="1"
                step="1"
                value={extendTimeInput}
                disabled={isAdjustBusy}
                onChange={(event) => setExtendTimeInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void extendSessionTime(extendTimeInput);
                }}
                placeholder="Custom min"
                className="ex-monitor__custom-input"
              />
              <button
                type="button"
                disabled={isAdjustBusy}
                onClick={() => void extendSessionTime(extendTimeInput)}
                className="ex-monitor__custom-add-btn"
              >
                {extendTimeSaving ? "..." : "Add"}
              </button>
            </div>

            <div className="ex-monitor__popover-divider" />
            <div className="ex-monitor__popover-section">Reduce time</div>
            <div className="ex-monitor__preset-grid">
              {[1, 5, 10].map((minutes) => {
                const isExceeded = minutes * 60000 >= sessionRemainingMs;
                return (
                  <button
                    key={`reduce-${minutes}`}
                    type="button"
                    disabled={isAdjustBusy || isExceeded}
                    onClick={() => void reduceSessionTime(minutes)}
                    className="ex-monitor__preset-reduce"
                  >
                    -{minutes}
                  </button>
                );
              })}
            </div>
            <div className="ex-monitor__custom-row">
              <input
                type="number"
                min="1"
                step="1"
                value={reduceTimeInput}
                disabled={isAdjustBusy}
                onChange={(event) => setReduceTimeInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void reduceSessionTime(reduceTimeInput);
                }}
                placeholder="Custom min"
                className="ex-monitor__custom-input ex-monitor__custom-input--danger"
              />
              <button
                type="button"
                disabled={isAdjustBusy}
                onClick={() => void reduceSessionTime(reduceTimeInput)}
                className="ex-monitor__custom-reduce-btn"
              >
                {reduceTimeSaving ? "..." : "Reduce"}
              </button>
            </div>

            {sessionExtensionMinutes !== 0 ? (
              <div className="ex-monitor__net-adjustment">
                Net adjustment this session: {sessionExtensionMinutes > 0 ? "+" : ""}
                {sessionExtensionMinutes} min
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <div ref={stopModeMenuRef} className="ex-monitor__stop-mode-wrap">
        <button
          type="button"
          disabled={stopModeSaving}
          onClick={() => {
            if (sessionModeLocked) {
              showStopModeLockedMessage();
              return;
            }
            setStopModeOpen((open) => !open);
          }}
          aria-haspopup="listbox"
          aria-expanded={stopModeOpen}
          className={`ex-monitor__stop-mode-btn ex-monitor__stop-mode-btn--${stopModeModifier} ${
            stopModeOpen ? "ex-monitor__stop-mode-btn--open" : ""
          } ${sessionModeLocked ? "ex-monitor__stop-mode-btn--locked" : ""}`}
        >
          <span className="ex-monitor__stop-mode-label">
            <span className="ex-monitor__dot ex-monitor__dot--glow" />
            {stopModeSaving ? "Saving..." : getStopModeLabel(stopMode)}
          </span>
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`ex-monitor__chevron ${stopModeOpen ? "ex-monitor__chevron--open" : ""}`}
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>

        {stopModeOpen ? (
          <div role="listbox" aria-label="Session ending mode" className="ex-monitor__stop-mode-menu">
            {STOP_MODE_OPTIONS.map((option) => {
              const active = option.value === stopMode;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  disabled={stopModeSaving}
                  onClick={() => void updateStopMode(option.value)}
                  className={`ex-monitor__stop-mode-option ex-monitor__stop-mode-option--${option.modifier} ${
                    active ? "ex-monitor__stop-mode-option--active" : ""
                  }`}
                >
                  <span className="ex-monitor__stop-mode-opt-label">
                    <span className="ex-monitor__stop-mode-opt-dot" />
                    {option.label}
                  </span>
                  {active ? <span className="ex-monitor__stop-mode-check">✓</span> : null}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </>
  );
}
