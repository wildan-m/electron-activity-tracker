import { BrowserWindow, screen } from "electron";
import * as path from "path";

/**
 * Floating notification window manager.
 *
 * Creates frameless, always-on-top, transparent BrowserWindows that appear
 * in the bottom-right corner of the primary display. These windows act as
 * floating overlays for activity summaries and notifications.
 *
 * Key BrowserWindow configuration for floating overlays:
 * - `frame: false` removes the title bar and native chrome
 * - `alwaysOnTop: true` keeps the window above all other windows
 * - `transparent: true` allows CSS-driven shapes and transparency
 * - `skipTaskbar: true` prevents clutter in the taskbar
 * - `focusable: false` prevents the overlay from stealing focus
 *
 * The manager handles a queue of notifications and displays them one at a time,
 * with configurable auto-dismiss timing and cooldown between notifications.
 */

interface NotificationEntry {
  title: string;
  body: string;
  duration: number;
}

const WINDOW_WIDTH = 380;
const WINDOW_HEIGHT = 160;
const MARGIN = 16;
const DEFAULT_DURATION_MS = 6000;
const COOLDOWN_MS = 1500;

export class FloatingWindowManager {
  private window: BrowserWindow | null = null;
  private queue: NotificationEntry[] = [];
  private isShowing = false;
  private dismissTimer: NodeJS.Timeout | null = null;
  private cooldownTimer: NodeJS.Timeout | null = null;
  private preloadPath: string;

  constructor(preloadPath: string) {
    this.preloadPath = preloadPath;
  }

  /**
   * Enqueue a notification for display.
   * If no notification is currently visible and cooldown has elapsed,
   * the notification is shown immediately. Otherwise, it enters the queue.
   */
  showNotification(
    title: string,
    body: string,
    duration: number = DEFAULT_DURATION_MS
  ): void {
    this.queue.push({ title, body, duration });
    if (!this.isShowing && !this.cooldownTimer) {
      this.showNext();
    }
  }

  /**
   * Immediately dismiss the current notification and process the next in queue.
   */
  dismiss(): void {
    this.clearDismissTimer();
    this.hideWindow();
  }

  /**
   * Clean up all windows and timers. Call this on app shutdown.
   */
  destroy(): void {
    this.clearDismissTimer();
    if (this.cooldownTimer) {
      clearTimeout(this.cooldownTimer);
      this.cooldownTimer = null;
    }
    if (this.window && !this.window.isDestroyed()) {
      this.window.destroy();
    }
    this.window = null;
    this.queue = [];
  }

  /**
   * Creates the floating BrowserWindow if it doesn't exist.
   *
   * The window is positioned at the bottom-right corner of the primary display,
   * offset by a margin. It loads a minimal HTML page that receives notification
   * content via IPC.
   */
  private ensureWindow(): BrowserWindow {
    if (this.window && !this.window.isDestroyed()) {
      return this.window;
    }

    const { width: screenWidth, height: screenHeight } =
      screen.getPrimaryDisplay().workAreaSize;

    this.window = new BrowserWindow({
      width: WINDOW_WIDTH,
      height: WINDOW_HEIGHT,
      // Position at bottom-right corner with margin offset
      x: screenWidth - WINDOW_WIDTH - MARGIN,
      y: screenHeight - WINDOW_HEIGHT - MARGIN,
      frame: false,
      alwaysOnTop: true,
      transparent: true,
      skipTaskbar: true,
      focusable: false,
      resizable: false,
      show: false,
      webPreferences: {
        preload: this.preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
      },
    });

    // Prevent the floating window from appearing in Alt+Tab / Mission Control
    this.window.setVisibleOnAllWorkspaces(true, {
      visibleOnFullScreen: true,
    });

    // Load the inline notification HTML.
    // In production this would be a dedicated HTML file; here we use a data URI
    // for self-containment.
    const notificationHtml = this.buildNotificationHtml();
    this.window.loadURL(
      `data:text/html;charset=utf-8,${encodeURIComponent(notificationHtml)}`
    );

    this.window.on("closed", () => {
      this.window = null;
      this.isShowing = false;
    });

    return this.window;
  }

