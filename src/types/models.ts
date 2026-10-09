export type TimerMode = "pomodoro" | "deepwork" | "custom";
export type TimerPhase = "focus" | "shortBreak" | "longBreak";
export type SessionKind = "focus" | "break";
export type ThemePreference = "light" | "dark" | "system";
export type Language = "en" | "so" | "ar";

export interface ModeConfig {
  /** minutes */
  focus: number;
  shortBreak: number;
  longBreak: number;
  sessionsBeforeLongBreak: number;
}

export interface Goal {
  id: string;
  title: string;
  description: string;
  /** minutes per day */
  dailyTarget: number;
  /** minutes per week */
  weeklyTarget: number;
  /** ISO date (yyyy-MM-dd) or null */
  deadline: string | null;
  color: string;
  icon: string;
  completed: boolean;
  /** package names blocked whenever a focus session is linked to this goal */
  blockedApps: string[];
  /** repeat a custom reminder every N hours while this goal is active; null = off */
  reminderIntervalHours: number | null;
  /** custom reminder body, e.g. "Drink water" */
  reminderMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FocusSession {
  id: string;
  goalId: string | null;
  mode: TimerMode;
  kind: SessionKind;
  /** ISO datetime */
  startedAt: string;
  /** ISO datetime */
  endedAt: string;
  /** minutes actually completed */
  duration: number;
  completed: boolean;
}

export interface NotificationRecord {
  id: string;
  type: "session" | "break" | "dailyGoal" | "deadline" | "streak";
  title: string;
  body: string;
  scheduledFor: string;
  createdAt: string;
}

export interface Profile {
  id: string;
  email: string | null;
  fullName: string | null;
  avatarUrl: string | null;
}

export interface DayStat {
  /** yyyy-MM-dd */
  date: string;
  minutes: number;
  sessions: number;
}
