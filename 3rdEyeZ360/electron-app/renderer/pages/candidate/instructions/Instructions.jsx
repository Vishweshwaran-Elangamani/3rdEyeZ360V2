import React, { useEffect, useMemo, useRef, useState } from "react";
import FloatingCameraPreview from "../../../components/candidate/FloatingCameraPreview";
import { useTheme } from "../../../utils/theme";
import {
  CHECKBOX_DELAY_SECONDS,
  INSTRUCTIONS,
  INTERVIEW_INSTRUCTIONS,
  LAUNCH_TIMEOUT_MS,
  firstValue,
  isInterviewSession,
} from "./instructionsData";
import {
  InstructionsBackground,
  InstructionsLogoutButton,
  InstructionsThemeToggle,
  LaunchOverlay,
} from "./InstructionsChrome";
import { InstructionItemRow } from "./InstructionItemRow";
import "../../../styles/candidate/Instructions.css";

export default function Instructions({ exam, assessment, onStart, onLogout }) {
  const { theme, toggleTheme } = useTheme();
  const isInterview = useMemo(() => isInterviewSession(exam, assessment), [exam, assessment]);
  const instructionList = isInterview ? INTERVIEW_INSTRUCTIONS : INSTRUCTIONS;

  const [checkedInstructions, setCheckedInstructions] = useState(() =>
    Array(INSTRUCTIONS.length).fill(false),
  );
  const [nextAvailableAt, setNextAvailableAt] = useState(
    () => Date.now() + CHECKBOX_DELAY_SECONDS * 1000,
  );
  const [availableCheckboxCount, setAvailableCheckboxCount] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(CHECKBOX_DELAY_SECONDS);
  const [isLaunching, setIsLaunching] = useState(false);
  const [error, setError] = useState("");

  const launchAttemptRef = useRef(false);
  const launchTimeoutRef = useRef(null);

  const completedInstructionCount = useMemo(
    () => checkedInstructions.filter(Boolean).length,
    [checkedInstructions],
  );
  const allInstructionsChecked = completedInstructionCount === INSTRUCTIONS.length;
  const delayActive = remainingSeconds > 0;
  const activeReadingIndex = Math.min(availableCheckboxCount, INSTRUCTIONS.length - 1);

  const examName = firstValue(
    exam?.name,
    assessment?.name,
    isInterview ? "Upcoming Interview" : "Upcoming Exam",
  );
  const duration = firstValue(
    exam?.durationminutes,
    exam?.duration_minutes,
    assessment?.durationminutes,
    assessment?.duration_minutes,
    "—",
  );
  const examinerInstructions = firstValue(exam?.instructions, assessment?.instructions, "");

  useEffect(() => {
    if (!nextAvailableAt) return undefined;

    const updateCountdown = () => {
      const remaining = Math.max(0, Math.ceil((nextAvailableAt - Date.now()) / 1000));
      if (remaining === 0) {
        setRemainingSeconds(0);
        setAvailableCheckboxCount((currentCount) =>
          Math.min(currentCount + 1, INSTRUCTIONS.length),
        );
        setNextAvailableAt(0);
      } else {
        setRemainingSeconds(remaining);
      }
    };

    const intervalId = window.setInterval(updateCountdown, 200);
    return () => window.clearInterval(intervalId);
  }, [nextAvailableAt]);

  useEffect(
    () => () => {
      if (launchTimeoutRef.current) window.clearTimeout(launchTimeoutRef.current);
    },
    [],
  );

  const handleInstructionChange = (index) => {
    if (isLaunching) return;

    if (checkedInstructions[index]) {
      setCheckedInstructions((current) =>
        current.map((checked, itemIndex) => (itemIndex === index ? false : checked)),
      );
      setError("");
      return;
    }

    if (index >= availableCheckboxCount) return;

    setCheckedInstructions((current) =>
      current.map((checked, itemIndex) => (itemIndex === index ? true : checked)),
    );
    setError("");

    if (index === availableCheckboxCount - 1 && availableCheckboxCount < INSTRUCTIONS.length) {
      setRemainingSeconds(CHECKBOX_DELAY_SECONDS);
      setNextAvailableAt(Date.now() + CHECKBOX_DELAY_SECONDS * 1000);
    }
  };

  const handleStart = async () => {
    if (!allInstructionsChecked || isLaunching || launchAttemptRef.current) {
      if (!allInstructionsChecked) {
        setError(
          "Please individually acknowledge every instruction before continuing to the Waiting Page.",
        );
      }
      return;
    }

    launchAttemptRef.current = true;
    setIsLaunching(true);
    setError("");
    launchTimeoutRef.current = window.setTimeout(() => {
      launchAttemptRef.current = false;
      setIsLaunching(false);
      setError("The workspace is taking longer than expected to open. Please try again.");
    }, LAUNCH_TIMEOUT_MS);

    try {
      await onStart?.();
    } catch (launchError) {
      console.error("Instructions launch failed", launchError);
      setError(
        isInterview
          ? "Unable to launch the interview workspace right now. Please try again."
          : "Unable to launch the exam workspace right now. Please try again.",
      );
    } finally {
      if (launchTimeoutRef.current) {
        window.clearTimeout(launchTimeoutRef.current);
        launchTimeoutRef.current = null;
      }
      setIsLaunching(false);
      launchAttemptRef.current = false;
    }
  };

  return (
    <main className="instructions" data-theme={theme}>
      <InstructionsBackground />
      {!isInterview ? <FloatingCameraPreview /> : null}

      <header className="instructions__header">
        <div>
          <strong className="instructions__header-title">
            {isInterview ? "Interview Instructions" : "Exam Instructions"}
          </strong>
          <span className="instructions__header-subtitle">Read carefully before you begin</span>
        </div>
        <div className="instructions__header-actions">
          <InstructionsThemeToggle theme={theme} onToggle={toggleTheme} />
          <InstructionsLogoutButton onLogout={onLogout} />
        </div>
      </header>

      <div className="instructions__scroll-area">
        <div className="instructions__content">
          <section className="instructions__hero">
            <p className="instructions__eyebrow">
              {examName}
              {duration && duration !== "—" ? ` · ${duration} minutes` : ""}
            </p>
            <h1>
              Please read every instruction <span>before you begin.</span>
            </h1>
            <p>
              These rules apply for the full duration of your{" "}
              {isInterview ? "interview" : "assessment"}. Review and acknowledge each instruction
              individually.
            </p>
          </section>

          {examinerInstructions ? (
            <aside className="instructions__examiner-note">
              <span className="instructions__note-icon" aria-hidden="true">
                i
              </span>
              <div>
                <strong>
                  {isInterview ? "Note from your interviewer" : "Note from your examiner"}
                </strong>
                <p>{examinerInstructions}</p>
              </div>
            </aside>
          ) : null}

          <section
            className="instructions__list-card"
            aria-label={isInterview ? "Interview instructions" : "Assessment instructions"}
          >
            <ol className="instructions__list">
              {instructionList.map((instruction, index) => {
                const checkboxVisible = index < availableCheckboxCount;
                const isCurrent = index === activeReadingIndex;
                return (
                  <InstructionItemRow
                    key={instruction}
                    instruction={instruction}
                    index={index}
                    isChecked={checkedInstructions[index]}
                    checkboxVisible={checkboxVisible}
                    isCurrent={isCurrent}
                    canSelect={!isLaunching && checkboxVisible}
                    waitingForDelay={isCurrent && !checkboxVisible && delayActive}
                    remainingSeconds={remainingSeconds}
                    onToggle={handleInstructionChange}
                  />
                );
              })}
            </ol>
          </section>

          <section
            className={`instructions__action-card${
              allInstructionsChecked ? " instructions__action-card--ready" : ""
            }`}
          >
            <div className="instructions__progress-copy">
              <strong>
                Instruction acknowledgement: {completedInstructionCount} of {INSTRUCTIONS.length}{" "}
                completed
              </strong>
            </div>

            {error ? (
              <div className="instructions__error" role="alert">
                {error}
              </div>
            ) : null}

            <button
              type="button"
              className="instructions__proceed"
              onClick={handleStart}
              disabled={!allInstructionsChecked || isLaunching}
            >
              {isLaunching ? (
                <>
                  <span className="instructions__spinner" /> Launching workspace
                </>
              ) : (
                <>
                  Proceed to Waiting Page <span aria-hidden="true">→</span>
                </>
              )}
            </button>
          </section>
        </div>
      </div>

      {isLaunching ? <LaunchOverlay examName={examName} isInterview={isInterview} /> : null}
    </main>
  );
}
