// Focus Som — SifaloPay payment server
// -----------------------------------------------------------------------------
// SifaloPay's API (api.sifalopay.com) is behind Imunify360 bot-protection and
// only accepts requests from a whitelisted IP. Supabase Edge Functions have no
// fixed IP, so the charge/verify calls run HERE — on the machine whose public
// IP is whitelisted with SifaloPay.
//
// Zero dependencies. Needs Node 18+ (built-in fetch).
//
//   node server.mjs           # reads .env in this folder
//
// Endpoints (all POST, JSON):
//   POST /charge   { plan, account }   Authorization: Bearer <supabase jwt>
//   POST /verify   {}                  Authorization: Bearer <supabase jwt>
//   GET  /health
// -----------------------------------------------------------------------------
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// ---- config -----------------------------------------------------------------

const HERE = dirname(fileURLToPath(import.meta.url));
loadDotEnv(join(HERE, ".env"));

const PORT = Number(process.env.PORT || 8787);
const SIFALO_BASE = (process.env.SIFALOPAY_BASE_URL || "https://api.sifalopay.com/gateway").replace(/\/$/, "");
const SIFALO_USER = must("SIFALOPAY_API_USERNAME");
const SIFALO_KEY = must("SIFALOPAY_API_KEY");
const SUPABASE_URL = must("SUPABASE_URL").replace(/\/$/, "");
const SUPABASE_ANON = must("SUPABASE_ANON_KEY");
const SUPABASE_SERVICE = must("SUPABASE_SERVICE_ROLE_KEY");
const PRICE_MONTHLY = process.env.SIFALOPAY_PRICE_MONTHLY || "0.30";
const PRICE_QUARTERLY = process.env.SIFALOPAY_PRICE_QUARTERLY || "2.00";
const PRICE_YEARLY = process.env.SIFALOPAY_PRICE_YEARLY || "6.00";
const PLANS = new Set(["monthly", "quarterly", "yearly"]);
const ALLOW_ORIGIN = process.env.CORS_ALLOW_ORIGIN || "*";

// EVC Plus (Hormuud) 61 + ZAAD (Telesom) 63 → 'waafi' (carrier auto-detected);
// eDahab (Somtel) 65 → 'edahab'.
const GATEWAY_BY_PREFIX = { "61": "waafi", "63": "waafi", "65": "edahab" };

const CODES = { success: "601", pending: "603", insufficient: "604", failed: "600" };

// ---- SifaloPay -------------------------------------------------------------

const sifaloAuth = "Basic " + Buffer.from(`${SIFALO_USER}:${SIFALO_KEY}`).toString("base64");

async function sifalo(path, payload) {
  const res = await fetch(`${SIFALO_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: sifaloAuth },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  let body = {};
  try { body = JSON.parse(text); } catch { body = { response: text }; }
  return {
    httpStatus: res.status,
    code: String(body.code ?? res.status),
    status: body.status ?? null, // verify.php: success | failure | pending
    sid: body.sid ?? null,
    response: body.response ?? body.message ?? "",
  };
}

const isPaid = (r) => r.code === CODES.success || r.status === "success";
const isFailed = (r) =>
  r.status === "failure" || r.code === CODES.failed || r.code === CODES.insufficient;

// ---- Supabase REST --------------------------------------------------------

async function supabaseUser(jwt) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${jwt}` },
  });
  if (!res.ok) return null;
  const u = await res.json();
  return u?.id ? u : null;
}

async function upsertSubscription(row) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/subscriptions?on_conflict=user_id`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_SERVICE,
      Authorization: `Bearer ${SUPABASE_SERVICE}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify({ ...row, updated_at: new Date().toISOString() }),
  });
  if (!res.ok) throw new Error(`subscriptions upsert failed: ${res.status} ${await res.text()}`);
}

