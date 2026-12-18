import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import FloatingCameraPreview from "../../components/candidate/FloatingCameraPreview";
import "../../styles/candidate/Instructions.css";

const THEME_STORAGE_KEY = "3rdeyez360.theme";
const CHECKBOX_DELAY_SECONDS = 0.5;
const LAUNCH_TIMEOUT_MS = 12000;

const INSTRUCTIONS = [
  "Keep your face clearly visible in the camera at all times throughout the assessment.",
  "Mobile phones and any additional electronic devices must not be present on your desk.",
  "Ensure you are alone in the room. No other person should be visible or audible on the stream.",
  "Stay in a silent environment. Background voices and conversations will be flagged as violations.",
  "Only the pre-approved exam websites will be accessible during the session. All other sites are blocked.",
  "Keep your laptop connected to its charger throughout the assessment to avoid unexpected shutdowns.",
  "Do not attempt to close, minimize, or switch away from the exam window at any point.",
  "Keep your eyes focused on the screen. Looking away repeatedly may trigger proctoring alerts.",
  "Use the built-in chat feature to contact the examiner if you need assistance during the exam.",
  "You will receive a friendly on-screen warning before any violation is officially recorded on your report.",
];

const INTERVIEW_INSTRUCTIONS = [
  "Keep your face clearly visible in the camera at all times throughout the interview.",
  "Mobile phones and any additional electronic devices must not be present on your desk.",
  "Ensure you are alone in the room. No other person should be visible or audible on the stream.",
  "Stay in a silent environment. Background voices and conversations will be flagged as violations.",
  "Only the pre-approved interview websites will be accessible during the session. All other sites are blocked.",
  "Keep your laptop connected to its charger throughout the interview to avoid unexpected shutdowns.",
  "Do not attempt to close, minimize, or switch away from the interview window at any point.",
  "Keep your eyes focused on the screen. Looking away repeatedly may trigger proctoring alerts.",
  "Use the built-in chat feature to contact the interviewer if you need assistance during the interview.",
  "You will receive a friendly on-screen warning before any violation is officially recorded on your report.",
];

const LAUNCH_PHASES = [
  "Verifying agreement",
  "Locking down environment",
  "Establishing secure channel",
  "Opening exam workspace",
];

const INTERVIEW_LAUNCH_PHASES = [
  "Verifying agreement",
  "Locking down environment",
  "Establishing secure channel",
  "Opening interview workspace",
];

function firstValue(...values) {
  return (
    values.find(
      (value) => value !== undefined && value !== null && String(value) !== "",
    ) ?? ""
  );
}

