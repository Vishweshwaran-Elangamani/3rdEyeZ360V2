import React from "react";
import { SectionHeading } from "../../../components/common/schedule/SchedulePickers";
import { getWebsiteHost } from "./createExamValidation";

export function CreateExamWebsitesCard({
  theme,
  websites,
  websiteInput,
  onWebsiteInputChange,
  onAddWebsite,
  onRemoveWebsite,
  onCapturePreview,
  websitePreviews,
  previewLoading,
  error,
}) {
  return (
    <section
      className={`ex-create__card ex-create__card--websites ${
        error ? "ex-create__card--danger" : ""
      }`}
    >
      <SectionHeading
        theme={theme}
        desc="Each added website is captured by Electron Chromium and shown below as a small visual preview."
      >
        Allowed Websites *
      </SectionHeading>

      {error ? <div className="ex-create__websites-error">{error}</div> : null}

      <div className="ex-create__websites-input-row">
        <input
          value={websiteInput}
          onChange={(event) => onWebsiteInputChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              onAddWebsite();
            }
          }}
          placeholder="exam.company.com"
          className="ex-create__input ex-create__websites-input"
        />
        <button type="button" onClick={onAddWebsite} className="ex-create__websites-add-btn">
          Add
        </button>
      </div>

      <div className="ex-create__websites-scroll">
        {websites.length === 0 ? (
          <div className="ex-create__websites-empty">No websites added yet.</div>
        ) : (
          <div className="ex-create__websites-grid">
            {websites.map((url) => {
              const preview = websitePreviews[url];
              const isLoading = Boolean(previewLoading[url]);
              const host = getWebsiteHost(url);

              return (
                <div
                  key={url}
                  className={`ex-create__preview-card ${
                    preview?.error ? "ex-create__preview-card--error" : ""
                  }`}
                >
                  <div className="ex-create__preview-stage">
                    {preview?.dataUrl ? (
                      <img
                        src={preview.dataUrl}
                        alt={`Preview of ${host}`}
                        className="ex-create__preview-img"
                      />
                    ) : (
                      <div
                        className={`ex-create__preview-placeholder ${
                          preview?.error ? "ex-create__preview-placeholder--error" : ""
                        }`}
                      >
                        {isLoading ? (
                          <>
                            <span className="ex-create__preview-spinner" aria-hidden="true" />
                            Capturing preview...
                          </>
                        ) : (
                          <>
                            <svg
                              width="22"
                              height="22"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                            >
                              <rect x="3" y="4" width="18" height="16" rx="2" />
                              <line x1="3" y1="9" x2="21" y2="9" />
                            </svg>
                            {preview?.error || "Preview not captured"}
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="ex-create__preview-footer">
                    <div className="ex-create__preview-meta">
                      <div title={preview?.title || host} className="ex-create__preview-title">
                        {preview?.title || host}
                      </div>
                      <div title={url} className="ex-create__preview-host">
                        {host}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => onCapturePreview(url)}
                      title="Refresh preview"
                      className="ex-create__preview-refresh"
                    >
                      ↻
                    </button>

                    <button
                      type="button"
                      onClick={() => onRemoveWebsite(url)}
                      title="Remove website"
                      className="ex-create__preview-remove"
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
    </section>
  );
}
