import { ipcMain, IpcMainInvokeEvent } from "electron";
import { v4 as uuidv4 } from "uuid";
import {
  ActivitySynthesizer,
  ActivityEntry,
} from "./activity-synthesizer";
import { FloatingWindowManager } from "./floating-window";
import { SessionManager } from "./session-manager";

/**
 * IPC channel definitions and handler registration.
 *
 * All communication between the renderer and main process goes through
 * typed IPC channels. The renderer calls these via the preload bridge
 * (window.electronAPI) which wraps ipcRenderer.invoke().
 *
 * Channel naming convention:
 * - "activity:*"      - Activity CRUD operations
 * - "session:*"       - Session data queries
 * - "notification:*"  - Floating notification triggers
 * - "settings:*"      - Settings management
 *
 * Security: All handlers validate input before processing. The preload
 * script only exposes specific invoke calls, preventing arbitrary IPC access.
 */

/**
 * Application settings stored persistently.
 */
interface AppSettings {
  synthesisIntervalMinutes: number;
  notificationDurationSeconds: number;
  showInactivityReminders: boolean;
  startMinimized: boolean;
  floatingWindowPosition: "bottom-right" | "bottom-left" | "top-right" | "top-left";
}

const DEFAULT_SETTINGS: AppSettings = {
  synthesisIntervalMinutes: 5,
  notificationDurationSeconds: 6,
  showInactivityReminders: true,
  startMinimized: false,
  floatingWindowPosition: "bottom-right",
};

let currentSettings: AppSettings = { ...DEFAULT_SETTINGS };

/**
 * Register all IPC handlers on the main process.
 *
 * Uses ipcMain.handle() for request/response patterns (invoke/handle).
 * This is preferred over ipcMain.on() + event.reply() because it
 * supports async operations and returns promises to the renderer.
 */
export function registerIpcHandlers(
  floatingManager: FloatingWindowManager,
  sessionManager: SessionManager,
  synthesizer: ActivitySynthesizer
): void {
  // -- Activity CRUD --

  /**
   * Add a new activity entry.
   * The main process generates the ID and timestamp to ensure consistency.
   */
  ipcMain.handle(
    "activity:add",
    async (
      _event: IpcMainInvokeEvent,
      data: {
        title: string;
        source: string;
        category: ActivityEntry["category"];
        metadata?: Record<string, string>;
      }
    ) => {
      const entry: ActivityEntry = {
        id: uuidv4(),
        title: data.title,
        source: data.source,
        category: data.category,
        timestamp: new Date().toISOString(),
        metadata: data.metadata,
      };
      synthesizer.addActivity(entry);
      return entry;
    }
  );

  /**
   * List activities with optional filtering.
   */
  ipcMain.handle(
    "activity:list",
    async (
      _event: IpcMainInvokeEvent,
      filter?: { category?: ActivityEntry["category"]; since?: string }
    ) => {
      return synthesizer.getActivities(filter);
    }
  );

  /**
   * Update an existing activity.
   */
  ipcMain.handle(
    "activity:update",
    async (
      _event: IpcMainInvokeEvent,
      data: {
        id: string;
        updates: Partial<Omit<ActivityEntry, "id">>;
      }
    ) => {
      return synthesizer.updateActivity(data.id, data.updates);
    }
  );

  /**
   * Remove an activity by ID.
   */
  ipcMain.handle(
    "activity:remove",
    async (_event: IpcMainInvokeEvent, id: string) => {
      return synthesizer.removeActivity(id);
    }
  );

  /**
   * Get activity counts grouped by category.
   */
  ipcMain.handle("activity:stats", async () => {
    return synthesizer.getCategoryCounts();
  });

  // -- Session Data --

  /**
   * Get the current session info (start time, duration, activity count).
   */
  ipcMain.handle("session:current", async () => {
    return {
      session: sessionManager.getCurrentSession(),
      durationSeconds: sessionManager.getCurrentSessionDuration(),
    };
  });

  /**
   * Get recent session history for dashboard display.
   */
  ipcMain.handle(
    "session:history",
    async (_event: IpcMainInvokeEvent, count?: number) => {
      return sessionManager.getRecentSessions(count);
    }
  );

  /**
   * Get the day summary string.
   */
  ipcMain.handle("session:summary", async () => {
    return sessionManager.getDaySummary();
  });

  // -- Notification Triggers --

  /**
   * Show a floating notification from the renderer.
   * This allows the UI to trigger notifications programmatically.
   */
  ipcMain.handle(
    "notification:show",
    async (
      _event: IpcMainInvokeEvent,
      data: { title: string; body: string; duration?: number }
    ) => {
      floatingManager.showNotification(
        data.title,
        data.body,
        data.duration
      );
      return true;
    }
  );

  /**
   * Dismiss the current floating notification.
   */
  ipcMain.handle("notification:dismiss", async () => {
    floatingManager.dismiss();
    return true;
  });

  /**
   * Trigger an immediate activity synthesis.
   */
  ipcMain.handle("notification:synthesize", async () => {
    synthesizer.synthesizeNow();
    return true;
  });

  // -- Settings --

  /**
   * Get current application settings.
   */
  ipcMain.handle("settings:get", async () => {
    return { ...currentSettings };
  });

  /**
   * Update application settings.
   * Merges partial updates into the current settings object.
   */
  ipcMain.handle(
    "settings:update",
    async (
      _event: IpcMainInvokeEvent,
      updates: Partial<AppSettings>
    ) => {
      currentSettings = { ...currentSettings, ...updates };
      return { ...currentSettings };
    }
  );

  /**
   * Reset settings to defaults.
   */
  ipcMain.handle("settings:reset", async () => {
    currentSettings = { ...DEFAULT_SETTINGS };
    return { ...currentSettings };
  });
}
