import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { zustandStorage } from "../lib/storage";
import type { TimerMode, TimerPhase } from "../types/models";
import { useSettingsStore } from "./settings";
import { useSessionsStore } from "./sessions";

export type TimerStatus = "idle" | "running" | "paused";

interface TimerState {
  mode: TimerMode;
  phase: TimerPhase;
  status: TimerStatus;
  /** epoch ms when the current phase ends (while running) */
  endsAt: number | null;
  /** ms left (while paused or idle) */
  remainingMs: number;
  /** total ms of the current phase */
  phaseTotalMs: number;
  /** focus sessions completed in the current cycle */
  cycleCount: number;
  /** ISO time the running phase started */
  phaseStartedAt: string | null;
  activeGoalId: string | null;
  /** id of the scheduled end-of-phase notification (native) */
  notificationId: string | null;
  /** package names of distracting apps that are blocked during a focus session */
  blockedApps: string[];

  setMode: (mode: TimerMode) => void;
  setActiveGoal: (goalId: string | null) => void;
  setBlockedApps: (apps: string[]) => void;
  start: () => void;
  pause: () => void;
  resume: () => void;
  restart: () => void;
  skipBreak: () => void;
  /**
   * Reconcile state with the clock. Returns the phases that completed since
   * the last call (usually 0 or 1; more if the app was backgrounded through
   * several auto-started phases).
   */
  evaluate: () => TimerPhase[];
  setNotificationId: (id: string | null) => void;
}

function phaseDurationMs(mode: TimerMode, phase: TimerPhase): number {
  const config = useSettingsStore.getState().modes[mode];
  const minutes =
    phase === "focus"
      ? config.focus
      : phase === "shortBreak"
        ? config.shortBreak
        : config.longBreak;
  return minutes * 60_000;
}

function nextPhaseAfterFocus(mode: TimerMode, cycleCount: number): TimerPhase {
  const { sessionsBeforeLongBreak } = useSettingsStore.getState().modes[mode];
  return cycleCount >= sessionsBeforeLongBreak ? "longBreak" : "shortBreak";
}

export const useTimerStore = create<TimerState>()(
  persist(
    (set, get) => ({
      mode: "pomodoro",
      phase: "focus",
      status: "idle",
      endsAt: null,
      remainingMs: phaseDurationMs("pomodoro", "focus"),
      phaseTotalMs: phaseDurationMs("pomodoro", "focus"),
      cycleCount: 0,
      phaseStartedAt: null,
      activeGoalId: null,
      notificationId: null,
      blockedApps: [],

      setMode: (mode) => {
        if (get().status !== "idle") return;
        const total = phaseDurationMs(mode, "focus");
        set({
          mode,
          phase: "focus",
          remainingMs: total,
          phaseTotalMs: total,
          cycleCount: 0,
        });
      },

      setActiveGoal: (activeGoalId) => set({ activeGoalId }),
      setBlockedApps: (blockedApps) => set({ blockedApps }),

      start: () => {
        const { mode, phase, status } = get();
        if (status === "running") return;
        const total = phaseDurationMs(mode, phase);
        set({
          status: "running",
          phaseTotalMs: total,
          remainingMs: total,
          endsAt: Date.now() + total,
          phaseStartedAt: new Date().toISOString(),
        });
      },

      pause: () => {
        const { status, endsAt } = get();
        if (status !== "running" || endsAt === null) return;
        set({
          status: "paused",
          remainingMs: Math.max(0, endsAt - Date.now()),
          endsAt: null,
        });
      },

      resume: () => {
        const { status, remainingMs } = get();
        if (status !== "paused") return;
        set({ status: "running", endsAt: Date.now() + remainingMs });
      },

      restart: () => {
        const { mode, phase } = get();
        const total = phaseDurationMs(mode, phase);
        set({
          status: "idle",
          endsAt: null,
          remainingMs: total,
          phaseTotalMs: total,
          phaseStartedAt: null,
        });
      },

      skipBreak: () => {
        const { phase, mode } = get();
        if (phase === "focus") return;
        const total = phaseDurationMs(mode, "focus");
        set({
          phase: "focus",
          status: "idle",
          endsAt: null,
          remainingMs: total,
          phaseTotalMs: total,
          phaseStartedAt: null,
        });
      },

      evaluate: () => {
        const completed: TimerPhase[] = [];
        // Loop to catch up on phases that auto-started while backgrounded.
        for (let guard = 0; guard < 24; guard++) {
          const state = get();
          if (state.status !== "running" || state.endsAt === null) break;
          if (Date.now() < state.endsAt) break;

          completed.push(state.phase);
          const settings = useSettingsStore.getState();
          const endedAtIso = new Date(state.endsAt).toISOString();

          if (state.phase === "focus") {
            useSessionsStore.getState().addSession({
              goalId: state.activeGoalId,
              mode: state.mode,
              kind: "focus",
              startedAt:
                state.phaseStartedAt ??
                new Date(state.endsAt - state.phaseTotalMs).toISOString(),
              endedAt: endedAtIso,
              duration: Math.round(state.phaseTotalMs / 60_000),
              completed: true,
            });
            const newCycle = state.cycleCount + 1;
            const next = nextPhaseAfterFocus(state.mode, newCycle);
            const isLong = next === "longBreak";
            const total = phaseDurationMs(state.mode, next);
            set({
              phase: next,
              cycleCount: isLong ? 0 : newCycle,
              phaseTotalMs: total,
              remainingMs: total,
              status: settings.autoStartBreak ? "running" : "idle",
              endsAt: settings.autoStartBreak ? state.endsAt + total : null,
              phaseStartedAt: settings.autoStartBreak ? endedAtIso : null,
            });
          } else {
            useSessionsStore.getState().addSession({
              goalId: state.activeGoalId,
              mode: state.mode,
              kind: "break",
              startedAt:
                state.phaseStartedAt ??
                new Date(state.endsAt - state.phaseTotalMs).toISOString(),
              endedAt: endedAtIso,
              duration: Math.round(state.phaseTotalMs / 60_000),
              completed: true,
            });
            const total = phaseDurationMs(state.mode, "focus");
            set({
              phase: "focus",
              phaseTotalMs: total,
              remainingMs: total,
              status: settings.autoStartNext ? "running" : "idle",
              endsAt: settings.autoStartNext ? state.endsAt + total : null,
              phaseStartedAt: settings.autoStartNext ? endedAtIso : null,
            });
          }
        }
        return completed;
      },

      setNotificationId: (notificationId) => set({ notificationId }),
    }),
    {
      name: "focus-timer",
      storage: createJSONStorage(() => zustandStorage),
      version: 1,
      migrate: (persisted, version) => {
        const state = persisted as Record<string, unknown>;
        if (version === 0 && Array.isArray(state?.allowedApps)) {
          state.blockedApps = state.allowedApps;
          delete state.allowedApps;
        }
        return state as unknown as TimerState;
      },
    },
  ),
);

/** ms remaining right now, regardless of status */
export function remainingNow(state: Pick<TimerState, "status" | "endsAt" | "remainingMs">): number {
  if (state.status === "running" && state.endsAt !== null) {
    return Math.max(0, state.endsAt - Date.now());
  }
  return state.remainingMs;
}
