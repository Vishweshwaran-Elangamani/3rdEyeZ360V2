import React from "react";
import {
  DatePicker,
  Field,
  Stepper,
  WheelTimePicker,
  formatDisplay,
} from "../../../components/common/schedule/SchedulePickers";
import { nowTimeStr, todayStr } from "../schedule/interviewScheduleUtils";

const INTERVIEW_TYPES = [
  {
    value: "SINGLE_SESSION",
    label: "Single-Session Interview",
    desc: "One interviewer-controlled session.",
  },
  {
    value: "MULTI_SESSION",
    label: "Multi-Session Interview",
    desc: "Multiple interviewer-controlled sessions; each candidate attends once.",
  },
];

export function InterviewScheduleFields({
  theme,
  form,
  errors,
  onSetField,
  onSelectExamType,
  onDateChange,
  onStartTimeChange,
  onEndTimeChange,
  onUpdateTimeframe,
  onAddTimeframe,
  onRemoveTimeframe,
}) {
  return (
    <>
      <Field label="Interview Type *" theme={theme}>
        <div className="iv-create__type-grid">
          {INTERVIEW_TYPES.map((item) => {
            const isSelected = form.exam_type === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => onSelectExamType(item.value)}
                className={`iv-create__type-btn ${
                  isSelected ? "iv-create__type-btn--selected" : ""
                }`}
              >
                {item.label}
                <div className="iv-create__type-desc">{item.desc}</div>
              </button>
            );
          })}
        </div>
      </Field>

      {form.exam_type === "SINGLE_SESSION" ? (
        <div className="iv-create__single-grid">
          <Field label="Date *" error={errors.date} theme={theme}>
            <DatePicker
              theme={theme}
              value={form.date}
              minDate={todayStr()}
              onChange={onDateChange}
            />
          </Field>
          <Field label="Start *" error={errors.start_time} theme={theme}>
            <WheelTimePicker
              theme={theme}
              value={form.start_time}
              onChange={onStartTimeChange}
              minValue={form.date === todayStr() ? nowTimeStr() : undefined}
            />
          </Field>
          <Field label="End *" error={errors.end_time} theme={theme}>
            <WheelTimePicker
              theme={theme}
              value={form.end_time}
              onChange={onEndTimeChange}
              minValue={form.start_time || undefined}
            />
          </Field>
        </div>
      ) : (
        <div className="iv-create__tf-section">
          <div className="iv-create__tf-head">
            <div className="iv-create__tf-title">Available Timeframes *</div>
            <span className="iv-create__tf-count">{form.timeframes.length}/4</span>
          </div>

          <div className="iv-create__tf-list">
            {form.timeframes.map((frame, index) => (
              <div key={`timeframe-${index}`} className="iv-create__tf-row">
                <Field label={`Date ${index + 1}`} theme={theme}>
                  <DatePicker
                    theme={theme}
                    value={frame.date}
                    minDate={todayStr()}
                    onChange={(value) => onUpdateTimeframe(index, "date", value)}
                  />
                </Field>
                <Field label="Start" theme={theme}>
                  <WheelTimePicker
                    theme={theme}
                    value={frame.start_time}
                    onChange={(value) => onUpdateTimeframe(index, "start_time", value)}
                    minValue={frame.date === todayStr() ? nowTimeStr() : undefined}
                  />
                </Field>
                <Field label={index === 0 ? "End" : "End (Auto)"} theme={theme}>
                  {index === 0 ? (
                    <WheelTimePicker
                      theme={theme}
                      value={frame.end_time}
                      onChange={(value) => onUpdateTimeframe(index, "end_time", value)}
                      minValue={frame.start_time || undefined}
                    />
                  ) : (
                    <div
                      title={
                        frame.end_time
                          ? "Calculated from Timeframe 1 duration"
                          : "Set Timeframe 1 duration and choose a start time"
                      }
                      className={`iv-create__auto-end ${
                        frame.end_time ? "iv-create__auto-end--filled" : ""
                      }`}
                    >
                      <span>{frame.end_time ? formatDisplay(frame.end_time) : "Auto-calculated"}</span>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="iv-create__auto-end-icon">
                        <circle cx="12" cy="12" r="10" />
                        <polyline points="12 6 12 12 16 14" />
                      </svg>
                    </div>
                  )}
                </Field>
                <div className="iv-create__tf-actions">
                  {index === form.timeframes.length - 1 && form.timeframes.length < 4 ? (
                    <button
                      type="button"
                      title="Add timeframe"
                      onClick={onAddTimeframe}
                      className="iv-create__tf-add"
                    >
                      +
                    </button>
                  ) : null}
                  {form.timeframes.length > 1 ? (
                    <button
                      type="button"
                      title="Remove timeframe"
                      onClick={() => onRemoveTimeframe(index)}
                      className="iv-create__tf-remove"
                    >
                      ×
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
          {errors.timeframes ? <div className="iv-create__field-error">{errors.timeframes}</div> : null}
        </div>
      )}

      <div className="iv-create__metrics-grid">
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
            className="iv-create__input iv-create__input--readonly"
          />
        </Field>
        <Field
          label="Violation Threshold"
          error={errors.violation_threshold}
          theme={theme}
          hint="Flags interviewer review at this count"
        >
          <Stepper
            theme={theme}
            value={form.violation_threshold}
            min={1}
            max={100}
            onChange={(value) => onSetField("violation_threshold", value)}
          />
        </Field>
      </div>
    </>
  );
}
