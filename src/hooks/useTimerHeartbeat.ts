import { useEffect } from "react";
import { AppState } from "react-native";
import { useTimerStore } from "../stores/timer";
import { useGoalsStore } from "../stores/goals";
import { hapticSuccess } from "../lib/haptics";
import { playChime } from "../lib/sound";
import { cancelScheduled, schedulePhaseEnd } from "../lib/notifications";
import {
  isAppBlockingAvailable,
  isBlocking,
  startBlocking,
  stopBlocking,
} from "../../modules/app-blocker";
import { isProNow } from "../stores/subscription";

/** Timer's own blocklist, plus the linked goal's own blocklist (if any), deduped. */
function effectiveBlockedApps(state: ReturnType<typeof useTimerStore.getState>): string[] {
  const goal = state.activeGoalId
    ? useGoalsStore.getState().goals.find((g) => g.id === state.activeGoalId)
    : null;
  if (!goal?.blockedApps.length) return state.blockedApps;
  return Array.from(new Set([...state.blockedApps, ...goal.blockedApps]));
}

/**
 * Keep the native app blocker exactly in sync with the timer: blocking is
 * active if and only if a focus phase is running and there are apps to
 * block (from the timer's own list, the linked goal's list, or both). The
 * native service also self-stops at endsAt, so even if JS is killed the
 * block still ends exactly when the timer reaches 0:00.
 */
function syncBlocker(): void {
  if (!isAppBlockingAvailable) return;
  const state = useTimerStore.getState();
  const apps = effectiveBlockedApps(state);
  const shouldBlock =
    state.status === "running" &&
    state.phase === "focus" &&
    state.endsAt !== null &&
    apps.length > 0 &&
    isProNow(); // app blocking is a Premium feature on paid builds

  if (shouldBlock && !isBlocking()) {
    startBlocking(apps, state.endsAt as number, state.phaseTotalMs);
  } else if (!shouldBlock && isBlocking()) {
    stopBlocking();
  }
}

function reconcile(): void {
  const store = useTimerStore.getState();
  const completed = store.evaluate();

  if (completed.length > 0) {
    hapticSuccess();
    void playChime();
    void cancelScheduled(store.notificationId);
    store.setNotificationId(null);

    // If the next phase auto-started, arm its end-of-phase notification.
    const state = useTimerStore.getState();
    if (state.status === "running" && state.endsAt) {
      void schedulePhaseEnd(
        state.phase === "focus" ? "focus" : "break",
        (state.endsAt - Date.now()) / 1000,
      ).then((id) => state.setNotificationId(id));
    }
  }

  syncBlocker();
}

/**
 * App-wide timer clock. Runs once at the root so sessions complete and get
 * recorded no matter which screen is open, and catches up instantly when the
 * app returns from the background.
 */
export function useTimerHeartbeat(): void {
  useEffect(() => {
    reconcile();
    const interval = setInterval(reconcile, 1000);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") reconcile();
    });
    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, []);
}
