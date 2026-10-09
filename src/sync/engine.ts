import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { useAuthStore } from "../stores/auth";
import { useGoalsStore } from "../stores/goals";
import { useSessionsStore } from "../stores/sessions";
import { useSettingsStore } from "../stores/settings";
import { isProNow, useSubscriptionStore } from "../stores/subscription";
import { useSyncQueue, type SyncOp } from "./queue";
import type { FocusSession, Goal } from "../types/models";

let online = true;
let flushing = false;

export function setOnline(value: boolean): void {
  online = value;
  if (value) void flushQueue();
}

export function isOnline(): boolean {
  return online;
}

function userId(): string | null {
  return useAuthStore.getState().session?.user.id ?? null;
}

function canSync(): boolean {
  // Cloud sync is a Premium feature on paid builds. On the Play build
  // (payments disabled) isProNow() is always true, so sync is free there.
  return isSupabaseConfigured && online && userId() !== null && isProNow();
}

/* ---------- row mapping ---------- */

function goalToRow(g: Goal, uid: string) {
  return {
    id: g.id,
    user_id: uid,
    title: g.title,
    description: g.description,
    daily_target: g.dailyTarget,
    weekly_target: g.weeklyTarget,
    deadline: g.deadline,
    color: g.color,
    icon: g.icon,
    completed: g.completed,
    blocked_apps: g.blockedApps,
    reminder_interval_hours: g.reminderIntervalHours,
    reminder_message: g.reminderMessage,
    created_at: g.createdAt,
    updated_at: g.updatedAt,
  };
}

function rowToGoal(r: Record<string, any>): Goal {
  return {
    id: r.id,
    title: r.title ?? "",
    description: r.description ?? "",
    dailyTarget: r.daily_target ?? 30,
    weeklyTarget: r.weekly_target ?? 150,
    deadline: r.deadline ?? null,
    color: r.color ?? "#6366F1",
    icon: r.icon ?? "flag",
    completed: !!r.completed,
    blockedApps: Array.isArray(r.blocked_apps) ? r.blocked_apps : [],
    reminderIntervalHours: r.reminder_interval_hours ?? null,
    reminderMessage: r.reminder_message ?? null,
    createdAt: r.created_at ?? new Date().toISOString(),
    updatedAt: r.updated_at ?? new Date().toISOString(),
  };
}

function sessionToRow(s: FocusSession, uid: string) {
  return {
    id: s.id,
    user_id: uid,
    goal_id: s.goalId,
    mode: s.mode,
    kind: s.kind,
    started_at: s.startedAt,
    ended_at: s.endedAt,
    duration: s.duration,
    completed: s.completed,
  };
}

function rowToSession(r: Record<string, any>): FocusSession {
  return {
    id: r.id,
    goalId: r.goal_id ?? null,
    mode: r.mode ?? "custom",
    kind: r.kind ?? "focus",
    startedAt: r.started_at,
    endedAt: r.ended_at,
    duration: r.duration ?? 0,
    completed: !!r.completed,
  };
}

function settingsToRow(uid: string) {
  const s = useSettingsStore.getState();
  return {
    user_id: uid,
    language: s.language,
    theme: s.theme,
    daily_goal_minutes: s.dailyGoalMinutes,
    modes: s.modes,
    auto_start_break: s.autoStartBreak,
    auto_start_next: s.autoStartNext,
    sound_enabled: s.soundEnabled,
    vibration_enabled: s.vibrationEnabled,
    notification_prefs: s.notifications,
    updated_at: s.updatedAt,
  };
}

/* ---------- push ---------- */

async function pushOp(op: SyncOp, uid: string): Promise<void> {
  switch (op.table) {
    case "goals": {
      if (op.op === "delete") {
        const { id } = op.payload as { id: string };
        await supabase.from("goals").delete().eq("id", id).eq("user_id", uid);
      } else {
        await supabase.from("goals").upsert(goalToRow(op.payload as Goal, uid));
      }
      break;
    }
    case "focus_sessions": {
      await supabase
        .from("focus_sessions")
        .upsert(sessionToRow(op.payload as unknown as FocusSession, uid));
      break;
    }
    case "user_settings": {
      await supabase.from("user_settings").upsert(settingsToRow(uid));
      break;
    }
    case "statistics": {
      const stat = op.payload as { date: string; minutes: number; sessions: number };
      await supabase.from("statistics").upsert(
        {
          user_id: uid,
          date: stat.date,
          minutes: stat.minutes,
          sessions: stat.sessions,
        },
        { onConflict: "user_id,date" },
      );
      break;
    }
    case "notifications": {
      await supabase.from("notifications").upsert({ ...op.payload, user_id: uid });
      break;
    }
  }
}

