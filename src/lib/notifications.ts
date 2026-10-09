import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import i18n from "../i18n";
import { useSettingsStore } from "../stores/settings";
import { enqueue } from "../sync/queue";
import { uuid } from "./uuid";
import type { Goal } from "../types/models";
import { daysUntil } from "./dates";

const isWeb = Platform.OS === "web";

export function configureNotificationHandler(): void {
  if (isWeb) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: useSettingsStore.getState().soundEnabled,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
  if (Platform.OS === "android") {
    void Notifications.setNotificationChannelAsync("focus", {
      name: "Focus",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#6366F1",
    });
  }
}

export async function ensureNotificationPermissions(): Promise<boolean> {
  if (isWeb) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

function log(type: "session" | "break" | "dailyGoal" | "deadline" | "streak", title: string, body: string, scheduledFor: Date): void {
  enqueue("notifications", "upsert", {
    id: uuid(),
    type,
    title,
    body,
    scheduled_for: scheduledFor.toISOString(),
    created_at: new Date().toISOString(),
  });
}

/** Schedule the end-of-phase alert so it fires even if the app is backgrounded. */
export async function schedulePhaseEnd(
  phase: "focus" | "break",
  secondsFromNow: number,
): Promise<string | null> {
  if (isWeb || secondsFromNow < 1) return null;
  const prefs = useSettingsStore.getState().notifications;
  if (phase === "focus" && !prefs.sessions) return null;
  if (phase === "break" && !prefs.breaks) return null;

  const title =
    phase === "focus"
      ? i18n.t("notifications.sessionEndTitle")
      : i18n.t("notifications.breakEndTitle");
  const body =
    phase === "focus" ? i18n.t("timer.focusEndedBody") : i18n.t("timer.breakEndedBody");

  const id = await Notifications.scheduleNotificationAsync({
    content: { title, body, sound: useSettingsStore.getState().soundEnabled },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: Math.max(1, Math.round(secondsFromNow)),
      channelId: "focus",
    },
  });
  log(phase === "focus" ? "session" : "break", title, body, new Date(Date.now() + secondsFromNow * 1000));
  return id;
}

export async function cancelScheduled(id: string | null): Promise<void> {
  if (isWeb || !id) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {
    // already fired or cancelled
  }
}

const DAILY_GOAL_ID = "daily-goal-reminder";
const STREAK_ID = "streak-reminder";

/** Daily reminder at 09:00 + streak protection at 20:00, per preferences. */
export async function syncRecurringReminders(): Promise<void> {
  if (isWeb) return;
  const prefs = useSettingsStore.getState().notifications;

  await Notifications.cancelScheduledNotificationAsync(DAILY_GOAL_ID).catch(() => {});
  await Notifications.cancelScheduledNotificationAsync(STREAK_ID).catch(() => {});

  if (prefs.dailyGoal) {
    await Notifications.scheduleNotificationAsync({
      identifier: DAILY_GOAL_ID,
      content: {
        title: i18n.t("notifications.dailyGoalTitle"),
        body: i18n.t("notifications.dailyGoalBody"),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 9,
        minute: 0,
        channelId: "focus",
      },
    });
  }
  if (prefs.streak) {
    await Notifications.scheduleNotificationAsync({
      identifier: STREAK_ID,
      content: {
        title: i18n.t("notifications.streakTitle"),
        body: i18n.t("notifications.streakBody"),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 20,
        minute: 0,
        channelId: "focus",
      },
    });
  }
}

/** One-shot reminder the day a goal is due (09:00). */
export async function scheduleDeadlineReminder(goal: Goal): Promise<void> {
  if (isWeb || !goal.deadline) return;
  if (!useSettingsStore.getState().notifications.deadlines) return;
  const days = daysUntil(goal.deadline);
  if (days < 0) return;
  const fireDate = new Date(`${goal.deadline}T09:00:00`);
  if (fireDate <= new Date()) return;

  const title = i18n.t("notifications.deadlineTitle");
  const body = i18n.t("notifications.deadlineBody", {
    title: goal.title,
    when: i18n.t("common.today"),
  });
  await Notifications.scheduleNotificationAsync({
    identifier: `deadline-${goal.id}`,
    content: { title, body },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: fireDate, channelId: "focus" },
  });
  log("deadline", title, body, fireDate);
}

export async function cancelDeadlineReminder(goalId: string): Promise<void> {
  if (isWeb) return;
  await Notifications.cancelScheduledNotificationAsync(`deadline-${goalId}`).catch(
    () => {},
  );
}

/**
 * Custom repeating reminder for a goal, e.g. every 3 hours "Drink water".
 * Re-schedules cleanly on every call (cancel-then-recreate), so editing a
 * goal's interval/message just works without leaking old timers.
 */
export async function scheduleGoalReminder(goal: Goal): Promise<void> {
  if (isWeb) return;
  await cancelGoalReminder(goal.id);
  if (!goal.reminderIntervalHours || !goal.reminderMessage?.trim()) return;
  if (!useSettingsStore.getState().notifications.dailyGoal) return;

  await Notifications.scheduleNotificationAsync({
    identifier: `goal-reminder-${goal.id}`,
    content: {
      title: goal.title,
      body: goal.reminderMessage.trim(),
      sound: useSettingsStore.getState().soundEnabled,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: Math.max(1, Math.round(goal.reminderIntervalHours * 3600)),
      repeats: true,
      channelId: "focus",
    },
  });
}

export async function cancelGoalReminder(goalId: string): Promise<void> {
  if (isWeb) return;
  await Notifications.cancelScheduledNotificationAsync(`goal-reminder-${goalId}`).catch(
    () => {},
  );
}
