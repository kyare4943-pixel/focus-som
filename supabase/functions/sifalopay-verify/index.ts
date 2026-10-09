// POST {}  — re-checks the caller's pending payment with SifaloPay and
// activates or fails the subscription accordingly. Used as a fallback when
// the initial charge returned "603 pending" (customer approved late).
import { corsHeaders, json } from "../_shared/cors.ts";
import {
  adminClient,
  isFailed,
  isPaid,
  periodEnd,
  type Plan,
  userFromRequest,
  verify,
} from "../_shared/sifalo.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const uid = await userFromRequest(req);
  if (!uid) return json({ error: "unauthorized" }, 401);

  const db = adminClient();
  const { data: row } = await db
    .from("subscriptions")
    .select("plan, status, last_sid, last_order_id, current_period_end")
    .eq("user_id", uid)
    .maybeSingle();

  if (!row) return json({ status: "none" });
  if (row.status === "active") {
    return json({ status: "active", plan: row.plan, current_period_end: row.current_period_end });
  }
  if (!row.last_sid && !row.last_order_id) return json({ status: row.status });

  let result;
  try {
    result = await verify({ sid: row.last_sid, orderId: row.last_order_id });
  } catch (e) {
    return json({ status: "pending", message: String(e) });
  }

  if (isPaid(result)) {
    const end = periodEnd(row.plan as Plan);
    await db
      .from("subscriptions")
      .update({ status: "active", current_period_end: end, updated_at: new Date().toISOString() })
      .eq("user_id", uid);
    return json({ status: "active", plan: row.plan, current_period_end: end });
  }

  if (isFailed(result)) {
    await db
      .from("subscriptions")
      .update({ status: "failed", updated_at: new Date().toISOString() })
      .eq("user_id", uid);
    return json({ status: "failed", message: result.response });
  }

  return json({ status: "pending", message: result.response });
});
