import { contextBridge, ipcRenderer } from "electron";

/**
 * Preload script: exposes a typed IPC bridge to the renderer via contextBridge.
 *
 * This is the security boundary between the renderer (untrusted web content)
 * and the main process (full Node.js access). Only explicitly listed IPC
 * channels are exposed, preventing the renderer from making arbitrary
 * ipcRenderer calls.
 *
 * The renderer accesses these methods via `window.electronAPI.*`.
 * Each method wraps ipcRenderer.invoke(), which returns a Promise resolved
 * by the corresponding ipcMain.handle() in ipc-handlers.ts.
 */

const electronAPI = {
  // -- Activity Operations --
  addActivity: (data: {
    title: string;
    source: string;
    category: "work" | "communication" | "break" | "system" | "custom";
    metadata?: Record<string, string>;
  }) => ipcRenderer.invoke("activity:add", data),

  listActivities: (filter?: {
    category?: string;
    since?: string;
  }) => ipcRenderer.invoke("activity:list", filter),

  updateActivity: (data: {
    id: string;
    updates: Record<string, unknown>;
  }) => ipcRenderer.invoke("activity:update", data),

  removeActivity: (id: string) =>
    ipcRenderer.invoke("activity:remove", id),

  getActivityStats: () => ipcRenderer.invoke("activity:stats"),

  // -- Session Queries --
  getCurrentSession: () => ipcRenderer.invoke("session:current"),

  getSessionHistory: (count?: number) =>
    ipcRenderer.invoke("session:history", count),

  getSessionSummary: () => ipcRenderer.invoke("session:summary"),

  // -- Notification Triggers --
  showNotification: (data: {
    title: string;
    body: string;
    duration?: number;
  }) => ipcRenderer.invoke("notification:show", data),

  dismissNotification: () =>
    ipcRenderer.invoke("notification:dismiss"),

  triggerSynthesis: () =>
    ipcRenderer.invoke("notification:synthesize"),

  // -- Settings --
  getSettings: () => ipcRenderer.invoke("settings:get"),

  updateSettings: (updates: Record<string, unknown>) =>
    ipcRenderer.invoke("settings:update", updates),

  resetSettings: () => ipcRenderer.invoke("settings:reset"),
};

// Expose the API object on window.electronAPI
contextBridge.exposeInMainWorld("electronAPI", electronAPI);

// Type declaration for the renderer to consume
export type ElectronAPI = typeof electronAPI;
