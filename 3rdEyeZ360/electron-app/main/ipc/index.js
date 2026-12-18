const { ipcMain, BrowserWindow, powerMonitor, app } = require("electron");
const fs = require("fs");
const path = require("path");
const { setupLockdown, removeLockdown } = require("../lockdown/window");
//FullScreen-LockMode
const { ACTIVE_EXAM_FULLSCREEN_ENABLED } = require("../fullscreen-config");
const {
  createBrowserView,
  destroyBrowserView,
  navigateTo,
  updateBrowserBounds,
  showBrowser,
  hideBrowser,
  focusBrowser,
  restoreBrowser,
  getLastBrowserInputAt,
  getLastInputAt,
} = require("../lockdown/browser-view");
const {
  runDetection,
  startCapture,
  stopCapture,
  getCaptureState,
} = require("../services/webcam");
const axios = require("axios");

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:3000";
const DETECTION_URL = process.env.DETECTION_URL || "http://127.0.0.1:5001";

const TYPING_GRACE_MS = 7000;
const TOAST_DURATION_MS = 4500;

let monitoringToastWindow = null;
let monitoringToastTimer = null;

let candidateCameraPreviewWindow = null;
let candidateCameraPreviewParent = null;
let candidateCameraPreviewParentHandler = null;
function candidateCameraPreviewHtml() {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  *{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;overflow:hidden;background:transparent;font-family:Inter,Segoe UI,sans-serif}.card{width:100%;height:100%;overflow:hidden;border-radius:16px;border:1px solid rgba(160,101,255,.62);background:#090c16}.head{-webkit-app-region:drag;height:36px;display:flex;align-items:center;justify-content:space-between;padding:0 12px;color:#f4f6ff;background:linear-gradient(90deg,rgba(91,140,255,.34),rgba(160,101,255,.28));font-size:12px;font-weight:800;letter-spacing:.055em;cursor:move}.label{display:flex;align-items:center;gap:8px}.dot{width:8px;height:8px;border-radius:50%;background:#31d39a;box-shadow:0 0 10px #31d39a}.preview{position:relative;height:calc(100% - 36px);background:#020307}.preview canvas{width:100%;height:100%;display:block}.empty{position:absolute;inset:0;display:grid;place-items:center;padding:18px;text-align:center;color:#aeb7d0;background:linear-gradient(145deg,#0d1120,#090b13);font-size:12.5px;line-height:1.5}
  </style></head><body><div class="card"><div class="head"><span class="label"><span class="dot"></span>LIVE CAMERA</span><span>DRAG TO MOVE</span></div><div class="preview"><canvas id="frame" width="272" height="168" aria-label="Candidate live camera preview"></canvas><div id="empty" class="empty">Starting your camera preview…</div></div></div><script>
const canvas=document.getElementById("frame"),ctx=canvas.getContext("2d",{alpha:false,desynchronized:true}),empty=document.getElementById("empty");let busy=false,pending=null;
async function draw(frame){if(busy){pending=frame;return;}busy=true;try{const bytes=frame instanceof Uint8Array?frame:new Uint8Array(frame);const bitmap=await createImageBitmap(new Blob([bytes],{type:"image/webp"}));ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();empty.style.display="none";}catch(_){}finally{busy=false;if(pending){const latest=pending;pending=null;draw(latest);}}}
window.cameraPreview?.onFrame(draw);
</script></body></html>`;
}
function clampCandidateCameraPreview(mainWindow) {
  if (!isWindowAlive(mainWindow) || !candidateCameraPreviewWindow || candidateCameraPreviewWindow.isDestroyed()) return;
  const parent=mainWindow.getBounds(), current=candidateCameraPreviewWindow.getBounds();
  const x=Math.min(Math.max(current.x,parent.x+8),parent.x+Math.max(8,parent.width-current.width-8));
  const y=Math.min(Math.max(current.y,parent.y+38),parent.y+Math.max(38,parent.height-current.height-8));
  candidateCameraPreviewWindow.setBounds({x,y,width:current.width,height:current.height},false);
}
function closeCandidateCameraPreview() {
  if (candidateCameraPreviewParent && candidateCameraPreviewParentHandler) for (const eventName of ["resize","maximize","unmaximize","restore"]) { try { candidateCameraPreviewParent.removeListener(eventName,candidateCameraPreviewParentHandler); } catch (_) {} }
  candidateCameraPreviewParent=null;candidateCameraPreviewParentHandler=null;
  if (candidateCameraPreviewWindow && !candidateCameraPreviewWindow.isDestroyed()) candidateCameraPreviewWindow.destroy();
  candidateCameraPreviewWindow=null;
}
function showCandidateCameraPreview(mainWindow,options={}) {
  if (!isWindowAlive(mainWindow)) return false;
  const width=Math.max(240,Math.min(340,Number(options.width)||272));const height=Math.max(180,Math.min(260,Number(options.height)||204));
  if (!candidateCameraPreviewWindow || candidateCameraPreviewWindow.isDestroyed()) {
    const previewPreload = path.join(app.getPath("temp"), "3rdeyez360-camera-preview-preload.js");
    fs.writeFileSync(previewPreload, `const { contextBridge, ipcRenderer } = require("electron"); contextBridge.exposeInMainWorld("cameraPreview", { onFrame: (callback) => ipcRenderer.on("candidate-camera-preview-frame", (_event, frame) => callback(frame)) });`, "utf8");
    const parent=mainWindow.getBounds();candidateCameraPreviewWindow=new BrowserWindow({parent:mainWindow,width,height,x:parent.x+18,y:parent.y+Math.max(50,parent.height-height-18),frame:false,transparent:true,resizable:false,minimizable:false,maximizable:false,closable:false,skipTaskbar:true,alwaysOnTop:true,show:false,hasShadow:false,backgroundColor:"#00000000",webPreferences:{sandbox:false,contextIsolation:true,nodeIntegration:false,preload:previewPreload}});
    candidateCameraPreviewWindow.setAlwaysOnTop(true,"screen-saver",2);candidateCameraPreviewWindow.loadURL("data:text/html;charset=utf-8,"+encodeURIComponent(candidateCameraPreviewHtml()));candidateCameraPreviewWindow.once("ready-to-show",()=>{if(candidateCameraPreviewWindow&&!candidateCameraPreviewWindow.isDestroyed())candidateCameraPreviewWindow.showInactive();});candidateCameraPreviewWindow.once("closed",()=>{candidateCameraPreviewWindow=null;});candidateCameraPreviewParent=mainWindow;candidateCameraPreviewParentHandler=()=>clampCandidateCameraPreview(mainWindow);for(const eventName of ["resize","maximize","unmaximize","restore"])mainWindow.on(eventName,candidateCameraPreviewParentHandler);
  } else { candidateCameraPreviewWindow.setSize(width,height,false);candidateCameraPreviewWindow.showInactive(); }
  candidateCameraPreviewWindow.moveTop();return true;
}
function updateCandidateCameraPreview(frame) {
  if (!candidateCameraPreviewWindow || candidateCameraPreviewWindow.isDestroyed()) return false;
  const bytes = Buffer.isBuffer(frame) ? frame : frame instanceof Uint8Array ? Buffer.from(frame.buffer, frame.byteOffset, frame.byteLength) : null;
  if (!bytes || bytes.length === 0 || bytes.length > 1024 * 1024) return false;
  candidateCameraPreviewWindow.webContents.send("candidate-camera-preview-frame", bytes);
  return true;
}

let activeMainWindow = null;
let powerMonitorRegistered = false;

const identityIncidentState = new Map();
function identityIncidentKey(a, c, e) { return [a, c, e].map(v => String(v || "")).join(":"); }
function getIdentityIncident(payload) {
  const key = identityIncidentKey(payload?.assessmentId, payload?.candidateId, payload?.examId);
  if (!identityIncidentState.has(key)) identityIncidentState.set(key, { violationConfirmed: false, backendSubmissions: 0 });
  return { key, state: identityIncidentState.get(key) };
}
function isIdentityMismatchResult(result) {
  const detail = String(result?.detail || "").toLowerCase();
  const issue = String(result?.issue || "").toLowerCase();
  const decision = String(result?.identity_decision || result?.continuity_decision || "").toUpperCase();
  return detail === "different_person" || issue === "identity_mismatch" || decision === "DIFFERENT_PERSON" || decision === "CONTINUITY_REVIEW_REQUIRED";
}
function isIdentityRecoveryResult(result) {
  return String(result?.type || "").toLowerCase() === "identity_continuity" && (String(result?.identity_decision || "").toUpperCase() === "SAME_PERSON" || result?.recovery_event === true);
}
function backendConfirmedViolation(data) {
  const action = String(data?.action || "").trim().toUpperCase();
  return data?.violation === true || ["VIOLATION", "FINAL_WARNING", "FINALWARNING", "THRESHOLD_REACHED", "THRESHOLDREACHED", "LOCK"].includes(action);
}

function isWindowAlive(win) {
  return Boolean(
    win &&
      !win.isDestroyed() &&
      win.webContents &&
      !win.webContents.isDestroyed(),
  );
}


function enforceTestingWindowMode(win) {
  if (ACTIVE_EXAM_FULLSCREEN_ENABLED || !isWindowAlive(win)) return false;
  win.__examWindowMode = false;
  removeLockdown(win);
  if (win.isKiosk()) win.setKiosk(false);
  if (win.isFullScreen()) win.setFullScreen(false);
  win.setAlwaysOnTop(false);
  win.setClosable(true);
  win.setMinimizable(true);
  win.setMaximizable(true);
  win.setResizable(true);
  win.setMovable(true);
  win.setMenuBarVisibility(true);
  return true;
}

function safeSend(win, channel, payload) {
  if (!isWindowAlive(win)) return false;

  try {
    win.webContents.send(channel, payload);
    return true;
  } catch (error) {
    console.log(`safeSend failed for ${channel}:`, error.message);
    return false;
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function monitoringMessageFor(detail, fallback) {
  const messages = {
    face_missing: "Please remain visible in the camera frame.",
    camera_unavailable: "Camera is switched off or unavailable.",
    multiple_faces:
      "Another person appears to be visible. Only the candidate should be in view.",

    looking_left:
      "Please look at the examination screen. Your head appears to be turned left.",
    looking_right:
      "Please look at the examination screen. Your head appears to be turned right.",
    looking_down: "Please keep your face directed towards the screen.",

    head_looking_left:
      "Please look at the examination screen. Your head appears to be turned left.",
    head_looking_right:
      "Please look at the examination screen. Your head appears to be turned right.",
    head_looking_down: "Please keep your face directed towards the screen.",

    eyes_closed: "Please keep your eyes open and focused on the exam screen.",
    eye_gaze_left:
      "Please keep your eyes on the exam screen. Eye movement to the left was detected.",
    eye_gaze_right:
      "Please keep your eyes on the exam screen. Eye movement to the right was detected.",
    eye_gaze_down:
      "Please keep your eyes on the exam screen. Downward eye movement was detected.",

    phone_detected: "Mobile phone detected. Please remove the phone from view.",

    background_speech:
      "Background speech detected. Please stay in a quiet environment.",
    high_noise: "High background noise detected. Please reduce surrounding noise.",
    mic_silent: "Microphone input is very low. Please check your microphone.",

    charger_disconnected: "Charger is disconnected. Please connect your charger.",
    charger_connected: "Charger connected.",
    battery_low: "Battery level is low. Please connect your charger.",
    candidate_continuity_review: "Candidate continuity could not be confirmed.",
  };

  return (
    fallback ||
    messages[detail] ||
    "Please follow the exam monitoring instructions."
  );
}

function candidateActionFor(detail, fallback) {
  const actions = {
    face_missing: "Sit in front of the camera and keep your face visible.",
    camera_unavailable: "Turn on the camera and keep the candidate visible.",
    multiple_faces: "Ensure only you are visible in the camera frame.",

    looking_left: "Face the exam screen.",
    looking_right: "Face the exam screen.",
    looking_down: "Look back at the exam screen.",

    head_looking_left: "Face the exam screen.",
    head_looking_right: "Face the exam screen.",
    head_looking_down: "Look back at the exam screen.",

    eyes_closed: "Open your eyes and keep looking at the exam screen.",
    eye_gaze_left: "Keep your eyes focused on the exam content.",
    eye_gaze_right: "Keep your eyes focused on the exam content.",
    eye_gaze_down: "Keep your eyes focused on the exam content.",

    phone_detected: "Remove the phone from the camera view.",

    background_speech: "Move to a quiet place or ask others to stop speaking.",
    high_noise: "Reduce surrounding noise.",
    mic_silent: "Check that your microphone is connected and working.",

    charger_disconnected: "Connect your charger.",
    charger_connected: "",
    battery_low: "Connect your charger.",
    candidate_continuity_review: "Keep the registered candidate clearly visible in front of the camera.",
  };

  return fallback || actions[detail] || "Correct the monitoring issue shown on screen.";
}

function categoryFor(detail, fallback) {
  const categories = {
    face_missing: "face",
    camera_unavailable: "camera",
    multiple_faces: "face",

    looking_left: "head_pose",
    looking_right: "head_pose",
    looking_down: "head_pose",
    head_looking_left: "head_pose",
    head_looking_right: "head_pose",
    head_looking_down: "head_pose",

    eyes_closed: "eye",
    eye_gaze_left: "eye",
    eye_gaze_right: "eye",
    eye_gaze_down: "eye",

    phone_detected: "device",

    background_speech: "voice",
    high_noise: "voice",
    mic_silent: "voice",

    charger_disconnected: "power",
    charger_connected: "power",
    battery_low: "power",
    candidate_continuity_review: "identity_continuity",
  };

  return fallback || categories[detail] || "monitoring";
}

function issueFor(detail, fallback) {
  const issues = {
    looking_left: "head_looking_left",
    looking_right: "head_looking_right",
    looking_down: "head_looking_down",
  };

  return fallback || issues[detail] || detail || "monitoring_issue";
}

function closeMonitoringToastWindow() {
  if (monitoringToastTimer) {
    clearTimeout(monitoringToastTimer);
    monitoringToastTimer = null;
  }

  if (monitoringToastWindow && !monitoringToastWindow.isDestroyed()) {
    monitoringToastWindow.close();
  }

  monitoringToastWindow = null;
}

function positionMonitoringToastWindow(mainWindow) {
  if (!isWindowAlive(mainWindow) || !monitoringToastWindow || monitoringToastWindow.isDestroyed()) return;
  const parentBounds = mainWindow.getBounds();
  const width = Math.min(680, Math.max(500, parentBounds.width - 80));
  const height = 238;
  monitoringToastWindow.setBounds({
    x: Math.round(parentBounds.x + (parentBounds.width - width) / 2),
    y: Math.round(parentBounds.y + 72),
    width,
    height,
  }, false);
}

const VIOLATION_AVATAR_ALIASES = {
  // Face and camera warnings
  face_missing: ["Look_at_screen", "look_at_screen", "violation_warning"],
  camera_unavailable: ["Look_at_screen", "look_at_screen", "violation_warning"],
  multiple_faces: ["another_person_warning", "violation_warning"],

  // Head-pose warnings
  looking_left: ["left_side", "violation_warning"],
  head_looking_left: ["left_side", "violation_warning"],
  looking_right: ["right_side", "violation_warning"],
  head_looking_right: ["right_side", "violation_warning"],
  looking_down: ["Look_at_screen", "look_at_screen", "violation_warning"],
  head_looking_down: ["Look_at_screen", "look_at_screen", "violation_warning"],

  // Eye and sleeping warnings
  eyes_closed: ["sleep", "violation_warning"],
  eye_gaze_left: ["left_eye_look", "violation_warning"],
  eye_gaze_right: ["right_eye_look", "violation_warning"],
  eye_gaze_down: ["Look_at_screen", "look_at_screen", "violation_warning"],

  // Device warnings
  phone_detected: ["mobile_detected_toast", "violation_warning"],

  // Audio warnings
  background_speech: ["audio_Warning", "audio_warning", "violation_warning"],
  high_noise: ["audio_Warning", "audio_warning", "violation_warning"],
  mic_silent: ["audio_Warning", "audio_warning", "violation_warning"],

  // Power warnings
  charger_disconnected: ["charger", "violation_warning"],
  charger_connected: ["charger", "violation_warning"],
  battery_low: ["charger", "violation_warning"],
  candidate_continuity_review: ["another_person_warning", "violation_warning"],

  // Final and fallback warnings
  removal: ["violation_warning"],
  default: ["violation_warning"],
};

const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);
let violationAvatarIndex = null;

function normaliseAssetName(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function collectImageFiles(directory, output, depth = 0) {
  if (!directory || depth > 5 || !fs.existsSync(directory)) return;
  let entries = [];
  try { entries = fs.readdirSync(directory, { withFileTypes: true }); } catch (_) { return; }
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) collectImageFiles(fullPath, output, depth + 1);
    else if (IMAGE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      const key = normaliseAssetName(entry.name);
      if (key && !output.has(key)) output.set(key, fullPath);
    }
  }
}

function getViolationAvatarIndex() {
  if (violationAvatarIndex) return violationAvatarIndex;
  const index = new Map();
  const roots = [
    path.resolve(__dirname, "../../assets"),
    path.resolve(__dirname, "../../renderer/assets"),
    path.resolve(app.getAppPath(), "assets"),
    path.resolve(app.getAppPath(), "electron-app/assets"),
    path.resolve(process.resourcesPath || app.getAppPath(), "assets"),
  ];
  for (const root of Array.from(new Set(roots))) collectImageFiles(root, index);
  violationAvatarIndex = index;
  console.log("[NATIVE TOAST] violation avatar images indexed", index.size);
  return index;
}

function imageFileToDataUri(filePath) {
  if (!filePath) return "";
  try {
    const extension = path.extname(filePath).toLowerCase();
    const mime = extension === ".svg" ? "image/svg+xml" : extension === ".jpg" || extension === ".jpeg" ? "image/jpeg" : extension === ".gif" ? "image/gif" : extension === ".webp" ? "image/webp" : "image/png";
    return `data:${mime};base64,${fs.readFileSync(filePath).toString("base64")}`;
  } catch (error) {
    console.log("[NATIVE TOAST] unable to load violation avatar", filePath, error.message);
    return "";
  }
}

function getViolationAvatarDataUri(detail, options = {}) {
  const index = getViolationAvatarIndex();
  const normalizedDetail = normaliseAssetName(detail);
  const keys = options.isRemoval
    ? [...(VIOLATION_AVATAR_ALIASES.removal || []), normalizedDetail]
    : [normalizedDetail, ...(VIOLATION_AVATAR_ALIASES[normalizedDetail] || [])];
  keys.push(...VIOLATION_AVATAR_ALIASES.default);
  for (const candidate of keys.map(normaliseAssetName)) {
    if (index.has(candidate)) return imageFileToDataUri(index.get(candidate));
  }
  return "";
}

function showNativeMonitoringToast(mainWindow, rawPayload) {
  console.log("[NATIVE TOAST] requested", rawPayload);

  if (!isWindowAlive(mainWindow)) {
    console.log("[NATIVE TOAST] skipped - mainWindow unavailable");
    return;
  }

  const payload =
    rawPayload?.backend || rawPayload?.data || rawPayload?.payload || rawPayload;

  if (!payload) {
    console.log("[NATIVE TOAST] skipped - empty payload");
    return;
  }

  const backendAction = String(payload.action || "").trim().toLowerCase();
  const shouldToast =
    payload.toast === true ||
    payload.warning === true ||
    payload.violation === true ||
    ["toast", "violation", "final_warning", "grace_period", "threshold_reached"].includes(backendAction);

  if (!shouldToast) {
    console.log("[NATIVE TOAST] skipped - toast flag false", payload);
    return;
  }

  const rawDetail =
    payload.detail ||
    payload.issue ||
    payload.result?.detail ||
    "monitoring_event";

  const detail = String(rawDetail).toLowerCase();

  const category = categoryFor(
    detail,
    payload.category || payload.result?.category,
  );

  const issue = issueFor(
    detail,
    payload.issue || payload.result?.issue,
  );

  const message = monitoringMessageFor(
    detail,
    payload.message || payload.backend?.message,
  );

  const candidateAction = candidateActionFor(
    detail,
    payload.candidate_action ||
      payload.candidateAction ||
      payload.result?.candidate_action,
  );

  const currentCount = Number(payload.violation_count ?? payload.violationcount ?? 0);
  const allowedLimit = Number(
    payload.allowed_limit ?? payload.allowedlimit ??
    payload.violation_threshold ?? payload.violationthreshold ?? 0,
  );
  const normalizedLevel = String(payload.warning_level || payload.warninglevel || "").trim().toUpperCase();
  const hasLimit = Number.isFinite(allowedLimit) && allowedLimit > 0;
  const remainingBeforeRemoval = hasLimit ? Math.max(0, allowedLimit - currentCount) : null;
  const isRemoval = backendAction === "threshold_reached" || normalizedLevel === "REMOVAL" || (hasLimit && currentCount >= allowedLimit);
  const isFinal = !isRemoval && (backendAction === "final_warning" || normalizedLevel === "FINAL" || (hasLimit && currentCount === Math.max(1, allowedLimit - 1)));
  const isHigh = !isRemoval && !isFinal && (normalizedLevel === "HIGH" || (hasLimit && currentCount >= Math.max(1, allowedLimit - 2)));
  const avatarDataUri = getViolationAvatarDataUri(detail, { isRemoval });
  const title = isRemoval
    ? "Disqualified from assessment"
    : isFinal
      ? "Final warning - disqualification imminent"
      : isHigh
        ? "High warning - close to disqualification"
        : payload.violation || backendAction === "violation"
          ? "Violation detected"
          : "Monitoring warning";

  const countText = hasLimit
    ? `Violations: ${currentCount}/${allowedLimit}`
    : `Violations: ${currentCount}`;

  const background = isRemoval || isFinal
    ? "linear-gradient(135deg, #450a0a 0%, #991b1b 100%)"
    : isHigh
      ? "linear-gradient(135deg, #7c2d12 0%, #c2410c 100%)"
      : payload.violation
        ? "linear-gradient(135deg, #7f1d1d 0%, #b91c1c 100%)"
        : "linear-gradient(135deg, #78350f 0%, #b45309 100%)";
  const proximityText = isRemoval
    ? `You reached ${currentCount}/${allowedLimit}. You have been disqualified from this assessment due to violations. Re-entry requires examiner approval.`
    : isFinal
      ? `You are at ${currentCount}/${allowedLimit}. One more confirmed violation will disqualify you. Use the grace period to correct the detected behavior.`
      : isHigh && remainingBeforeRemoval !== null
        ? `You are at ${currentCount}/${allowedLimit} and close to disqualification. Only ${remainingBeforeRemoval} confirmed violation${remainingBeforeRemoval === 1 ? "" : "s"} remain.`
        : "";

  if (!monitoringToastWindow || monitoringToastWindow.isDestroyed()) {
    monitoringToastWindow = new BrowserWindow({
      parent: mainWindow,
      frame: false,
      transparent: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      closable: true,
      focusable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      show: false,
      hasShadow: false,
      backgroundColor: "#00000000",
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    monitoringToastWindow.setIgnoreMouseEvents(true);
    monitoringToastWindow.setAlwaysOnTop(true, "screen-saver");

    monitoringToastWindow.once("closed", () => {
      monitoringToastWindow = null;
    });
  }

  positionMonitoringToastWindow(mainWindow);

  const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      * {
        box-sizing: border-box;
      }

      html,
      body {
        margin: 0;
        width: 100%;
        height: 100%;
        background: transparent;
        overflow: hidden;
        font-family: Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      }

      .wrap {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: flex-start;
        justify-content: center;
        padding: 10px 12px;
      }

      .toast {
        width: 100%;
        min-height: 205px;
        border-radius: 24px;
        padding: 20px 24px 18px 20px;
        color: white;
        background: ${background};
        box-shadow: 0 30px 90px rgba(0, 0, 0, .62);
        border: 1px solid rgba(255, 255, 255, .28);
        display: flex;
        gap: 20px;
        align-items: center;
        position: relative;
        overflow: hidden;
        isolation: isolate;
        animation: alertIn .32s cubic-bezier(.2,.8,.2,1);
      }
      .toast::before {
        content: "";
        position: absolute;
        width: 210px;
        height: 210px;
        left: -68px;
        bottom: -96px;
        border-radius: 50%;
        background: rgba(255,255,255,.08);
        z-index: -1;
      }
      .toast::after {
        content: "";
        position: absolute;
        width: 140px;
        height: 140px;
        right: -55px;
        top: -76px;
        border-radius: 50%;
        background: rgba(255,255,255,.06);
        z-index: -1;
      }

      .avatar-shell {
        width: 132px;
        height: 166px;
        border-radius: 28px;
        background: rgba(255, 255, 255, .14);
        border: 1px solid rgba(255, 255, 255, .25);
        display: flex;
        align-items: flex-end;
        justify-content: center;
        flex: 0 0 132px;
        overflow: hidden;
        position: relative;
        box-shadow: inset 0 1px 0 rgba(255,255,255,.22), 0 14px 30px rgba(0,0,0,.20);
      }
      .avatar {
        width: 100%;
        height: 100%;
        object-fit: contain;
        object-position: center bottom;
        display: block;
      }
      .icon-fallback {
        width: 42px;
        height: 42px;
        margin: auto;
        border-radius: 50%;
        background: rgba(255, 255, 255, .18);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 23px;
        font-weight: 900;
      }
      .content { min-width: 0; flex: 1; position: relative; z-index: 1; }
      .warning-badge {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        margin-bottom: 7px;
        padding: 5px 10px;
        border-radius: 999px;
        color: #fff7dc;
        background: rgba(255,255,255,.13);
        border: 1px solid rgba(255,255,255,.20);
        font-size: 10px;
        font-weight: 900;
        letter-spacing: .13em;
        text-transform: uppercase;
      }
      .warning-badge-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #ffe082;
        box-shadow: 0 0 0 4px rgba(255,224,130,.14);
        animation: badgePulse 1.4s ease-in-out infinite;
      }

      .title {
        font-size: 17px;
        font-weight: 900;
        letter-spacing: .055em;
        text-transform: uppercase;
        margin-bottom: 8px;
      }

      .message {
        font-size: 15.5px;
        line-height: 1.42;
        font-weight: 760;
        word-break: break-word;
      }

      .action {
        margin-top: 8px;
        font-size: 14px;
        line-height: 1.4;
        font-weight: 650;
        opacity: .96;
      }

      .meta {
        margin-top: 10px;
        font-size: 13px;
        opacity: .92;
        font-family: Consolas, "JetBrains Mono", monospace;
      }

      .proximity {
        margin-top: 9px;
        padding: 8px 10px;
        border-radius: 10px;
        background: rgba(255,255,255,.14);
        border: 1px solid rgba(255,255,255,.22);
        font-size: 13px;
        line-height: 1.35;
        font-weight: 800;
      }
      .countdown { margin-top: 10px; font-size: 14px; font-weight: 900; letter-spacing: .04em; color: #fff3c4; }
      .progress { margin-top: 10px; height: 4px; overflow: hidden; border-radius: 999px; background: rgba(255,255,255,.18); }
      .progress::after { content: ""; display: block; height: 100%; width: 100%; background: rgba(255,255,255,.85); transform-origin: left; animation: drain var(--duration) linear forwards; }
      .toast.leaving { animation: alertOut .28s ease-in forwards; }
      @keyframes alertIn { from { opacity: 0; transform: translateY(-28px) scale(.97); } to { opacity: 1; transform: translateY(0) scale(1); } }
      @keyframes alertOut { from { opacity: 1; transform: translateY(0) scale(1); } to { opacity: 0; transform: translateY(-28px) scale(.97); } }
      @keyframes drain { from { transform: scaleX(1); } to { transform: scaleX(0); } }
      @keyframes badgePulse { 0%,100% { opacity: 1; transform: scale(1); } 50% { opacity: .55; transform: scale(.82); } }
    </style>
  </head>
  <body>
    <div class="wrap">
      <div class="toast">
        <div class="avatar-shell">
          ${avatarDataUri
            ? `<img class="avatar" src="${avatarDataUri}" alt="" />`
            : `<div class="icon-fallback">!</div>`}
        </div>
        <div class="content">
          <div class="warning-badge"><span class="warning-badge-dot"></span>Live proctoring alert</div>
          <div class="title">${escapeHtml(title)}</div>
          <div class="message">${escapeHtml(message)}</div>
          ${
            candidateAction
              ? `<div class="action">Action: ${escapeHtml(candidateAction)}</div>`
              : ""
          }
          ${proximityText ? `<div class="proximity">${escapeHtml(proximityText)}</div>` : ""}
          <div class="meta">${escapeHtml(countText)}</div>
          ${isFinal ? `<div class="countdown" id="graceCountdown">Grace period: ${Math.max(1, Number(payload.grace_seconds || 15))}s</div>` : ""}
          <div class="progress" style="--duration:${isFinal ? Math.max(1, Number(payload.grace_seconds || 15)) : isRemoval ? 7 : isHigh ? 9 : 4.5}s"></div>
        </div>
      </div>
    </div>
    ${isFinal ? `<script>let remaining=${Math.max(1, Number(payload.grace_seconds || 15))};const node=document.getElementById("graceCountdown");const timer=setInterval(function(){remaining=Math.max(0,remaining-1);if(node){node.textContent=remaining>0?("Grace period: "+remaining+"s"):"Grace period complete - monitoring continues";}if(remaining<=0){clearInterval(timer);}},1000);<\/script>` : ""}
  </body>
</html>`;

  const encodedUrl = "data:text/html;charset=utf-8," + encodeURIComponent(html);

  monitoringToastWindow.webContents.once("did-finish-load", () => {
    if (!monitoringToastWindow || monitoringToastWindow.isDestroyed()) return;

    enforceTestingWindowMode(mainWindow);
    positionMonitoringToastWindow(mainWindow);
    monitoringToastWindow.setAlwaysOnTop(true, "screen-saver", 1);
    monitoringToastWindow.showInactive();
    monitoringToastWindow.moveTop();

    if (
      ACTIVE_EXAM_FULLSCREEN_ENABLED &&
      isWindowAlive(mainWindow) &&
      mainWindow.__examWindowMode === true
    ) {
      if (!mainWindow.isKiosk()) mainWindow.setKiosk(true);
      if (!mainWindow.isFullScreen()) mainWindow.setFullScreen(true);
      mainWindow.setAlwaysOnTop(true, "screen-saver", 1);
      mainWindow.focus();
      mainWindow.moveTop();
      monitoringToastWindow.moveTop();
    } else if (isWindowAlive(mainWindow)) {
      enforceTestingWindowMode(mainWindow);
      setTimeout(() => enforceTestingWindowMode(mainWindow), 0);
      setTimeout(() => enforceTestingWindowMode(mainWindow), 100);
      setTimeout(() => enforceTestingWindowMode(mainWindow), 500);
    }

    console.log("[NATIVE TOAST] shown", {
      title,
      category,
      issue,
      detail,
      violationCount: currentCount,
      allowedLimit,
    });
  });

  monitoringToastWindow.loadURL(encodedUrl).catch((error) => {
    console.log("[NATIVE TOAST] load failed", error.message);
  });

  if (monitoringToastTimer) clearTimeout(monitoringToastTimer);

  const toastDuration = isRemoval
    ? 7000
    : isFinal
      ? Math.max(1, Number(payload.grace_seconds || 15)) * 1000
      : isHigh
        ? 9000
        : TOAST_DURATION_MS;
  monitoringToastTimer = setTimeout(() => {
    if (!monitoringToastWindow || monitoringToastWindow.isDestroyed()) return;
    monitoringToastWindow.webContents.executeJavaScript(
      'document.querySelector(".toast")?.classList.add("leaving")',
    ).catch(() => {});
    setTimeout(() => closeMonitoringToastWindow(), 280);
  }, Math.max(500, toastDuration - 280));
}

function pickField(data, ...keys) {
  for (const key of keys) {
    const value = data?.[key];
    if (value !== undefined && value !== null && value !== "") return value;
  }

  return null;
}

function normaliseFramePayload(data = {}) {
  return {
    frame: pickField(data, "frame", "screenshotb64", "image", "imageb64"),
    assessmentId: pickField(data, "assessmentId", "assessmentid", "assessment_id"),
    candidateId: pickField(data, "candidateId", "candidateid", "candidate_id"),
    examId: pickField(data, "examId", "examid", "exam_id"),
    token: pickField(data, "token", "accessToken", "access_token"),
    sessionId: pickField(data, "sessionId", "sessionid", "session_id"),
    monitoringMode:
      String(
        pickField(data, "monitoringMode", "monitoring_mode") || "full",
      ).toLowerCase() === "basic"
        ? "basic"
        : "full",
    captureHealthOnly: Boolean(
      pickField(data, "captureHealthOnly", "capture_health_only"),
    ),
    detail: pickField(data, "detail", "issue", "detectionType", "detection_type"),
    message: pickField(data, "message"),
    candidateAction: pickField(data, "candidateAction", "candidate_action"),
    timestamp: pickField(data, "timestamp") || new Date().toISOString(),
  };
}



function normaliseAudioPayload(data = {}) {
  return {
    audioChunk: pickField(data, "audio_chunk", "audioChunk", "audio", "audiob64"),
    assessmentId: pickField(data, "assessmentId", "assessmentid", "assessment_id"),
    candidateId: pickField(data, "candidateId", "candidateid", "candidate_id"),
    examId: pickField(data, "examId", "examid", "exam_id"),
    token: pickField(data, "token", "accessToken", "access_token"),
    sessionId: pickField(data, "sessionId", "sessionid", "session_id"),
    monitoringMode:
      String(
        pickField(data, "monitoringMode", "monitoring_mode") || "full",
      ).toLowerCase() === "basic"
        ? "basic"
        : "full",
    mimeType: pickField(data, "mimeType", "mimetype", "mime_type"),
    size: pickField(data, "size", "byteLength", "byte_length"),
    timestamp: pickField(data, "timestamp") || new Date().toISOString(),
  };
}
function shouldIgnoreDetection(result) {
  const detail = String(result?.detail || "").trim().toLowerCase();

  return (
    result?.persist === false ||
    isIdentityRecoveryResult(result) ||
    detail === "ok" ||
    detail === "face_ok" ||
    detail === "charger_connected" ||
    detail === "eye_landmarks_unclear"
  );
}

const IMMEDIATE_CANDIDATE_ALERT_DETAILS = new Set([
  "phone_detected", "mobile_phone", "cell_phone",
  "looking_left", "looking_right", "looking_down",
  "head_looking_left", "head_looking_right", "head_looking_down",
  "eye_gaze_left", "eye_gaze_right", "eye_gaze_down",
  "face_missing", "multiple_faces", "multiple_face", "eyes_closed",
]);
const immediateCandidateAlertState = new Map();
function showImmediateCandidateDetectionAlert(mainWindow, payload, result) {
  const detail = String(result?.detail || result?.issue || "").trim().toLowerCase();
  if (!IMMEDIATE_CANDIDATE_ALERT_DETAILS.has(detail)) return false;
  const key = [payload?.assessmentId, payload?.candidateId, result?.type, detail]
    .map((value) => String(value || "")).join(":");
  const now = Date.now();
  if (now - Number(immediateCandidateAlertState.get(key) || 0) < 1200) return false;
  immediateCandidateAlertState.set(key, now);
  showNativeMonitoringToast(mainWindow, {
    source: "local-detection", action: "toast", toast: true,
    warning: false, violation: false, type: result?.type, detail,
    category: categoryFor(detail, result?.category),
    issue: issueFor(detail, result?.issue),
    message: result?.message || monitoringMessageFor(detail),
    candidate_action: result?.candidate_action || candidateActionFor(detail),
    confidence: result?.confidence, immediate: true,
  });
  safeSend(mainWindow, "detection-result", {
    source: "local-immediate-alert", persisted: false,
    assessmentId: payload?.assessmentId, candidateId: payload?.candidateId,
    examId: payload?.examId, timestamp: payload?.timestamp || new Date().toISOString(),
    result,
  });
  return true;
}
function getMostRecentTypingAt() {
  let browserTypingAt = 0;
  let fallbackTypingAt = 0;

  try {
    if (typeof getLastBrowserInputAt === "function") {
      browserTypingAt = Number(getLastBrowserInputAt() || 0);
    }
  } catch (error) {
    console.log("[TYPING] getLastBrowserInputAt failed:", error.message);
  }

  try {
    if (typeof getLastInputAt === "function") {
      fallbackTypingAt = Number(getLastInputAt() || 0);
    }
  } catch (error) {
    console.log("[TYPING] getLastInputAt failed:", error.message);
  }

  return Math.max(browserTypingAt, fallbackTypingAt, 0);
}

function wasTypingRecently() {
  const lastTypedAt = getMostRecentTypingAt();
  if (!lastTypedAt) return false;

  const elapsedMs = Date.now() - lastTypedAt;
  return elapsedMs >= 0 && elapsedMs <= TYPING_GRACE_MS;
}

function isTypingSensitiveDetection(result) {
  const detail = String(result?.detail || "").trim().toLowerCase();
  const issue = String(result?.issue || "").trim().toLowerCase();

  const detectorTypingSensitive =
    result?.typing_sensitive === true ||
    String(result?.typing_sensitive || "").trim().toLowerCase() === "true";

  const typingSensitiveDetails = new Set([
    "looking_down",
    "head_looking_down",
    "eye_gaze_down",
    "eyes_closed",
  ]);

  const typingSensitiveIssues = new Set([
    "head_looking_down",
    "eye_gaze_down",
    "eyes_closed",
  ]);

  return (
    detectorTypingSensitive ||
    typingSensitiveDetails.has(detail) ||
    typingSensitiveIssues.has(issue)
  );
}

function shouldSkipForRecentTyping(result) {
  if (!isTypingSensitiveDetection(result)) return false;

  const lastInputAt = getMostRecentTypingAt();

  if (!lastInputAt) {
    console.log(
      "[TYPING] Typing-sensitive result received, but no keyboard timestamp is available.",
      {
        detail: result?.detail,
        issue: result?.issue,
        typing_sensitive: result?.typing_sensitive,
      },
    );
    return false;
  }

  const elapsedMs = Date.now() - lastInputAt;
  const recentlyTyped = elapsedMs >= 0 && elapsedMs <= TYPING_GRACE_MS;

  if (recentlyTyped) {
    console.log("[IPC] Typing-sensitive detection ignored due to recent typing", {
      detail: result?.detail,
      issue: result?.issue,
      typing_sensitive: result?.typing_sensitive,
      lastInputAt,
      elapsedMs,
      typingGraceMs: TYPING_GRACE_MS,
    });
  }

  return recentlyTyped;
}

function buildCaptureHealthResult(payload) {
  const detail = String(payload.detail || "camera_unavailable").toLowerCase();
  return {
    type: detail === "mic_silent" ? "audio" : "camera",
    detected: true,
    detail,
    confidence: 1,
    category: categoryFor(detail),
    issue: issueFor(detail),
    message: monitoringMessageFor(detail, payload.message),
    candidate_action: candidateActionFor(detail, payload.candidateAction),
    typing_sensitive: false,
  };
}

function buildBackendDetectionPayload(payload, result) {
  const detail = String(result.detail || "").toLowerCase();
  const category = categoryFor(detail, result.category);
  const issue = issueFor(detail, result.issue);

  return {
    assessmentid: payload.assessmentId,
    candidateid: payload.candidateId,
    examid: payload.examId,
    detectiontype: result.type,
    detail: result.detail,
    confidence: result.confidence,
    screenshotb64: payload.frame || null,
    sessionid: payload.sessionId || null,
    session_id: payload.sessionId || null,

    category,
    issue,
    message: result.message || monitoringMessageFor(detail),
    candidate_action: result.candidate_action || candidateActionFor(detail),
    typing_sensitive: Boolean(result.typing_sensitive),
  };
}

async function persistPowerDetection(detail) {
  const state = typeof getCaptureState === "function" ? getCaptureState() : null;
  const session = state?.sessionData || {};
  const mainWindow = activeMainWindow;

  const powerPayload = {
    type: "power",
    detail,
    confidence: 1,
    detected: true,
    category: "power",
    issue: detail,
    message: monitoringMessageFor(detail),
    candidate_action: candidateActionFor(detail),
    toast: detail !== "charger_connected",
    warning: detail === "charger_disconnected",
    violation: false,
    action: detail === "charger_disconnected" ? "warning" : "toast",
    severity: detail === "charger_disconnected" ? "low" : "info",
  };

  if (isWindowAlive(mainWindow)) {
    showNativeMonitoringToast(mainWindow, powerPayload);

    safeSend(mainWindow, "detection-result", {
      source: "power-monitor",
      persisted: false,
      result: powerPayload,
      backend: powerPayload,
      timestamp: new Date().toISOString(),
    });
  }

  if (
    !session?.assessmentId ||
    !session?.candidateId ||
    !session?.examId ||
    !session?.token
  ) {
    console.log("[POWER] Backend persistence skipped because active session/token is missing", {
      detail,
      session,
    });
    return;
  }

  try {
    const response = await axios.post(
      `${BACKEND_URL}/api/assessments/detect`,
      {
        assessmentid: session.assessmentId,
        candidateid: session.candidateId,
        examid: session.examId,
        detectiontype: "power",
        detail,
        confidence: 1,
        screenshotb64: null,
        category: "power",
        issue: detail,
        message: monitoringMessageFor(detail),
        candidate_action: candidateActionFor(detail),
      },
      {
        headers: {
          Authorization: `Bearer ${session.token}`,
        },
      },
    );

    console.log("[POWER] Detection persisted to backend", response.data);

    if (isWindowAlive(mainWindow)) {
      showNativeMonitoringToast(mainWindow, {
        ...response.data,
        category: response.data?.category || "power",
        issue: response.data?.issue || detail,
        message: response.data?.message || monitoringMessageFor(detail),
        candidate_action:
          response.data?.candidate_action || candidateActionFor(detail),
      });

      safeSend(mainWindow, "detection-result", {
        source: "backend",
        persisted: true,
        result: powerPayload,
        backend: response.data,
        timestamp: new Date().toISOString(),
      });
    }
  } catch (error) {
    console.log("[POWER] Detection post error", error?.response?.data || error.message);
  }
}

function registerPowerMonitorHandlers(mainWindow) {
  activeMainWindow = mainWindow;

  if (powerMonitorRegistered) return;

  powerMonitorRegistered = true;

  powerMonitor.on("on-battery", () => {
    console.log("[POWER] Charger disconnected or system switched to battery.");
    persistPowerDetection("charger_disconnected");
  });

  powerMonitor.on("on-ac", () => {
    console.log("[POWER] Charger connected or system switched to AC power.");
    persistPowerDetection("charger_connected");
  });
}

function registerIpcHandlers(mainWindow) {
  activeMainWindow = mainWindow;
  registerPowerMonitorHandlers(mainWindow);

  const handlerNames = [
    "enable-lockdown",
    "disable-lockdown",
    "set-closable",
    "enter-exam-window-mode",
    "exit-exam-window-mode",
    "open-browser",
    "close-browser",
    "navigate-browser",
    "resize-browser",
    "show-browser",
    "hide-browser",
    "focus-browser",
    "restore-browser",
    "show-candidate-camera-preview",
    "hide-candidate-camera-preview",
    "start-capture",
    "stop-capture",
    "dev-reset-to-login",
    "capture-website-preview",
  ];

  for (const handlerName of handlerNames) {
    ipcMain.removeHandler(handlerName);
  }

  ipcMain.removeAllListeners("update-candidate-camera-preview");
  ipcMain.removeAllListeners("webcam-frame");
  ipcMain.removeAllListeners("webcam-audio");

  ipcMain.handle("enable-lockdown", () => {
    if (!isWindowAlive(mainWindow)) {
      return { success: false, error: "Main window unavailable" };
    }

    //FullScreen-LockMode
    // Keep Alt+Tab and normal application switching available when lock mode is disabled.
    if (!ACTIVE_EXAM_FULLSCREEN_ENABLED) {
      removeLockdown(mainWindow);
      return { success: true, lockModeEnabled: false };
    }

    setupLockdown(mainWindow);
    return { success: true, lockModeEnabled: true };
  });

  ipcMain.handle("disable-lockdown", () => {
    if (!isWindowAlive(mainWindow)) {
      return { success: false, error: "Main window unavailable" };
    }

    removeLockdown(mainWindow);
    return { success: true };
  });

  ipcMain.handle("set-closable", (_event, value) => {
    if (!isWindowAlive(mainWindow)) {
      return { success: false, error: "Main window unavailable" };
    }

    //FullScreen-LockMode
    // In testing mode the window must always remain closable.
    mainWindow.setClosable(
      ACTIVE_EXAM_FULLSCREEN_ENABLED ? Boolean(value) : true,
    );
    return { success: true };
  });

  ipcMain.handle("enter-exam-window-mode", () => {
    if (!isWindowAlive(mainWindow)) return { success: false, error: "Main window unavailable" };
    try {
      // Secured-window enforcement is active only when the central switch is on.
      mainWindow.__examWindowMode = Boolean(ACTIVE_EXAM_FULLSCREEN_ENABLED);

      //FullScreen-LockMode
      // Use a normal maximized window while testing when the common switch is false.
      if (!ACTIVE_EXAM_FULLSCREEN_ENABLED) {
        removeLockdown(mainWindow);
        mainWindow.setAlwaysOnTop(false);
        if (mainWindow.isKiosk()) mainWindow.setKiosk(false);
        if (mainWindow.isFullScreen()) mainWindow.setFullScreen(false);
        mainWindow.setClosable(true);
        mainWindow.setMinimizable(true);
        mainWindow.setMaximizable(true);
        mainWindow.setResizable(true);
        mainWindow.setMovable(true);
        mainWindow.setMenuBarVisibility(true);
        mainWindow.maximize();
        mainWindow.show();
        mainWindow.focus();
        return { success: true, lockModeEnabled: false };
      }

      mainWindow.setClosable(false);
      mainWindow.setMinimizable(false);
      mainWindow.setMaximizable(false);
      mainWindow.setMenuBarVisibility(false);
      setupLockdown(mainWindow);
      mainWindow.setKiosk(true);
      if (!mainWindow.isFullScreen()) mainWindow.setFullScreen(true);
      mainWindow.setAlwaysOnTop(true, "screen-saver", 1);
      mainWindow.show();
      mainWindow.focus();
      mainWindow.moveTop();
      return { success: true, lockModeEnabled: true };
    } catch (error) {
      return { success: false, error: error?.message || "Unable to enter secured exam mode" };
    }
  });

  ipcMain.handle("exit-exam-window-mode", () => {
    if (!isWindowAlive(mainWindow)) return { success: false, error: "Main window unavailable" };
    try {
      mainWindow.__examWindowMode = false;
      closeMonitoringToastWindow();
      closeCandidateCameraPreview();
      mainWindow.setAlwaysOnTop(false);
      if (mainWindow.isKiosk()) mainWindow.setKiosk(false);
      if (mainWindow.isFullScreen()) mainWindow.setFullScreen(false);
      removeLockdown(mainWindow);
      mainWindow.setClosable(true);
      mainWindow.setMinimizable(true);
      mainWindow.setMaximizable(true);
      mainWindow.setResizable(true);
      mainWindow.setMovable(true);
      mainWindow.maximize();
      mainWindow.show();
      mainWindow.focus();
      return { success: true };
    } catch (error) {
      return { success: false, error: error?.message || "Unable to restore application window" };
    }
  });

  ipcMain.handle("open-browser", async (_event, data) => {
    if (!isWindowAlive(mainWindow)) {
      return { success: false, error: "Main window unavailable" };
    }

    try {
      const allowedWebsites =
        data?.allowedWebsites ||
        data?.allowed_websites ||
        data?.allowedwebsites ||
        [];
      const bounds = data?.bounds || null;

      console.log("[ipc] opening assessment browser", {
        allowedWebsites,
        bounds,
      });

      const view = await createBrowserView(
        mainWindow,
        allowedWebsites,
        bounds,
      );

      return view
        ? { success: true, allowedWebsites }
        : { success: false, error: "Failed to create WebContentsView" };
    } catch (error) {
      console.log("[ipc] open-browser error:", error);
      return {
        success: false,
        error: error?.message || "Failed to create WebContentsView",
      };
    }
  });

  ipcMain.handle("close-browser", () => {
    try {
      destroyBrowserView(mainWindow);
      return { success: true };
    } catch (error) {
      console.log("[ipc] close-browser error:", error);
      return {
        success: false,
        error:
          error?.message || "Failed to destroy assessment WebContentsView",
      };
    }
  });

  ipcMain.handle("navigate-browser", async (_event, url) => {
    const ok = await navigateTo(url);
    return ok
      ? { success: true }
      : {
          success: false,
          error: "Navigation blocked or WebContentsView unavailable",
        };
  });

  ipcMain.handle("resize-browser", (_event, bounds) => {
    if (!isWindowAlive(mainWindow)) {
      return { success: false, error: "Main window unavailable" };
    }

    const ok = updateBrowserBounds(mainWindow, bounds || {});
    return ok
      ? { success: true }
      : { success: false, error: "Failed to resize WebContentsView" };
  });

  ipcMain.handle("show-browser", () => {
    if (!isWindowAlive(mainWindow)) {
      return { success: false, error: "Main window unavailable" };
    }

    enforceTestingWindowMode(mainWindow);
    const ok = showBrowser(mainWindow);
    enforceTestingWindowMode(mainWindow);
    return ok
      ? { success: true }
      : { success: false, error: "WebContentsView unavailable" };
  });

  ipcMain.handle("hide-browser", () => {
    if (!isWindowAlive(mainWindow)) {
      return { success: false, error: "Main window unavailable" };
    }

    const ok = hideBrowser(mainWindow);
    return ok
      ? { success: true }
      : { success: false, error: "WebContentsView unavailable" };
  });

  ipcMain.handle("focus-browser", () => {
    if (!isWindowAlive(mainWindow)) {
      return { success: false, error: "Main window unavailable" };
    }

    enforceTestingWindowMode(mainWindow);
    const ok = focusBrowser(mainWindow);
    enforceTestingWindowMode(mainWindow);
    return ok
      ? { success: true }
      : { success: false, error: "WebContentsView unavailable" };
  });

  ipcMain.handle("restore-browser", () => {
    if (!isWindowAlive(mainWindow)) {
      return { success: false, error: "Main window unavailable" };
    }

    enforceTestingWindowMode(mainWindow);
    const ok = restoreBrowser(mainWindow);
    enforceTestingWindowMode(mainWindow);
    return ok
      ? { success: true }
      : { success: false, error: "WebContentsView unavailable" };
  });

  ipcMain.handle("show-candidate-camera-preview", (_event, options) => showCandidateCameraPreview(mainWindow, options) ? { success: true } : { success: false, error: "Candidate camera preview unavailable" });
  ipcMain.on("update-candidate-camera-preview", (_event, frame) => {
    updateCandidateCameraPreview(frame);
  });
  ipcMain.handle("hide-candidate-camera-preview", () => { closeCandidateCameraPreview(); return { success: true }; });
  ipcMain.handle("start-capture", (_event, data) => {
    if (!isWindowAlive(mainWindow)) {
      return { success: false, error: "Main window unavailable" };
    }

    identityIncidentState.delete(identityIncidentKey(
      pickField(data, "assessmentId", "assessmentid", "assessment_id"),
      pickField(data, "candidateId", "candidateid", "candidate_id"),
      pickField(data, "examId", "examid", "exam_id"),
    ));
    startCapture(data, mainWindow);
    return { success: true };
  });

  ipcMain.handle("stop-capture", () => {
    if (!isWindowAlive(mainWindow)) {
      return { success: false, error: "Main window unavailable" };
    }

    stopCapture(mainWindow);
    return { success: true };
  });

  ipcMain.handle("capture-website-preview", async (_event, rawUrl) => {
    let previewWindow = null;

    try {
      const value = String(rawUrl || "").trim();
      if (!value) {
        return { success: false, error: "Website URL is required" };
      }

      const normalizedUrl = /^https?:\/\//i.test(value)
        ? value
        : `https://${value}`;

      new URL(normalizedUrl);

      previewWindow = new BrowserWindow({
        width: 1280,
        height: 800,
        show: false,
        backgroundColor: "#ffffff",
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
          sandbox: true,
          partition: "persist:examiner-preview",
        },
      });

      previewWindow.webContents.setUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) " +
          "AppleWebKit/537.36 (KHTML, like Gecko) " +
          "Chrome/124.0.0.0 Safari/537.36",
      );

      const loadResult = await new Promise((resolve, reject) => {
        const timeoutId = setTimeout(() => {
          reject(new Error("Website preview timed out"));
        }, 15000);

        const cleanup = () => {
          clearTimeout(timeoutId);
          previewWindow.webContents.removeAllListeners("did-finish-load");
          previewWindow.webContents.removeAllListeners("did-fail-load");
        };

        previewWindow.webContents.once("did-finish-load", () => {
          cleanup();
          resolve(true);
        });

        previewWindow.webContents.once(
          "did-fail-load",
          (
            _loadEvent,
            errorCode,
            errorDescription,
            validatedURL,
            isMainFrame,
          ) => {
            if (!isMainFrame || errorCode === -3) return;

            cleanup();
            reject(
              new Error(
                errorDescription ||
                  `Unable to load ${validatedURL || normalizedUrl}`,
              ),
            );
          },
        );

        previewWindow.loadURL(normalizedUrl).catch((error) => {
          cleanup();
          reject(error);
        });
      });

      if (!loadResult || !previewWindow || previewWindow.isDestroyed()) {
        throw new Error("Website preview window became unavailable");
      }

      await new Promise((resolve) => setTimeout(resolve, 1200));

      const image = await previewWindow.webContents.capturePage({
        x: 0,
        y: 0,
        width: 1280,
        height: 720,
      });

      return {
        success: true,
        requestedUrl: normalizedUrl,
        finalUrl: previewWindow.webContents.getURL() || normalizedUrl,
        title: previewWindow.webContents.getTitle() || normalizedUrl,
        dataUrl: image.toDataURL(),
      };
    } catch (error) {
      console.log("Website preview capture failed:", error.message);
      return {
        success: false,
        error: error.message || "Unable to capture website preview",
      };
    } finally {
      if (previewWindow && !previewWindow.isDestroyed()) {
        previewWindow.destroy();
      }
    }
  });

  ipcMain.handle("dev-reset-to-login", async () => {
    if (!isWindowAlive(mainWindow)) {
      return { success: false, error: "Main window unavailable" };
    }

    closeCandidateCameraPreview();

    try {
      stopCapture(mainWindow);
    } catch (error) {
      console.log("stopCapture cleanup", error.message);
    }

    try {
      destroyBrowserView(mainWindow);
    } catch (error) {
      console.log("destroyBrowserView cleanup", error.message);
    }

    try {
      removeLockdown(mainWindow);
    } catch (error) {
      console.log("removeLockdown cleanup", error.message);
    }

    try {
      mainWindow.setClosable(true);
    } catch (error) {
      console.log("setClosable cleanup", error.message);
    }

    safeSend(mainWindow, "dev-force-login");
    return { success: true };
  });

  let webcamFrameProcessing = false;
  let newestPendingWebcamFrame = null;
  let droppedWebcamFrames = 0;
  async function processLatestWebcamFrame(data) {
    const payload = normaliseFramePayload(data);

    console.log("================================");
    console.log("[IPC] webcam-frame received");
    console.log("Assessment:", payload.assessmentId);
    console.log("Candidate :", payload.candidateId);
    console.log("Exam      :", payload.examId);
    console.log("Timestamp :", payload.timestamp);
    console.log("Mode      :", payload.monitoringMode);
    console.log(
      "Frame     :",
      payload.frame ? `${String(payload.frame).length} chars` : "missing",
    );
    console.log("================================");

    if (payload.captureHealthOnly) {
      const result = buildCaptureHealthResult(payload);
      safeSend(mainWindow, "detection-result", {
        source: "renderer-capture-health",
        persisted: false,
        assessmentId: payload.assessmentId,
        candidateId: payload.candidateId,
        examId: payload.examId,
        timestamp: payload.timestamp,
        results: [result],
        result,
      });

      if (!payload.assessmentId || !payload.candidateId || !payload.examId) {
        console.warn("[IPC] Capture-health event ignored because identifiers are missing.");
        return;
      }
      if (!payload.token) {
        console.warn("[IPC] Capture-health event logged locally because token is missing.");
        return;
      }

      try {
        const response = await axios.post(
          `${BACKEND_URL}/api/assessments/detect`,
          buildBackendDetectionPayload(payload, result),
          { headers: { Authorization: `Bearer ${payload.token}` } },
        );
        showNativeMonitoringToast(mainWindow, {
          ...response.data,
          category: response.data?.category || result.category,
          issue: response.data?.issue || result.issue,
          message: response.data?.message || result.message,
          candidate_action:
            response.data?.candidate_action || result.candidate_action,
        });
        safeSend(mainWindow, "detection-result", {
          source: "backend-capture-health",
          persisted: true,
          assessmentId: payload.assessmentId,
          candidateId: payload.candidateId,
          examId: payload.examId,
          timestamp: payload.timestamp,
          result,
          backend: response.data,
        });
      } catch (error) {
        console.log(
          "[IPC] Capture-health detection post error",
          error?.response?.data || error.message,
        );
      }
      return;
    }

    if (!payload.frame) {
      console.warn("[IPC] Ignoring webcam-frame because frame is missing.");

      safeSend(mainWindow, "detection-result", {
        source: "electron-ipc",
        persisted: false,
        error: "Frame is missing",
        assessmentId: payload.assessmentId,
        candidateId: payload.candidateId,
        examId: payload.examId,
        timestamp: payload.timestamp,
      });

      return;
    }

    if (!payload.assessmentId || !payload.candidateId || !payload.examId) {
      console.warn(
        "[IPC] Ignoring webcam-frame because identifiers are missing.",
        payload,
      );

      safeSend(mainWindow, "detection-result", {
        source: "electron-ipc",
        persisted: false,
        error: "Assessment, candidate, or exam id is missing",
        assessmentId: payload.assessmentId,
        candidateId: payload.candidateId,
        examId: payload.examId,
        timestamp: payload.timestamp,
      });

      return;
    }

    try {
      const results = await runDetection(
        payload.frame,
        payload.assessmentId,
        payload.candidateId,
        payload.examId,
        payload.monitoringMode,
      );

      console.log("[IPC] Python detection results", {
        assessmentId: payload.assessmentId,
        candidateId: payload.candidateId,
        examId: payload.examId,
        results,
      });

      safeSend(mainWindow, "detection-result", {
        source: "python-api",
        persisted: false,
        assessmentId: payload.assessmentId,
        candidateId: payload.candidateId,
        examId: payload.examId,
        timestamp: payload.timestamp,
        results,
      });

      for (const result of results) {
        console.log("[IPC] Detection item", {
          type: result.type,
          detail: result.detail,
          confidence: result.confidence,
          category: result.category,
          issue: result.issue,
          typing_sensitive: result.typing_sensitive,
        });

        const identityIncident = getIdentityIncident(payload);
        if (isIdentityRecoveryResult(result)) {
          identityIncidentState.delete(identityIncident.key);
          closeMonitoringToastWindow();
          console.log("[IDENTITY INCIDENT] SAME_PERSON recovery cleared incident", { key: identityIncident.key });
          continue;
        }
        if (isIdentityMismatchResult(result) && identityIncident.state.violationConfirmed) {
          console.log("[IDENTITY INCIDENT] Repeated mismatch suppressed after confirmed violation", { key: identityIncident.key });
          continue;
        }

        if (shouldIgnoreDetection(result)) {
          console.log(
            "[IPC] Detection ignored for backend persistence",
            result.detail,
          );
          continue;
        }

        if (shouldSkipForRecentTyping(result)) {
          // Close a previously displayed eye/down warning immediately.
          closeMonitoringToastWindow();

          // Convert the suppressed result to OK locally. It is not persisted.
          const suppressedResult = {
            ...result,
            detected: false,
            detail: "ok",
            issue: null,
            candidate_action: null,
            suppressed_for_recent_typing: true,
          };

          console.log("[IPC] Typing-related eye/head result suppressed", {
            type: result?.type,
            detail: result?.detail,
            issue: result?.issue,
            typing_sensitive: result?.typing_sensitive,
            lastInputAt: getMostRecentTypingAt(),
          });

          safeSend(mainWindow, "detection-result", {
            source: "electron-ipc",
            persisted: false,
            reason:
              "Typing-sensitive detection ignored because keyboard input was recent.",
            assessmentId: payload.assessmentId,
            candidateId: payload.candidateId,
            examId: payload.examId,
            timestamp: payload.timestamp,
            result: suppressedResult,
          });

          continue;
        }

        // Show the Candidate alert as soon as Python detects an actionable event.
        // Persistence, evidence upload, and policy escalation continue independently.
        showImmediateCandidateDetectionAlert(mainWindow, payload, result);
        if (!payload.token) {
          console.warn(
            "[IPC] No auth token found on webcam-frame. Backend persistence skipped for now.",
            result,
          );

          safeSend(mainWindow, "detection-result", {
            source: "electron-ipc",
            persisted: false,
            reason: "Missing auth token. Detection was logged locally only.",
            assessmentId: payload.assessmentId,
            candidateId: payload.candidateId,
            examId: payload.examId,
            timestamp: payload.timestamp,
            result,
          });

          continue;
        }

        try {
          const response = await axios.post(
            `${BACKEND_URL}/api/assessments/detect`,
            buildBackendDetectionPayload(payload, result),
            {
              headers: {
                Authorization: `Bearer ${payload.token}`,
              },
            },
          );

          console.log("[IPC] Detection persisted to backend", response.data);

          const identityMismatch = isIdentityMismatchResult(result);
          const currentIdentityIncident = getIdentityIncident(payload);
          if (identityMismatch) {
            currentIdentityIncident.state.backendSubmissions += 1;
            if (backendConfirmedViolation(response.data)) {
              currentIdentityIncident.state.violationConfirmed = true;
              closeMonitoringToastWindow();
              console.log("[IDENTITY INCIDENT] Confirmed violation reached; repeated identity events are suppressed until SAME_PERSON", {
                key: currentIdentityIncident.key,
                backendSubmissions: currentIdentityIncident.state.backendSubmissions,
                action: response.data?.action,
              });
            }
          }

          console.log("[NATIVE TOAST] before call", {
            toast: response.data?.toast,
            warning: response.data?.warning,
            violation: response.data?.violation,
            detail: response.data?.detail,
            category: response.data?.category || result.category,
            issue: response.data?.issue || result.issue,
          });

          // The dedicated Different Person screen replaces native identity toasts.
          // Persistence continues through the backend warning sequence, while all
          // non-identity detector toasts continue unchanged.
          if (!identityMismatch) {
            const backendAction = String(response.data?.action || "").trim().toUpperCase();
            const mustReplaceImmediateAlert = [
              "VIOLATION", "FINAL_WARNING", "FINALWARNING",
              "GRACE_PERIOD", "GRACEPERIOD",
              "THRESHOLD_REACHED", "THRESHOLDREACHED", "LOCK",
            ].includes(backendAction);
            if (mustReplaceImmediateAlert) {
              showNativeMonitoringToast(mainWindow, {
                ...response.data,
                category: response.data?.category || result.category,
                issue: response.data?.issue || result.issue,
                message: response.data?.message || result.message,
                candidate_action: response.data?.candidate_action || result.candidate_action,
              });
              console.log("[NATIVE TOAST] escalation shown", backendAction);
            } else {
              console.log("[NATIVE TOAST] ordinary backend duplicate suppressed", backendAction);
            }
          } else {
            closeMonitoringToastWindow();
            console.log("[NATIVE TOAST] Different-person toast suppressed; dedicated blocking screen is active");
          }

          safeSend(mainWindow, "detection-result", {
            source: "backend",
            persisted: true,
            assessmentId: payload.assessmentId,
            candidateId: payload.candidateId,
            examId: payload.examId,
            timestamp: payload.timestamp,
            result,
            backend: response.data,
          });
        } catch (error) {
          console.log(
            "[IPC] Detection post error",
            error?.response?.data || error.message,
          );

          safeSend(mainWindow, "detection-result", {
            source: "backend",
            persisted: false,
            error: error?.response?.data || error.message,
            assessmentId: payload.assessmentId,
            candidateId: payload.candidateId,
            examId: payload.examId,
            timestamp: payload.timestamp,
            result,
          });
        }
      }
    } catch (error) {
      console.log("[IPC] Detection error", error.message);

      safeSend(mainWindow, "detection-result", {
        source: "python-api",
        persisted: false,
        error: error.message,
        assessmentId: payload.assessmentId,
        candidateId: payload.candidateId,
        examId: payload.examId,
        timestamp: payload.timestamp,
      });
    }
    }
  async function drainWebcamFrameQueue() {
    if (webcamFrameProcessing) return;
    webcamFrameProcessing = true;
    try {
      while (newestPendingWebcamFrame) {
        const latest = newestPendingWebcamFrame;
        newestPendingWebcamFrame = null;
        await processLatestWebcamFrame(latest);
      }
    } finally {
      webcamFrameProcessing = false;
    }
  }
  ipcMain.on("webcam-frame", (_event, data) => {
    if (newestPendingWebcamFrame) droppedWebcamFrames += 1;
    newestPendingWebcamFrame = data;
    if (droppedWebcamFrames > 0 && droppedWebcamFrames % 10 === 0) {
      console.log("[IPC] stale webcam frames dropped", droppedWebcamFrames);
    }
    void drainWebcamFrameQueue();
  });

  ipcMain.on("webcam-audio", async (_event, data) => {
    const payload = normaliseAudioPayload(data);

    console.log("================================");
    console.log("[IPC] webcam-audio received");
    console.log("Assessment:", payload.assessmentId);
    console.log("Candidate :", payload.candidateId);
    console.log("Exam      :", payload.examId);
    console.log("Timestamp :", payload.timestamp);
    console.log("MimeType  :", payload.mimeType || "unknown");
    console.log("Size      :", payload.size || "unknown");
    console.log(
      "Audio     :",
      payload.audioChunk ? `${String(payload.audioChunk).length} chars` : "missing",
    );
    console.log("================================");

    if (payload.monitoringMode !== "full") {
      console.log("[IPC] Ignoring webcam-audio because monitoring mode is basic.");
      return;
    }
    if (!payload.audioChunk) {
      console.warn("[IPC] Ignoring webcam-audio because audio chunk is missing.");
      safeSend(mainWindow, "detection-result", {
        source: "electron-ipc",
        persisted: false,
        error: "Audio chunk is missing",
        assessmentId: payload.assessmentId,
        candidateId: payload.candidateId,
        examId: payload.examId,
        timestamp: payload.timestamp,
      });
      return;
    }

    if (!payload.assessmentId || !payload.candidateId || !payload.examId) {
      console.warn(
        "[IPC] Ignoring webcam-audio because identifiers are missing.",
        payload,
      );
      safeSend(mainWindow, "detection-result", {
        source: "electron-ipc",
        persisted: false,
        error: "Assessment, candidate, or exam id is missing",
        assessmentId: payload.assessmentId,
        candidateId: payload.candidateId,
        examId: payload.examId,
        timestamp: payload.timestamp,
      });
      return;
    }

    try {
      const audioResponse = await axios.post(
        `${DETECTION_URL}/detect/audio`,
        {
          audio_chunk: payload.audioChunk,
          candidate_id: payload.candidateId,
          exam_id: payload.examId,
        },
        { timeout: 15000 },
      );

      const result = {
        type: "audio",
        ...(audioResponse.data || {}),
      };

      console.log("[IPC] Python audio detection result", {
        assessmentId: payload.assessmentId,
        candidateId: payload.candidateId,
        examId: payload.examId,
        result,
      });

      safeSend(mainWindow, "detection-result", {
        source: "python-api-audio",
        persisted: false,
        assessmentId: payload.assessmentId,
        candidateId: payload.candidateId,
        examId: payload.examId,
        timestamp: payload.timestamp,
        result,
      });

      if (shouldIgnoreDetection(result)) {
        console.log("[IPC] Audio detection ignored for backend persistence", result.detail);
        return;
      }

      if (!payload.token) {
        console.warn(
          "[IPC] No auth token found on webcam-audio. Backend persistence skipped for now.",
          result,
        );
        safeSend(mainWindow, "detection-result", {
          source: "electron-ipc",
          persisted: false,
          reason: "Missing auth token. Audio detection was logged locally only.",
          assessmentId: payload.assessmentId,
          candidateId: payload.candidateId,
          examId: payload.examId,
          timestamp: payload.timestamp,
          result,
        });
        return;
      }

      try {
        const response = await axios.post(
          `${BACKEND_URL}/api/assessments/detect`,
          buildBackendDetectionPayload(payload, result),
          {
            headers: {
              Authorization: `Bearer ${payload.token}`,
            },
          },
        );

        console.log("[IPC] Audio detection persisted to backend", response.data);

        showNativeMonitoringToast(mainWindow, {
          ...response.data,
          category: response.data?.category || result.category,
          issue: response.data?.issue || result.issue,
          message: response.data?.message || result.message,
          candidate_action:
            response.data?.candidate_action || result.candidate_action,
        });

        safeSend(mainWindow, "detection-result", {
          source: "backend-audio",
          persisted: true,
          assessmentId: payload.assessmentId,
          candidateId: payload.candidateId,
          examId: payload.examId,
          timestamp: payload.timestamp,
          result,
          backend: response.data,
        });
      } catch (error) {
        console.log(
          "[IPC] Audio detection post error",
          error?.response?.data || error.message,
        );

        safeSend(mainWindow, "detection-result", {
          source: "backend-audio",
          persisted: false,
          error: error?.response?.data || error.message,
          assessmentId: payload.assessmentId,
          candidateId: payload.candidateId,
          examId: payload.examId,
          timestamp: payload.timestamp,
          result,
        });
      }
    } catch (error) {
      console.log("[IPC] Audio detection error", error?.response?.data || error.message);

      safeSend(mainWindow, "detection-result", {
        source: "python-api-audio",
        persisted: false,
        error: error?.response?.data || error.message,
        assessmentId: payload.assessmentId,
        candidateId: payload.candidateId,
        examId: payload.examId,
        timestamp: payload.timestamp,
      });
    }
  });

}

module.exports = registerIpcHandlers; 
