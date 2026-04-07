import * as fs from "fs";
import * as path from "path";
import { app } from "electron";

/**
 * Session lifecycle manager.
 *
 * Tracks application usage sessions with start/end timestamps and persists
 * session history to disk using a JSON file in the app's userData directory.
 * This avoids a dependency on electron-store while following the same
 * persistent-storage pattern.
 *
 * Features:
 * - Morning briefing: summarizes yesterday's activity on first launch of the day
 * - Day summary: provides a session recap when the app is closed
 * - Session history: maintains a rolling log of past sessions
 */

interface Session {
  id: string;
  startedAt: string;
  endedAt: string | null;
  activityCount: number;
}

interface SessionStore {
  sessions: Session[];
  lastLaunchDate: string | null;
}

const MAX_STORED_SESSIONS = 90;

export class SessionManager {
  private storePath: string;
  private currentSession: Session | null = null;
  private store: SessionStore;

  constructor() {
    const userDataPath = app.getPath("userData");
    this.storePath = path.join(userDataPath, "sessions.json");
    this.store = this.loadStore();
  }

  /**
   * Start a new tracking session.
   * Records the current timestamp and generates a unique session ID.
   */
  startSession(): void {
    this.currentSession = {
      id: `session_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      startedAt: new Date().toISOString(),
      endedAt: null,
      activityCount: 0,
    };
  }

  /**
   * End the current session and persist it to the session store.
   * Called on app quit or explicit session end.
   */
  endSession(): void {
    if (!this.currentSession) return;

    this.currentSession.endedAt = new Date().toISOString();
    this.store.sessions.push(this.currentSession);

    // Trim old sessions to prevent unbounded growth
    if (this.store.sessions.length > MAX_STORED_SESSIONS) {
      this.store.sessions = this.store.sessions.slice(-MAX_STORED_SESSIONS);
    }

    this.store.lastLaunchDate = this.getDateString(new Date());
    this.saveStore();
    this.currentSession = null;
  }

  /**
   * Increment the activity counter for the current session.
   * Called each time a new activity is logged.
   */
  recordActivity(): void {
    if (this.currentSession) {
      this.currentSession.activityCount++;
    }
  }

  /**
   * Calculate the duration of the current session in seconds.
   */
  getCurrentSessionDuration(): number {
    if (!this.currentSession) return 0;
    const start = new Date(this.currentSession.startedAt).getTime();
    return Math.floor((Date.now() - start) / 1000);
  }

  /**
   * Generate a morning briefing message if this is the first launch today.
   * Returns null if the app was already launched today.
   *
   * The briefing summarizes yesterday's sessions: total time tracked,
   * number of activities, and number of sessions.
   */
  getMorningBriefing(): string | null {
    const today = this.getDateString(new Date());
    if (this.store.lastLaunchDate === today) {
      return null;
    }

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = this.getDateString(yesterday);

    const yesterdaySessions = this.store.sessions.filter((s) => {
      return s.startedAt.startsWith(yesterdayStr);
    });

    if (yesterdaySessions.length === 0) {
      return "No activity was tracked yesterday. Ready to start fresh.";
    }

    const totalMinutes = yesterdaySessions.reduce((acc, s) => {
      if (!s.endedAt) return acc;
      const duration =
        new Date(s.endedAt).getTime() - new Date(s.startedAt).getTime();
      return acc + duration / 60000;
    }, 0);

    const totalActivities = yesterdaySessions.reduce(
      (acc, s) => acc + s.activityCount,
      0
    );

    const hours = Math.floor(totalMinutes / 60);
    const mins = Math.round(totalMinutes % 60);

    return (
      `Yesterday: ${hours}h ${mins}m tracked across ` +
      `${yesterdaySessions.length} session(s), ` +
      `${totalActivities} activities logged.`
    );
  }

  /**
   * Generate a summary of the current session for the end-of-day report.
   */
  getDaySummary(): string {
    if (!this.currentSession) {
      return "No active session.";
    }

    const durationSec = this.getCurrentSessionDuration();
    const hours = Math.floor(durationSec / 3600);
    const minutes = Math.floor((durationSec % 3600) / 60);

    return (
      `Session duration: ${hours}h ${minutes}m. ` +
      `Activities logged: ${this.currentSession.activityCount}.`
    );
  }

  /**
   * Return a copy of recent session history for display in the dashboard.
   */
  getRecentSessions(count: number = 14): Session[] {
    return this.store.sessions.slice(-count).reverse();
  }

  /**
   * Get the current session metadata (or null if no session is active).
   */
  getCurrentSession(): Session | null {
    return this.currentSession ? { ...this.currentSession } : null;
  }

  // -- Persistence --

  private loadStore(): SessionStore {
    try {
      const data = fs.readFileSync(this.storePath, "utf-8");
      return JSON.parse(data) as SessionStore;
    } catch {
      return { sessions: [], lastLaunchDate: null };
    }
  }

  private saveStore(): void {
    try {
      const dir = path.dirname(this.storePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.storePath, JSON.stringify(this.store, null, 2));
    } catch (err) {
      console.error("Failed to save session store:", err);
    }
  }

  private getDateString(date: Date): string {
    return date.toISOString().split("T")[0];
  }
}
