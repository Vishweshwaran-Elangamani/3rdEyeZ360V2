import React from "react";
import { ALL_PROJECTS_ID } from "../utils/candidateUtils";
import { AssessmentCard, SearchAndFilter } from "../ui";

export function CandidateAssessmentsSection({
  isVisible,
  theme,
  projectFilter,
  availableProjects,
  searchQuery,
  filter,
  bucketCounts,
  filteredAssessments,
  pendingRequestsByAssessment,
  error,
  onSelectProject,
  onSearchChange,
  onFilterChange,
  onClearFilters,
  onEnterExam,
  onOpenRequestModal,
}) {
  const hasActiveFilter = Boolean(searchQuery) || filter !== "all";

  return (
    <div className={isVisible ? "" : "cd-dash__section--hidden"}>
      <div className="cd-dash__project-pills">
        <button
          type="button"
          onClick={() => onSelectProject(ALL_PROJECTS_ID)}
          className={`cd-dash__project-pill ${
            projectFilter === ALL_PROJECTS_ID ? "cd-dash__project-pill--active" : ""
          }`}
        >
          Common Assessments
        </button>
        {availableProjects.map((project) => {
          const isActive = projectFilter === project.project_id;
          return (
            <button
              key={project.project_id}
              type="button"
              onClick={() => onSelectProject(project.project_id)}
              className={`cd-dash__project-pill cd-dash__project-pill--named ${
                isActive ? "cd-dash__project-pill--active" : ""
              }`}
            >
              {project.project_name}
            </button>
          );
        })}
      </div>

      <div className="cd-dash__assessments-head">
        <div>
          <h3 className="cd-dash__assessments-title">Your Assessments</h3>
          <p className="cd-dash__assessments-sub">
            Live updates are pushed instantly. Press refresh only if you need to recover after a
            connection issue.
          </p>
        </div>
      </div>

      <div className="cd-dash__filter-wrap">
        <SearchAndFilter
          query={searchQuery}
          onQuery={onSearchChange}
          filter={filter}
          onFilter={onFilterChange}
          counts={bucketCounts}
        />
      </div>

      {error ? (
        <div className="cd-dash__error" role="alert">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="cd-dash__error-icon">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span>{error}</span>
        </div>
      ) : filteredAssessments.length === 0 ? (
        <div className="cd-dash__empty">
          <div className="cd-dash__empty-icon">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              {hasActiveFilter ? (
                <>
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </>
              ) : (
                <>
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </>
              )}
            </svg>
          </div>
          <div className="cd-dash__empty-title">
            {hasActiveFilter
              ? "No matches found"
              : projectFilter === ALL_PROJECTS_ID
                ? "No common assessments yet"
                : "No assessments yet"}
          </div>
          <div>
            {hasActiveFilter
              ? "Try adjusting your search or filter."
              : projectFilter === ALL_PROJECTS_ID
                ? "Common assessments assigned to you will appear here."
                : "You will see your upcoming assessments here once they are assigned."}
          </div>
          {hasActiveFilter ? (
            <button type="button" onClick={onClearFilters} className="cd-dash__clear-filters">
              Clear filters
            </button>
          ) : null}
        </div>
      ) : (
        <div className="cd-dash__card-grid">
          {filteredAssessments.map((exam, index) => (
            <AssessmentCard
              key={exam.assessmentid ?? exam.examid}
              exam={exam}
              index={index}
              pendingRequest={pendingRequestsByAssessment[exam.assessmentid] ?? null}
              theme={theme}
              onEnter={onEnterExam}
              onRequest={onOpenRequestModal}
            />
          ))}
        </div>
      )}
    </div>
  );
}
