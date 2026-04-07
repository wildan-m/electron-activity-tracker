import React, { useEffect, useState } from "react";

/**
 * Settings page.
 *
 * Provides controls for configuring the activity tracker behavior.
 * All settings are persisted via IPC to the main process, which
 * stores them in the app's userData directory.
 */

interface AppSettings {
  synthesisIntervalMinutes: number;
  notificationDurationSeconds: number;
  showInactivityReminders: boolean;
  startMinimized: boolean;
  floatingWindowPosition: string;
}

export default function Settings() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const result = await window.electronAPI.getSettings();
        setSettings(result);
      } catch {
        // IPC unavailable -- use defaults for layout preview
        setSettings({
          synthesisIntervalMinutes: 5,
          notificationDurationSeconds: 6,
          showInactivityReminders: true,
          startMinimized: false,
          floatingWindowPosition: "bottom-right",
        });
      }
    };
    load();
  }, []);

  const handleSave = async () => {
    if (!settings) return;
    try {
      const updated = await window.electronAPI.updateSettings(settings);
      setSettings(updated);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      // IPC unavailable
    }
  };

  const handleReset = async () => {
    try {
      const defaults = await window.electronAPI.resetSettings();
      setSettings(defaults);
    } catch {
      // IPC unavailable
    }
  };

  if (!settings) {
    return (
      <div className="p-6">
        <p className="text-surface-200">Loading settings...</p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-surface-50">Settings</h2>
        <p className="text-sm text-surface-200 mt-1">
          Configure tracking and notification behavior
        </p>
      </div>

      <div className="space-y-5">
        {/* Synthesis interval */}
        <SettingRow
          label="Synthesis Interval"
          description="How often to generate activity summaries"
        >
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={60}
              value={settings.synthesisIntervalMinutes}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  synthesisIntervalMinutes: parseInt(e.target.value) || 5,
                })
              }
              className="w-20 bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-sm text-surface-50 focus:outline-none focus:border-accent-500"
            />
            <span className="text-sm text-surface-200">minutes</span>
          </div>
        </SettingRow>

        {/* Notification duration */}
        <SettingRow
          label="Notification Duration"
          description="How long floating notifications remain visible"
        >
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={2}
              max={30}
              value={settings.notificationDurationSeconds}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  notificationDurationSeconds: parseInt(e.target.value) || 6,
                })
              }
              className="w-20 bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-sm text-surface-50 focus:outline-none focus:border-accent-500"
            />
            <span className="text-sm text-surface-200">seconds</span>
          </div>
        </SettingRow>

        {/* Floating window position */}
        <SettingRow
          label="Notification Position"
          description="Screen corner for floating notification overlays"
        >
          <select
            value={settings.floatingWindowPosition}
            onChange={(e) =>
              setSettings({
                ...settings,
                floatingWindowPosition: e.target.value,
              })
            }
            className="bg-surface-900 border border-surface-700 rounded-lg px-3 py-2 text-sm text-surface-50 focus:outline-none focus:border-accent-500"
          >
            <option value="bottom-right">Bottom Right</option>
            <option value="bottom-left">Bottom Left</option>
            <option value="top-right">Top Right</option>
            <option value="top-left">Top Left</option>
          </select>
        </SettingRow>

        {/* Inactivity reminders toggle */}
        <SettingRow
          label="Inactivity Reminders"
          description="Show a notification when no activity is detected for a while"
        >
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={settings.showInactivityReminders}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  showInactivityReminders: e.target.checked,
                })
              }
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-accent-600"></div>
          </label>
        </SettingRow>

        {/* Start minimized toggle */}
        <SettingRow
          label="Start Minimized"
          description="Launch the app minimized to system tray"
        >
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={settings.startMinimized}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  startMinimized: e.target.checked,
                })
              }
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-accent-600"></div>
          </label>
        </SettingRow>
      </div>

      {/* Action buttons */}
      <div className="flex items-center gap-3 pt-4 border-t border-surface-700">
        <button
          onClick={handleSave}
          className="px-5 py-2 bg-accent-600 hover:bg-accent-500 text-white text-sm font-medium rounded-lg transition-colors"
        >
          {saved ? "Saved" : "Save Changes"}
        </button>
        <button
          onClick={handleReset}
          className="px-5 py-2 bg-surface-700 hover:bg-surface-200/20 text-surface-50 text-sm font-medium rounded-lg transition-colors"
        >
          Reset to Defaults
        </button>
      </div>
    </div>
  );
}

function SettingRow({
  label,
  description,
  children,
}: {
  label: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between bg-surface-800 rounded-xl p-4 border border-surface-700">
      <div>
        <div className="text-sm font-medium text-surface-50">{label}</div>
        <div className="text-xs text-surface-200 mt-0.5">{description}</div>
      </div>
      <div>{children}</div>
    </div>
  );
}
