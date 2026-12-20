import { useEffect, useRef, useState } from "react";
import {
  createExamStyleInterview,
  fetchEligibleInterviewCandidates,
} from "../../../services/api/interviewerApi";
import {
  calculateDuration,
  defaultForm,
  findGlobalConflictInSchedules,
  timeframeDuration,
  todayStr,
} from "../schedule/interviewScheduleUtils";
import { normalizeWebsiteUrl, validateCreateInterviewForm } from "./createInterviewUtils";
import { useCreateInterviewSchedule } from "./useCreateInterviewSchedule";

export function useCreateInterview({ user, accessToken, onCreated }) {
  const currentInterviewerId = String(user?.user_id || user?.userid || "").trim();

  const [form, setForm] = useState(defaultForm);
  const [existingSchedules, setExistingSchedules] = useState([]);
  const [existingInterviews, setExistingInterviews] = useState([]);
  const [selectedExistingInterview, setSelectedExistingInterview] = useState(null);
  const [conflictModal, setConflictModal] = useState(null);
  const [timetableDate, setTimetableDate] = useState(() => todayStr());
  const [timetableSlotDuration, setTimetableSlotDuration] = useState(60);
  const [timetableFullDay, setTimetableFullDay] = useState(false);
  const [candidateGroups, setCandidateGroups] = useState([]);
  const [candidatesLoading, setCandidatesLoading] = useState(Boolean(accessToken));
  const [websiteInput, setWebsiteInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [saved, setSaved] = useState(false);
  const [websitePreviews, setWebsitePreviews] = useState({});
  const [previewLoading, setPreviewLoading] = useState({});
  const redirectTimerRef = useRef(null);

  useEffect(() => {
    if (!accessToken) return undefined;
    let cancelled = false;
    fetchEligibleInterviewCandidates()
      .then((data) => {
        if (cancelled) return;
        setCandidateGroups(Array.isArray(data?.groups) ? data.groups : []);
        setExistingSchedules(Array.isArray(data?.existing_schedules) ? data.existing_schedules : []);
        setExistingInterviews(
          Array.isArray(data?.existing_interviews) ? data.existing_interviews : [],
        );
      })
      .catch(() => {
        if (cancelled) return;
        setCandidateGroups([]);
        setExistingSchedules([]);
        setExistingInterviews([]);
      })
      .finally(() => {
        if (!cancelled) setCandidatesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  useEffect(
    () => () => {
      if (redirectTimerRef.current) window.clearTimeout(redirectTimerRef.current);
    },
    [],
  );

  const setField = (key, val) => setForm((prev) => ({ ...prev, [key]: val }));

  const scheduleHandlers = useCreateInterviewSchedule({
    form,
    setForm,
    setField,
    setErrors,
    existingSchedules,
    currentInterviewerId,
    setConflictModal,
    setTimetableDate,
  });

  const capturePreview = async (url) => {
    if (!window.electronAPI?.captureWebsitePreview) {
      setWebsitePreviews((prev) => ({
        ...prev,
        [url]: { error: "Preview is available only in the Electron application." },
      }));
      return;
    }
    setPreviewLoading((prev) => ({ ...prev, [url]: true }));
    try {
      const result = await window.electronAPI.captureWebsitePreview(url);
      if (!result?.success || !result?.dataUrl) {
        throw new Error(result?.error || "Unable to capture website preview");
      }
      setWebsitePreviews((prev) => ({
        ...prev,
        [url]: {
          dataUrl: result.dataUrl,
          title: result.title,
          finalUrl: result.finalUrl,
          error: "",
        },
      }));
    } catch (error) {
      setWebsitePreviews((prev) => ({
        ...prev,
        [url]: { error: error?.message || "Unable to capture website preview" },
      }));
    } finally {
      setPreviewLoading((prev) => ({ ...prev, [url]: false }));
    }
  };

  const addWebsite = () => {
    const url = normalizeWebsiteUrl(websiteInput);
    if (!url) {
      setErrors((prev) => ({ ...prev, websites: "Enter a valid website address" }));
      return;
    }
    if (!form.allowed_websites.includes(url)) {
      setField("allowed_websites", [...form.allowed_websites, url]);
    }
    setErrors((prev) => ({ ...prev, websites: undefined }));
    setWebsiteInput("");
    void capturePreview(url);
  };

  const removeWebsite = (url) => {
    setField(
      "allowed_websites",
      form.allowed_websites.filter((w) => w !== url),
    );
    setWebsitePreviews((prev) => {
      const next = { ...prev };
      delete next[url];
      return next;
    });
    setPreviewLoading((prev) => {
      const next = { ...prev };
      delete next[url];
      return next;
    });
  };

  const selectCandidate = (cand) => {
    setField("candidate_id", cand.id);
    const alreadyInSelectedIv =
      selectedExistingInterview &&
      (selectedExistingInterview.assigned_candidate_ids || []).includes(cand.id);
    if (alreadyInSelectedIv) {
      const prevName = selectedExistingInterview.name;
      setSelectedExistingInterview(null);
      setForm((prev) => ({
        ...prev,
        candidate_id: cand.id,
        name: "",
        description: "",
        interview_mode: "EXTERNAL",
        allowed_websites: [],
        instructions: "",
        violation_threshold: 10,
      }));
      setWebsitePreviews({});
      setPreviewLoading({});
      setErrors((current) => ({
        ...current,
        candidate_id: undefined,
        name: `${cand.name} is already assigned to "${prevName}". Please pick a different interview or create a new one.`,
      }));
    } else {
      setErrors((current) => ({ ...current, candidate_id: undefined, name: undefined }));
    }

    const framesToCheck =
      form.exam_type === "MULTI_SESSION"
        ? form.timeframes || []
        : [{ date: form.date, start_time: form.start_time, end_time: form.end_time }];
    for (const frame of framesToCheck) {
      const conflict = findGlobalConflictInSchedules(
        existingSchedules,
        frame.date,
        frame.start_time,
        frame.end_time,
        currentInterviewerId,
        cand.id,
      );
      if (conflict) {
        setConflictModal(conflict);
        setErrors((current) => ({
          ...current,
          ...(form.exam_type === "MULTI_SESSION"
            ? { timeframes: conflict.message }
            : { start_time: conflict.message }),
        }));
        break;
      }
    }
  };

  const selectExistingInterview = (iv) => {
    if (form.candidate_id && (iv.assigned_candidate_ids || []).includes(form.candidate_id)) {
      setErrors((prev) => ({
        ...prev,
        name: `This candidate is already assigned to "${iv.name}". Choose another interview or create a new one.`,
      }));
      return;
    }
    setSelectedExistingInterview(iv);
    const websites =
      iv.interview_mode === "NATIVE_LIVE"
        ? []
        : Array.isArray(iv.allowed_websites)
          ? [...iv.allowed_websites]
          : [];
    setForm((prev) => ({
      ...prev,
      name: iv.name || "",
      description: iv.description || "",
      interview_mode: iv.interview_mode || "EXTERNAL",
      allowed_websites: websites,
      instructions: iv.instructions || "",
      violation_threshold: Number(iv.violation_threshold) || 10,
    }));
    setErrors((prev) => ({ ...prev, name: undefined, websites: undefined, submit: undefined }));
    if (iv.interview_mode !== "NATIVE_LIVE") {
      websites.forEach((url) => {
        if (!websitePreviews[url] && !previewLoading[url]) void capturePreview(url);
      });
    }
  };

  const clearExistingInterview = () => {
    setSelectedExistingInterview(null);
    setForm((prev) => ({
      ...prev,
      name: "",
      description: "",
      interview_mode: "EXTERNAL",
      allowed_websites: [],
      instructions: "",
      violation_threshold: 10,
    }));
    setWebsitePreviews({});
    setPreviewLoading({});
  };

  const handleSave = async (status = "Published") => {
    const { errors: nextErrors, conflict } = validateCreateInterviewForm({
      form,
      candidateGroups,
      selectedExistingInterview,
      existingSchedules,
      currentInterviewerId,
    });
    setErrors(nextErrors);
    if (conflict) setConflictModal(conflict);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    try {
      const selectedGroup = candidateGroups.find((g) =>
        g.candidates.some((c) => c.id === form.candidate_id),
      );
      const selectedCandidateObj = selectedGroup?.candidates.find(
        (c) => c.id === form.candidate_id,
      );
      const data = await createExamStyleInterview({
        ...form,
        existing_interview_id: selectedExistingInterview?.interview_id || undefined,
        candidate_id: form.candidate_id,
        candidate_ids: [form.candidate_id],
        project_id: selectedCandidateObj?.projectId || selectedGroup?.projectId || null,
        project_name: selectedCandidateObj?.projectName || selectedGroup?.projectName || "",
        duration_minutes:
          form.exam_type === "MULTI_SESSION"
            ? timeframeDuration(form.timeframes[0])
            : calculateDuration(form.start_time, form.end_time),
        stop_mode: "MANUAL",
        session_stop_mode: "MANUAL",
        examiner_id: user.user_id,
        allowed_websites: form.interview_mode === "NATIVE_LIVE" ? [] : form.allowed_websites,
        status,
      });
      setSaved(true);
      redirectTimerRef.current = window.setTimeout(() => onCreated?.(data), 1200);
    } catch (error) {
      const detail = error.response?.data?.detail || "Failed to create interview";
      setErrors({ submit: detail });
      if (
        error.response?.status === 409 &&
        String(detail).toLowerCase().includes("has been assigned")
      ) {
        setConflictModal({ message: detail });
      }
    } finally {
      setLoading(false);
    }
  };

  return {
    currentInterviewerId,
    form,
    setField,
    existingSchedules,
    existingInterviews,
    selectedExistingInterview,
    setSelectedExistingInterview,
    conflictModal,
    setConflictModal,
    timetableDate,
    setTimetableDate,
    timetableSlotDuration,
    setTimetableSlotDuration,
    timetableFullDay,
    setTimetableFullDay,
    candidateGroups,
    candidatesLoading,
    websiteInput,
    setWebsiteInput,
    loading,
    errors,
    saved,
    websitePreviews,
    previewLoading,
    selectCandidate,
    selectExistingInterview,
    clearExistingInterview,
    capturePreview,
    addWebsite,
    removeWebsite,
    handleSave,
    ...scheduleHandlers,
  };
}
