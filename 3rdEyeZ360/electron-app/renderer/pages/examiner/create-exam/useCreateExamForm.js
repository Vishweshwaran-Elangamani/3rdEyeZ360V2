import { useEffect, useRef, useState } from "react";
import { createExam, fetchExaminerProjects } from "../../../services/api/examinerApi";
import {
  addMinutesToTime,
  calculateDuration,
  nowTimeStr,
  timeframeDuration,
  todayStr,
} from "../../../components/common/schedule/SchedulePickers";
import {
  DEFAULT_CREATE_EXAM_FORM,
  normalizeWebsiteUrl,
  validateCreateExamForm,
} from "./createExamValidation";

export function useCreateExamForm({ user, accessToken, onCreated }) {
  const [form, setForm] = useState(DEFAULT_CREATE_EXAM_FORM);
  const [projects, setProjects] = useState([]);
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
    fetchExaminerProjects()
      .then((rows) => {
        if (!cancelled) setProjects(rows);
      })
      .catch(() => {
        if (!cancelled) setProjects([]);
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

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleDateChange = (val) => {
    setField("date", val);
    setErrors((prev) => ({
      ...prev,
      date: val && val < todayStr() ? "Cannot be in the past" : undefined,
      start_time:
        val === todayStr() && form.start_time && form.start_time < nowTimeStr()
          ? "Cannot be in the past"
          : undefined,
    }));
  };

  const handleStartTimeChange = (val) => {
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

  const handleEndTimeChange = (val) => {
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

  const handleSelectExamType = (examType) => {
    setForm((previous) => ({
      ...previous,
      exam_type: examType,
      timeframes: previous.timeframes?.length
        ? previous.timeframes
        : [{ date: "", start_time: "", end_time: "" }],
    }));
    setErrors((previous) => ({ ...previous, timeframes: undefined }));
  };

  const handleUpdateTimeframe = (index, key, value) => {
    setForm((previous) => {
      let timeframes = previous.timeframes.map((frame, frameIndex) =>
        frameIndex === index ? { ...frame, [key]: value } : frame,
      );

      if (index === 0) {
        const baseDuration = timeframeDuration(timeframes[0]);
        timeframes = timeframes.map((frame, frameIndex) => {
          if (frameIndex === 0) return frame;
          return {
            ...frame,
            end_time:
              frame.start_time && baseDuration > 0
                ? addMinutesToTime(frame.start_time, baseDuration)
                : "",
          };
        });
      } else if (key === "start_time") {
        const baseDuration = timeframeDuration(timeframes[0]);
        timeframes[index] = {
          ...timeframes[index],
          end_time: baseDuration > 0 ? addMinutesToTime(value, baseDuration) : "",
        };
      }

      return {
        ...previous,
        timeframes,
        duration_minutes: timeframeDuration(timeframes[0]),
      };
    });
    setErrors((previous) => ({ ...previous, timeframes: undefined }));
  };

  const handleAddTimeframe = () => {
    setForm((previous) =>
      previous.timeframes.length >= 4
        ? previous
        : {
            ...previous,
            timeframes: [...previous.timeframes, { date: "", start_time: "", end_time: "" }],
          },
    );
  };

  const handleRemoveTimeframe = (index) => {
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

  const handleAddWebsite = () => {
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

  const handleRemoveWebsite = (url) => {
    setField(
      "allowed_websites",
      form.allowed_websites.filter((item) => item !== url),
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

  const handleSave = async (status = "Published") => {
    const nextErrors = validateCreateExamForm(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    try {
      const created = await createExam({
        ...form,
        duration_minutes:
          form.exam_type === "MULTI_SESSION"
            ? timeframeDuration(form.timeframes[0])
            : calculateDuration(form.start_time, form.end_time),
        examiner_id: user.user_id,
        status,
      });
      setSaved(true);
      redirectTimerRef.current = window.setTimeout(() => onCreated?.(created), 1200);
    } catch (error) {
      setErrors({ submit: error.response?.data?.detail || "Failed to create exam" });
    } finally {
      setLoading(false);
    }
  };

  return {
    form,
    projects,
    websiteInput,
    setWebsiteInput,
    loading,
    errors,
    setErrors,
    saved,
    websitePreviews,
    previewLoading,
    setField,
    handleDateChange,
    handleStartTimeChange,
    handleEndTimeChange,
    handleSelectExamType,
    handleUpdateTimeframe,
    handleAddTimeframe,
    handleRemoveTimeframe,
    capturePreview,
    handleAddWebsite,
    handleRemoveWebsite,
    handleSave,
  };
}
