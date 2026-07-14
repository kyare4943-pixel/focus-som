import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { zustandStorage } from "../lib/storage";
import type {
  Language,
  ModeConfig,
  ThemePreference,
  TimerMode,
} from "../types/models";
import { deviceLanguage } from "../i18n";

export interface NotificationPrefs {
  sessions: boolean;
  breaks: boolean;
  dailyGoal: boolean;
  deadlines: boolean;
  streak: boolean;
}

export interface SettingsState {
  language: Language;
  theme: ThemePreference;
  dailyGoalMinutes: number;
  modes: Record<TimerMode, ModeConfig>;
  autoStartBreak: boolean;
  autoStartNext: boolean;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  notifications: NotificationPrefs;
  /** ISO timestamp of the last local change, for sync conflict resolution */
  updatedAt: string;

  setLanguage: (language: Language) => void;
  setTheme: (theme: ThemePreference) => void;
  setDailyGoalMinutes: (minutes: number) => void;
  setModeConfig: (mode: TimerMode, config: Partial<ModeConfig>) => void;
  setAutoStartBreak: (value: boolean) => void;
  setAutoStartNext: (value: boolean) => void;
  setSoundEnabled: (value: boolean) => void;
  setVibrationEnabled: (value: boolean) => void;
  setNotificationPref: (key: keyof NotificationPrefs, value: boolean) => void;
  /** Replace local settings from a remote snapshot (no updatedAt bump) */
  hydrateRemote: (partial: Partial<SettingsState>, updatedAt: string) => void;
}

export const DEFAULT_MODES: Record<TimerMode, ModeConfig> = {
  pomodoro: { focus: 25, shortBreak: 5, longBreak: 15, sessionsBeforeLongBreak: 4 },
  deepwork: { focus: 90, shortBreak: 15, longBreak: 30, sessionsBeforeLongBreak: 2 },
  custom: { focus: 45, shortBreak: 10, longBreak: 20, sessionsBeforeLongBreak: 3 },
};

function touch<T extends object>(partial: T): T & { updatedAt: string } {
  return { ...partial, updatedAt: new Date().toISOString() };
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      language: deviceLanguage(),
      theme: "system",
      dailyGoalMinutes: 120,
      modes: DEFAULT_MODES,
      autoStartBreak: true,
      autoStartNext: false,
      soundEnabled: true,
      vibrationEnabled: true,
      notifications: {
        sessions: true,
        breaks: true,
        dailyGoal: true,
        deadlines: true,
        streak: true,
      },
      updatedAt: new Date(0).toISOString(),

      setLanguage: (language) => set(touch({ language })),
      setTheme: (theme) => set(touch({ theme })),
      setDailyGoalMinutes: (dailyGoalMinutes) =>
        set(touch({ dailyGoalMinutes: clampMinutes(dailyGoalMinutes, 5, 960) })),
      setModeConfig: (mode, config) =>
        set((state) =>
          touch({
            modes: {
              ...state.modes,
              [mode]: sanitizeMode({ ...state.modes[mode], ...config }),
            },
          }),
        ),
      setAutoStartBreak: (autoStartBreak) => set(touch({ autoStartBreak })),
      setAutoStartNext: (autoStartNext) => set(touch({ autoStartNext })),
      setSoundEnabled: (soundEnabled) => set(touch({ soundEnabled })),
      setVibrationEnabled: (vibrationEnabled) => set(touch({ vibrationEnabled })),
      setNotificationPref: (key, value) =>
        set((state) =>
          touch({ notifications: { ...state.notifications, [key]: value } }),
        ),
      hydrateRemote: (partial, updatedAt) => set({ ...partial, updatedAt }),
    }),
    {
      name: "focus-settings",
      storage: createJSONStorage(() => zustandStorage),
    },
  ),
);

function clampMinutes(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function sanitizeMode(config: ModeConfig): ModeConfig {
  return {
    focus: clampMinutes(config.focus, 1, 480),
    shortBreak: clampMinutes(config.shortBreak, 1, 120),
    longBreak: clampMinutes(config.longBreak, 1, 180),
    sessionsBeforeLongBreak: clampMinutes(config.sessionsBeforeLongBreak, 1, 12),
  };
}
