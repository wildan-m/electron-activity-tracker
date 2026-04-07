/**
 * Type declarations for the IPC bridge exposed via contextBridge.
 *
 * The preload script (src/preload/index.ts) exposes these methods on
 * window.electronAPI. This declaration file ensures the renderer code
 * gets full type safety when calling IPC methods.
 */

interface ElectronAPI {
  addActivity: (data: {
    title: string;
    source: string;
    category: "work" | "communication" | "break" | "system" | "custom";
    metadata?: Record<string, string>;
  }) => Promise<{
    id: string;
    title: string;
    source: string;
    category: string;
    timestamp: string;
    metadata?: Record<string, string>;
  }>;

  listActivities: (filter?: {
    category?: string;
    since?: string;
  }) => Promise<
    Array<{
      id: string;
      title: string;
      source: string;
      category: "work" | "communication" | "break" | "system" | "custom";
      timestamp: string;
      metadata?: Record<string, string>;
    }>
  >;

  updateActivity: (data: {
    id: string;
    updates: Record<string, unknown>;
  }) => Promise<boolean>;

  removeActivity: (id: string) => Promise<boolean>;

  getActivityStats: () => Promise<{
    work: number;
    communication: number;
    break: number;
    system: number;
    custom: number;
  }>;

  getCurrentSession: () => Promise<{
    session: {
      id: string;
      startedAt: string;
      endedAt: string | null;
      activityCount: number;
    } | null;
    durationSeconds: number;
  }>;

  getSessionHistory: (count?: number) => Promise<
    Array<{
      id: string;
      startedAt: string;
      endedAt: string | null;
      activityCount: number;
    }>
  >;

  getSessionSummary: () => Promise<string>;

  showNotification: (data: {
    title: string;
    body: string;
    duration?: number;
  }) => Promise<boolean>;

  dismissNotification: () => Promise<boolean>;

  triggerSynthesis: () => Promise<boolean>;

  getSettings: () => Promise<{
    synthesisIntervalMinutes: number;
    notificationDurationSeconds: number;
    showInactivityReminders: boolean;
    startMinimized: boolean;
    floatingWindowPosition: string;
  }>;

  updateSettings: (updates: Record<string, unknown>) => Promise<{
    synthesisIntervalMinutes: number;
    notificationDurationSeconds: number;
    showInactivityReminders: boolean;
    startMinimized: boolean;
    floatingWindowPosition: string;
  }>;

  resetSettings: () => Promise<{
    synthesisIntervalMinutes: number;
    notificationDurationSeconds: number;
    showInactivityReminders: boolean;
    startMinimized: boolean;
    floatingWindowPosition: string;
  }>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

export {};
