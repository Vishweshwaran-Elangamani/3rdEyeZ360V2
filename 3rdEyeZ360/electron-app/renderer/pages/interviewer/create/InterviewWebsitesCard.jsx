import React from "react";
import { SectionHeading } from "../../../components/common/schedule/SchedulePickers";
import { getWebsiteHost } from "./createInterviewUtils";

export function InterviewWebsitesColumn({
  theme,
  isNative,
  websites,
  websiteInput,
  onWebsiteInputChange,
  onAddWebsite,
  onRemoveWebsite,
  onCapturePreview,
  websitePreviews,
  previewLoading,
  websitesError,
  instructions,
  onInstructionsChange,
}) {
  return (
    <div className="iv-create__right-col">
      <section
        className={`iv-create__card iv-create__card--websites ${
          websitesError ? "iv-create__card--danger" : ""
        }`}
      >
        <SectionHeading
          theme={theme}
          desc="Each added website is captured by Electron Chromium and shown below as a small visual preview."
        >
          Allowed Websites *
        </SectionHeading>

        {isNative ? (
          <p className="iv-create__native-disabled-note">
            External website entry is disabled for native interviews.
          </p>
        ) : (
          <div className="iv-create__websites-body">
            {websitesError ? <div className="iv-create__websites-error">{websitesError}</div> : null}

            <div className="iv-create__websites-input-row">
              <input
                value={websiteInput}
                onChange={(event) => onWebsiteInputChange(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    onAddWebsite();
                  }
                }}
                placeholder="meet.company.com"
                className="iv-create__input iv-create__websites-input"
              />
              <button type="button" onClick={onAddWebsite} className="iv-create__websites-add">
                Add
              </button>
            </div>

            <div className="iv-create__websites-scroll">
              {websites.length === 0 ? (
                <div className="iv-create__websites-empty">No websites added yet.</div>
              ) : (
                <div className="iv-create__websites-grid">
                  {websites.map((url) => {
                    const preview = websitePreviews[url];
                    const isLoading = Boolean(previewLoading[url]);
                    const host = getWebsiteHost(url);

                    return (
                      <div
                        key={url}
                        className={`iv-create__preview-card ${
                          preview?.error ? "iv-create__preview-card--error" : ""
                        }`}
                      >
                        <div className="iv-create__preview-stage">
                          {preview?.dataUrl ? (
                            <img
                              src={preview.dataUrl}
                              alt={`Preview of ${host}`}
                              className="iv-create__preview-img"
                            />
                          ) : (
                            <div
                              className={`iv-create__preview-placeholder ${
                                preview?.error ? "iv-create__preview-placeholder--error" : ""
                              }`}
                            >
                              {isLoading ? (
                                <>
                                  <span className="iv-create__preview-spinner" aria-hidden="true" />
                                  Capturing preview...
                                </>
                              ) : (
                                <>
                                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                                    <rect x="3" y="4" width="18" height="16" rx="2" />
                                    <line x1="3" y1="9" x2="21" y2="9" />
                                  </svg>
                                  {preview?.error || "Preview not captured"}
                                </>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="iv-create__preview-footer">
                          <div className="iv-create__preview-meta">
                            <div title={preview?.title || host} className="iv-create__preview-title">
                              {preview?.title || host}
                            </div>
                            <div title={url} className="iv-create__preview-host">
                              {host}
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={isLoading}
                            onClick={() => onCapturePreview(url)}
                            title="Refresh preview"
                            className="iv-create__preview-refresh"
                          >
                            ↻
                          </button>

                          <button
                            type="button"
                            onClick={() => onRemoveWebsite(url)}
                            title="Remove website"
                            className="iv-create__preview-remove"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      <section className="iv-create__card iv-create__card--instructions">
        <SectionHeading
          theme={theme}
          desc="Shown to candidates on the Instructions screen before the interview begins."
        >
          Candidate Instructions
        </SectionHeading>
        <textarea
          value={instructions}
          onChange={(event) => onInstructionsChange(event.target.value)}
          placeholder="e.g. This is a 1-hour technical interview. Keep your camera on at all times. Read all instructions carefully..."
          className="iv-create__input iv-create__instructions-input"
        />
      </section>
    </div>
  );
}
