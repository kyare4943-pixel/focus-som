import { useEffect, useRef } from "react";
import { AppState, type AppStateStatus, Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useTimerStore } from "../stores/timer";
import { useGoalsStore } from "../stores/goals";
import { labelForPackage } from "../lib/installedApps";
import { consumeBlockedAttempt, isAppBlockingAvailable } from "../../modules/app-blocker";

let reminderNotifId: string | null = null;

async function armReminder(blockedApps: string[]): Promise<void> {
  if (Platform.OS === "web") return;
  try {
    if (reminderNotifId) {
      await Notifications.cancelScheduledNotificationAsync(reminderNotifId);
      reminderNotifId = null;
    }
    const names =
      blockedApps.length > 0
        ? blockedApps
            .slice(0, 3)
            .map((id) => labelForPackage(id).name)
            .join(", ")
        : null;

    const body = names
      ? `${names}${blockedApps.length > 3 ? ` +${blockedApps.length - 3} more` : ""} ${blockedApps.length === 1 ? "is" : "are"} blocked right now. Return to Focus!`
      : "Return to Focus — your session is still running.";

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: "🔒 Focus session active",
        body,
        sound: false,
        sticky: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 30,
        repeats: true,
      },
    });
    reminderNotifId = id;
  } catch {
    // non-fatal — notifications may not be granted
  }
}

async function disarmReminder(): Promise<void> {
  if (!reminderNotifId) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(reminderNotifId);
    reminderNotifId = null;
  } catch {}
}

/**
 * If the native service just bounced the user out of a blocked app, show the
 * full-screen "Focus Mode is active" screen for that app.
 */
function maybeShowBlockedScreen(): void {
  if (!isAppBlockingAvailable) return;
  const pkg = consumeBlockedAttempt();
  if (!pkg) return;
  const { status, phase } = useTimerStore.getState();
  if (status === "running" && phase === "focus") {
    router.navigate({ pathname: "/blocked", params: { app: pkg } });
  }
}

/**
 * Soft-enforcement fallback for builds without the native blocker
 * (Expo Go, iOS): when the user leaves the app mid-focus-session a repeating
 * notification nags every 30 s until they return. On Android dev/EAS builds
 * the BlockerService does the hard enforcement and this stays quiet.
 */
export function useAppMonitor(): void {
  const prevState = useRef<AppStateStatus>(AppState.currentState);

  useEffect(() => {
    // Cold start: the bounce may have launched the app fresh — check once the
    // navigator is ready.
    const bootCheck = setTimeout(maybeShowBlockedScreen, 600);

    const sub = AppState.addEventListener("change", (next) => {
      const prev = prevState.current;
      prevState.current = next;

      if (next === "active") {
        // Returning to the foreground — was it a bounce from a blocked app?
        maybeShowBlockedScreen();
      }

      // Native blocker handles enforcement — no nag needed.
      if (isAppBlockingAvailable) return;

      const { status, phase, blockedApps, activeGoalId } = useTimerStore.getState();
      const isFocusing = status === "running" && phase === "focus";

      if (
        isFocusing &&
        prev === "active" &&
        (next === "background" || next === "inactive")
      ) {
        const goal = activeGoalId
          ? useGoalsStore.getState().goals.find((g) => g.id === activeGoalId)
          : null;
        const apps = goal?.blockedApps.length
          ? Array.from(new Set([...blockedApps, ...goal.blockedApps]))
          : blockedApps;
        void armReminder(apps);
      }

      if (next === "active") {
        void disarmReminder();
      }
    });

    return () => {
      clearTimeout(bootCheck);
      sub.remove();
      void disarmReminder();
    };
  }, []);
}
