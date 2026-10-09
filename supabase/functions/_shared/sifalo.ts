// Shared SifaloPay + Supabase helpers for the payment Edge Functions.
// SifaloPay client — https://developer.sifalopay.com
// No sandbox is documented: every call moves real money against the merchant
// account configured via SIFALOPAY_API_USERNAME / SIFALOPAY_API_KEY.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

export type Plan = "monthly" | "yearly";

const BASE_URL =
  Deno.env.get("SIFALOPAY_BASE_URL") ?? "https://api.sifalopay.com/gateway";

/** username + api key form a Basic-Auth credential. Never exposed to the app. */
function authHeader(): string {
  const user = Deno.env.get("SIFALOPAY_API_USERNAME") ?? "";
  const key = Deno.env.get("SIFALOPAY_API_KEY") ?? "";
  if (!user || !key) {
    throw new Error(
      "Sifalo Pay is not configured (SIFALOPAY_API_USERNAME / SIFALOPAY_API_KEY)",
    );
  }
  return "Basic " + btoa(`${user}:${key}`);
}

// The API accepts a single 'waafi' gateway for ZAAD / EVC-Plus / SAHAL — it
// detects the specific carrier from the phone number itself. eDahab is its own
// gateway. Somali mobile-money numbers are 9 local digits with a carrier prefix:
// EVC Plus (Hormuud) 61, ZAAD (Telesom) 63, eDahab 65.
const GATEWAY_BY_PREFIX: Record<string, string> = { "61": "waafi", "63": "waafi", "65": "edahab" };

/** Carrier prefix -> SifaloPay `gateway` value. Overridable via env JSON. */
export function gatewayFor(account: string): string | null {
  const raw = Deno.env.get("SIFALOPAY_GATEWAY_MAP");
  const map: Record<string, string> = raw ? JSON.parse(raw) : GATEWAY_BY_PREFIX;
  return map[account.slice(0, 2)] ?? null;
}

export function priceFor(plan: Plan): string {
  if (plan === "yearly") return Deno.env.get("SIFALOPAY_PRICE_YEARLY") ?? "15.00";
  return Deno.env.get("SIFALOPAY_PRICE_MONTHLY") ?? "0.50";
}

export function periodEnd(plan: Plan, from = new Date()): string {
  const d = new Date(from);
  if (plan === "yearly") d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  return d.toISOString();
}

export interface SifaloResult {
  /** 601 processed · 603 pending phone approval · 604 insufficient · 600 failed */
  code: string;
  /** verify.php only: 'success' | 'failure' | 'pending' */
  status: string | null;
  sid: string | null;
  response: string;
  raw: unknown;
}

async function parse(res: Response): Promise<SifaloResult> {
  let body: Record<string, unknown> = {};
  try {
    body = await res.json();
  } catch {
    body = { response: await res.text().catch(() => "") };
  }
  return {
    code: String(body.code ?? res.status),
    status: (body.status as string) ?? null,
    sid: (body.sid as string) ?? null,
    response: String(body.response ?? body.message ?? ""),
    raw: body,
  };
}

async function request(path: string, payload: Record<string, unknown>): Promise<SifaloResult> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: authHeader() },
    body: JSON.stringify(payload),
  });
  if (!res.ok && res.status >= 500) {
    throw new Error(`Sifalo Pay request failed with HTTP ${res.status}`);
  }
  return parse(res);
}

/** Initiate a mobile-money charge. Blocks while the customer approves on their phone. */
export function charge(opts: {
  account: string;
  gateway: string;
  amount: string;
  orderId: string;
}): Promise<SifaloResult> {
  return request("/", {
    account: opts.account,
    gateway: opts.gateway,
    amount: String(opts.amount),
    currency: "USD",
    order_id: opts.orderId,
  });
}

/** Pull-based status check (Sifalo has no webhook). Pass sid, or order_id as fallback. */
export function verify(opts: { sid?: string | null; orderId?: string | null }): Promise<SifaloResult> {
  return request("/verify.php", opts.sid ? { sid: opts.sid } : { order_id: opts.orderId });
}

/** Service-role client — bypasses RLS to write the subscriptions table. */
export function adminClient() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
}

/** Resolve the caller's user id from their JWT (Authorization: Bearer <token>). */
export async function userFromRequest(req: Request): Promise<string | null> {
  const header = req.headers.get("Authorization") ?? "";
  const token = header.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const client = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: `Bearer ${token}` } } },
  );
  const { data } = await client.auth.getUser();
  return data.user?.id ?? null;
}

export const CODES = {
  success: "601",
  pending: "603",
  insufficient: "604",
  failed: "600",
} as const;

/** True when a result (from charge OR verify) means the payment cleared. */
export function isPaid(r: SifaloResult): boolean {
  return r.code === CODES.success || r.status === "success";
}

/** True when the payment definitively failed (not just pending). */
export function isFailed(r: SifaloResult): boolean {
  return (
    r.status === "failure" ||
    r.code === CODES.failed ||
    r.code === CODES.insufficient
  );
}
