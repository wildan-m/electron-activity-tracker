import React, { useEffect, useState, useCallback } from "react";
import ActivityList from "../components/ActivityList";
import NotificationCard from "../components/NotificationCard";

/**
 * Activity dashboard page.
 *
 * Displays a real-time overview of tracked activities including:
 * - Category breakdown statistics
 * - Quick-add activity form
 * - Recent activity list
 * - Session history cards
 */

interface CategoryStats {
  work: number;
  communication: number;
  break: number;
  system: number;
  custom: number;
}

interface SessionInfo {
  id: string;
  startedAt: string;
  endedAt: string | null;
  activityCount: number;
}

const CATEGORY_COLORS: Record<string, string> = {
  work: "bg-blue-500",
  communication: "bg-green-500",
  break: "bg-amber-500",
  system: "bg-purple-500",
  custom: "bg-pink-500",
};

const CATEGORY_LABELS: Record<string, string> = {
  work: "Work",
  communication: "Communication",
  break: "Break",
  system: "System",
  custom: "Custom",
};

export default function Dashboard() {
  const [stats, setStats] = useState<CategoryStats | null>(null);
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState<string>("work");
  const [newSource, setNewSource] = useState("manual");
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    const load = async () => {
      try {
        const [statsResult, sessionsResult] = await Promise.all([
          window.electronAPI.getActivityStats(),
          window.electronAPI.getSessionHistory(7),
        ]);
        setStats(statsResult);
        setSessions(sessionsResult);
      } catch {
        // IPC unavailable
      }
    };
    load();
  }, [refreshKey]);

  const handleAddActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    try {
      await window.electronAPI.addActivity({
        title: newTitle.trim(),
        source: newSource,
        category: newCategory as "work" | "communication" | "break" | "system" | "custom",
      });
      setNewTitle("");
      refresh();
    } catch {
      // IPC unavailable
    }
  };

  const handleSynthesizeNow = async () => {
    try {
      await window.electronAPI.triggerSynthesis();
    } catch {
      // IPC unavailable
    }
  };

  const totalActivities = stats
    ? Object.values(stats).reduce((a, b) => a + b, 0)
    : 0;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-surface-50">Dashboard</h2>
          <p className="text-sm text-surface-200 mt-1">
            Activity overview and tracking
          </p>
        </div>
        <button
          onClick={handleSynthesizeNow}
          className="px-4 py-2 bg-accent-600 hover:bg-accent-500 text-white text-sm font-medium rounded-lg transition-colors"
        >
          Summarize Now
        </button>
      </div>

      {/* Category stats cards */}
      {stats && (
        <div className="grid grid-cols-5 gap-3">
          {Object.entries(stats).map(([category, count]) => (
            <div
              key={category}
              className="bg-surface-800 rounded-xl p-4 border border-surface-700"
            >
              <div className="flex items-center gap-2 mb-2">
                <div className={`w-2.5 h-2.5 rounded-full ${CATEGORY_COLORS[category]}`} />
                <span className="text-xs text-surface-200 uppercase tracking-wider">
                  {CATEGORY_LABELS[category]}
                </span>
              </div>
              <div className="text-2xl font-bold text-surface-50">{count}</div>
              <div className="text-xs text-surface-200 mt-1">
                {totalActivities > 0
                  ? `${Math.round((count / totalActivities) * 100)}%`
                  : "0%"}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Quick-add activity form */}
      <div className="bg-surface-800 rounded-xl p-5 border border-surface-700">
        <h3 className="text-sm font-semibold text-surface-50 mb-3">
          Log Activity
        </h3>
        <form onSubmit={handleAddActivity} className="flex gap-3">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="What did you do?"
            className="flex-1 bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-sm text-surface-50 placeholder-surface-200 focus:outline-none focus:border-accent-500"
          />
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            className="bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-sm text-surface-50 focus:outline-none focus:border-accent-500"
          >
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newSource}
            onChange={(e) => setNewSource(e.target.value)}
            placeholder="Source"
            className="w-28 bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-sm text-surface-50 placeholder-surface-200 focus:outline-none focus:border-accent-500"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-accent-600 hover:bg-accent-500 text-white text-sm font-medium rounded-lg transition-colors"
          >
            Add
          </button>
        </form>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Activity list */}
        <div className="col-span-2">
          <ActivityList refreshKey={refreshKey} onRefresh={refresh} />
        </div>

        {/* Session history sidebar */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-surface-50">
            Recent Sessions
          </h3>
          {sessions.length === 0 && (
            <p className="text-sm text-surface-200">No previous sessions.</p>
          )}
          {sessions.map((session) => (
            <NotificationCard
              key={session.id}
              title={formatSessionDate(session.startedAt)}
              body={formatSessionSummary(session)}
              variant="compact"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function formatSessionDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function formatSessionSummary(session: SessionInfo): string {
  if (!session.endedAt) return `${session.activityCount} activities (in progress)`;
  const durationMs =
    new Date(session.endedAt).getTime() - new Date(session.startedAt).getTime();
  const minutes = Math.round(durationMs / 60000);
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours}h ${mins}m - ${session.activityCount} activities`;
}