export async function flushQueue(): Promise<void> {
  if (flushing || !canSync()) return;
  const uid = userId();
  if (!uid) return;
  flushing = true;
  try {
    const { ops, remove } = useSyncQueue.getState();
    for (const op of ops) {
      try {
        await pushOp(op, uid);
        remove([op.id]);
      } catch {
        break; // keep order; retry on next flush
      }
    }
  } finally {
    flushing = false;
  }
}

/* ---------- pull ---------- */

export async function pullAll(): Promise<void> {
  if (!canSync()) return;
  const uid = userId();
  if (!uid) return;

  const [goalsRes, sessionsRes, settingsRes, profileRes] = await Promise.all([
    supabase.from("goals").select("*").eq("user_id", uid),
    supabase
      .from("focus_sessions")
      .select("*")
      .eq("user_id", uid)
      .order("started_at", { ascending: false })
      .limit(2000),
    supabase.from("user_settings").select("*").eq("user_id", uid).maybeSingle(),
    supabase.from("profiles").select("*").eq("id", uid).maybeSingle(),
  ]);

  if (goalsRes.data) {
    useGoalsStore.getState().mergeRemote(goalsRes.data.map(rowToGoal));
  }
  if (sessionsRes.data) {
    useSessionsStore.getState().mergeRemote(sessionsRes.data.map(rowToSession));
  }
  if (settingsRes.data) {
    const local = useSettingsStore.getState();
    const remoteUpdated = settingsRes.data.updated_at ?? new Date(0).toISOString();
    if (remoteUpdated > local.updatedAt) {
      useSettingsStore.getState().hydrateRemote(
        {
          language: settingsRes.data.language ?? local.language,
          theme: settingsRes.data.theme ?? local.theme,
          dailyGoalMinutes: settingsRes.data.daily_goal_minutes ?? local.dailyGoalMinutes,
          modes: settingsRes.data.modes ?? local.modes,
          autoStartBreak: settingsRes.data.auto_start_break ?? local.autoStartBreak,
          autoStartNext: settingsRes.data.auto_start_next ?? local.autoStartNext,
          soundEnabled: settingsRes.data.sound_enabled ?? local.soundEnabled,
          vibrationEnabled: settingsRes.data.vibration_enabled ?? local.vibrationEnabled,
          notifications: settingsRes.data.notification_prefs ?? local.notifications,
        },
        remoteUpdated,
      );
    }
  }
  if (profileRes.data) {
    useAuthStore.getState().setProfile({
      id: profileRes.data.id,
      email: profileRes.data.email ?? null,
      fullName: profileRes.data.full_name ?? null,
      avatarUrl: profileRes.data.avatar_url ?? null,
    });
  }
}

/* ---------- realtime ---------- */

let channelActive = false;

export function subscribeRealtime(): void {
  if (!canSync() || channelActive) return;
  const uid = userId();
  if (!uid) return;
  channelActive = true;

  supabase
    .channel("focus-sync")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "goals", filter: `user_id=eq.${uid}` },
      (payload) => {
        if (payload.eventType === "DELETE") {
          const id = (payload.old as { id?: string }).id;
          if (id) {
            useGoalsStore.setState((s) => ({
              goals: s.goals.filter((g) => g.id !== id),
            }));
          }
        } else {
          useGoalsStore.getState().mergeRemote([rowToGoal(payload.new as never)]);
        }
      },
    )
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "focus_sessions",
        filter: `user_id=eq.${uid}`,
      },
      (payload) => {
        useSessionsStore.getState().mergeRemote([rowToSession(payload.new as never)]);
      },
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "subscriptions",
        filter: `user_id=eq.${uid}`,
      },
      (payload) => {
        const wasPro = isProNow();
        useSubscriptionStore.getState().setFromRemote(payload.new as never);
        // Sync may have just unlocked — drain the queue and pull.
        if (!wasPro && isProNow()) {
          void pullAll().then(() => flushQueue());
        }
      },
    )
    .subscribe();
}

export function unsubscribeRealtime(): void {
  if (!channelActive) return;
  void supabase.removeAllChannels();
  channelActive = false;
}

/** Push local settings whenever they change (debounced). */
let settingsTimer: ReturnType<typeof setTimeout> | null = null;

export function watchSettingsForSync(): () => void {
  return useSettingsStore.subscribe((state, prev) => {
    if (state.updatedAt === prev.updatedAt) return;
    if (settingsTimer) clearTimeout(settingsTimer);
    settingsTimer = setTimeout(() => {
      const { enqueue } = require("./queue") as typeof import("./queue");
      enqueue("user_settings", "upsert", {});
    }, 1500);
  });
}
