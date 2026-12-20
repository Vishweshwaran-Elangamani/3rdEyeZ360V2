import {
  addMinutesToTime,
  calculateDuration,
  findGlobalConflictInSchedules,
  intervalsOverlap,
  minutesToHHMM,
  nowTimeStr,
  timeframeDuration,
  todayStr,
} from "../schedule/interviewScheduleUtils";

export function useCreateInterviewSchedule({
  form,
  setForm,
  setField,
  setErrors,
  existingSchedules,
  currentInterviewerId,
  setConflictModal,
  setTimetableDate,
}) {
  const handleDateChange = (val) => {
    if (val) setTimetableDate(val);
    const conflict = findGlobalConflictInSchedules(
      existingSchedules,
      val,
      form.start_time,
      form.end_time,
      currentInterviewerId,
      form.candidate_id,
    );
    if (conflict) {
      setConflictModal(conflict);
      setErrors((prev) => ({ ...prev, start_time: conflict.message }));
    }
    setField("date", val);
    setErrors((prev) => ({
      ...prev,
      date: val && val < todayStr() ? "Cannot be in the past" : undefined,
      start_time: conflict
        ? conflict.message
        : val === todayStr() && form.start_time && form.start_time < nowTimeStr()
          ? "Cannot be in the past"
          : undefined,
    }));
  };

  const setStartTime = (val) => {
    const conflict = findGlobalConflictInSchedules(
      existingSchedules,
      form.date,
      val,
      form.end_time,
      currentInterviewerId,
      form.candidate_id,
    );
    if (conflict) {
      setConflictModal(conflict);
      setErrors((prev) => ({ ...prev, start_time: conflict.message }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      start_time: val,
      duration_minutes: calculateDuration(val, prev.end_time),
    }));
    setErrors((prev) => ({
      ...prev,
      start_time:
        form.date === todayStr() && val && val < nowTimeStr() ? "Cannot be in the past" : undefined,
      end_time: form.end_time && val && form.end_time <= val ? "End must be after start" : undefined,
    }));
  };

  const setEndTime = (val) => {
    const conflict = findGlobalConflictInSchedules(
      existingSchedules,
      form.date,
      form.start_time,
      val,
      currentInterviewerId,
      form.candidate_id,
    );
    if (conflict) {
      setConflictModal(conflict);
      setErrors((prev) => ({ ...prev, end_time: conflict.message }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      end_time: val,
      duration_minutes: calculateDuration(prev.start_time, val),
    }));
    setErrors((prev) => ({
      ...prev,
      end_time:
        form.start_time && val && val <= form.start_time ? "End must be after start" : undefined,
    }));
  };

  const setExamType = (examType) => {
    setForm((previous) => ({
      ...previous,
      exam_type: examType,
      timeframes: previous.timeframes?.length
        ? previous.timeframes
        : [{ date: "", start_time: "", end_time: "" }],
    }));
    setErrors((previous) => ({ ...previous, timeframes: undefined }));
  };

  const updateTimeframe = (index, key, value) => {
    let nextTimeframes = form.timeframes.map((frame, frameIndex) =>
      frameIndex === index ? { ...frame, [key]: value } : frame,
    );

    if (index === 0) {
      const baseDuration = timeframeDuration(nextTimeframes[0]);
      nextTimeframes = nextTimeframes.map((frame, frameIndex) =>
        frameIndex === 0
          ? frame
          : {
              ...frame,
              end_time:
                frame.start_time && baseDuration > 0
                  ? addMinutesToTime(frame.start_time, baseDuration)
                  : "",
            },
      );
    } else if (key === "start_time") {
      const baseDuration = timeframeDuration(nextTimeframes[0]);
      nextTimeframes[index] = {
        ...nextTimeframes[index],
        end_time: baseDuration > 0 ? addMinutesToTime(value, baseDuration) : "",
      };
    }

    for (const tf of nextTimeframes) {
      const conflict = findGlobalConflictInSchedules(
        existingSchedules,
        tf.date,
        tf.start_time,
        tf.end_time,
        currentInterviewerId,
        form.candidate_id,
      );
      if (conflict) {
        setConflictModal(conflict);
        setErrors((previous) => ({ ...previous, timeframes: conflict.message }));
        return;
      }
    }

    if (key === "date" && value) setTimetableDate(value);
    setForm((previous) => ({
      ...previous,
      timeframes: nextTimeframes,
      duration_minutes: timeframeDuration(nextTimeframes[0]),
    }));
    setErrors((previous) => ({ ...previous, timeframes: undefined }));
  };

  const addTimeframe = () => {
    setForm((previous) =>
      previous.timeframes.length >= 4
        ? previous
        : {
            ...previous,
            timeframes: [...previous.timeframes, { date: "", start_time: "", end_time: "" }],
          },
    );
  };

  const removeTimeframe = (index) => {
    setForm((previous) => {
      if (previous.timeframes.length <= 1) return previous;
      const timeframes = previous.timeframes.filter((_, frameIndex) => frameIndex !== index);
      return {
        ...previous,
        timeframes,
        duration_minutes: timeframeDuration(timeframes[0]),
      };
    });
  };

  const handleTimetableSlotClick = (dateStr, startMin, endMin) => {
    if (!form.candidate_id) {
      setErrors((prev) => ({
        ...prev,
        candidate_id: "Choose a candidate first before selecting a time slot.",
      }));
      return;
    }
    const startTime = minutesToHHMM(startMin);
    const endTime = minutesToHHMM(endMin);
    const conflict = findGlobalConflictInSchedules(
      existingSchedules,
      dateStr,
      startTime,
      endTime,
      currentInterviewerId,
      form.candidate_id,
    );
    if (conflict) {
      setConflictModal(conflict);
      return;
    }

    if (form.exam_type === "SINGLE_SESSION") {
      setForm((prev) => ({
        ...prev,
        date: dateStr,
        start_time: startTime,
        end_time: endTime,
        duration_minutes: endMin - startMin,
      }));
      setErrors((prev) => ({
        ...prev,
        date: undefined,
        start_time: undefined,
        end_time: undefined,
        duration_minutes: undefined,
      }));
      return;
    }

    const existingIdx = (form.timeframes || []).findIndex(
      (f) => f.date === dateStr && f.start_time === startTime && f.end_time === endTime,
    );
    if (existingIdx >= 0) {
      if (form.timeframes.length === 1) {
        setForm((prev) => ({
          ...prev,
          timeframes: [{ date: "", start_time: "", end_time: "" }],
          duration_minutes: 0,
        }));
      } else {
        removeTimeframe(existingIdx);
      }
      return;
    }

    const candidateFrame = { date: dateStr, start_time: startTime, end_time: endTime };
    for (const existingFrame of form.timeframes || []) {
      if (intervalsOverlap(existingFrame, candidateFrame)) {
        setErrors((prev) => ({
          ...prev,
          timeframes: "This slot overlaps with another timeframe you already selected.",
        }));
        return;
      }
    }

    const emptyIdx = (form.timeframes || []).findIndex(
      (f) => !f.date || !f.start_time || !f.end_time,
    );
    if (emptyIdx >= 0) {
      const next = form.timeframes.map((f, idx) => (idx === emptyIdx ? candidateFrame : f));
      setForm((prev) => ({
        ...prev,
        timeframes: next,
        duration_minutes: timeframeDuration(next[0]),
      }));
      setErrors((prev) => ({ ...prev, timeframes: undefined, duration_minutes: undefined }));
      return;
    }

    if (form.timeframes.length >= 4) {
      setErrors((prev) => ({
        ...prev,
        timeframes: "Maximum of 4 timeframes already selected. Remove one to pick another slot.",
      }));
      return;
    }

    const next = [...form.timeframes, candidateFrame];
    setForm((prev) => ({
      ...prev,
      timeframes: next,
      duration_minutes: timeframeDuration(next[0]),
    }));
    setErrors((prev) => ({ ...prev, timeframes: undefined, duration_minutes: undefined }));
  };

  return {
    handleDateChange,
    setStartTime,
    setEndTime,
    setExamType,
    updateTimeframe,
    addTimeframe,
    removeTimeframe,
    handleTimetableSlotClick,
  };
}
