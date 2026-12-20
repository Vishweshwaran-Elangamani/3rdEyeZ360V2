import React from "react";
import {
  DatePicker,
  Field,
  Stepper,
  WheelTimePicker,
  formatDisplay,
  nowTimeStr,
  todayStr,
} from "../../../components/common/schedule/SchedulePickers";

const EXAM_TYPES = [
  {
    value: "SINGLE_SESSION",
    label: "Single-Session Exam",
    desc: "One examiner-controlled session.",
  },
  {
    value: "MULTI_SESSION",
    label: "Multi-Session Exam",
    desc: "Multiple examiner-controlled sessions; each candidate attends once.",
  },
];

const STOP_MODES = [
  { value: "MANUAL", label: "Manual", desc: "Examiner ends each running session." },
  { value: "AUTOMATIC", label: "Automatic", desc: "Current session ends when its timer expires." },
  { value: "BOTH", label: "Both", desc: "End manually or automatically at timer expiry." },
];

export function CreateExamScheduleSection({ theme, form, errors, handlers }) {
  return (
    <>
      <Field label="Exam Type *" theme={theme}>
        <div className="ex-create__type-grid">
          {EXAM_TYPES.map((item) => {
            const isSelected = form.exam_type === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => handlers.onSelectExamType(item.value)}
                className={`ex-create__choice-btn ${
                  isSelected ? "ex-create__choice-btn--selected" : ""
                }`}
              >
                {item.label}
                <div className="ex-create__choice-desc">{item.desc}</div>
              </button>
            );
          })}
        </div>
      </Field>

      <Field
        label="Session Stop Mode *"
        theme={theme}
        hint="Permanent Stop Exam always remains an examiner-only action."
      >
        <div className="ex-create__stop-grid">
          {STOP_MODES.map((option) => {
            const isSelected = form.stop_mode === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => handlers.onSetField("stop_mode", option.value)}
                className={`ex-create__stop-btn ${
                  isSelected ? "ex-create__stop-btn--selected" : ""
                }`}
              >
                {option.label}
                <div className="ex-create__stop-desc">{option.desc}</div>
              </button>
            );
          })}
        </div>
      </Field>

      {form.exam_type === "SINGLE_SESSION" ? (
        <div className="ex-create__single-grid">
          <Field label="Date *" error={errors.date} theme={theme}>
            <DatePicker
              theme={theme}
              value={form.date}
              minDate={todayStr()}
              onChange={handlers.onDateChange}
            />
          </Field>
          <Field label="Start *" error={errors.start_time} theme={theme}>
            <WheelTimePicker
              theme={theme}
              value={form.start_time}
              onChange={handlers.onStartTimeChange}
              minValue={form.date === todayStr() ? nowTimeStr() : undefined}
            />
          </Field>
          <Field label="End *" error={errors.end_time} theme={theme}>
            <WheelTimePicker
              theme={theme}
              value={form.end_time}
              onChange={handlers.onEndTimeChange}
              minValue={form.start_time || undefined}
            />
          </Field>
        </div>
      ) : (
        <div className="ex-create__timeframes-section">
          <div className="ex-create__timeframes-head">
            <div className="ex-create__timeframes-title">Available Timeframes *</div>
            <span className="ex-create__timeframes-count">{form.timeframes.length}/4</span>
          </div>

          <div className="ex-create__timeframes-list">
            {form.timeframes.map((frame, index) => (
              <div key={`timeframe-${index}`} className="ex-create__timeframe-row">
                <Field label={`Date ${index + 1}`} theme={theme}>
                  <DatePicker
                    theme={theme}
                    value={frame.date}
                    minDate={todayStr()}
                    onChange={(value) => handlers.onUpdateTimeframe(index, "date", value)}
                  />
                </Field>
                <Field label="Start" theme={theme}>
                  <WheelTimePicker
                    theme={theme}
                    value={frame.start_time}
                    onChange={(value) => handlers.onUpdateTimeframe(index, "start_time", value)}
                    minValue={frame.date === todayStr() ? nowTimeStr() : undefined}
                  />
                </Field>
                <Field label={index === 0 ? "End" : "End (Auto)"} theme={theme}>
                  {index === 0 ? (
                    <WheelTimePicker
                      theme={theme}
                      value={frame.end_time}
                      onChange={(value) => handlers.onUpdateTimeframe(index, "end_time", value)}
                      minValue={frame.start_time || undefined}
                    />
                  ) : (
                    <div
                      title={
                        frame.end_time
                          ? "Calculated from Timeframe 1 duration"
                          : "Set Timeframe 1 duration and choose a start time"
                      }
                      className={`ex-create__auto-end ${
                        frame.end_time ? "ex-create__auto-end--filled" : ""
                      }`}
                    >
                      <span>{frame.end_time ? formatDisplay(frame.end_time) : "Auto-calculated"}</span>
                      <svg
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="ex-create__auto-end-icon"
                      >
                        <circle cx="12" cy="12" r="10" />
                        <polyline points="12 6 12 12 16 14" />
                      </svg>
                    </div>
                  )}
                </Field>
                <div className="ex-create__timeframe-actions">
                  {index === form.timeframes.length - 1 && form.timeframes.length < 4 ? (
                    <button
                      type="button"
                      title="Add timeframe"
                      onClick={handlers.onAddTimeframe}
                      className="ex-create__tf-add-btn"
                    >
                      +
                    </button>
                  ) : null}
                  {form.timeframes.length > 1 ? (
                    <button
                      type="button"
                      title="Remove timeframe"
                      onClick={() => handlers.onRemoveTimeframe(index)}
                      className="ex-create__tf-remove-btn"
                    >
                      ×
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
          {errors.timeframes ? <div className="ex-create__field-error">{errors.timeframes}</div> : null}
        </div>
      )}

      <div className="ex-create__metrics-grid">
        <Field
          label="Duration (min)"
          error={errors.duration_minutes}
          theme={theme}
          hint={
            form.exam_type === "MULTI_SESSION"
              ? "Defined by Timeframe 1 and applied to every session"
              : "Auto from start & end time"
          }
        >
          <input
            type="number"
            value={form.duration_minutes}
            readOnly
            tabIndex={-1}
            className="ex-create__input ex-create__input--readonly"
          />
        </Field>

        <Field
          label="Violation Threshold"
          error={errors.violation_threshold}
          theme={theme}
          hint="Locks at this risk score"
        >
          <Stepper
            theme={theme}
            value={form.violation_threshold}
            min={1}
            max={100}
            onChange={(value) => handlers.onSetField("violation_threshold", value)}
          />
        </Field>
      </div>
    </>
  );
}
