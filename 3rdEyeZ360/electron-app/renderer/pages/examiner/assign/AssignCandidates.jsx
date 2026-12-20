import React from "react";
import useAuthStore from "../../../store/authStore";
import useSocket from "../../../hooks/useSocket";
import { useTheme } from "../../../utils/theme";
import { LogoutButton, ThemeToggle } from "../ui";
import { MAX_CANDIDATES_PER_EXAM, useAssignCandidates } from "./useAssignCandidates";
import { AssignToolbar } from "./AssignToolbar";
import { AssignCandidateRow } from "./AssignCandidateRow";
import { AssignPaginationBar } from "./AssignPaginationBar";
import { AssignModals } from "./AssignModals";
import "../../../styles/examiner/AssignCandidates.css";

export default function AssignCandidates({ exam, onBack }) {
  const { theme, toggleTheme } = useTheme();
  const { accessToken } = useAuthStore();
  const socket = useSocket(accessToken);
  const state = useAssignCandidates({ exam, socket });
  const isBusy = state.bulkAssigning || state.bulkRemoving || Boolean(state.savingCandidateId);
  const examName = exam?.name || "this exam";

  return (
    <div data-theme={theme} className="ex-assign">
      <div className="ex-assign__blob ex-assign__blob--primary" aria-hidden="true" />
      <div className="ex-assign__blob ex-assign__blob--secondary" aria-hidden="true" />

      <header className="ex-assign__header">
        <button type="button" onClick={onBack} className="ex-assign__back-btn">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="ex-assign__back-icon"
          >
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
          Back
        </button>

        <div className="ex-assign__header-sep" />

        <div className="ex-assign__title-wrap">
          <span className="ex-assign__title">Assign Candidates</span>
          <span className="ex-assign__subtitle">
            {exam?.name || "Exam"} · {state.projectName}
          </span>
        </div>

        <div className="ex-assign__header-right">
          <div className="ex-assign__count-pill">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            {state.assignedCount} / {MAX_CANDIDATES_PER_EXAM} assigned
          </div>

          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          <LogoutButton />
        </div>
      </header>

      <div className="ex-assign__scroll">
        <div className="ex-assign__container">
          <AssignToolbar
            search={state.search}
            onSearchChange={(value) => {
              state.setSearch(value);
              state.setCurrentPage(1);
            }}
            nameSortOrder={state.nameSortOrder}
            onSortChange={(order) => {
              state.setNameSortOrder(order);
              state.setCurrentPage(1);
            }}
            selectionMode={state.selectionMode}
            allDynamicVisibleSelected={state.allDynamicVisibleSelected}
            dynamicVisibleCount={state.dynamicVisibleCount}
            availableSlots={state.availableSlots}
            selectedCandidateCount={state.selectedCandidateIds.length}
            selectedRemovalCount={state.selectedRemovalIds.length}
            selectedActionCount={state.selectedActionCount}
            isBusy={isBusy}
            bulkAssigning={state.bulkAssigning}
            onToggleSelectAll={state.toggleSelectAllVisible}
            onOpenBulkConfirm={() => {
              if (state.selectionMode === "REMOVE") {
                state.setShowBulkRemoveConfirm(true);
              } else {
                state.setShowBulkAssignConfirm(true);
              }
            }}
          />

          {state.loading ? (
            <div className="ex-assign__loading">
              <span className="ex-assign__spinner" />
              Loading candidates...
            </div>
          ) : state.error ? (
            <div className="ex-assign__error" role="alert">
              <span>{state.error}</span>
            </div>
          ) : state.sortedCount === 0 ? (
            <div className="ex-assign__empty">
              <div className="ex-assign__empty-title">No candidates found</div>
              <div>Try a different search term.</div>
            </div>
          ) : (
            <>
              <div className="ex-assign__list">
                {state.pageCandidates.map((candidate, index) => {
                  const candidateId = candidate.user_id;
                  const isAssigned = state.assigned.some(
                    (assignedId) => String(assignedId) === String(candidateId),
                  );
                  const isSelected = isAssigned
                    ? state.selectedRemovalIds.some((id) => String(id) === String(candidateId))
                    : state.selectedCandidateIds.some((id) => String(id) === String(candidateId));
                  const isSaving = String(state.savingCandidateId) === String(candidateId);
                  const isSelectionDisabled =
                    isBusy ||
                    (!isAssigned &&
                      !isSelected &&
                      state.selectedCandidateIds.length >= state.availableSlots);

                  return (
                    <AssignCandidateRow
                      key={candidateId}
                      candidate={candidate}
                      index={index}
                      isAssigned={isAssigned}
                      isSelected={isSelected}
                      isSaving={isSaving}
                      isAnySaving={Boolean(state.savingCandidateId)}
                      isSelectionDisabled={isSelectionDisabled}
                      assignmentLimitReached={state.assignmentLimitReached}
                      onToggleSelection={() =>
                        isAssigned
                          ? state.toggleRemovalSelection(candidateId)
                          : state.toggleCandidateSelection(candidateId)
                      }
                      onAction={() => state.handleCandidateAction(candidate)}
                    />
                  );
                })}
              </div>

              <AssignPaginationBar
                shownFrom={state.shownFrom}
                shownTo={state.shownTo}
                totalCount={state.sortedCount}
                currentPage={state.currentPage}
                totalPages={state.totalPages}
                isBusy={state.bulkAssigning || state.bulkRemoving}
                onPageChange={state.setCurrentPage}
              />
            </>
          )}
        </div>
      </div>

      <AssignModals
        examName={examName}
        assignedCount={state.assignedCount}
        availableSlots={state.availableSlots}
        selectedCandidateCount={state.selectedCandidateIds.length}
        selectedRemovalCount={state.selectedRemovalIds.length}
        bulkAssigning={state.bulkAssigning}
        bulkRemoving={state.bulkRemoving}
        savingCandidateId={state.savingCandidateId}
        showBulkAssignConfirm={state.showBulkAssignConfirm}
        onCloseBulkAssign={() => state.setShowBulkAssignConfirm(false)}
        onConfirmBulkAssign={state.assignSelectedCandidates}
        showBulkRemoveConfirm={state.showBulkRemoveConfirm}
        onCloseBulkRemove={() => state.setShowBulkRemoveConfirm(false)}
        onConfirmBulkRemove={state.removeSelectedCandidates}
        candidateToRemove={state.candidateToRemove}
        onCloseSingleRemove={() => state.setCandidateToRemove(null)}
        onConfirmSingleRemove={state.confirmRemoveCandidate}
        modalMessage={state.modalMessage}
        modalType={state.modalType}
        onCloseResultModal={state.closeResultModal}
      />
    </div>
  );
}
