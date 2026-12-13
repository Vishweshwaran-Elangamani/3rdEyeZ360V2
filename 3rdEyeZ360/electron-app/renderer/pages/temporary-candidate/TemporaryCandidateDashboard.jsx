import React, { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import useAuthStore from "../../store/authStore";
import InterviewCandidateRoom from "../../components/interview/InterviewCandidateRoom";

import LocationCapture from "../../components/interview/InterviewLocation";
const API = "http://localhost:3000";
const FACE_VALIDATION_API =
  "http://127.0.0.1:5001/detect/face/reference/validate";

export default function TemporaryCandidateDashboard() {
  const { accessToken } = useAuthStore();
  const headers = { Authorization: `Bearer ${accessToken}` };
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const validationTimerRef = useRef(null);
  const validationBusyRef = useRef(false);
  const stableFramesRef = useRef(0);
  const [rows, setRows] = useState([]);
  const [active, setActive] = useState(null);
  const [activeInterview, setActiveInterview] = useState(null);
  const [session, setSession] = useState("");
  const [setupLocation, setSetupLocation] = useState(null);
  const [bypassLocation, setBypassLocation] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [liveValidation, setLiveValidation] = useState(
    "Move your complete face inside the oval.",
  );
  const [canAccept, setCanAccept] = useState(false);
  const [capturedImage, setCapturedImage] = useState("");
  const [photoStatus, setPhotoStatus] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API}/api/interviews/candidate/mine`, {
        headers,
      });
      setRows(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      setPhotoError(
        error.response?.data?.detail ||
          "Unable to load your interview assignments.",
      );
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    load();
  }, [load]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const openSetup = async (assignment) => {
    setActive(assignment);
    try {
      const refreshed = await axios.get(
        `${API}/api/interviews/candidate/mine`,
        { headers },
      );
      const latest = Array.isArray(refreshed.data)
        ? refreshed.data.find(
            (item) => item.assignment_id === assignment.assignment_id,
          )
        : null;
      if (latest) setActive(latest);
    } catch (error) {
      console.error("Unable to refresh available sessions:", error);
    }
    setSession(assignment.selected_session_id || "");
    setSetupLocation(assignment.setup_location || null);
    setBypassLocation(false);
    setCapturedImage("");
    setPhotoStatus("");
    setPhotoError("");
    setCameraOpen(false);
  };

  const startCamera = async () => {
    setPhotoError("");
    setPhotoStatus("Requesting camera permission...");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
    } catch (error) {
      setPhotoStatus("");
      setPhotoError(
        error.name === "NotAllowedError"
          ? "Camera permission was denied. Allow camera access in Windows and try again."
          : "Unable to access the camera. Check that it is connected and not being used by another app.",
      );
    }
  };

  useEffect(() => {
    if (!cameraOpen || !streamRef.current || !videoRef.current) return;
    const video = videoRef.current;
    video.srcObject = streamRef.current;
    video
      .play()
      .then(() => {
        setCameraReady(true);
        setPhotoStatus("Center your face and look directly at the camera.");
      })
      .catch(() =>
        setPhotoError("Could not start the camera preview. Please retry."),
      );
  }, [cameraOpen]);

  const validateLiveFrame = useCallback(async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (
      validationBusyRef.current ||
      !cameraReady ||
      !video ||
      !canvas ||
      video.readyState < 2 ||
      !video.videoWidth
    )
      return;

    validationBusyRef.current = true;

    try {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const context = canvas.getContext("2d");
      if (!context) throw new Error("Unable to inspect camera frame.");

      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const frame = canvas.toDataURL("image/jpeg", 0.78);

      const response = await fetch(FACE_VALIDATION_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ frame }),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          result?.candidate_action ||
            result?.message ||
            "Face validation service unavailable.",
        );
      }

      const accepted =
        result?.accepted === true &&
        String(result?.detail || "").toLowerCase() === "reference_face_ok";

      if (!accepted) {
        stableFramesRef.current = 0;
        setCanAccept(false);
        setLiveValidation(
          result?.candidate_action ||
            result?.message ||
            "Move your complete face inside the oval. Check your lighting.",
        );
      } else {
        stableFramesRef.current += 1;

        if (stableFramesRef.current >= 3) {
          setCanAccept(true);
          setLiveValidation(
            "âœ“ Face position and lighting are good. You can accept your photo.",
          );
        } else {
          setCanAccept(false);
          setLiveValidation(
            `Face detected. Hold still... (${stableFramesRef.current}/3)`,
          );
        }
      }
    } catch (error) {
      stableFramesRef.current = 0;
      setCanAccept(false);
      setLiveValidation(
        error.message || "Unable to validate your face. Please try again.",
      );
    } finally {
      validationBusyRef.current = false;
    }
  }, [cameraReady]);

  useEffect(() => {
    if (!cameraOpen || !cameraReady) return;

    stableFramesRef.current = 0;
    setCanAccept(false);
    setLiveValidation("Move your complete face inside the oval.");

    validateLiveFrame();
    validationTimerRef.current = window.setInterval(validateLiveFrame, 1100);

    return () => {
      if (validationTimerRef.current) {
        clearInterval(validationTimerRef.current);
        validationTimerRef.current = null;
      }
    };
  }, [cameraOpen, cameraReady, validateLiveFrame]);

  const captureAndValidate = async () => {
    if (!canAccept) {
      setPhotoError(
        "Please position your face inside the oval and wait until live validation passes.",
      );
      return;
    }
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2 || !video.videoWidth) {
      setPhotoError(
        "Camera is not ready yet. Wait for the preview and try again.",
      );
      return;
    }

    setSaving(true);
    setPhotoError("");
    setPhotoStatus("Capturing and checking your photo...");
    try {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Could not capture the camera image.");
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = canvas.toDataURL("image/jpeg", 0.92);

      const validationResponse = await fetch(FACE_VALIDATION_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ frame: imageData }),
      });
      const result = await validationResponse.json().catch(() => ({}));
      if (!validationResponse.ok) {
        const detail =
          typeof result.detail === "object" ? result.detail : result;
        throw new Error(
          detail?.candidate_action ||
            detail?.message ||
            (typeof result.detail === "string"
              ? result.detail
              : "Face validation service failed."),
        );
      }
      if (
        result.accepted !== true ||
        String(result.detail || "").toLowerCase() !== "reference_face_ok"
      ) {
        throw new Error(
          result.candidate_action ||
            result.message ||
            "Photo not accepted. Make sure only your face is visible, well lit, and clearly inside the frame.",
        );
      }

      setCapturedImage(imageData);
      setPhotoStatus(
        "Photo accepted. Select an available session, then complete setup.",
      );
      stopCamera();
      setCameraOpen(false);
    } catch (error) {
      setPhotoStatus("");
      setPhotoError(
        error.message || "Photo validation failed. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  const completeSetup = async () => {
    if (!active || !capturedImage || !session || (!setupLocation && !bypassLocation)) return;
    setSaving(true);
    setPhotoError("");
    try {
      // The exact captured frame that passed the Python face validator is submitted.
      await axios.post(
        `${API}/api/interviews/assignments/${active.assignment_id}/profile`,
        {
          image_url: capturedImage,
          valid: true,
          face_count: 1,
          issues: [],
          suggestions: [],
        },
        { headers },
      );
      await axios.post(
        `${API}/api/interviews/assignments/${active.assignment_id}/session`,
        { session_id: session },
        { headers },
      );
      stopCamera();
      setActive(null);
      setCapturedImage("");
      await load();
    } catch (error) {
      setPhotoError(
        error.response?.data?.detail ||
          error.message ||
          "Could not save your profile and session.",
      );
    } finally {
      setSaving(false);
    }
  };

  const closeSetup = () => {
    stopCamera();
    setActive(null);
    setCapturedImage("");
    setCameraOpen(false);
    setPhotoError("");
    setPhotoStatus("");
  };

  if (activeInterview)
    return (
      <InterviewCandidateRoom
        assignment={activeInterview}
        onExit={() => {
          setActiveInterview(null);
          load();
        }}
      />
    );

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <div>
          <div style={styles.eyebrow}>3rdEyeZ360 Â· INTERVIEW MODULE</div>
          <h1 style={styles.title}>My Interviews</h1>
          <p style={styles.sub}>
            Complete your profile photo and choose an available interview
            session.
          </p>
        </div>
        <button
          style={styles.logout}
          onClick={() => {
            useAuthStore.getState().clearAuth();
            window.location.reload();
          }}
        >
          Log out
        </button>
      </header>

      {photoError && !active && <div style={styles.error}>{photoError}</div>}
      {loading ? (
        <div style={styles.empty}>Loading your assignments...</div>
      ) : rows.length ? (
        <div style={styles.grid}>
          {rows.map((assignment) => {
            const done = assignment.profile_setup_status === "COMPLETED";
            return (
              <article key={assignment.assignment_id} style={styles.card}>
                <div style={styles.cardTop}>
                  {assignment.profile_picture_url ? (
                    <img
                      src={assignment.profile_picture_url}
                      alt="Profile"
                      style={styles.avatar}
                    />
                  ) : (
                    <div style={styles.avatarFallback}>
                      {(assignment.candidate?.name || "C")
                        .slice(0, 1)
                        .toUpperCase()}
                    </div>
                  )}
                  <span
                    style={{
                      ...styles.badge,
                      color: done ? "#5ee0b0" : "#ffd27a",
                    }}
                  >
                    {done ? "SETUP COMPLETE" : "ACTION REQUIRED"}
                  </span>
                </div>
                <h2 style={styles.cardTitle}>
                  {assignment.interview?.name || "Interview"}
                </h2>
                <p style={styles.muted}>
                  Profile: {done ? "Completed" : "Photo and session pending"}
                </p>
                {done ? (
                  <>
                    <div style={styles.scheduled}>
                      Scheduled:{" "}
                      {assignment.scheduled_start_at
                        ? new Date(
                            assignment.scheduled_start_at,
                          ).toLocaleString()
                        : "Session selected"}
                    </div>
                    <button
                      style={{ ...styles.primary, marginTop: 14 }}
                      disabled={assignment.interview_status === "COMPLETED"}
                      onClick={() => setActiveInterview(assignment)}
                    >
                      Enter Interview
                    </button>
                  </>
                ) : (
                  <button
                    style={styles.primary}
                    onClick={() => openSetup(assignment)}
                  >
                    Complete profile setup
                  </button>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <div style={styles.empty}>
          No interview assignments are available yet.
        </div>
      )}

      {active && (
        <div style={styles.overlay}>
          <section style={styles.modal}>
            <div style={styles.modalHead}>
              <div>
                <div style={styles.eyebrow}>PROFILE SETUP</div>
                <h2 style={styles.modalTitle}>Capture your profile photo</h2>
              </div>
              <button style={styles.close} onClick={closeSetup}>
                Ã—
              </button>
            </div>
            <p style={styles.muted}>
              Use your camera. The existing Python face-reference validator
              checks the captured image before it can be accepted. Only one
              clearly visible face is allowed.
            </p>

            {!capturedImage ? (
              <div style={styles.cameraBox}>
                {cameraOpen ? (
                  <>
                    <video
                      ref={videoRef}
                      autoPlay
                      muted
                      playsInline
                      style={styles.video}
                    />
                    <div style={styles.faceGuide}>
                      <div style={styles.faceOval}></div>
                      <div style={styles.guideText}>
                        Fit your complete face inside the oval
                      </div>
                    </div>
                  </>
                ) : (
                  <div style={styles.cameraPlaceholder}>
                    <div style={styles.cameraIcon}>â—Ž</div>
                    <b>Camera photo required</b>
                    <span>Allow camera access when prompted.</span>
                  </div>
                )}
                <canvas ref={canvasRef} style={{ display: "none" }} />
              </div>
            ) : (
              <div style={styles.previewBox}>
                <img
                  src={capturedImage}
                  alt="Validated profile preview"
                  style={styles.preview}
                />
                <div style={styles.accepted}>
                  âœ“ Photo passed face validation
                </div>
              </div>
            )}

            {cameraOpen && (
              <div
                style={{
                  ...styles.status,
                  color: canAccept ? "#5ee0b0" : "#ffd27a",
                }}
              >
                {liveValidation}
              </div>
            )}
            {photoStatus && <div style={styles.status}>{photoStatus}</div>}
            {photoError && <div style={styles.error}>{photoError}</div>}

            {!capturedImage ? (
              <div style={styles.actions}>
                {!cameraOpen ? (
                  <button style={styles.primary} onClick={startCamera}>
                    Open camera
                  </button>
                ) : (
                  <button
                    style={styles.primary}
                    disabled={!cameraReady || !canAccept || saving}
                    onClick={captureAndValidate}
                  >
                    {saving ? "Checking photo..." : "Capture and validate"}
                  </button>
                )}
                {cameraOpen && (
                  <button
                    style={styles.secondary}
                    onClick={() => {
                      stopCamera();
                      setCameraOpen(false);
                      setPhotoStatus("");
                    }}
                  >
                    Turn camera off
                  </button>
                )}
              </div>
            ) : (
              <div style={styles.actions}>
                <button
                  style={styles.secondary}
                  onClick={() => {
                    setCapturedImage("");
                    setPhotoStatus("");
                    startCamera();
                  }}
                >
                  Retake photo
                </button>
              </div>
            )}

            <label style={styles.label}>
              Choose an available interview session
            </label>
            <select
              style={styles.select}
              value={session}
              onChange={(event) => setSession(event.target.value)}
            >
              <option value="">Select a session</option>
              {(active.sessions || []).map((item) => (
                <option key={item.session_id} value={item.session_id}>
                  {new Date(item.start_at).toLocaleString()} (Available)
                </option>
              ))}
            </select>
            {!(active.sessions || []).length && (
              <p style={styles.error}>
                No available sessions found for this interview. Please ask the
                interviewer to check the scheduled sessions.
              </p>
            )}
            <div style={styles.bypassBox}>
              <label style={styles.bypassLabel}>
                <input
                  type="checkbox"
                  checked={bypassLocation}
                  onChange={(event) => {
                    const checked = event.target.checked;
                    setBypassLocation(checked);
                    if (checked) setPhotoError("");
                  }}
                  style={styles.bypassCheckbox}
                />
                <span>
                  <b>Bypass location verification</b> (Dev mode)
                </span>
              </label>
              <div style={styles.bypassHint}>
                {bypassLocation
                  ? "Location check bypassed for local testing. You can save without capturing location."
                  : "Toggle on to skip location capture while testing in development."}
              </div>
            </div>
            <div style={styles.actions}>
              {!bypassLocation && (
                <LocationCapture
                  assignmentId={active.assignment_id}
                  token={accessToken}
                  stage="setup"
                  onSaved={setSetupLocation}
                />
              )}
              <button style={styles.secondary} onClick={closeSetup}>
                Cancel
              </button>
              <button
                style={styles.primary}
                disabled={
                  !capturedImage || !session || (!setupLocation && !bypassLocation) || saving
                }
                onClick={completeSetup}
              >
                {saving ? "Saving..." : "Save photo and session"}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    boxSizing: "border-box",
    padding: "clamp(18px,4vw,42px)",
    background: "#081121",
    color: "#eef4ff",
    fontFamily: "Inter,Segoe UI,sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 18,
    marginBottom: 30,
    flexWrap: "wrap",
  },
  eyebrow: {
    color: "#7ea8ff",
    fontSize: 11,
    letterSpacing: 2,
    fontWeight: 800,
    marginBottom: 8,
  },
  title: { margin: 0, fontSize: "clamp(26px,4vw,36px)" },
  sub: { color: "#9eacc7", margin: "8px 0 0" },
  logout: {
    padding: "10px 16px",
    borderRadius: 10,
    border: "1px solid #344665",
    background: "#14223b",
    color: "white",
    cursor: "pointer",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,290px),1fr))",
    gap: 18,
  },
  card: {
    minWidth: 0,
    padding: 22,
    borderRadius: 17,
    border: "1px solid #263a5c",
    background: "#111f37",
  },
  cardTop: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  avatar: {
    width: 66,
    height: 66,
    borderRadius: "50%",
    objectFit: "cover",
    border: "2px solid #6095ff",
  },
  avatarFallback: {
    width: 66,
    height: 66,
    borderRadius: "50%",
    display: "grid",
    placeItems: "center",
    background: "#263b60",
    fontSize: 25,
    fontWeight: 800,
  },
  badge: { fontSize: 10, letterSpacing: 1, fontWeight: 800 },
  cardTitle: { fontSize: 20, margin: "18px 0 6px" },
  muted: { color: "#9eacc7", lineHeight: 1.55, fontSize: 14 },
  scheduled: { marginTop: 18, color: "#c6d4ed", fontSize: 13 },
  primary: {
    padding: "12px 17px",
    border: 0,
    borderRadius: 10,
    background: "linear-gradient(100deg,#3978ed,#8657ed)",
    color: "white",
    fontWeight: 800,
    cursor: "pointer",
  },
  secondary: {
    padding: "11px 16px",
    border: "1px solid #405577",
    borderRadius: 10,
    background: "#172944",
    color: "white",
    fontWeight: 700,
    cursor: "pointer",
  },
  empty: {
    padding: 34,
    border: "1px dashed #405577",
    borderRadius: 15,
    textAlign: "center",
    color: "#9eacc7",
  },
  overlay: {
    position: "fixed",
    inset: 0,
    zIndex: 1000,
    overflowY: "auto",
    display: "grid",
    placeItems: "center",
    padding: 16,
    background: "#020817dc",
  },
  modal: {
    width: "min(100%,620px)",
    maxHeight: "calc(100vh - 32px)",
    overflowY: "auto",
    boxSizing: "border-box",
    padding: "clamp(18px,4vw,28px)",
    border: "1px solid #31496d",
    borderRadius: 19,
    background: "#101e36",
    boxShadow: "0 24px 80px #0009",
  },
  modalHead: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "start",
    gap: 12,
  },
  modalTitle: { margin: 0, fontSize: 23 },
  close: {
    width: 36,
    height: 36,
    borderRadius: 9,
    border: "1px solid #405577",
    background: "#172944",
    color: "white",
    fontSize: 24,
    cursor: "pointer",
  },
  cameraBox: {
    position: "relative",
    marginTop: 18,
    width: "100%",
    aspectRatio: "16 / 9",
    overflow: "hidden",
    borderRadius: 14,
    border: "1px solid #405577",
    background: "#050b16",
    display: "grid",
    placeItems: "center",
  },
  video: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    transform: "scaleX(-1)",
  },
  faceGuide: {
    position: "absolute",
    inset: 0,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    pointerEvents: "none",
  },
  faceOval: {
    width: "min(43%,190px)",
    height: "72%",
    border: "3px solid #65e6b8",
    borderRadius: "50%",
    boxShadow: "0 0 0 999px #0005, inset 0 0 18px #0005",
  },
  guideText: {
    marginTop: 10,
    padding: "6px 12px",
    borderRadius: 20,
    background: "#071326d9",
    color: "white",
    fontSize: 12,
    fontWeight: 700,
  },
  cameraPlaceholder: {
    display: "grid",
    placeItems: "center",
    gap: 8,
    color: "#aab8d0",
    textAlign: "center",
  },
  cameraIcon: { fontSize: 40, color: "#7ea8ff" },
  previewBox: {
    marginTop: 18,
    display: "grid",
    justifyItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 14,
    background: "#0a172b",
  },
  preview: {
    width: "min(100%,360px)",
    maxHeight: 230,
    objectFit: "contain",
    borderRadius: 12,
  },
  accepted: { color: "#5ee0b0", fontWeight: 800, fontSize: 13 },
  status: {
    marginTop: 12,
    padding: 11,
    borderRadius: 9,
    background: "#152d4c",
    color: "#b8d5ff",
    fontSize: 13,
  },
  error: {
    marginTop: 12,
    padding: 11,
    borderRadius: 9,
    background: "#401d2a",
    color: "#ffb6c2",
    border: "1px solid #8e3d53",
    fontSize: 13,
  },
  actions: { display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14 },
  label: {
    display: "block",
    marginTop: 20,
    marginBottom: 8,
    fontSize: 13,
    fontWeight: 800,
    color: "#cbd8ef",
  },
  select: {
    width: "100%",
    padding: 12,
    borderRadius: 10,
    border: "1px solid #405577",
    background: "#0b172a",
    color: "white",
  },
  bypassBox: {
    marginTop: 16,
    padding: "12px 14px",
    borderRadius: 12,
    border: "1px solid #35507a",
    background: "#0d1b32",
    display: "grid",
    gap: 5,
  },
  bypassLabel: {
    display: "flex",
    alignItems: "center",
    gap: 9,
    fontSize: 13.5,
    color: "#eef4ff",
    cursor: "pointer",
  },
  bypassCheckbox: {
    width: 16,
    height: 16,
    accentColor: "#6095ff",
    cursor: "pointer",
  },
  bypassHint: {
    fontSize: 12,
    color: "#9eacc7",
    paddingLeft: 25,
    lineHeight: 1.45,
  },
};
