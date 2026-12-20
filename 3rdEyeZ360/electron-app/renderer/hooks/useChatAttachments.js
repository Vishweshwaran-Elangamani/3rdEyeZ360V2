import { useCallback, useState } from "react";
import { downloadChatAttachmentApi, uploadChatAttachmentsApi } from "../utils/chatUtils";

const ALLOWED_ATTACHMENT_RE = /\.(jpe?g|png|webp|pdf|txt|csv|docx|xlsx)$/i;

export function useChatAttachments({
  examId,
  normalizedType,
  candidateId,
  assessmentId,
  accessToken,
  setError,
}) {
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const addFiles = useCallback(
    (incomingFiles) => {
      const accepted = Array.from(incomingFiles || []).filter((file) => {
        if (file.size > 10 * 1024 * 1024) {
          setError(`${file.name} exceeds 10 MB.`);
          return false;
        }
        if (!ALLOWED_ATTACHMENT_RE.test(file.name)) {
          setError(`${file.name} is not a supported attachment type.`);
          return false;
        }
        return true;
      });
      setSelectedFiles((current) => {
        const merged = [...current, ...accepted];
        if (merged.length > 5) setError("A message can contain at most 5 attachments.");
        return merged.slice(0, 5);
      });
    },
    [setError],
  );

  const removeFile = useCallback((index) => {
    setSelectedFiles((current) => current.filter((_, itemIndex) => itemIndex !== index));
  }, []);

  const clearFiles = useCallback(() => {
    setSelectedFiles([]);
    setUploadProgress(0);
  }, []);

  const uploadAttachments = useCallback(
    async (files = selectedFiles) => {
      if (!files.length) return [];
      const formData = new FormData();
      formData.append("exam_id", examId);
      formData.append("conversation_type", normalizedType);
      if (candidateId) formData.append("candidate_id", candidateId);
      if (assessmentId) formData.append("assessment_id", assessmentId);
      files.forEach((file) => formData.append("files", file));

      setUploading(true);
      setUploadProgress(0);
      try {
        return await uploadChatAttachmentsApi(formData, accessToken, setUploadProgress);
      } catch (uploadError) {
        setError(
          uploadError?.response?.data?.detail ||
            uploadError?.message ||
            "Unable to upload attachments.",
        );
        throw uploadError;
      } finally {
        setUploading(false);
      }
    },
    [selectedFiles, examId, normalizedType, candidateId, assessmentId, accessToken, setError],
  );

  const openAttachment = useCallback(
    async (attachment) => {
      try {
        const blob = await downloadChatAttachmentApi(attachment.downloadurl, accessToken);
        const url = window.URL.createObjectURL(blob);
        window.open(url, "_blank", "noopener,noreferrer");
        window.setTimeout(() => window.URL.revokeObjectURL(url), 60000);
      } catch (downloadError) {
        setError(
          downloadError?.response?.data?.detail ||
            downloadError?.message ||
            "Unable to open attachment.",
        );
      }
    },
    [accessToken, setError],
  );

  return {
    selectedFiles,
    uploading,
    uploadProgress,
    addFiles,
    removeFile,
    clearFiles,
    uploadAttachments,
    openAttachment,
  };
}
