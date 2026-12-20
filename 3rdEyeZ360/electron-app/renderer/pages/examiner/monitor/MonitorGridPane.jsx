import React, { useMemo } from "react";
import { CandidateTile } from "../ui";
import { useExaminerMonitorContext } from "./ExaminerMonitorContext";
import {
  LIVE_CATEGORIES,
  buildAttendanceIdSets,
  classifyCandidateCategory,
} from "./monitorUtils";

export function MonitorGridPane() {
  const {
    theme,
    selectedExam,
    selectedExamId,
    setView,
    candidates,
    selectedCandidate,
    onSelectCandidate,
    candidateCameraStreams,
    candidateCameraStates,
    requestCandidateCamera,
    candidateSearch,
    setCandidateSearch,
    liveCategoryFilter,
    setLiveCategoryFilter,
    attendanceData,
    unreadPrivateMessages,
  } = useExaminerMonitorContext();

  const violationLimit = Math.max(1, Number(selectedExam?.violationthreshold ?? 10) || 10);
  const attendanceSets = useMemo(() => buildAttendanceIdSets(attendanceData), [attendanceData]);

  const { categoryCounts, categoryByCandidateId } = useMemo(() => {
    const counts = { ONLINE: 0, CRITICAL: 0, COMPLETED: 0, DISQUALIFIED: 0, OFFLINE: 0 };
    const map = new Map();
    for (const candidate of candidates) {
      const category = classifyCandidateCategory({
        candidate,
        violationLimit,
        candidateCameraStreams,
        candidateCameraStates,
        attendanceData,
        attendanceSets,
      });
      counts[category] += 1;
      map.set(String(candidate.candidateid), category);
    }
    return { categoryCounts: counts, categoryByCandidateId: map };
  }, [
    candidates,
    violationLimit,
    candidateCameraStreams,
    candidateCameraStates,
    attendanceData,
    attendanceSets,
  ]);

  const query = candidateSearch.trim().toLowerCase();
  const filteredCandidates = useMemo(
    () =>
      candidates.filter((candidate) => {
        if (categoryByCandidateId.get(String(candidate.candidateid)) !== liveCategoryFilter) {
          return false;
        }
        if (!query) return true;
        return [candidate.candidatename, candidate.candidateid, candidate.status]
          .filter(Boolean)
          .map((value) => String(value).toLowerCase())
          .join(" ")
          .includes(query);
      }),
    [candidates, categoryByCandidateId, liveCategoryFilter, query],
  );

  return (
    <div className="ex-monitor__grid-pane">
      <div className="ex-monitor__grid-toolbar">
        <div className="ex-monitor__search-wrap">
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="ex-monitor__search-icon"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            value={candidateSearch}
            onChange={(event) => setCandidateSearch(event.target.value)}
            placeholder="Search candidates by name, ID or status..."
            className="ex-monitor__search-input"
          />
        </div>

        <div className="ex-monitor__category-bar">
          {LIVE_CATEGORIES.map((category) => {
            const isActive = liveCategoryFilter === category.key;
            return (
              <button
                key={category.key}
                type="button"
                onClick={() => setLiveCategoryFilter(category.key)}
                aria-pressed={isActive}
                className={`ex-monitor__cat-pill ex-monitor__cat-pill--${category.modifier} ${
                  isActive ? "ex-monitor__cat-pill--active" : ""
                }`}
              >
                <span className="ex-monitor__cat-dot" />
                {category.label}
                <span className="ex-monitor__cat-count">{categoryCounts[category.key]}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="ex-monitor__tile-grid">
        {candidates.length === 0 ? (
          <div className="ex-monitor__empty-assigned">
            No candidates assigned yet.{" "}
            <button
              type="button"
              onClick={() => setView("assign")}
              className="ex-monitor__assign-link"
            >
              Assign candidates
            </button>
          </div>
        ) : filteredCandidates.length === 0 ? (
          <div className="ex-monitor__empty-filtered">
            {query
              ? `No ${liveCategoryFilter.toLowerCase()} candidates match your search.`
              : `No candidates are currently classified as ${liveCategoryFilter.toLowerCase()}.`}
          </div>
        ) : (
          filteredCandidates.map((candidate) => {
            const category = categoryByCandidateId.get(String(candidate.candidateid)) || "OFFLINE";
            return (
              <CandidateTile
                key={candidate.candidateid}
                c={candidate}
                stream={candidateCameraStreams[String(candidate.candidateid)]}
                connectionState={candidateCameraStates[String(candidate.candidateid)]}
                isActive={candidate.candidateid === selectedCandidate?.candidateid}
                unreadCount={unreadPrivateMessages[String(candidate.candidateid)] || 0}
                onClick={() => {
                  onSelectCandidate(candidate, selectedExamId);
                  if (!["COMPLETED", "DISQUALIFIED"].includes(category)) {
                    requestCandidateCamera(candidate.candidateid, candidate.assessmentid);
                  }
                }}
                theme={theme}
                category={category}
              />
            );
          })
        )}
      </div>
    </div>
  );
}
