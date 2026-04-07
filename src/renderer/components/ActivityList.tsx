import React, { useEffect, useState } from "react";

/**
 * Activity list component.
 *
 * Fetches and displays activities from the main process via IPC.
 * Supports filtering by category and deletion of individual entries.
 * Automatically refreshes when the refreshKey prop changes.
 */

interface ActivityEntry {
  id: string;
  title: string;
  source: string;
  category: "work" | "communication" | "break" | "system" | "custom";
  timestamp: string;
  metadata?: Record<string, string>;
}

interface ActivityListProps {
  refreshKey: number;
  onRefresh: () => void;
}

const CATEGORY_BADGES: Record<string, string> = {
  work: "bg-blue-500/20 text-blue-400",
  communication: "bg-green-500/20 text-green-400",
  break: "bg-amber-500/20 text-amber-400",
  system: "bg-purple-500/20 text-purple-400",
  custom: "bg-pink-500/20 text-pink-400",
};

export default function ActivityList({ refreshKey, onRefresh }: ActivityListProps) {
  const [activities, setActivities] = useState<ActivityEntry[]>([]);
  const [filter, setFilter] = useState<string>("all");

  useEffect(() => {
    const load = async () => {
      try {
        const filterArg =
          filter === "all" ? undefined : { category: filter };
        const result = await window.electronAPI.listActivities(filterArg);
        setActivities(result);
      } catch {
        // IPC unavailable
      }
    };
    load();
  }, [refreshKey, filter]);

  const handleRemove = async (id: string) => {
    try {
      await window.electronAPI.removeActivity(id);
      onRefresh();
    } catch {
      // IPC unavailable
    }
  };

  return (
    <div className="bg-surface-800 rounded-xl border border-surface-700">
      {/* Header with filter */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-surface-700">
        <h3 className="text-sm font-semibold text-surface-50">
          Recent Activities
        </h3>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="bg-surface-900 border border-surface-700 rounded-lg px-2 py-1 text-xs text-surface-50 focus:outline-none focus:border-accent-500"
        >
          <option value="all">All Categories</option>
          <option value="work">Work</option>
          <option value="communication">Communication</option>
          <option value="break">Break</option>
          <option value="system">System</option>
          <option value="custom">Custom</option>
        </select>
      </div>

      {/* Activity entries */}
      <div className="divide-y divide-surface-700">
        {activities.length === 0 && (
          <div className="px-5 py-8 text-center text-sm text-surface-200">
            No activities logged yet. Use the form above to add one.
          </div>
        )}
        {activities.map((activity) => (
          <div
            key={activity.id}
            className="flex items-center justify-between px-5 py-3 hover:bg-surface-700/30 transition-colors group"
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-surface-50 truncate">
                  {activity.title}
                </span>
                <span
                  className={`px-2 py-0.5 text-xs rounded-full ${
                    CATEGORY_BADGES[activity.category]
                  }`}
                >
                  {activity.category}
                </span>
              </div>
              <div className="flex items-center gap-3 mt-0.5">
                <span className="text-xs text-surface-200">
                  {formatTimestamp(activity.timestamp)}
                </span>
                <span className="text-xs text-surface-200">
                  via {activity.source}
                </span>
              </div>
            </div>
            <button
              onClick={() => handleRemove(activity.id)}
              className="text-surface-200 hover:text-red-400 text-xs opacity-0 group-hover:opacity-100 transition-opacity ml-3"
              title="Remove activity"
            >
              Remove
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);

  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
