import React from "react";
import {
  HashRouter as Router,
  Routes,
  Route,
  NavLink,
} from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import Settings from "./pages/Settings";

/**
 * Root application component.
 *
 * Uses HashRouter (rather than BrowserRouter) because Electron loads
 * files from disk -- hash-based routing avoids issues with file:// URLs
 * and works reliably in both dev and production builds.
 */

const navItems = [
  { path: "/", label: "Dashboard", icon: "grid" },
  { path: "/settings", label: "Settings", icon: "settings" },
];

export default function App() {
  return (
    <Router>
      <div className="flex h-screen bg-surface-900 text-surface-50">
        {/* Sidebar navigation */}
        <nav className="w-56 bg-surface-800 border-r border-surface-700 flex flex-col">
          <div className="p-5 border-b border-surface-700">
            <h1 className="text-lg font-semibold text-accent-400 tracking-tight">
              Activity Tracker
            </h1>
            <p className="text-xs text-surface-200 mt-1">
              Desktop Notification Aggregator
            </p>
          </div>
          <div className="flex-1 py-3">
            {navItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/"}
                className={({ isActive }) =>
                  `flex items-center px-5 py-2.5 text-sm transition-colors ${
                    isActive
                      ? "text-accent-400 bg-surface-700/50 border-r-2 border-accent-500"
                      : "text-surface-200 hover:text-surface-50 hover:bg-surface-700/30"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>
          <div className="p-4 border-t border-surface-700">
            <SessionTimer />
          </div>
        </nav>

        {/* Main content area */}
        <main className="flex-1 overflow-y-auto">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/settings" element={<Settings />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

/**
 * Displays the current session duration in the sidebar footer.
 * Polls the main process every 10 seconds for the current session data.
 */
function SessionTimer() {
  const [duration, setDuration] = React.useState(0);

  React.useEffect(() => {
    const fetchDuration = async () => {
      try {
        const result = await window.electronAPI.getCurrentSession();
        setDuration(result.durationSeconds);
      } catch {
        // IPC not available (e.g., running in browser during dev)
      }
    };

    fetchDuration();
    const interval = setInterval(fetchDuration, 10000);
    return () => clearInterval(interval);
  }, []);

  const hours = Math.floor(duration / 3600);
  const minutes = Math.floor((duration % 3600) / 60);

  return (
    <div className="text-xs text-surface-200">
      <div className="text-surface-50 font-medium">Session Active</div>
      <div className="mt-0.5">
        {hours}h {minutes}m elapsed
      </div>
    </div>
  );
}
