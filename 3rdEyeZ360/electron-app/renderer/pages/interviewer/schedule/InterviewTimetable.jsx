import React from "react";
import {
  DatePicker,
  SectionCard,
  SectionHeading,
  formatDateDisplay,
} from "../../../components/common/schedule/SchedulePickers";
import {
  buildConflictDetails,
  computeFreeWindowsForDate,
  filterRelevantSchedules,
  formatMinutes12h,
  getNextDays,
  minutesToHHMM,
  timeframeDuration,
  todayStr,
} from "./interviewScheduleUtils";
import "../../../styles/interviewer/InterviewTimetable.css";

const SLOT_DURATION_OPTIONS = [30, 60, 90, 120];

export default function InterviewTimetable({
  theme,
  form,
  existingSchedules,
  currentInterviewerId,
  timetableDate,
  setTimetableDate,
  timetableSlotDuration,
  setTimetableSlotDuration,
  timetableFullDay,
  setTimetableFullDay,
  handleTimetableSlotClick,
  setConflictModal,
}) {
  const lockedMultiDuration =
    form.exam_type === "MULTI_SESSION" && timeframeDuration(form.timeframes?.[0]) > 0
      ? timeframeDuration(form.timeframes[0])
      : null;
  const activeDuration = lockedMultiDuration || timetableSlotDuration;
  const dayStartMin = timetableFullDay ? 0 : 6 * 60;
  const dayEndMin = timetableFullDay ? 24 * 60 : 23 * 60;

  const relevantSchedules = form.candidate_id
    ? filterRelevantSchedules(existingSchedules, currentInterviewerId, form.candidate_id)
    : [];
  const reservedOnDate = [];
  const reservedDatesSet = new Set();

  for (const sched of relevantSchedules) {
    for (const slot of sched?.slots || []) {
      if (slot.date) reservedDatesSet.add(slot.date);
      if (slot.date === timetableDate) {
        reservedOnDate.push({
          sched,
          slot,
          details: buildConflictDetails(sched, slot, currentInterviewerId),
        });
      }
    }
  }
  reservedOnDate.sort((a, b) => a.slot.startMin - b.slot.startMin);

  const nowMinToday =
    timetableDate === todayStr()
      ? Math.ceil((new Date().getHours() * 60 + new Date().getMinutes() + 5) / 15) * 15
      : 0;
  const freeWindows = form.candidate_id
    ? computeFreeWindowsForDate(
        reservedOnDate.map((r) => r.slot),
        dayStartMin,
        dayEndMin,
        nowMinToday,
      )
    : [];

  const clickableSlots = [];
  for (const win of freeWindows) {
    let cursor = Math.ceil(win.startMin / 30) * 30;
    if (cursor + activeDuration > win.endMin && win.endMin - win.startMin >= activeDuration) {
      cursor = win.startMin;
    }
    while (cursor + activeDuration <= win.endMin) {
      clickableSlots.push({ startMin: cursor, endMin: cursor + activeDuration });
      cursor += activeDuration;
    }
  }

  const isSlotSelectedInForm = (sMin, eMin) => {
    const sStr = minutesToHHMM(sMin);
    const eStr = minutesToHHMM(eMin);
    if (form.exam_type === "SINGLE_SESSION") {
      return form.date === timetableDate && form.start_time === sStr && form.end_time === eStr;
    }
    return (form.timeframes || []).some(
      (f) => f.date === timetableDate && f.start_time === sStr && f.end_time === eStr,
    );
  };

  const quickDays = getNextDays(7);

  return (
    <div className="iv-tt__section-wrap">
      <SectionCard
        theme={theme}
        title={
          <SectionHeading
            theme={theme}
            desc={
              form.candidate_id
                ? "Shows your reserved slots and the selected candidate's busy slots. Click any available time frame to assign it directly."
                : "Choose a temporary candidate above to load available and reserved time slots."
            }
          >
            Availability Timetable
          </SectionHeading>
        }
      >
        {!form.candidate_id ? (
          <div className="iv-tt__empty-candidate">
            <div className="iv-tt__empty-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </div>
            <div className="iv-tt__empty-title">Select a temporary candidate first</div>
            <div className="iv-tt__empty-desc">
              The availability timetable will appear once you choose a candidate, showing your
              schedule alongside that candidate&apos;s existing bookings.
            </div>
          </div>
        ) : (
          <div className="iv-tt__body">
            <div className="iv-tt__toolbar">
              <div className="iv-tt__group">
                {quickDays.map((day) => {
                  const isActiveDay = timetableDate === day.ymd;
                  const hasBookings = reservedDatesSet.has(day.ymd);
                  return (
                    <button
                      key={day.ymd}
                      type="button"
                      onClick={() => setTimetableDate(day.ymd)}
                      className={`iv-tt__day-btn ${isActiveDay ? "iv-tt__day-btn--active" : ""}`}
                    >
                      <span>{day.weekday}</span>
                      <span className="iv-tt__day-date">{day.shortDate}</span>
                      {hasBookings ? (
                        <span title="Has reserved slots" className="iv-tt__booked-dot" />
                      ) : null}
                    </button>
                  );
                })}
                <div className="iv-tt__date-picker">
                  <DatePicker
                    theme={theme}
                    value={timetableDate}
                    minDate={todayStr()}
                    onChange={(val) => {
                      if (val) setTimetableDate(val);
                    }}
                  />
                </div>
              </div>

              <div className="iv-tt__group">
                <span className="iv-tt__slot-label">Slot length:</span>
                {lockedMultiDuration ? (
                  <span className="iv-tt__locked-dur">{lockedMultiDuration} min (Timeframe 1)</span>
                ) : (
                  SLOT_DURATION_OPTIONS.map((mins) => {
                    const isActiveDur = timetableSlotDuration === mins;
                    return (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setTimetableSlotDuration(mins)}
                        className={`iv-tt__dur-btn ${isActiveDur ? "iv-tt__dur-btn--active" : ""}`}
                      >
                        {mins}m
                      </button>
                    );
                  })
                )}
                <button
                  type="button"
                  onClick={() => setTimetableFullDay((v) => !v)}
                  className="iv-tt__range-btn"
                >
                  {timetableFullDay ? "24h view" : "6 AM - 11 PM"}
                </button>
              </div>
            </div>

            <div className="iv-tt__columns">
              <div className="iv-tt__panel">
                <div className="iv-tt__panel-head">
                  <div className="iv-tt__available-title">
                    Available Timeframes on {formatDateDisplay(timetableDate) || timetableDate}
                  </div>
                  <span className="iv-tt__panel-hint">
                    Click any slot to {form.exam_type === "MULTI_SESSION" ? "add/toggle" : "select"}
                  </span>
                </div>

                {freeWindows.length > 0 ? (
                  <div className="iv-tt__windows">
                    {freeWindows.map((win, idx) => (
                      <span key={`fw-${idx}`} className="iv-tt__window-pill">
                        Open: {formatMinutes12h(win.startMin)} – {formatMinutes12h(win.endMin)}
                      </span>
                    ))}
                  </div>
                ) : null}

                {clickableSlots.length === 0 ? (
                  <div className="iv-tt__none">
                    No {activeDuration}-minute open slots left on this date. Try another date or
                    shorter duration.
                  </div>
                ) : (
                  <div className="iv-tt__slots-grid">
                    {clickableSlots.map((slot) => {
                      const isSelected = isSlotSelectedInForm(slot.startMin, slot.endMin);
                      return (
                        <button
                          key={`${slot.startMin}-${slot.endMin}`}
                          type="button"
                          onClick={() =>
                            handleTimetableSlotClick(timetableDate, slot.startMin, slot.endMin)
                          }
                          className={`iv-tt__slot-btn ${
                            isSelected ? "iv-tt__slot-btn--selected" : ""
                          }`}
                        >
                          <span>
                            {formatMinutes12h(slot.startMin)} – {formatMinutes12h(slot.endMin)}
                          </span>
                          {isSelected ? <span>✓</span> : null}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="iv-tt__panel">
                <div className="iv-tt__reserved-title">
                  Reserved Slots ({reservedOnDate.length})
                </div>
                {reservedOnDate.length === 0 ? (
                  <div className="iv-tt__reserved-empty">
                    No conflicting interviews reserved on this date.
                  </div>
                ) : (
                  <div className="iv-tt__reserved-list">
                    {reservedOnDate.map((entry, idx) => (
                      <button
                        key={`${entry.sched.assignmentId || idx}-${entry.slot.startMin}`}
                        type="button"
                        onClick={() => setConflictModal(entry.details)}
                        className="iv-tt__reserved-item"
                      >
                        <div className="iv-tt__reserved-time">
                          {entry.details.timeRange} ({entry.details.durationMinutes} min)
                        </div>
                        <div className="iv-tt__reserved-name">{entry.details.interviewName}</div>
                        <div className="iv-tt__reserved-meta">
                          <span>Candidate: {entry.details.candidateName}</span>
                          <span
                            className={`iv-tt__reserved-tag ${
                              entry.details.isOwnSchedule
                                ? "iv-tt__reserved-tag--own"
                                : "iv-tt__reserved-tag--busy"
                            }`}
                          >
                            {entry.details.isOwnSchedule ? "Your schedule" : "Candidate busy"}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </SectionCard>
    </div>
  );
}
