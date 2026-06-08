# CAMS Mobile - Field Agent Recovery App Scaffold

This is the mobile application scaffold for debt collection agents, built using **React Native** and **Expo**. It includes the core offline-first synchronization logic using `@react-native-async-storage/async-storage`.

## Features
- **Offline Visitation Logging**: Collect visit outcomes, notes, and GPS coordinates while disconnected in remote areas.
- **Offline Cash Payment Capture**: Register customer cash payments with auto-reconciliation triggers.
- **AsyncStorage Queue Service**: Stores visit records in a sequential local queue and attempts background syncing when connection recovers.
- **Localhost Backend Sync**: Syncs queued items straight to Next.js API endpoints (`/api/activities` and `/api/payments`).

## Directory Structure
- `App.tsx`: Main simulator shell displaying caseload selections, connection status switches, and visit logging forms.
- `src/services/syncQueue.ts`: Sync Queue Service managing the local storage queue, fetch pushes, and database synchronizations.

## Installation & Running

1. **Install dependencies**:
   ```bash
   cd cams/mobile
   npm install
   ```

2. **Start Expo Packager**:
   ```bash
   npm run start
   ```
   *Note: Select `i` for iOS simulator, `a` for Android emulator, or scan the QR code using the Expo Go app on a physical device.*
