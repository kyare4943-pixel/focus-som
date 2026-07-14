import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { zustandStorage } from "../lib/storage";
import { uuid } from "../lib/uuid";

export type SyncTable =
  | "goals"
  | "focus_sessions"
  | "user_settings"
  | "statistics"
  | "notifications";

export interface SyncOp {
  id: string;
  table: SyncTable;
  op: "upsert" | "delete";
  payload: object;
  createdAt: string;
}

interface QueueState {
  ops: SyncOp[];
  push: (op: Omit<SyncOp, "id" | "createdAt">) => void;
  remove: (ids: string[]) => void;
  clear: () => void;
}

export const useSyncQueue = create<QueueState>()(
  persist(
    (set, get) => ({
      ops: [],
      push: (op) =>
        set({
          ops: [
            ...get().ops,
            { ...op, id: uuid(), createdAt: new Date().toISOString() },
          ],
        }),
      remove: (ids) => set({ ops: get().ops.filter((o) => !ids.includes(o.id)) }),
      clear: () => set({ ops: [] }),
    }),
    {
      name: "focus-sync-queue",
      storage: createJSONStorage(() => zustandStorage),
    },
  ),
);

/**
 * Record a local mutation to be replayed against Supabase. Cheap and safe to
 * call in guest mode — the queue simply drains next time a user signs in.
 * Settings/statistics ops are deduped (only the latest matters).
 */
export function enqueue(
  table: SyncTable,
  op: "upsert" | "delete",
  payload: object,
): void {
  const { ops, remove, push } = useSyncQueue.getState();
  if (table === "user_settings") {
    remove(ops.filter((o) => o.table === "user_settings").map((o) => o.id));
  }
  if (table === "statistics") {
    const date = (payload as { date?: string }).date;
    remove(
      ops
        .filter(
          (o) =>
            o.table === "statistics" &&
            (o.payload as { date?: string }).date === date,
        )
        .map((o) => o.id),
    );
  }
  push({ table, op, payload });
  // Fire-and-forget: flush immediately when possible.
  void import("./engine").then(({ flushQueue }) => flushQueue());
}
