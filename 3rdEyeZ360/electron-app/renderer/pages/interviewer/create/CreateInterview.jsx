import React from "react";
import useAuthStore from "../../../store/authStore";
import { useTheme } from "../../../utils/theme";
import {
  AnimatedBackground,
  BackButton,
  Field,
  SectionHeading,
  ThemeToggle,
} from "../../../components/common/schedule/SchedulePickers";
import InterviewTimetable from "../schedule/InterviewTimetable";
import { useCreateInterview } from "./useCreateInterview";
import { CandidateGroupPicker } from "./CandidateGroupPicker";
import { ExistingInterviewPicker } from "./ExistingInterviewPicker";
import { InterviewScheduleFields } from "./InterviewScheduleFields";
import { NativeModeToggleCard } from "./NativeModeToggleCard";
import { InterviewWebsitesColumn } from "./InterviewWebsitesCard";
import { ScheduleConflictModal } from "./ScheduleConflictModal";
import "../../../styles/interviewer/CreateInterview.css";

export default function CreateInterview({ onBack, onCreated }) {
  const { theme, toggleTheme } = useTheme();
  const { user, accessToken } = useAuthStore();
  const state = useCreateInterview({ user, accessToken, onCreated });
  const isNative = state.form.interview_mode === "NATIVE_LIVE";

  if (state.saved) {
    return (
      <div data-theme={theme} className="iv-create__saved">
        <AnimatedBackground theme={theme} />
        <div className="iv-create__saved-body">
          <div className="iv-create__saved-rings">
            <span className="iv-create__saved-ring iv-create__saved-ring--outer" aria-hidden="true" />
            <span className="iv-create__saved-ring iv-create__saved-ring--inner" aria-hidden="true" />
            <div className="iv-create__saved-badge">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
          </div>
          <h2 className="iv-create__saved-title">
            {state.selectedExistingInterview
              ? "Candidate Assigned to Interview"
              : "Interview Created"}
          </h2>
          <p className="iv-create__saved-sub">Redirecting to interview list...</p>
        </div>
      </div>
    );
  }

  return (
    <div data-theme={theme} className="iv-create">
      <AnimatedBackground theme={theme} />

      <header className="iv-create__header">
        <BackButton theme={theme} onClick={onBack} />
        <div className="iv-create__header-sep" />
        <span className="iv-create__header-title">Create New Interview</span>
        <div className="iv-create__header-right">
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
        </div>
      </header>

      <div className="create-exam-page-scroll iv-create__body">
        {state.errors.submit ? (
          <div className="iv-create__submit-error" role="alert">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="iv-create__icon-shrink">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <span>{state.errors.submit}</span>
          </div>
        ) : null}

        <div className="iv-create__grid">
          <section className="iv-create__card iv-create__card--basic">
            <SectionHeading theme={theme}>Basic Information</SectionHeading>
            <div className="iv-create__basic-inner">
              <CandidateGroupPicker
                theme={theme}
                candidateId={state.form.candidate_id}
                candidateGroups={state.candidateGroups}
                candidatesLoading={state.candidatesLoading}
                error={state.errors.candidate_id}
                onSelectCandidate={state.selectCandidate}
              />

              <ExistingInterviewPicker
                theme={theme}
                name={state.form.name}
                candidateId={state.form.candidate_id}
                existingInterviews={state.existingInterviews}
                selectedExistingInterview={state.selectedExistingInterview}
                error={state.errors.name}
                onNameChange={(val) => {
                  state.setField("name", val);
                  if (
                    state.selectedExistingInterview &&
                    val !== state.selectedExistingInterview.name
                  ) {
                    state.setSelectedExistingInterview(null);
                  }
                }}
                onSelectExisting={state.selectExistingInterview}
                onClearExisting={state.clearExistingInterview}
                onCreateNew={() => state.setSelectedExistingInterview(null)}
              />

              <Field label="Description" theme={theme}>
                <textarea
                  value={state.form.description}
                  onChange={(event) => state.setField("description", event.target.value)}
                  rows={3}
                  placeholder="Brief description of this interview..."
                  className="iv-create__input iv-create__textarea"
                />
              </Field>

              <InterviewScheduleFields
                theme={theme}
                form={state.form}
                errors={state.errors}
                onSetField={state.setField}
                onSelectExamType={state.setExamType}
                onDateChange={state.handleDateChange}
                onStartTimeChange={state.setStartTime}
                onEndTimeChange={state.setEndTime}
                onUpdateTimeframe={state.updateTimeframe}
                onAddTimeframe={state.addTimeframe}
                onRemoveTimeframe={state.removeTimeframe}
              />
            </div>
          </section>

          <NativeModeToggleCard
            isNative={isNative}
            onToggle={() => state.setField("interview_mode", isNative ? "EXTERNAL" : "NATIVE_LIVE")}
          />

          <InterviewWebsitesColumn
            theme={theme}
            isNative={isNative}
            websites={state.form.allowed_websites}
            websiteInput={state.websiteInput}
            onWebsiteInputChange={state.setWebsiteInput}
            onAddWebsite={state.addWebsite}
            onRemoveWebsite={state.removeWebsite}
            onCapturePreview={state.capturePreview}
            websitePreviews={state.websitePreviews}
            previewLoading={state.previewLoading}
            websitesError={state.errors.websites}
            instructions={state.form.instructions}
            onInstructionsChange={(val) => state.setField("instructions", val)}
          />

          <InterviewTimetable
            theme={theme}
            form={state.form}
            existingSchedules={state.existingSchedules}
            currentInterviewerId={state.currentInterviewerId}
            timetableDate={state.timetableDate}
            setTimetableDate={state.setTimetableDate}
            timetableSlotDuration={state.timetableSlotDuration}
            setTimetableSlotDuration={state.setTimetableSlotDuration}
            timetableFullDay={state.timetableFullDay}
            setTimetableFullDay={state.setTimetableFullDay}
            handleTimetableSlotClick={state.handleTimetableSlotClick}
            setConflictModal={state.setConflictModal}
          />

          <div className="iv-create__footer">
            <button
              type="button"
              onClick={() => void state.handleSave("Published")}
              disabled={state.loading}
              className="iv-create__publish-btn"
            >
              {state.loading ? (
                <>
                  <span className="iv-create__btn-spinner" aria-hidden="true" />
                  {state.selectedExistingInterview ? "Assigning..." : "Creating..."}
                </>
              ) : state.selectedExistingInterview ? (
                "Assign Candidate to Interview"
              ) : (
                "Publish Interview"
              )}
            </button>
          </div>
        </div>
      </div>

      <ScheduleConflictModal
        conflict={state.conflictModal}
        onClose={() => state.setConflictModal(null)}
      />
    </div>
  );
}
