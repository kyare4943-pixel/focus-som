/**
 * Build-time feature flags.
 *
 * PAYMENTS_ENABLED gates the SifaloPay paywall. It's driven by an EAS build
 * env var so the SAME codebase produces two apps:
 *
 *   • Google Play build  → flag OFF → no paywall, blocking + sync are free
 *   • Direct-APK build   → flag ON  → blocking + cloud sync require Premium
 *
 * Set `EXPO_PUBLIC_PAYMENTS_ENABLED: "1"` in the eas.json build profile used
 * for direct distribution; leave it unset for the Play Store profile.
 */
const raw = (process.env.EXPO_PUBLIC_PAYMENTS_ENABLED ?? "").toLowerCase();

export const PAYMENTS_ENABLED = raw === "1" || raw === "true";

/**
 * Base URL of the SifaloPay payment server (see /payment-server). SifaloPay
 * whitelists a single server IP, so the charge/verify calls run there, not in
 * a Supabase Edge Function. Set `EXPO_PUBLIC_PAYMENTS_API_URL` in eas.json.
 */
export const PAYMENTS_API_URL = (
  process.env.EXPO_PUBLIC_PAYMENTS_API_URL ?? ""
).replace(/\/$/, "");

export const PLANS = {
  monthly: { price: "0.30", label: "$0.30", period: "month" },
  quarterly: { price: "2", label: "$2", period: "quarter" },
  yearly: { price: "6", label: "$6", period: "year" },
} as const;

export type PlanId = keyof typeof PLANS;
