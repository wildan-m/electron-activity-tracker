import React from "react";

/**
 * Notification display card component.
 *
 * Used in the dashboard to render session history and notification previews.
 * Supports two variants:
 * - "default": full-size card with prominent styling
 * - "compact": smaller card for sidebar lists
 */

interface NotificationCardProps {
  title: string;
  body: string;
  variant?: "default" | "compact";
  onDismiss?: () => void;
}

export default function NotificationCard({
  title,
  body,
  variant = "default",
  onDismiss,
}: NotificationCardProps) {
  if (variant === "compact") {
    return (
      <div className="bg-surface-800 border border-surface-700 rounded-lg p-3 animate-fade-in">
        <div className="text-xs font-semibold text-accent-400 mb-1">
          {title}
        </div>
        <div className="text-xs text-surface-200 leading-relaxed">{body}</div>
      </div>
    );
  }

  return (
    <div className="bg-surface-800 border border-surface-700 rounded-xl p-4 animate-slide-in">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="text-xs font-semibold text-accent-400 uppercase tracking-wider mb-1.5">
            {title}
          </div>
          <div className="text-sm text-surface-200 leading-relaxed">
            {body}
          </div>
        </div>
        {onDismiss && (
          <button
            onClick={onDismiss}
            className="text-surface-200 hover:text-surface-50 ml-3 text-xs"
          >
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
}
