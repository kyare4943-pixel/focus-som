import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { zustandStorage } from "../lib/storage";
import { uuid } from "../lib/uuid";
import type { Goal } from "../types/models";
import { enqueue } from "../sync/queue";

export interface GoalDraft {
  title: string;
  description: string;
  dailyTarget: number;
  weeklyTarget: number;
  deadline: string | null;
  color: string;
  icon: string;
  blockedApps?: string[];
  reminderIntervalHours?: number | null;
  reminderMessage?: string | null;
}

interface GoalsState {
  goals: Goal[];
  addGoal: (draft: GoalDraft) => Goal;
  updateGoal: (id: string, patch: Partial<GoalDraft & { completed: boolean }>) => void;
  deleteGoal: (id: string) => void;
  setCompleted: (id: string, completed: boolean) => void;
  /** Merge remote rows (last-write-wins by updatedAt) */
  mergeRemote: (remote: Goal[]) => void;
  clearAll: () => void;
}

export const useGoalsStore = create<GoalsState>()(
  persist(
    (set, get) => ({
      goals: [],

      addGoal: (draft) => {
        const now = new Date().toISOString();
        const goal: Goal = {
          ...draft,
          id: uuid(),
          blockedApps: draft.blockedApps ?? [],
          reminderIntervalHours: draft.reminderIntervalHours ?? null,
          reminderMessage: draft.reminderMessage ?? null,
          completed: false,
          createdAt: now,
          updatedAt: now,
        };
        set({ goals: [goal, ...get().goals] });
        enqueue("goals", "upsert", goal);
        return goal;
      },

      updateGoal: (id, patch) => {
        set({
          goals: get().goals.map((g) =>
            g.id === id ? { ...g, ...patch, updatedAt: new Date().toISOString() } : g,
          ),
        });
        const updated = get().goals.find((g) => g.id === id);
        if (updated) enqueue("goals", "upsert", updated);
      },

      deleteGoal: (id) => {
        set({ goals: get().goals.filter((g) => g.id !== id) });
        enqueue("goals", "delete", { id });
      },

      setCompleted: (id, completed) => {
        get().updateGoal(id, { completed });
      },

      mergeRemote: (remote) => {
        const byId = new Map(get().goals.map((g) => [g.id, g]));
        for (const r of remote) {
          const local = byId.get(r.id);
          if (!local || r.updatedAt > local.updatedAt) byId.set(r.id, r);
        }
        set({
          goals: [...byId.values()].sort((a, b) =>
            b.createdAt.localeCompare(a.createdAt),
          ),
        });
      },

      clearAll: () => set({ goals: [] }),
    }),
    {
      name: "focus-goals",
      storage: createJSONStorage(() => zustandStorage),
    },
  ),
);
