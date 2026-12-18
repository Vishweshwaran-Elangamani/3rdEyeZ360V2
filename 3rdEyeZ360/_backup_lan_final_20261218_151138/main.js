const {
  app,
  BrowserWindow,
  Menu,
  dialog,
  screen,
  ipcMain,
  session,
} = require("electron");
const path = require("path");
const fs = require("fs");

const envPath = path.join(__dirname, "..", ".env");

if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (match && process.env[match[1]] === undefined) {
      process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  }
}
const fs = require("fs");

const envPath = path.join(__dirname, "..", ".env");

if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (match && process.env[match[1]] === undefined) {
      process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  }
}
const fs = require("fs");

const envPath = path.join(__dirname, "..", ".env");

if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (match && process.env[match[1]] === undefined) {
      process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  }
}
const { spawnPythonApi } = require("./services/python-spawner");
const registerIpcHandlers = require("./ipc");

if (process.env.NODE_ENV !== "development") {
  Menu.setApplicationMenu(null);
}

let mainWindow = null;
let pythonProcess = null;
let rendererReloadTimer = null;

//FullScreen-LockMode
// The fullscreen/kiosk switch is maintained in one common configuration file.
const { ACTIVE_EXAM_FULLSCREEN_ENABLED } = require("./fullscreen-config");

function getIconPath() {
  return path.join(
    __dirname,
    "..",
    "assets",
    "icons",
    "3rdeyez360-icon.ico"
  );
}

function getPreloadPath() {
  return path.join(__dirname, "preload.js");
}

function getProdHtmlPath() {
  return path.join(__dirname, "..", "dist-renderer", "index.html");
}

const TITLE_BAR_THEMES = {
  splash: { color: "#00000000", symbolColor: "#111827", height: 32 },
  app: { color: "#00000000", symbolColor: "#f8fafc", height: 32 },
};

function setTitleBarTheme(themeName = "app") {
  if (!mainWindow || mainWindow.isDestroyed()) return false;
  const theme = themeName === "splash" ? TITLE_BAR_THEMES.splash : TITLE_BAR_THEMES.app;
  mainWindow.setTitleBarOverlay(theme);
  return true;
}

function showMainWindowMaximized() {
  if (!mainWindow || mainWindow.isDestroyed()) return;

  if (mainWindow.isFullScreen()) {
    mainWindow.setFullScreen(false);
  }

  mainWindow.maximize();
  mainWindow.show();
  mainWindow.focus();

  setTimeout(() => {
    if (!mainWindow || mainWindow.isDestroyed()) return;

    if (!mainWindow.isMaximized()) {
      mainWindow.maximize();
    }
  }, 150);
}

