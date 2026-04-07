# Electron Activity Tracker

A desktop activity tracker that monitors system events, aggregates notifications from different sources, and displays floating summaries. Built with Electron, React, and TypeScript.

## Features

- **Floating Notification Overlays** - Frameless, always-on-top windows that display activity summaries at the corner of your screen with auto-dismiss and animation support
- **System Tray Integration** - Quick access to controls, session status, and settings from the system tray
- **Periodic Activity Synthesis** - Automatically summarizes recent activities every 5 minutes and surfaces insights via floating notifications
- **Session Tracking** - Tracks app launch/close timestamps with persistent storage, provides morning briefings and end-of-day summaries

## Architecture

```
src/
  main/               # Electron main process
    index.ts           # App lifecycle, tray setup, window management
    floating-window.ts # Floating notification window manager
    session-manager.ts # Session lifecycle and persistence
    activity-synthesizer.ts # Periodic activity synthesis
    ipc-handlers.ts    # IPC channel definitions and handlers
  renderer/            # React frontend
    App.tsx            # Root component with routing
    pages/
      Dashboard.tsx    # Activity dashboard with stats
      Settings.tsx     # Configuration page
    components/
      ActivityList.tsx      # Activity list display
      NotificationCard.tsx  # Notification card component
  preload/
    index.ts           # contextBridge IPC exposure
```

## Development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run dist
```

## Tech Stack

- Electron 28
- React 18
- TypeScript 5
- Tailwind CSS 3
- electron-builder
