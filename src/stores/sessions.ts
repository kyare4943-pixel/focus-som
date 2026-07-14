import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { zustandStorage } from "../lib/storage";
import { uuid } from "../lib/uuid";
import type { FocusSession, SessionKind, TimerMode } from "../types/models";
import { enqueue } from "../sync/queue";
import { dayKey } from "../lib/dates";

interface AddSessionInput {
  goalId: string | null;
  mode: TimerMode;
  kind: SessionKind;
  startedAt: string;
  endedAt: string;
  duration: number;
  completed: boolean;
}

interface SessionsState {
  sessions: FocusSession[];
  addSession: (input: AddSessionInput) => FocusSession;
  mergeRemote: (remote: FocusSession[]) => void;
  clearAll: () => void;
}

export const useSessionsStore = create<SessionsState>()(
  persist(
    (set, get) => ({
      sessions: [],

      addSession: (input) => {
        const session: FocusSession = { id: uuid(), ...input };
        set({ sessions: [session, ...get().sessions] });
        enqueue("focus_sessions", "upsert", session);
        if (session.kind === "focus" && session.completed) {
          // Daily aggregate for the statistics table
          const date = dayKey(session.endedAt);
          const daily = get().sessions.filter(
            (s) => s.kind === "focus" && s.completed && dayKey(s.endedAt) === date,
          );
          enqueue("statistics", "upsert", {
            date,
            minutes: daily.reduce((sum, s) => sum + s.duration, 0),
            sessions: daily.length,
          });
        }
        return session;
      },

      mergeRemote: (remote) => {
        const byId = new Map(get().sessions.map((s) => [s.id, s]));
        for (const r of remote) if (!byId.has(r.id)) byId.set(r.id, r);
        set({
          sessions: [...byId.values()].sort((a, b) =>
            b.startedAt.localeCompare(a.startedAt),
          ),
        });
      },

      clearAll: () => set({ sessions: [] }),
    }),
    {
      name: "focus-sessions",
      storage: createJSONStorage(() => zustandStorage),
    },
  ),
);