function useTheme() {
  const [theme, setTheme] = useState(() => {
    try {
      const storedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      return storedTheme === "light" || storedTheme === "dark"
        ? storedTheme
        : "dark";
    } catch {
      return "dark";
    }
  });

  useEffect(() => {
    const handleStorage = ({ key, newValue }) => {
      if (
        key === THEME_STORAGE_KEY &&
        (newValue === "light" || newValue === "dark")
      ) {
        setTheme(newValue);
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((currentTheme) => {
      const nextTheme = currentTheme === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
      } catch {
        // The UI can still switch themes when browser storage is unavailable.
      }
      return nextTheme;
    });
  }, []);

  return { theme, toggleTheme };
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function ThemeToggle({ theme, onToggle }) {
  const isDark = theme === "dark";
  return (
    <button
      type="button"
      className="instructions__theme-toggle"
      onClick={onToggle}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Switch to light theme" : "Switch to dark theme"}
    >
      <span className="instructions__theme-thumb" aria-hidden="true">
        {isDark ? "☾" : "☀"}
      </span>
    </button>
  );
}

function LogoutButton({ onLogout }) {
  const [isLoading, setIsLoading] = useState(false);

  const handleLogout = async () => {
    if (isLoading) return;
    setIsLoading(true);
    try {
      await onLogout?.();
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <button
      type="button"
      className="instructions__logout"
      onClick={handleLogout}
      disabled={isLoading}
      aria-label="Sign out"
      title="Sign out"
    >
      {isLoading ? (
        <span className="instructions__spinner" />
      ) : (
        <span aria-hidden="true">↪</span>
      )}
    </button>
  );
}

function AnimatedBackground() {
  return (
    <div className="instructions__background" aria-hidden="true">
      <span className="instructions__glow instructions__glow--one" />
      <span className="instructions__glow instructions__glow--two" />
      {[...Array(12)].map((_, index) => (
        <span
          key={index}
          className={`instructions__bubble instructions__bubble--${index + 1}`}
        />
      ))}
    </div>
  );
}

function LaunchOverlay({ examName, isInterview = false }) {
  const phases = isInterview ? INTERVIEW_LAUNCH_PHASES : LAUNCH_PHASES;
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setPhase((currentPhase) =>
        Math.min(currentPhase + 1, phases.length - 1),
      );
    }, 1400);
    return () => window.clearInterval(intervalId);
  }, [phases.length]);

  return (
    <div
      className="launch-overlay"
      role="status"
      aria-live="polite"
      aria-label={isInterview ? "Preparing interview workspace" : "Preparing exam workspace"}
    >
      <section className="launch-overlay__card">
        <div className="launch-overlay__shield" aria-hidden="true">
          ✓
        </div>
        <h2>Preparing your workspace</h2>
        <p>{examName}</p>
        <ol className="launch-overlay__phases">
          {phases.map((label, index) => {
            const status =
              index < phase ? "done" : index === phase ? "active" : "pending";
            return (
              <li
                key={label}
                className={`launch-overlay__phase launch-overlay__phase--${status}`}
              >
                <span className="launch-overlay__phase-icon" aria-hidden="true">
                  {status === "done" ? (
                    "✓"
                  ) : status === "active" ? (
                    <span className="instructions__spinner" />
                  ) : (
                    ""
                  )}
                </span>
                {label}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

export default function Instructions({ exam, assessment, onStart, onLogout }) {
  const { theme, toggleTheme } = useTheme();
  const isInterview = useMemo(
    () =>
      Boolean(
        String(exam?.source_type || assessment?.source_type || "").toUpperCase() ===
          "INTERVIEW" ||
          String(
            exam?.examid ||
              exam?.exam_id ||
              assessment?.examid ||
              assessment?.exam_id ||
              "",
          )
            .toUpperCase()
            .startsWith("INTEX-") ||
          String(
            assessment?.assessmentid ||
              assessment?.assessment_id ||
              exam?.assessmentid ||
              exam?.assessment_id ||
              "",
          )
            .toUpperCase()
            .startsWith("INTASM-"),
      ),
    [exam, assessment],
  );
  const instructionList = isInterview ? INTERVIEW_INSTRUCTIONS : INSTRUCTIONS;
  const [checkedInstructions, setCheckedInstructions] = useState(() =>
    Array(INSTRUCTIONS.length).fill(false),
  );
  const [nextAvailableAt, setNextAvailableAt] = useState(
    () => Date.now() + CHECKBOX_DELAY_SECONDS * 1000,
  );
  const [availableCheckboxCount, setAvailableCheckboxCount] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(
    CHECKBOX_DELAY_SECONDS,
  );
  const [isLaunching, setIsLaunching] = useState(false);
  const [error, setError] = useState("");

  const launchAttemptRef = useRef(false);
  const launchTimeoutRef = useRef(null);

  const completedInstructionCount = useMemo(
    () => checkedInstructions.filter(Boolean).length,
    [checkedInstructions],
  );
  const allInstructionsChecked =
    completedInstructionCount === INSTRUCTIONS.length;
  const delayActive = remainingSeconds > 0;
  const activeReadingIndex = Math.min(
    availableCheckboxCount,
    INSTRUCTIONS.length - 1,
  );

  const examName = firstValue(exam?.name, assessment?.name, isInterview ? "Upcoming Interview" : "Upcoming Exam");
  const duration = firstValue(
    exam?.durationminutes,
    exam?.duration_minutes,
    assessment?.durationminutes,
    assessment?.duration_minutes,
    "—",
  );
  const examinerInstructions = firstValue(
    exam?.instructions,
    assessment?.instructions,
    "",
  );

  useEffect(() => {
    if (!nextAvailableAt) {
      setRemainingSeconds(0);
      return undefined;
    }

    const updateCountdown = () => {
      setRemainingSeconds(
        Math.max(0, Math.ceil((nextAvailableAt - Date.now()) / 1000)),
      );
    };
    updateCountdown();
    const intervalId = window.setInterval(updateCountdown, 250);
    return () => window.clearInterval(intervalId);
  }, [nextAvailableAt]);

  useEffect(() => {
    if (nextAvailableAt && remainingSeconds === 0) {
      setAvailableCheckboxCount((currentCount) =>
        Math.min(currentCount + 1, INSTRUCTIONS.length),
      );
      setNextAvailableAt(0);
    }
  }, [nextAvailableAt, remainingSeconds]);

  useEffect(
    () => () => {
      if (launchTimeoutRef.current)
        window.clearTimeout(launchTimeoutRef.current);
    },
    [],
  );

  const handleInstructionChange = (index) => {
    if (isLaunching) return;

    if (checkedInstructions[index]) {
      setCheckedInstructions((current) =>
        current.map((checked, itemIndex) =>
          itemIndex === index ? false : checked,
        ),
      );
      setError("");
      return;
    }

    if (index >= availableCheckboxCount) return;

    setCheckedInstructions((current) =>
      current.map((checked, itemIndex) =>
        itemIndex === index ? true : checked,
      ),
    );
    setError("");

    if (
      index === availableCheckboxCount - 1 &&
      availableCheckboxCount < INSTRUCTIONS.length
    ) {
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
      setError(
        "The workspace is taking longer than expected to open. Please try again.",
      );
    }, LAUNCH_TIMEOUT_MS);

    try {
      await onStart?.();
    } catch (launchError) {
      console.error("Instructions launch failed", launchError);
      setError(
        isInterview ? "Unable to launch the interview workspace right now. Please try again." : "Unable to launch the exam workspace right now. Please try again.",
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
      <AnimatedBackground />
      {!isInterview ? <FloatingCameraPreview /> : null}
      <header className="instructions__header">
        <div>
          <strong className="instructions__header-title">
            {isInterview ? "Interview Instructions" : "Exam Instructions"}
          </strong>
          <span className="instructions__header-subtitle">
            Read carefully before you begin
          </span>
        </div>
        <div className="instructions__header-actions">
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <LogoutButton onLogout={onLogout} />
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
              {isInterview ? "interview" : "assessment"}. Review and acknowledge
              each instruction individually.
            </p>
          </section>

          {examinerInstructions ? (
            <aside className="instructions__examiner-note">
              <span className="instructions__note-icon" aria-hidden="true">
                i
              </span>
              <div>
                <strong>{isInterview ? "Note from your interviewer" : "Note from your examiner"}</strong>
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
                const isChecked = checkedInstructions[index];
                const checkboxVisible = index < availableCheckboxCount;
                const isCurrent = index === activeReadingIndex;
                const canSelect = !isLaunching && checkboxVisible;
                const waitingForDelay =
                  isCurrent && !checkboxVisible && delayActive;

                return (
                  <li
                    key={instruction}
                    className={`instruction-item${isChecked ? " instruction-item--checked" : ""}${isCurrent ? " instruction-item--current" : ""}${!checkboxVisible ? " instruction-item--reading" : ""}`}
                  >
                    <span className="instruction-item__number">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <label
                      className={`instruction-item__label${canSelect ? "" : " instruction-item__label--disabled"}`}
                    >
                      {checkboxVisible ? (
                        <>
                          <input
                            className="instruction-item__input"
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleInstructionChange(index)}
                            disabled={!canSelect}
                            aria-label={`Acknowledge instruction ${index + 1}`}
                          />
                          <span
                            className="instruction-item__checkbox"
                            aria-hidden="true"
                          >
                            {isChecked ? <CheckIcon /> : null}
                          </span>
                        </>
                      ) : (
                        <span
                          className={`instruction-item__checkbox-placeholder${
                            isCurrent
                              ? " instruction-item__checkbox-placeholder--active"
                              : ""
                          }`}
                          aria-hidden="true"
                        />
                      )}
                      <span className="instruction-item__content">
                        <span className="instruction-item__text">
                          {instruction}
                        </span>
                        {waitingForDelay ? (
                          <span
                            className="instruction-item__status instruction-item__status--active"
                            aria-live="polite"
                          >
                            Checkbox available in {remainingSeconds} second
                            {remainingSeconds === 1 ? "" : "s"}.
                          </span>
                        ) : null}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ol>
          </section>

          <section
            className={`instructions__action-card${allInstructionsChecked ? " instructions__action-card--ready" : ""}`}
          >
            <div className="instructions__progress-copy">
              <strong>
                Instruction acknowledgement: {completedInstructionCount} of{" "}
                {INSTRUCTIONS.length} completed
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
