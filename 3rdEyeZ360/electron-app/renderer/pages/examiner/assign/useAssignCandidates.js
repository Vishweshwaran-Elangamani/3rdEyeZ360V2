import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  fetchAssignedCandidateIds,
  fetchEligibleCandidates,
} from "../../../services/api/examinerApi";
import { useAssignMutations } from "./useAssignMutations";

export const MAX_CANDIDATES_PER_EXAM = 25;
export const ALL_PROJECTS_ID = "ALL";
export const CANDIDATES_PER_PAGE = 10;

export function useAssignCandidates({ exam, socket }) {
  const examId = exam?.exam_id || exam?.examid || "";
  const examProjectId = String(exam?.project_id || exam?.projectid || "").trim();
  const isAllProjectsExam =
    examProjectId === ALL_PROJECTS_ID || Boolean(exam?.is_global || exam?.isglobal);
  const projectName = isAllProjectsExam
    ? "ALL PROJECTS"
    : exam?.project_name || exam?.projectname || "UNASSIGNED";

  const assignmentRefreshTimerRef = useRef(null);
  const bulkOperationRef = useRef(false);

  const [allCandidates, setAllCandidates] = useState([]);
  const [assigned, setAssigned] = useState([]);
  const [search, setSearch] = useState("");
  const [nameSortOrder, setNameSortOrder] = useState("ASC");
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(Boolean(examId));
  const [selectedCandidateIds, setSelectedCandidateIds] = useState([]);
  const [selectedRemovalIds, setSelectedRemovalIds] = useState([]);
  const [error, setError] = useState(examId ? "" : "Exam ID is unavailable.");
  const [modalMessage, setModalMessage] = useState("");
  const [modalType, setModalType] = useState("error");

  const assignedCount = assigned.length;
  const assignmentLimitReached = assignedCount >= MAX_CANDIDATES_PER_EXAM;
  const availableSlots = Math.max(0, MAX_CANDIDATES_PER_EXAM - assignedCount);

  const closeResultModal = useCallback(() => {
    setModalMessage("");
    setModalType("error");
  }, []);

  const showResultModal = useCallback((message, type = "error") => {
    setModalType(type);
    setModalMessage(message);
  }, []);

  const applyLoadedPayload = useCallback((normalizedCandidates, uniqueAssignedIds) => {
    setAllCandidates(normalizedCandidates);
    setAssigned(uniqueAssignedIds);
    setSelectedCandidateIds((previous) =>
      previous.filter(
        (candidateId) =>
          !uniqueAssignedIds.some((assignedId) => String(assignedId) === String(candidateId)),
      ),
    );
    setSelectedRemovalIds((previous) =>
      previous.filter((candidateId) =>
        uniqueAssignedIds.some((assignedId) => String(assignedId) === String(candidateId)),
      ),
    );
  }, []);

  const loadData = useCallback(
    async ({ silent = false } = {}) => {
      if (!examId) {
        setError("Exam ID is unavailable.");
        return;
      }
      if (!silent) setLoading(true);
      setError("");
      try {
        const [normalizedCandidates, uniqueAssignedIds] = await Promise.all([
          fetchEligibleCandidates({ examProjectId, isAllProjectsExam }),
          fetchAssignedCandidateIds(examId),
        ]);
        applyLoadedPayload(normalizedCandidates, uniqueAssignedIds);
      } catch (requestError) {
        console.error("Failed to load candidates/assignments", requestError);
        setError(
          requestError?.response?.data?.detail ||
            requestError?.message ||
            "Failed to load candidates.",
        );
        setAllCandidates([]);
        setAssigned([]);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [examId, examProjectId, isAllProjectsExam, applyLoadedPayload],
  );

  const mutations = useAssignMutations({
    examId,
    maxCandidates: MAX_CANDIDATES_PER_EXAM,
    assigned,
    assignmentLimitReached,
    selectedCandidateIds,
    selectedRemovalIds,
    bulkOperationRef,
    setAssigned,
    setSelectedCandidateIds,
    setSelectedRemovalIds,
    setError,
    loadData,
    showResultModal,
  });

  useEffect(() => {
    if (!examId) return undefined;
    let cancelled = false;
    Promise.all([
      fetchEligibleCandidates({ examProjectId, isAllProjectsExam }),
      fetchAssignedCandidateIds(examId),
    ])
      .then(([normalizedCandidates, uniqueAssignedIds]) => {
        if (cancelled) return;
        setError("");
        applyLoadedPayload(normalizedCandidates, uniqueAssignedIds);
      })
      .catch((requestError) => {
        if (cancelled) return;
        console.error("Failed to load candidates/assignments", requestError);
        setError(
          requestError?.response?.data?.detail ||
            requestError?.message ||
            "Failed to load candidates.",
        );
        setAllCandidates([]);
        setAssigned([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [examId, examProjectId, isAllProjectsExam, applyLoadedPayload]);

  useEffect(() => {
    if (!socket || !examId) return undefined;

    const matchesExam = (payload) => {
      const payloadExamId = payload?.examid ?? payload?.exam_id;
      return !payloadExamId || String(payloadExamId) === String(examId);
    };

    const refreshAssignments = (payload) => {
      if (!matchesExam(payload) || bulkOperationRef.current) return;
      if (assignmentRefreshTimerRef.current) {
        window.clearTimeout(assignmentRefreshTimerRef.current);
      }
      assignmentRefreshTimerRef.current = window.setTimeout(() => {
        assignmentRefreshTimerRef.current = null;
        void loadData({ silent: true });
      }, 200);
    };

    const refreshAfterReconnect = () => {
      if (!bulkOperationRef.current) void loadData({ silent: true });
    };

    socket.on("connect", refreshAfterReconnect);
    socket.on("assessment_created", refreshAssignments);
    socket.on("assessment_updated", refreshAssignments);
    socket.on("assessment_removed", refreshAssignments);

    return () => {
      socket.off("connect", refreshAfterReconnect);
      socket.off("assessment_created", refreshAssignments);
      socket.off("assessment_updated", refreshAssignments);
      socket.off("assessment_removed", refreshAssignments);
      if (assignmentRefreshTimerRef.current) {
        window.clearTimeout(assignmentRefreshTimerRef.current);
        assignmentRefreshTimerRef.current = null;
      }
    };
  }, [socket, examId, loadData]);

  const {
    candidateToRemove,
    setCandidateToRemove,
    savingCandidateId,
    bulkAssigning,
    bulkRemoving,
  } = mutations;

  useEffect(() => {
    if (!candidateToRemove && !modalMessage) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== "Escape" || savingCandidateId) return;
      if (candidateToRemove) setCandidateToRemove(null);
      if (modalMessage) closeResultModal();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [candidateToRemove, setCandidateToRemove, modalMessage, savingCandidateId, closeResultModal]);

  const sortedCandidates = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = allCandidates.filter((candidate) => {
      if (!query) return true;
      return (
        String(candidate.name || "").toLowerCase().includes(query) ||
        String(candidate.email || "").toLowerCase().includes(query)
      );
    });
    return [...filtered].sort((left, right) => {
      const leftName = String(left.name || left.email || "");
      const rightName = String(right.name || right.email || "");
      const comparison = leftName.localeCompare(rightName, undefined, {
        sensitivity: "base",
        numeric: true,
      });
      return nameSortOrder === "ASC" ? comparison : -comparison;
    });
  }, [allCandidates, search, nameSortOrder]);

  const totalPages = Math.max(1, Math.ceil(sortedCandidates.length / CANDIDATES_PER_PAGE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const pageStartIndex = (safeCurrentPage - 1) * CANDIDATES_PER_PAGE;
  const pageCandidates = sortedCandidates.slice(
    pageStartIndex,
    pageStartIndex + CANDIDATES_PER_PAGE,
  );
  const shownFrom = sortedCandidates.length === 0 ? 0 : pageStartIndex + 1;
  const shownTo = Math.min(pageStartIndex + CANDIDATES_PER_PAGE, sortedCandidates.length);

  const visibleUnassignedIds = pageCandidates
    .map((candidate) => candidate.user_id)
    .filter((id) => id && !assigned.some((assignedId) => String(assignedId) === String(id)));
  const visibleAssignedIds = pageCandidates
    .map((candidate) => candidate.user_id)
    .filter((id) => id && assigned.some((assignedId) => String(assignedId) === String(id)));

  const selectionMode = selectedRemovalIds.length > 0 ? "REMOVE" : "ASSIGN";
  const selectedActionCount =
    selectionMode === "REMOVE" ? selectedRemovalIds.length : selectedCandidateIds.length;
  const dynamicVisibleIds =
    selectionMode === "REMOVE" ? visibleAssignedIds : visibleUnassignedIds;
  const activeSelectionList =
    selectionMode === "REMOVE" ? selectedRemovalIds : selectedCandidateIds;
  const allDynamicVisibleSelected =
    dynamicVisibleIds.length > 0 &&
    dynamicVisibleIds.every((candidateId) =>
      activeSelectionList.some((id) => String(id) === String(candidateId)),
    );

  const toggleCandidateSelection = (candidateId) => {
    if (!candidateId || bulkAssigning || bulkRemoving || savingCandidateId) return;
    if (assigned.some((id) => String(id) === String(candidateId))) return;
    setSelectedRemovalIds([]);
    setSelectedCandidateIds((previous) => {
      if (previous.some((id) => String(id) === String(candidateId))) {
        return previous.filter((id) => String(id) !== String(candidateId));
      }
      if (previous.length >= availableSlots) {
        showResultModal(
          `Only ${availableSlots} assignment slot(s) remain. A maximum of ${MAX_CANDIDATES_PER_EXAM} candidates can be assigned to an exam.`,
          "error",
        );
        return previous;
      }
      return [...previous, candidateId];
    });
  };

  const toggleRemovalSelection = (candidateId) => {
    if (!candidateId || bulkRemoving || bulkAssigning || savingCandidateId) return;
    if (!assigned.some((id) => String(id) === String(candidateId))) return;
    setSelectedCandidateIds([]);
    setSelectedRemovalIds((previous) =>
      previous.some((id) => String(id) === String(candidateId))
        ? previous.filter((id) => String(id) !== String(candidateId))
        : [...previous, candidateId],
    );
  };

  const toggleSelectAllVisible = () => {
    if (bulkAssigning || bulkRemoving || savingCandidateId || dynamicVisibleIds.length === 0) return;

    if (selectionMode === "REMOVE") {
      setSelectedRemovalIds((previous) =>
        allDynamicVisibleSelected
          ? previous.filter(
              (id) => !dynamicVisibleIds.some((visibleId) => String(visibleId) === String(id)),
            )
          : Array.from(new Set([...previous, ...dynamicVisibleIds])),
      );
      return;
    }

    setSelectedCandidateIds((previous) => {
      const retained = previous.filter(
        (id) => !dynamicVisibleIds.some((visibleId) => String(visibleId) === String(id)),
      );
      if (allDynamicVisibleSelected) return retained;
      const room = Math.max(0, availableSlots - retained.length);
      return [...retained, ...dynamicVisibleIds.slice(0, room)];
    });
  };

  return {
    projectName,
    assigned,
    assignedCount,
    assignmentLimitReached,
    availableSlots,
    search,
    setSearch,
    nameSortOrder,
    setNameSortOrder,
    currentPage: safeCurrentPage,
    setCurrentPage,
    totalPages,
    shownFrom,
    shownTo,
    sortedCount: sortedCandidates.length,
    pageCandidates,
    loading,
    error,
    selectedCandidateIds,
    selectedRemovalIds,
    selectionMode,
    selectedActionCount,
    dynamicVisibleCount: dynamicVisibleIds.length,
    allDynamicVisibleSelected,
    modalMessage,
    modalType,
    closeResultModal,
    toggleCandidateSelection,
    toggleRemovalSelection,
    toggleSelectAllVisible,
    ...mutations,
  };
}
