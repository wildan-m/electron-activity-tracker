import {
  app,
  BrowserWindow,
  Menu,
  nativeImage,
  Tray,
} from "electron";
import * as path from "path";
import { registerIpcHandlers } from "./ipc-handlers";
import { FloatingWindowManager } from "./floating-window";
import { SessionManager } from "./session-manager";
import { ActivitySynthesizer } from "./activity-synthesizer";

/**
 * Main application controller.
 *
 * Responsibilities:
 * - Electron app lifecycle (ready, window-all-closed, activate)
 * - System tray setup with context menu
 * - Main BrowserWindow creation
 * - Coordination between subsystems (floating windows, session tracking, synthesis)
 *
 * IPC communication flows through ipc-handlers.ts which registers all
 * channel listeners on the main process side. The renderer communicates
 * via the preload bridge (contextBridge) rather than direct ipcRenderer access.
 */

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let floatingManager: FloatingWindowManager;
let sessionManager: SessionManager;
let synthesizer: ActivitySynthesizer;

const PRELOAD_PATH = path.join(__dirname, "../preload/index.js");
const isDev = !app.isPackaged;

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1100,
    height: 750,
    minWidth: 800,
    minHeight: 600,
    title: "Activity Tracker",
    backgroundColor: "#0f172a",
    webPreferences: {
      preload: PRELOAD_PATH,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  if (isDev) {
    win.loadURL("http://localhost:5173");
  } else {
    win.loadFile(path.join(__dirname, "../../index.html"));
  }

  win.on("close", (event) => {
    // Minimize to tray instead of quitting on window close.
    // The app stays alive in the system tray for background tracking.
    if (tray) {
      event.preventDefault();
      win.hide();
    }
  });

  win.on("closed", () => {
    mainWindow = null;
  });

  return win;
}

/**
 * Sets up the system tray icon and context menu.
 *
 * The tray provides quick access to:
 * - Show/hide the main window
 * - View current session duration
 * - Trigger an on-demand activity summary
 * - Quit the application
 */
function setupSystemTray(): void {
  // Use a 16x16 empty image as fallback; in production, replace with an icon asset
  const icon = nativeImage.createEmpty();
  tray = new Tray(icon);
  tray.setToolTip("Activity Tracker");

  const contextMenu = Menu.buildFromTemplate([
    {
      label: "Show Dashboard",
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        } else {
          mainWindow = createMainWindow();
        }
      },
    },
    {
      label: "Session Info",
      click: () => {
        const duration = sessionManager.getCurrentSessionDuration();
        const hours = Math.floor(duration / 3600);
        const minutes = Math.floor((duration % 3600) / 60);
        floatingManager.showNotification(
          "Session Active",
          `Running for ${hours}h ${minutes}m`
        );
      },
    },
    { type: "separator" },
    {
      label: "Summarize Now",
      click: () => {
        synthesizer.synthesizeNow();
      },
    },
    { type: "separator" },
    {
      label: "Quit",
      click: () => {
        // Record session end before quitting
        sessionManager.endSession();
        tray?.destroy();
        tray = null;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);

  // Clicking the tray icon toggles the main window
  tray.on("click", () => {
    if (mainWindow?.isVisible()) {
      mainWindow.hide();
    } else if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    } else {
      mainWindow = createMainWindow();
    }
  });
}

app.whenReady().then(() => {
  // Initialize subsystems before creating any windows.
  // Order matters: session manager and floating window manager are
  // dependencies of the synthesizer and IPC handlers.
  floatingManager = new FloatingWindowManager(PRELOAD_PATH);
  sessionManager = new SessionManager();
  synthesizer = new ActivitySynthesizer(floatingManager, sessionManager);

  // Register all IPC handlers so the renderer can communicate with the main process.
  // This must happen before any BrowserWindow loads its content.
  registerIpcHandlers(floatingManager, sessionManager, synthesizer);

  mainWindow = createMainWindow();
  setupSystemTray();

  // Start session tracking and the periodic synthesis timer
  sessionManager.startSession();
  synthesizer.start();

  // Show morning briefing if this is the first launch today
  const briefing = sessionManager.getMorningBriefing();
  if (briefing) {
    floatingManager.showNotification("Good Morning", briefing);
  }
});

// macOS: keep the app running when all windows are closed (tray is active)
app.on("window-all-closed", () => {
  if (process.platform !== "darwin" && !tray) {
    app.quit();
  }
});

// macOS: re-create the main window when the dock icon is clicked
app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    mainWindow = createMainWindow();
  }
});

app.on("before-quit", () => {
  sessionManager.endSession();
});
