import React from "react";

const pick = (...values) =>
  values.find((value) => value !== undefined && value !== null && value !== "");

const formatEventTitle = (value) =>
  String(value || "Monitoring event")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());

export function StandaloneAlertsFallback({
  hideInlineAlerts,
  violations,
  images,
  loadingImages,
  busy,
  review,
  rejectModalViolation,
  setRejectModalViolation,
  rejectReason,
  setRejectReason,
  confirmTerminateOpen,
  setConfirmTerminateOpen,
  onConfirmTerminate,
}) {
  return (
    <>
      {!hideInlineAlerts ? (
        <>
          <section className="iv-mon__inline-section">
            <h3 className="iv-mon__inline-title">Violation Evidence Review</h3>
            <p className="iv-mon__inline-sub">
              Review the captured frame before approving or rejecting each violation.
            </p>

            {violations.length === 0 ? (
              <div className="iv-mon__inline-empty">No violations recorded yet.</div>
            ) : (
              <div className="iv-mon__inline-grid">
                {violations.map((v, i) => {
                  const id = v.violationid || v.violation_id || i;
                  const rs = String(pick(v.reviewstatus, v.review_status, "PENDING")).toUpperCase();
                  const src = images[id];
                  return (
                    <article key={id} className="iv-mon__inline-card">
                      <div className="iv-mon__inline-media">
                        {src ? (
                          <img src={src} alt="Violation evidence" className="iv-mon__inline-img" />
                        ) : (
                          <div className="iv-mon__inline-no-img">
                            {loadingImages[id] ? "Loading evidence..." : "No evidence captured"}
                          </div>
                        )}
                      </div>
                      <div className="iv-mon__inline-body">
                        <b className="iv-mon__inline-card-title">
                          {formatEventTitle(
                            pick(v.issue, v.detail, v.detectiontype, v.detection_type),
                          )}
                        </b>
                        <p className="iv-mon__inline-card-msg">
                          {pick(v.message, v.detail, "Violation detected")}
                        </p>
                        <div className="iv-mon__inline-actions">
                          <button
                            type="button"
                            disabled={Boolean(busy) || rs === "ACCEPTED"}
                            onClick={() => review(v, "ACCEPTED")}
                            className="iv-mon__inline-btn iv-mon__inline-btn--approve"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(busy) || rs === "REJECTED"}
                            onClick={() => review(v, "REJECTED")}
                            className="iv-mon__inline-btn iv-mon__inline-btn--reject"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {rejectModalViolation ? (
            <div
              className="iv-mon__modal-backdrop"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget && !busy) setRejectModalViolation(null);
              }}
            >
              <div className="iv-mon__reject-card">
                <h3 className="iv-mon__reject-title">Reject Violation Evidence</h3>
                <textarea
                  rows={3}
                  value={rejectReason}
                  onChange={(event) => setRejectReason(event.target.value)}
                  className="iv-mon__reject-input"
                />
                <div className="iv-mon__reject-actions">
                  <button
                    type="button"
                    onClick={() => setRejectModalViolation(null)}
                    className="iv-mon__modal-cancel"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(busy) || !rejectReason.trim()}
                    onClick={() => review(rejectModalViolation, "REJECTED", rejectReason)}
                    className="iv-mon__modal-danger"
                  >
                    Reject Evidence
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </>
      ) : null}

      {confirmTerminateOpen ? (
        <div
          className="iv-mon__modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busy) setConfirmTerminateOpen(false);
          }}
        >
          <div className="iv-mon__confirm-card">
            <h3 className="iv-mon__confirm-title">Terminate Interview?</h3>
            <p className="iv-mon__confirm-desc">
              This will immediately terminate the candidate&apos;s live interview session.
            </p>
            <div className="iv-mon__confirm-actions">
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={() => setConfirmTerminateOpen(false)}
                className="iv-mon__modal-cancel"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={onConfirmTerminate}
                className="iv-mon__confirm-danger"
              >
                Yes, Terminate
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