  /**
   * Display the next queued notification.
   */
  private showNext(): void {
    const entry = this.queue.shift();
    if (!entry) {
      this.isShowing = false;
      return;
    }

    this.isShowing = true;
    const win = this.ensureWindow();

    // Send notification content to the renderer via webContents.
    // The floating window's renderer listens for this message to update the DOM.
    win.webContents.once("did-finish-load", () => {
      win.webContents.send("floating:show", {
        title: entry.title,
        body: entry.body,
      });
    });

    // If already loaded, send immediately
    if (!win.webContents.isLoading()) {
      win.webContents.send("floating:show", {
        title: entry.title,
        body: entry.body,
      });
    }

    win.showInactive();

    // Reposition in case the display configuration changed
    this.repositionWindow();

    // Auto-dismiss after the configured duration
    this.dismissTimer = setTimeout(() => {
      this.hideWindow();
    }, entry.duration);
  }

  /**
   * Hide the window and start cooldown before showing the next notification.
   * The cooldown prevents rapid-fire notifications from being overwhelming.
   */
  private hideWindow(): void {
    this.isShowing = false;
    this.clearDismissTimer();

    if (this.window && !this.window.isDestroyed()) {
      this.window.hide();
    }

    // Cooldown period between consecutive notifications
    this.cooldownTimer = setTimeout(() => {
      this.cooldownTimer = null;
      if (this.queue.length > 0) {
        this.showNext();
      }
    }, COOLDOWN_MS);
  }

  /**
   * Update the window position to the bottom-right corner.
   * Called when showing a notification to account for display changes.
   */
  private repositionWindow(): void {
    if (!this.window || this.window.isDestroyed()) return;

    const { width: screenWidth, height: screenHeight } =
      screen.getPrimaryDisplay().workAreaSize;

    this.window.setPosition(
      screenWidth - WINDOW_WIDTH - MARGIN,
      screenHeight - WINDOW_HEIGHT - MARGIN
    );
  }

  private clearDismissTimer(): void {
    if (this.dismissTimer) {
      clearTimeout(this.dismissTimer);
      this.dismissTimer = null;
    }
  }

  /**
   * Build the HTML for the floating notification overlay.
   * Uses inline styles for the transparent frameless window.
   */
  private buildNotificationHtml(): string {
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      background: transparent;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      overflow: hidden;
      -webkit-app-region: no-drag;
    }
    .notification {
      background: rgba(15, 23, 42, 0.95);
      border: 1px solid rgba(96, 165, 250, 0.3);
      border-radius: 12px;
      padding: 16px 20px;
      color: #f1f5f9;
      backdrop-filter: blur(12px);
      animation: slideIn 300ms ease-out;
      max-height: 140px;
      overflow: hidden;
    }
    .notification.hiding {
      animation: slideOut 300ms ease-in forwards;
    }
    .title {
      font-size: 13px;
      font-weight: 600;
      color: #60a5fa;
      margin-bottom: 6px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .body {
      font-size: 14px;
      line-height: 1.5;
      color: #e2e8f0;
    }
    @keyframes slideIn {
      from { transform: translateX(100%); opacity: 0; }
      to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
      from { transform: translateX(0); opacity: 1; }
      to { transform: translateX(100%); opacity: 0; }
    }
  </style>
</head>
<body>
  <div class="notification" id="card">
    <div class="title" id="title"></div>
    <div class="body" id="body"></div>
  </div>
  <script>
    const { ipcRenderer } = require('electron');
    ipcRenderer.on('floating:show', (_, data) => {
      document.getElementById('title').textContent = data.title;
      document.getElementById('body').textContent = data.body;
      const card = document.getElementById('card');
      card.classList.remove('hiding');
      void card.offsetWidth;
      card.style.animation = 'none';
      void card.offsetWidth;
      card.style.animation = '';
    });
  </script>
</body>
</html>`;
  }
}
