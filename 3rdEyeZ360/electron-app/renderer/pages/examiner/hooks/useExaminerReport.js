import { useCallback, useState } from "react";
import {
  fetchCumulativeReport,
  fetchViolationEvidence,
  shareCandidateReport,
} from "../../../services/api/examinerApi";
import { normalizeExam } from "../utils/examinerUtils";

export function useExaminerReport({ setSelectedExam, setView, flashActionMsg }) {
  const [reportData, setReportData] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState("");
  const [reportSearch, setReportSearch] = useState("");
  const [reportStatus, setReportStatus] = useState("ALL");
  const [expandedReportCandidates, setExpandedReportCandidates] = useState({});
  const [shareReportCandidate, setShareReportCandidate] = useState(null);
  const [shareReportWorking, setShareReportWorking] = useState(false);

  const [evidenceModalOpen, setEvidenceModalOpen] = useState(false);
  const [evidenceLoading, setEvidenceLoading] = useState(false);
  const [evidenceError, setEvidenceError] = useState("");
  const [selectedEvidence, setSelectedEvidence] = useState(null);

  const closeEvidenceModal = useCallback(() => {
    setEvidenceModalOpen(false);
    setEvidenceLoading(false);
    setEvidenceError("");
    setSelectedEvidence(null);
  }, []);

  const openViolationEvidence = useCallback(async (event) => {
    const violationId = event?.violationid ?? event?.violation_id;
    if (!violationId) return;

    setEvidenceModalOpen(true);
    setEvidenceLoading(true);
    setEvidenceError("");
    setSelectedEvidence({ ...event });

    try {
      const payload = await fetchViolationEvidence(violationId);
      setSelectedEvidence({ ...event, ...payload });
    } catch (error) {
      setEvidenceError(
        error?.response?.data?.detail || error?.message || "Evidence could not be loaded.",
      );
    } finally {
      setEvidenceLoading(false);
    }
  }, []);

  const openReportViolationEvidence = useCallback(
    async (violation, candidateRow) => {
      const violationId = violation?.violationid ?? violation?.violation_id;
      if (!violationId) {
        flashActionMsg(
          "Image proof is unavailable because this report item has no violation ID.",
          4500,
        );
        return;
      }

      setEvidenceModalOpen(true);
      setEvidenceLoading(true);
      setEvidenceError("");
      setSelectedEvidence({
        ...violation,
        detail: violation?.type || violation?.detail || "Monitoring violation",
        candidate_name: candidateRow?.candidatename,
      });

      try {
        const payload = await fetchViolationEvidence(violationId);
        setSelectedEvidence({
          ...violation,
          candidate_name: candidateRow?.candidatename,
          ...payload,
        });
      } catch (error) {
        setEvidenceError(
          error?.response?.data?.detail || error?.message || "Image proof could not be loaded.",
        );
      } finally {
        setEvidenceLoading(false);
      }
    },
    [flashActionMsg],
  );

  const openCumulativeReport = useCallback(
    async (exam) => {
      const normalized = normalizeExam(exam);
      if (!normalized?.examid) return;
      setSelectedExam(normalized);
      setView("report");
      setReportLoading(true);
      setReportError("");
      setReportSearch("");
      setReportStatus("ALL");
      setExpandedReportCandidates({});
      try {
        const data = await fetchCumulativeReport(normalized.examid, normalized);
        setReportData(data);
      } catch (error) {
        setReportData(null);
        setReportError(
          error?.response?.data?.detail ||
            error?.message ||
            "Cumulative report could not be loaded.",
        );
      } finally {
        setReportLoading(false);
      }
    },
    [setSelectedExam, setView],
  );

  const shareIndividualReport = useCallback(async () => {
    if (!shareReportCandidate?.assessmentid || !reportData?.exam?.examid) return;
    setShareReportWorking(true);
    try {
      const data = await shareCandidateReport(
        reportData.exam.examid,
        shareReportCandidate.assessmentid,
      );
      const sharedAt = data?.shared_at || new Date().toISOString();
      const shareId = data?.share_id || null;
      setReportData((current) =>
        current
          ? {
              ...current,
              candidates: (current.candidates || []).map((candidate) =>
                candidate.assessmentid === shareReportCandidate.assessmentid
                  ? {
                      ...candidate,
                      reportshared: true,
                      report_shared: true,
                      reportsharedat: sharedAt,
                      report_shared_at: sharedAt,
                      reportshareid: shareId,
                      report_share_id: shareId,
                    }
                  : candidate,
              ),
            }
          : current,
      );
      flashActionMsg(data?.message || "Report shared securely with the candidate", 4000);
      setShareReportCandidate(null);
    } catch (error) {
      flashActionMsg(error?.response?.data?.detail || error?.message || "Report sharing failed", 5000);
    } finally {
      setShareReportWorking(false);
    }
  }, [shareReportCandidate, reportData, flashActionMsg]);

  return {
    reportData,
    setReportData,
    reportLoading,
    reportError,
    reportSearch,
    setReportSearch,
    reportStatus,
    setReportStatus,
    expandedReportCandidates,
    setExpandedReportCandidates,
    shareReportCandidate,
    setShareReportCandidate,
    shareReportWorking,
    openCumulativeReport,
    shareIndividualReport,
    evidenceModalOpen,
    setEvidenceModalOpen,
    evidenceLoading,
    setEvidenceLoading,
    evidenceError,
    setEvidenceError,
    selectedEvidence,
    setSelectedEvidence,
    closeEvidenceModal,
    openViolationEvidence,
    openReportViolationEvidence,
  };
}
