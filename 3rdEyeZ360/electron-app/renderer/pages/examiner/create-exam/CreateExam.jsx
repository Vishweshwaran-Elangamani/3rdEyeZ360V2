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
import { useCreateExamForm } from "./useCreateExamForm";
import { CreateExamProjectDropdown } from "./CreateExamProjectDropdown";
import { CreateExamScheduleSection } from "./CreateExamScheduleSection";
import { CreateExamWebsitesCard } from "./CreateExamWebsitesCard";
import "../../../styles/examiner/CreateExam.css";

export default function CreateExam({ onBack, onCreated }) {
  const { theme, toggleTheme } = useTheme();
  const { user, accessToken } = useAuthStore();
  const state = useCreateExamForm({ user, accessToken, onCreated });

  if (state.saved) {
    return (
      <div data-theme={theme} className="ex-create__saved">
        <AnimatedBackground theme={theme} />
        <div className="ex-create__saved-body">
          <div className="ex-create__saved-rings">
            <span className="ex-create__saved-ring ex-create__saved-ring--outer" aria-hidden="true" />
            <span className="ex-create__saved-ring ex-create__saved-ring--inner" aria-hidden="true" />
            <div className="ex-create__saved-badge">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
          </div>
          <h2 className="ex-create__saved-title">Exam Created</h2>
          <p className="ex-create__saved-subtitle">Redirecting to exam list...</p>
        </div>
      </div>
    );
  }

  return (
    <div data-theme={theme} className="ex-create">
      <AnimatedBackground theme={theme} />

      <header className="ex-create__header">
        <BackButton theme={theme} onClick={onBack} />
        <div className="ex-create__header-sep" />
        <span className="ex-create__header-title">Create New Exam</span>
        <div className="ex-create__header-right">
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
        </div>
      </header>

      <div className="create-exam-page-scroll ex-create__body">
        {state.errors.submit ? (
          <div className="ex-create__submit-error" role="alert">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="ex-create__submit-error-icon">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <span>{state.errors.submit}</span>
          </div>
        ) : null}

        <div className="ex-create__grid">
          <section className="ex-create__card ex-create__card--basic">
            <SectionHeading theme={theme}>Basic Information</SectionHeading>
            <div className="ex-create__basic-inner">
              <Field
                label="Select Project *"
                error={state.errors.project_id}
                theme={theme}
                hint="Choose All Projects for a global assessment, or select one of your mapped projects."
              >
                <CreateExamProjectDropdown
                  value={state.form.project_id}
                  projects={state.projects}
                  hasError={Boolean(state.errors.project_id)}
                  onSelect={(projectId) => {
                    state.setField("project_id", projectId);
                    state.setErrors((current) => ({ ...current, project_id: undefined }));
                  }}
                />
              </Field>

              <Field label="Exam Name *" error={state.errors.name} theme={theme}>
                <input
                  value={state.form.name}
                  onChange={(event) => state.setField("name", event.target.value)}
                  placeholder="e.g. Java Technical Assessment"
                  className="ex-create__input"
                />
              </Field>

              <Field label="Description" theme={theme}>
                <textarea
                  value={state.form.description}
                  onChange={(event) => state.setField("description", event.target.value)}
                  rows={3}
                  placeholder="Brief description of this exam..."
                  className="ex-create__input ex-create__textarea"
                />
              </Field>

              <CreateExamScheduleSection
                theme={theme}
                form={state.form}
                errors={state.errors}
                handlers={{
                  onSetField: state.setField,
                  onSelectExamType: state.handleSelectExamType,
                  onDateChange: state.handleDateChange,
                  onStartTimeChange: state.handleStartTimeChange,
                  onEndTimeChange: state.handleEndTimeChange,
                  onUpdateTimeframe: state.handleUpdateTimeframe,
                  onAddTimeframe: state.handleAddTimeframe,
                  onRemoveTimeframe: state.handleRemoveTimeframe,
                }}
              />
            </div>
          </section>

          <div className="ex-create__right-col">
            <CreateExamWebsitesCard
              theme={theme}
              websites={state.form.allowed_websites}
              websiteInput={state.websiteInput}
              onWebsiteInputChange={state.setWebsiteInput}
              onAddWebsite={state.handleAddWebsite}
              onRemoveWebsite={state.handleRemoveWebsite}
              onCapturePreview={state.capturePreview}
              websitePreviews={state.websitePreviews}
              previewLoading={state.previewLoading}
              error={state.errors.websites}
            />

            <section className="ex-create__card ex-create__card--instructions">
              <SectionHeading
                theme={theme}
                desc="Shown to candidates on the Instructions screen before the exam begins."
              >
                Candidate Instructions
              </SectionHeading>
              <textarea
                value={state.form.instructions}
                onChange={(event) => state.setField("instructions", event.target.value)}
                placeholder="e.g. This is a 2-hour Java assessment. Keep your camera on at all times. Read all questions carefully..."
                className="ex-create__input ex-create__instructions-input"
              />
            </section>
          </div>

          <div className="ex-create__footer">
            <button
              type="button"
              onClick={() => void state.handleSave("Published")}
              disabled={state.loading}
              className="ex-create__publish-btn"
            >
              {state.loading ? (
                <>
                  <span className="ex-create__btn-spinner" aria-hidden="true" />
                  Creating...
                </>
              ) : (
                "Publish Exam"
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