async function getSubscription(uid) {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/subscriptions?user_id=eq.${uid}&select=plan,status,last_sid,last_order_id,current_period_end`,
    { headers: { apikey: SUPABASE_SERVICE, Authorization: `Bearer ${SUPABASE_SERVICE}` } },
  );
  if (!res.ok) return null;
  const rows = await res.json();
  return rows[0] ?? null;
}

// ---- helpers -------------------------------------------------------------

function planPrice(plan) {
  if (plan === "yearly") return PRICE_YEARLY;
  if (plan === "quarterly") return PRICE_QUARTERLY;
  return PRICE_MONTHLY;
}

function periodEnd(plan) {
  const d = new Date();
  if (plan === "yearly") d.setFullYear(d.getFullYear() + 1);
  else if (plan === "quarterly") d.setMonth(d.getMonth() + 3);
  else d.setMonth(d.getMonth() + 1);
  return d.toISOString();
}

function normalizeAccount(raw) {
  return String(raw || "").replace(/[\s\-()+]/g, "").replace(/^252/, "").replace(/^0/, "");
}

// ---- handlers ----------------------------------------------------------

async function handleCharge(uid, body) {
  const plan = body.plan;
  if (!PLANS.has(plan)) return [400, { error: "invalid_plan" }];

  const account = normalizeAccount(body.account);
  if (!/^(61|63|65)\d{7}$/.test(account)) return [400, { error: "invalid_account" }];

  const gateway = GATEWAY_BY_PREFIX[account.slice(0, 2)];
  if (!gateway) return [400, { error: "unsupported_carrier" }];

  const amount = planPrice(plan);
  const orderId = `${uid}:${plan}:${Date.now()}`;

  await upsertSubscription({
    user_id: uid, plan, status: "pending", last_account: account, last_order_id: orderId,
  });

  let r;
  try {
    r = await sifalo("/", { account, gateway, amount: String(amount), currency: "USD", order_id: orderId });
  } catch (e) {
    return [502, { status: "failed", reason: "network", message: String(e) }];
  }

  if (isPaid(r)) {
    await upsertSubscription({
      user_id: uid, plan, status: "active",
      current_period_end: periodEnd(plan), last_sid: r.sid, last_account: account, last_order_id: orderId,
    });
    return [200, { status: "active", plan, sid: r.sid }];
  }
  if (r.code === CODES.pending) {
    await upsertSubscription({ user_id: uid, plan, status: "pending", last_sid: r.sid });
    return [200, { status: "pending", sid: r.sid, message: r.response }];
  }
  await upsertSubscription({ user_id: uid, plan, status: "failed" });
  const reason = r.code === CODES.insufficient ? "insufficient_balance" : "failed";
  return [200, { status: "failed", reason, message: r.response }];
}

async function handleVerify(uid) {
  const row = await getSubscription(uid);
  if (!row) return [200, { status: "none" }];
  if (row.status === "active") {
    return [200, { status: "active", plan: row.plan, current_period_end: row.current_period_end }];
  }
  if (!row.last_sid && !row.last_order_id) return [200, { status: row.status }];

  let r;
  try {
    r = await sifalo("/verify.php", row.last_sid ? { sid: row.last_sid } : { order_id: row.last_order_id });
  } catch (e) {
    return [200, { status: "pending", message: String(e) }];
  }

  if (isPaid(r)) {
    const end = periodEnd(row.plan);
    await upsertSubscription({ user_id: uid, plan: row.plan, status: "active", current_period_end: end });
    return [200, { status: "active", plan: row.plan, current_period_end: end }];
  }
  if (isFailed(r)) {
    await upsertSubscription({ user_id: uid, plan: row.plan, status: "failed" });
    return [200, { status: "failed", message: r.response }];
  }
  return [200, { status: "pending", message: r.response }];
}

// ---- http server ----------------------------------------------------

const CORS = {
  "Access-Control-Allow-Origin": ALLOW_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, content-type, bypass-tunnel-reminder",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

function send(res, status, obj) {
  const payload = JSON.stringify(obj);
  res.writeHead(status, { "Content-Type": "application/json", ...CORS });
  res.end(payload);
}

const server = createServer((req, res) => {
  if (req.method === "OPTIONS") { res.writeHead(204, CORS); return res.end(); }

  if (req.method === "GET" && req.url === "/health") {
    return send(res, 200, { ok: true, ts: Date.now() });
  }

  if (req.method !== "POST" || !["/charge", "/verify"].includes(req.url)) {
    return send(res, 404, { error: "not_found" });
  }

  let raw = "";
  req.on("data", (c) => {
    raw += c;
    if (raw.length > 4096) req.destroy();
  });
  req.on("end", async () => {
    try {
      const jwt = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
      if (!jwt) return send(res, 401, { error: "unauthorized" });
      const user = await supabaseUser(jwt);
      if (!user) return send(res, 401, { error: "unauthorized" });

      let body = {};
      if (raw) { try { body = JSON.parse(raw); } catch { return send(res, 400, { error: "bad_json" }); } }

      const [status, out] =
        req.url === "/charge" ? await handleCharge(user.id, body) : await handleVerify(user.id);
      send(res, status, out);
    } catch (e) {
      console.error("[error]", e);
      send(res, 500, { error: "server_error", message: String(e) });
    }
  });
});

server.listen(PORT, () => {
  console.log(`Focus Som payment server on :${PORT}`);
  console.log(`SifaloPay base: ${SIFALO_BASE}`);
});

// ---- tiny .env loader (no dependency) ---------------------------------

function loadDotEnv(path) {
  try {
    for (const line of readFileSync(path, "utf8").split("\n")) {
      const m = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
      if (!m) continue;
      const key = m[1];
      let val = (m[2] || "").trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!(key in process.env)) process.env[key] = val;
    }
  } catch { /* no .env file — rely on real env vars */ }
}

function must(name) {
  const v = process.env[name];
  if (!v) {
    console.error(`Missing required env var: ${name}`);
    process.exit(1);
  }
  return v;
}
