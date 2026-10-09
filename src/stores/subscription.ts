import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { zustandStorage } from "../lib/storage";
import { PAYMENTS_ENABLED, type PlanId } from "../config/features";

export type SubStatus = "none" | "pending" | "active" | "expired" | "failed" | "cancelled";

interface SubscriptionState {
  status: SubStatus;
  plan: PlanId | null;
  /** ISO — access is granted while now < currentPeriodEnd */
  currentPeriodEnd: string | null;
  lastSid: string | null;
  /** true once status has been confirmed with the server this launch (or payments are off) */
  checked: boolean;

  setFromRemote: (row: {
    status?: string | null;
    plan?: string | null;
    current_period_end?: string | null;
    last_sid?: string | null;
  } | null) => void;
  setPending: (plan: PlanId, sid: string | null) => void;
  setChecked: (v: boolean) => void;
  reset: () => void;
}

export const useSubscriptionStore = create<SubscriptionState>()(
  persist(
    (set) => ({
      status: "none",
      plan: null,
      currentPeriodEnd: null,
      lastSid: null,
      checked: false,

      setFromRemote: (row) => {
        if (!row) {
          set({ status: "none", plan: null, currentPeriodEnd: null, lastSid: null, checked: true });
          return;
        }
        set({
          status: (row.status as SubStatus) ?? "none",
          plan: (row.plan as PlanId) ?? null,
          currentPeriodEnd: row.current_period_end ?? null,
          lastSid: row.last_sid ?? null,
          checked: true,
        });
      },
      setPending: (plan, sid) => set({ status: "pending", plan, lastSid: sid }),
      setChecked: (checked) => set({ checked }),
      reset: () =>
        set({ status: "none", plan: null, currentPeriodEnd: null, lastSid: null, checked: true }),
    }),
    {
      name: "focus-subscription",
      storage: createJSONStorage(() => zustandStorage),
      // `checked` is per-launch, never persisted
      partialize: (s) => ({
        status: s.status,
        plan: s.plan,
        currentPeriodEnd: s.currentPeriodEnd,
        lastSid: s.lastSid,
      }),
    },
  ),
);

/** Non-reactive check — safe to call from stores/hooks outside React. */
export function isProNow(): boolean {
  if (!PAYMENTS_ENABLED) return true;
  const { status, currentPeriodEnd } = useSubscriptionStore.getState();
  return (
    status === "active" &&
    !!currentPeriodEnd &&
    new Date(currentPeriodEnd).getTime() > Date.now()
  );
}

/** Reactive hook for components. */
export function useIsPro(): boolean {
  const status = useSubscriptionStore((s) => s.status);
  const end = useSubscriptionStore((s) => s.currentPeriodEnd);
  if (!PAYMENTS_ENABLED) return true;
  return status === "active" && !!end && new Date(end).getTime() > Date.now();
}
