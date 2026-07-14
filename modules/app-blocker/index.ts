import { Platform } from "react-native";

export interface InstalledApp {
  packageName: string;
  name: string;
}

interface AppBlockerNative {
  getInstalledApps(): InstalledApp[];
  hasUsagePermission(): boolean;
  requestUsagePermission(): void;
  hasOverlayPermission(): boolean;
  requestOverlayPermission(): void;
  startBlocking(packages: string[], endsAtMs: number, totalMs: number): boolean;
  stopBlocking(): void;
  isBlocking(): boolean;
  consumeBlockedAttempt(): string | null;
}

let native: AppBlockerNative | null = null;
if (Platform.OS === "android") {
  try {
    // Only present in dev/EAS builds — requireNativeModule throws in Expo Go.
    const { requireNativeModule } = require("expo-modules-core");
    native = requireNativeModule("AppBlocker") as AppBlockerNative;
  } catch {
    native = null;
  }
}

/** True when the native blocker is compiled into this binary (Android dev/EAS build). */
export const isAppBlockingAvailable = native !== null;

export function getInstalledApps(): InstalledApp[] {
  try {
    return native?.getInstalledApps() ?? [];
  } catch {
    return [];
  }
}

export function hasUsagePermission(): boolean {
  try {
    return native?.hasUsagePermission() ?? false;
  } catch {
    return false;
  }
}

export function requestUsagePermission(): void {
  try {
    native?.requestUsagePermission();
  } catch {}
}

/** Whether the app may draw the blocking overlay over other apps. */
export function hasOverlayPermission(): boolean {
  try {
    return native?.hasOverlayPermission() ?? false;
  } catch {
    return false;
  }
}

export function requestOverlayPermission(): void {
  try {
    native?.requestOverlayPermission();
  } catch {}
}

export function startBlocking(
  packages: string[],
  endsAtMs: number,
  totalMs: number,
): boolean {
  try {
    return native?.startBlocking(packages, endsAtMs, totalMs) ?? false;
  } catch {
    return false;
  }
}

export function stopBlocking(): void {
  try {
    native?.stopBlocking();
  } catch {}
}

export function isBlocking(): boolean {
  try {
    return native?.isBlocking() ?? false;
  } catch {
    return false;
  }
}

/** Package name of the last blocked launch attempt (cleared on read), or null. */
export function consumeBlockedAttempt(): string | null {
  try {
    return native?.consumeBlockedAttempt() ?? null;
  } catch {
    return null;
  }
}
