import { supabase, isSupabaseConfigured } from "./supabase";
import { useAuthStore } from "../stores/auth";
import { useSubscriptionStore } from "../stores/subscription";
import { PAYMENTS_API_URL, type PlanId } from "../config/features";

export interface Carrier {
  id: "evcplus" | "zaad" | "edahab";
  name: string;
  prefix: string;
}

export const CARRIERS: Carrier[] = [
  { id: "evcplus", name: "EVC Plus", prefix: "61" },
  { id: "zaad", name: "Zaad", prefix: "63" },
  { id: "edahab", name: "eDahab", prefix: "65" },
];

/** Strip formatting and country code to the local 9-digit form (61/63/65 + 7). */
export function normalizePhone(input: string): string {
  return input
    .replace(/[\s\-()+]/g, "")
    .replace(/^252/, "")
    .replace(/^0/, "");
}

export function detectCarrier(input: string): Carrier | null {
  const local = normalizePhone(input);
  return CARRIERS.find((c) => local.startsWith(c.prefix)) ?? null;
}

export function isValidPhone(input: string): boolean {
  return /^(61|63|65)\d{7}$/.test(normalizePhone(input));
}

export type CheckoutResult =
  | { status: "active"; plan: PlanId }
  | { status: "pending"; sid: string | null }
  | { status: "failed"; reason?: string; message?: string }
  | { status: "error"; message: string };

/**
 * Call the payment server (see /payment-server). SifaloPay whitelists a single
 * server IP, so the actual gateway call happens there — not in the app or an
 * Edge Function.
 */
async function callPaymentServer(
  path: "/charge" | "/verify",
  body: Record<string, unknown>,
): Promise<{ ok: boolean; data: Record<string, unknown>; error?: string }> {
  if (!PAYMENTS_API_URL) {
    return { ok: false, data: {}, error: "payments_not_configured" };
  }
  const token = useAuthStore.getState().session?.access_token;
  if (!token) return { ok: false, data: {}, error: "sign_in_required" };

  try {
    const res = await fetch(`${PAYMENTS_API_URL}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        // No-op on a real server; skips localtunnel's interstitial during testing.
        "Bypass-Tunnel-Reminder": "true",
      },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) return { ok: false, data, error: (data.error as string) ?? `http_${res.status}` };
    return { ok: true, data };
  } catch (e) {
    return { ok: false, data: {}, error: e instanceof Error ? e.message : "network" };
  }
}

/** Kick off a SifaloPay charge. */
export async function startCheckout(plan: PlanId, phone: string): Promise<CheckoutResult> {
  if (!useAuthStore.getState().session) {
    return { status: "error", message: "sign_in_required" };
  }
  const account = normalizePhone(phone);
  useSubscriptionStore.getState().setPending(plan, null);

  const { ok, data, error } = await callPaymentServer("/charge", { plan, account });
  if (!ok) return { status: "error", message: error ?? "unknown" };

  const status = data.status as string | undefined;
  if (status === "active") {
    await pullSubscription();
    return { status: "active", plan };
  }
  if (status === "pending") {
    return { status: "pending", sid: (data.sid as string) ?? null };
  }
  return {
    status: "failed",
    reason: data.reason as string | undefined,
    message: data.message as string | undefined,
  };
}

/** Ask the payment server to re-check a pending payment with SifaloPay. */
export async function verifyPending(): Promise<"active" | "pending" | "failed" | "none"> {
  if (!useAuthStore.getState().session) return "none";
  const { ok, data } = await callPaymentServer("/verify", {});
  if (!ok) return "pending";
  const status = data.status as string | undefined;
  if (status === "active") await pullSubscription();
  return (status as "active" | "pending" | "failed" | "none") ?? "none";
}

/** Load the current subscription row into the store (direct Supabase read). */
export async function pullSubscription(): Promise<void> {
  const uid = useAuthStore.getState().session?.user.id;
  if (!isSupabaseConfigured || !uid) return;
  const { data } = await supabase
    .from("subscriptions")
    .select("status, plan, current_period_end, last_sid")
    .eq("user_id", uid)
    .maybeSingle();
  useSubscriptionStore.getState().setFromRemote(data ?? null);
}
