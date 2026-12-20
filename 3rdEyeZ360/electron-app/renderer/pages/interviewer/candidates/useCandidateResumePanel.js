import { useCallback, useEffect, useState } from "react";
import { fetchAssignmentResume } from "../../../services/api/interviewerApi";
import { dataUrlToBlob } from "./interviewCandidateUtils";

export function useCandidateResumePanel() {
  const [showDetails, setShowDetails] = useState(false);
  const [rightPanelTab, setRightPanelTab] = useState("details");
  const [alertsSubTab, setAlertsSubTab] = useState("violations");
  const [panelWide, setPanelWide] = useState(false);
  const [resumeLoading, setResumeLoading] = useState(false);
  const [resumeError, setResumeError] = useState("");
  const [resumeData, setResumeData] = useState(null);
  const [resumeBlobUrl, setResumeBlobUrl] = useState("");

  useEffect(
    () => () => {
      if (resumeBlobUrl) URL.revokeObjectURL(resumeBlobUrl);
    },
    [resumeBlobUrl],
  );

  const closeRightPanel = useCallback(() => {
    setShowDetails(false);
    setRightPanelTab("details");
    setResumeError("");
  }, []);

  const openAlertsPanel = useCallback((subTab = "violations") => {
    setShowDetails(true);
    setRightPanelTab("alerts");
    setAlertsSubTab(subTab);
  }, []);

  const openResumePanel = useCallback(
    async (assignmentId) => {
      if (!assignmentId) return;
      setShowDetails(true);
      setRightPanelTab("resume");
      if (resumeData && resumeData.assignment_id === assignmentId && resumeBlobUrl) {
        return;
      }

      setResumeLoading(true);
      setResumeError("");
      setResumeData(null);
      if (resumeBlobUrl) {
        URL.revokeObjectURL(resumeBlobUrl);
        setResumeBlobUrl("");
      }

      try {
        const doc = (await fetchAssignmentResume(assignmentId)) || {};
        setResumeData(doc);
        if (doc.data_url && typeof doc.data_url === "string") {
          const blob = dataUrlToBlob(doc.data_url);
          setResumeBlobUrl(URL.createObjectURL(blob));
        }
      } catch (resumeErr) {
        setResumeError(
          resumeErr.response?.data?.detail ||
            resumeErr.message ||
            "No resume is available for this candidate.",
        );
      } finally {
        setResumeLoading(false);
      }
    },
    [resumeBlobUrl, resumeData],
  );

  const downloadResume = useCallback(() => {
    if (!resumeData) return;
    const href = resumeBlobUrl || resumeData.data_url;
    if (!href) return;
    const link = document.createElement("a");
    link.href = href;
    link.download = resumeData.filename || "candidate-resume.pdf";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }, [resumeData, resumeBlobUrl]);

  return {
    showDetails,
    setShowDetails,
    rightPanelTab,
    setRightPanelTab,
    alertsSubTab,
    setAlertsSubTab,
    panelWide,
    setPanelWide,
    resumeLoading,
    resumeError,
    resumeData,
    resumeBlobUrl,
    closeRightPanel,
    openAlertsPanel,
    openResumePanel,
    downloadResume,
  };
}
