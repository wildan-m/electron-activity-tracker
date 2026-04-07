import { FloatingWindowManager } from "./floating-window";
import { SessionManager } from "./session-manager";

/**
 * Activity synthesizer.
 *
 * Runs a periodic timer (default: every 5 minutes) that collects recent
 * activity entries, generates a summary, and triggers a floating notification
 * with insights about the user's recent work patterns.
 *
 * The synthesizer does not store activities itself -- it reads from the
 * in-memory activity log and delegates display to the FloatingWindowManager.
 */

export interface ActivityEntry {
  id: string;
  title: string;
  source: string;
  category: "work" | "communication" | "break" | "system" | "custom";
  timestamp: string;
  metadata?: Record<string, string>;
}

const SYNTHESIS_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_ACTIVITIES = 500;

export class ActivitySynthesizer {
  private activities: ActivityEntry[] = [];
  private intervalHandle: NodeJS.Timeout | null = null;
  private floatingManager: FloatingWindowManager;
  private sessionManager: SessionManager;

  constructor(
    floatingManager: FloatingWindowManager,
    sessionManager: SessionManager
  ) {
    this.floatingManager = floatingManager;
    this.sessionManager = sessionManager;
  }

  /**
   * Start the periodic synthesis timer.
   * The first synthesis runs after one full interval.
   */
  start(): void {
    if (this.intervalHandle) return;
    this.intervalHandle = setInterval(() => {
      this.synthesize();
    }, SYNTHESIS_INTERVAL_MS);
  }

  /**
   * Stop the periodic synthesis timer.
   */
  stop(): void {
    if (this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
  }

  /**
   * Add a new activity entry to the in-memory log.
   * Trims old entries when the log exceeds MAX_ACTIVITIES.
   */
  addActivity(entry: ActivityEntry): void {
    this.activities.push(entry);
    if (this.activities.length > MAX_ACTIVITIES) {
      this.activities = this.activities.slice(-MAX_ACTIVITIES);
    }
    this.sessionManager.recordActivity();
  }

  /**
   * Remove an activity by ID.
   */
  removeActivity(id: string): boolean {
    const index = this.activities.findIndex((a) => a.id === id);
    if (index === -1) return false;
    this.activities.splice(index, 1);
    return true;
  }

  /**
   * Update an existing activity entry.
   */
  updateActivity(
    id: string,
    updates: Partial<Omit<ActivityEntry, "id">>
  ): boolean {
    const activity = this.activities.find((a) => a.id === id);
    if (!activity) return false;
    Object.assign(activity, updates);
    return true;
  }

  /**
   * Get all activities, optionally filtered by category or time range.
   */
  getActivities(filter?: {
    category?: ActivityEntry["category"];
    since?: string;
  }): ActivityEntry[] {
    let result = [...this.activities];

    if (filter?.category) {
      result = result.filter((a) => a.category === filter.category);
    }

    if (filter?.since) {
      const sinceTime = new Date(filter.since).getTime();
      result = result.filter(
        (a) => new Date(a.timestamp).getTime() >= sinceTime
      );
    }

    return result.reverse(); // Most recent first
  }

  /**
   * Get activity counts grouped by category for the current session.
   */
  getCategoryCounts(): Record<ActivityEntry["category"], number> {
    const counts: Record<ActivityEntry["category"], number> = {
      work: 0,
      communication: 0,
      break: 0,
      system: 0,
      custom: 0,
    };

    for (const activity of this.activities) {
      counts[activity.category]++;
    }

    return counts;
  }

  /**
   * Trigger an immediate synthesis and show the result as a floating notification.
   * Called by the system tray "Summarize Now" action.
   */
  synthesizeNow(): void {
    this.synthesize();
  }

  /**
   * Core synthesis logic.
   *
   * Analyzes activities from the last 5 minutes and generates a human-readable
   * summary. The summary includes:
   * - Total number of recent activities
   * - Dominant category (what the user has been focused on)
   * - Session duration context
   */
  private synthesize(): void {
    const fiveMinutesAgo = new Date(
      Date.now() - SYNTHESIS_INTERVAL_MS
    ).toISOString();

    const recentActivities = this.activities.filter(
      (a) => a.timestamp >= fiveMinutesAgo
    );

    // Don't show notifications if there's nothing to report
    if (recentActivities.length === 0 && this.activities.length === 0) {
      return;
    }

    const sessionDuration = this.sessionManager.getCurrentSessionDuration();
    const sessionMinutes = Math.floor(sessionDuration / 60);

    if (recentActivities.length === 0) {
      // No recent activity -- nudge the user
      if (sessionMinutes > 10) {
        this.floatingManager.showNotification(
          "Activity Check",
          `No activity in the last 5 minutes. Session has been running for ${sessionMinutes}m.`
        );
      }
      return;
    }

    // Determine the dominant category in recent activities
    const categoryCount: Record<string, number> = {};
    for (const activity of recentActivities) {
      categoryCount[activity.category] =
        (categoryCount[activity.category] || 0) + 1;
    }

    const dominantCategory = Object.entries(categoryCount).sort(
      (a, b) => b[1] - a[1]
    )[0][0];

    const categoryLabels: Record<string, string> = {
      work: "focused work",
      communication: "communication",
      break: "taking breaks",
      system: "system events",
      custom: "custom activities",
    };

    const summary =
      `${recentActivities.length} activities in the last 5 min. ` +
      `Mostly ${categoryLabels[dominantCategory] || dominantCategory}. ` +
      `Session: ${sessionMinutes}m total.`;

    this.floatingManager.showNotification("Activity Summary", summary);
  }
}