const ASSESSMENT_WEB_SAFE_PROTOCOLS = new Set(["http:", "https:", "data:", "blob:", "about:"]);
function isBlockedAssessmentProtocol(value) {
  const raw = String(value || "").trim();
  if (!raw) return false;
  try { return !ASSESSMENT_WEB_SAFE_PROTOCOLS.has(new URL(raw).protocol.toLowerCase()); }
  catch { return /^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^(https?|data|blob|about):/i.test(raw); }
}
function configureAssessmentBrowserSession() {
  const assessmentSession = session.fromPartition("persist:assessment-browser");
  assessmentSession.setPermissionCheckHandler((_webContents, permission) => {
    if (permission === "openExternal") {
      console.log("[ASSESSMENT SESSION] blocked openExternal permission");
      return false;
    }
    return true;
  });
  assessmentSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    if (permission === "openExternal") {
      console.log("[ASSESSMENT SESSION] blocked openExternal request");
      callback(false);
      return;
    }
    // Teams web still needs camera and microphone permission.
    callback(true);
  });
  try {
    assessmentSession.webRequest.onBeforeRequest((details, callback) => {
      if (isBlockedAssessmentProtocol(details.url)) {
        console.log("[ASSESSMENT SESSION] blocked external application protocol", details.url);
        callback({ cancel: true });
        return;
      }
      callback({ cancel: false });
    });
  } catch (error) {
    console.log("[ASSESSMENT SESSION] protocol request guard unavailable", error.message);
  }
}
function createWindow() {
  const { workArea } = screen.getPrimaryDisplay();

  mainWindow = new BrowserWindow({
    x: workArea.x,
    y: workArea.y,
    width: workArea.width,
    height: workArea.height,
    minWidth: 1024,
    minHeight: 700,

    fullscreen: false,
    frame: true,
    resizable: true,
    movable: true,
    minimizable: true,
    maximizable: true,

    titleBarStyle: "hidden",
    titleBarOverlay: TITLE_BAR_THEMES.splash,

    autoHideMenuBar: true,
    show: false,
    backgroundColor: "#0f1117",
    title: "3rdEyeZ360",
    icon: getIconPath(),

    webPreferences: {
      preload: getPreloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
    },
  });

  // Debounce repeated Ctrl+R/F5 input. Multiple overlapping reloads can
  // temporarily destroy the renderer faster than Vite can recreate it.
  mainWindow.webContents.on("before-input-event", (event, input) => {
    const key = String(input.key || "").toLowerCase();
    const isRefresh =
      key === "f5" ||
      (input.control && key === "r") ||
      (input.meta && key === "r");

    if (!isRefresh) return;

    event.preventDefault();

    if (rendererReloadTimer) {
      clearTimeout(rendererReloadTimer);
    }

    rendererReloadTimer = setTimeout(() => {
      rendererReloadTimer = null;

      if (!mainWindow || mainWindow.isDestroyed()) return;

      setTitleBarTheme("app");
      mainWindow.webContents.reload();
    }, 300);
  });

  const restoreSecuredExamWindow = () => {
    if (
      !mainWindow ||
      mainWindow.isDestroyed() ||
      mainWindow.__examWindowMode !== true
    ) return;

    //FullScreen-LockMode
    if (!ACTIVE_EXAM_FULLSCREEN_ENABLED) {
      if (mainWindow.isKiosk()) mainWindow.setKiosk(false);
      if (mainWindow.isFullScreen()) mainWindow.setFullScreen(false);
      mainWindow.setAlwaysOnTop(false);
      mainWindow.setResizable(true);
      mainWindow.setMovable(true);
      mainWindow.setMinimizable(true);
      mainWindow.setMaximizable(true);
      mainWindow.show();
      return;
    }

    if (!mainWindow.isKiosk()) mainWindow.setKiosk(true);
    if (!mainWindow.isFullScreen()) mainWindow.setFullScreen(true);
    mainWindow.setAlwaysOnTop(true, "screen-saver", 1);
    mainWindow.show();
    mainWindow.focus();
    mainWindow.moveTop();
  };

  mainWindow.on("blur", () => {
    //FullScreen-LockMode
    if (!ACTIVE_EXAM_FULLSCREEN_ENABLED) return;
    if (mainWindow.__examWindowMode !== true) return;
    setTimeout(restoreSecuredExamWindow, 0);
    setTimeout(restoreSecuredExamWindow, 100);
  });

  mainWindow.on("leave-full-screen", () => {
    //FullScreen-LockMode
    if (!ACTIVE_EXAM_FULLSCREEN_ENABLED) return;
    if (mainWindow.__examWindowMode !== true) return;
    setTimeout(restoreSecuredExamWindow, 0);
  });

  mainWindow.webContents.on("did-start-loading", () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.setBackgroundColor("#0f1117");
  });

  mainWindow.webContents.on("render-process-gone", (_event, details) => {
    console.error("Renderer process gone:", details);
  });

  mainWindow.webContents.on("did-fail-load", (_event, code, desc, url) => {
    console.error("Main window failed to load:", { code, desc, url });
    showMainWindowMaximized();
  });

  mainWindow.once("ready-to-show", () => {
    showMainWindowMaximized();
  });

  if (process.env.NODE_ENV === "development") {
    const DEV_URL = "http://localhost:5173";

    const tryLoad = (retries = 10) => {
      if (!mainWindow || mainWindow.isDestroyed()) return;

      mainWindow.loadURL(DEV_URL).catch((err) => {
        if (retries > 0) {
          console.log(
            "Vite not ready, retrying...",
            retries,
            "retries left"
          );

          setTimeout(() => tryLoad(retries - 1), 1500);
        } else {
          console.error("Could not connect to Vite on port 5173", err);
          showMainWindowMaximized();
        }
      });
    };

    tryLoad();
  } else {
    mainWindow.loadFile(getProdHtmlPath()).catch((err) => {
      console.error("Failed to load production HTML:", err);
      showMainWindowMaximized();
    });
  }

  mainWindow.on("closed", () => {
    if (rendererReloadTimer) {
      clearTimeout(rendererReloadTimer);
      rendererReloadTimer = null;
    }

    mainWindow = null;
  });

  registerIpcHandlers(mainWindow);
}

ipcMain.on("set-title-bar-theme", (_event, themeName) => {
  setTitleBarTheme(themeName);
});

app.whenReady().then(() => {
  try {
    configureAssessmentBrowserSession();
    if (process.env.USE_REMOTE_BACKEND !== "true") { if (process.env.USE_REMOTE_BACKEND !== "true") { if (process.env.USE_REMOTE_BACKEND !== "true") { pythonProcess = spawnPythonApi(); } } }
    createWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  } catch (err) {
    console.error("Electron startup failed", err);
    dialog.showErrorBox("Startup Error", String(err?.message || err));
  }
});

app.on("window-all-closed", () => {
  if (pythonProcess) {
    try {
      pythonProcess.kill();
    } catch (e) {
      console.log("Failed to kill python process", e.message);
    }
  }

  if (process.platform !== "darwin") {
    app.quit();
  }
});

module.exports = {
  getMainWindow: () => mainWindow,
};