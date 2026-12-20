import React, { useEffect, useRef, useState } from "react";
import { adjustInterviewExamTime } from "../../../services/api/interviewerApi";

const ADD_PRESETS = [5, 10, 15];
const REDUCE_PRESETS = [1, 5, 10];

export function SessionTimerCard({
  examId,
  examStatus,
  isRunning,
  isPaused,
  isLowTime,
  sessionTimerText,
  sessionRemainingMs,
  baseDurationMinutes,
  extensionMinutes,
  setData,
  setError,
}) {
  const [timeMenuOpen, setTimeMenuOpen] = useState(false);
  const [addMinutesInput, setAddMinutesInput] = useState("");
  const [reduceMinutesInput, setReduceMinutesInput] = useState("");
  const [timeBusy, setTimeBusy] = useState(false);
  const [timeMessage, setTimeMessage] = useState("");
  const timeMenuRef = useRef(null);
  const messageTimerRef = useRef(null);

  useEffect(() => {
    if (!timeMenuOpen) return undefined;
    const onOutside = (event) => {
      if (!timeMenuRef.current?.contains(event.target)) setTimeMenuOpen(false);
    };
    const onEscape = (event) => {
      if (event.key === "Escape") setTimeMenuOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onEscape);
    };
  }, [timeMenuOpen]);

  useEffect(
    () => () => {
      if (messageTimerRef.current) window.clearTimeout(messageTimerRef.current);
    },
    [],
  );

  const flashTimeMessage = (msg) => {
    setTimeMessage(msg);
    if (messageTimerRef.current) window.clearTimeout(messageTimerRef.current);
    messageTimerRef.current = window.setTimeout(() => setTimeMessage(""), 4000);
  };

  const adjustTime = async (direction, rawMinutes) => {
    if (!isRunning) {
      flashTimeMessage("Time can only be adjusted while the interview is running.");
      return;
    }
    const value = Number(rawMinutes);
    if (!Number.isInteger(value) || value < 1) {
      flashTimeMessage("Enter a positive whole number of minutes.");
      return;
    }
    if (direction === "reduce" && value * 60000 >= sessionRemainingMs) {
      flashTimeMessage("Cannot reduce more time than currently remaining.");
      return;
    }

    setTimeBusy(true);
    setError("");
    try {
      const action = direction === "add" ? "extend" : "reduce";
      const response = await adjustInterviewExamTime(examId, action, value);
      const updatedExam = response?.exam || response;
      if (updatedExam) {
        setData((previous) =>
          previous ? { ...previous, exam: { ...(previous.exam || {}), ...updatedExam } } : previous,
        );
      }
      flashTimeMessage(
        direction === "add"
          ? `Added ${value} minute${value === 1 ? "" : "s"} to the interview.`
          : `Reduced ${value} minute${value === 1 ? "" : "s"} from the interview.`,
      );
      setAddMinutesInput("");
      setReduceMinutesInput("");
      setTimeMenuOpen(false);
    } catch (adjustError) {
      flashTimeMessage(
        adjustError.response?.data?.detail ||
          adjustError.message ||
          "Unable to adjust interview time.",
      );
    } finally {
      setTimeBusy(false);
    }
  };

  const statusTone = isRunning ? "running" : isPaused ? "paused" : "idle";

  return (
    <div
      ref={timeMenuRef}
      className={`iv-mon__timer-card ${isLowTime || isPaused ? "iv-mon__timer-card--warn" : ""}`}
    >
      <div className="iv-mon__row-between">
        <span className="iv-mon__timer-kicker">Session Timer</span>
        <span className={`iv-mon__timer-pill iv-mon__timer-pill--${statusTone}`}>
          {isRunning ? "RUNNING" : isPaused ? "PAUSED" : examStatus}
        </span>
      </div>

      <div className="iv-mon__row-between">
        <div
          className={`iv-mon__timer-digits ${
            isLowTime || isPaused ? "iv-mon__timer-digits--warn" : ""
          }`}
        >
          {sessionTimerText}
        </div>

        <button
          type="button"
          disabled={!isRunning}
          onClick={() => setTimeMenuOpen((open) => !open)}
          title="Adjust interview time"
          className={`iv-mon__adjust-btn ${timeMenuOpen ? "iv-mon__adjust-btn--open" : ""}`}
        >
          <span>Adjust</span>
          <span>±</span>
        </button>
      </div>

      <div className="iv-mon__timer-meta">
        Duration: {baseDurationMinutes} min
        {extensionMinutes !== 0
          ? ` (${extensionMinutes > 0 ? "+" : ""}${extensionMinutes} min)`
          : ""}
      </div>

      {timeMessage ? <div className="iv-mon__timer-msg">{timeMessage}</div> : null}

      {timeMenuOpen ? (
        <div className="iv-mon__time-menu">
          <div className="iv-mon__time-menu-title">Adjust interview session time</div>

          <div className="iv-mon__time-section-label">Add time</div>
          <div className="iv-mon__preset-grid">
            {ADD_PRESETS.map((minutes) => (
              <button
                key={`add-${minutes}`}
                type="button"
                disabled={timeBusy}
                onClick={() => void adjustTime("add", minutes)}
                className="iv-mon__add-preset"
              >
                +{minutes}m
              </button>
            ))}
          </div>
          <div className="iv-mon__custom-row">
            <input
              type="number"
              min="1"
              step="1"
              value={addMinutesInput}
              disabled={timeBusy}
              onChange={(event) => setAddMinutesInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void adjustTime("add", addMinutesInput);
              }}
              placeholder="Custom min"
              className="iv-mon__custom-input"
            />
            <button
              type="button"
              disabled={timeBusy || !addMinutesInput}
              onClick={() => void adjustTime("add", addMinutesInput)}
              className="iv-mon__custom-add-btn"
            >
              Add
            </button>
          </div>

          <div className="iv-mon__menu-divider" />

          <div className="iv-mon__time-section-label">Reduce time</div>
          <div className="iv-mon__preset-grid">
            {REDUCE_PRESETS.map((minutes) => {
              const tooLarge = minutes * 60000 >= sessionRemainingMs;
              return (
                <button
                  key={`reduce-${minutes}`}
                  type="button"
                  disabled={timeBusy || tooLarge}
                  onClick={() => void adjustTime("reduce", minutes)}
                  className="iv-mon__reduce-preset"
                >
                  -{minutes}m
                </button>
              );
            })}
          </div>
          <div className="iv-mon__custom-row">
            <input
              type="number"
              min="1"
              step="1"
              value={reduceMinutesInput}
              disabled={timeBusy}
              onChange={(event) => setReduceMinutesInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void adjustTime("reduce", reduceMinutesInput);
              }}
              placeholder="Custom min"
              className="iv-mon__custom-input iv-mon__custom-input--danger"
            />
            <button
              type="button"
              disabled={timeBusy || !reduceMinutesInput}
              onClick={() => void adjustTime("reduce", reduceMinutesInput)}
              className="iv-mon__custom-reduce-btn"
            >
              Reduce
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
