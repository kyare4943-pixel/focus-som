// POST { plan: "monthly" | "yearly", account: "61XXXXXXX" }
// Initiates a SifaloPay mobile-money charge and, on success, activates the
// user's Focus Som Premium subscription. The SifaloPay secret key lives only
// in this function's environment — the mobile app never sees it.
import { corsHeaders, json } from "../_shared/cors.ts";
import {
  adminClient,
  charge,
  CODES,
  gatewayFor,
  isPaid,
  periodEnd,
  type Plan,
  priceFor,
  userFromRequest,
} from "../_shared/sifalo.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const uid = await userFromRequest(req);
  if (!uid) return json({ error: "unauthorized" }, 401);

  let body: { plan?: string; account?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad_request" }, 400);
  }

  const plan = body.plan as Plan;
  if (plan !== "monthly" && plan !== "yearly") {
    return json({ error: "invalid_plan" }, 400);
  }

  // Normalise the phone number to the local 9-digit form (61/63/65 + 7 digits).
  const account = (body.account ?? "")
    .replace(/[\s\-()+]/g, "")
    .replace(/^252/, "")
    .replace(/^0/, "");
  if (!/^(61|63|65)\d{7}$/.test(account)) {
    return json({ error: "invalid_account" }, 400);
  }

  const gateway = gatewayFor(account);
  if (!gateway) return json({ error: "unsupported_carrier" }, 400);

  const amount = priceFor(plan);
  const orderId = `${uid}:${plan}:${Date.now()}`;

  const db = adminClient();

  // Mark an attempt as pending before the (slow) charge call.
  await db.from("subscriptions").upsert({
    user_id: uid,
    plan,
    status: "pending",
    last_account: account,
    last_order_id: orderId,
    updated_at: new Date().toISOString(),
  });

  let result;
  try {
    result = await charge({ account, gateway, amount, orderId });
  } catch (e) {
    return json({ status: "failed", reason: "network", message: String(e) }, 502);
  }

  if (isPaid(result)) {
    await db.from("subscriptions").upsert({
      user_id: uid,
      plan,
      status: "active",
      current_period_end: periodEnd(plan),
      last_sid: result.sid,
      last_account: account,
      last_order_id: orderId,
      updated_at: new Date().toISOString(),
    });
    return json({ status: "active", plan, sid: result.sid });
  }

  if (result.code === CODES.pending) {
    await db
      .from("subscriptions")
      .update({ last_sid: result.sid, updated_at: new Date().toISOString() })
      .eq("user_id", uid);
    return json({ status: "pending", sid: result.sid, message: result.response });
  }

  const reason = result.code === CODES.insufficient ? "insufficient_balance" : "failed";
  await db
    .from("subscriptions")
    .update({ status: "failed", updated_at: new Date().toISOString() })
    .eq("user_id", uid);
  return json({ status: "failed", reason, message: result.response });
});
