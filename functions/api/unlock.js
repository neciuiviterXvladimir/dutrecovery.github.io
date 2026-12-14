// DUT RECOVERY THERAPY: /api/unlock (Cloudflare Pages Function).
// Checks a buyer's personal access key with Polar. While the paid period runs it returns the key that decrypts the course.
// With POLAR_TOKEN set it uses Polar's authenticated licence-key API, whose limits apply per token. Without it, it uses
// Polar's public licence-key endpoints: Polar limits those per caller address (3 a second, then a 60-second block), and
// every Cloudflare Worker reaches Polar from one shared address, so at busy times those checks fail with "unavailable".
//
// The paid period is enforced here, not only in Polar: it starts at the purchase (the key's creation date) and lasts
// 6 or 24 months according to the product bought, whatever price was paid (a discount code does not change it).
// If an expiry is also set in Polar and it is earlier, the earlier date applies.
//
// Settings in Cloudflare: Workers & Pages > (the site's project) > Settings > Variables and Secrets
//   CONTENT_KEY        (Secret, required) the course key that the build printed; never put it in GitHub
//   POLAR_TOKEN        (Secret, needed for reliable checks) a Polar organization access token with only the scopes
//                      license_keys:read and license_keys:write (Polar > Settings > Developers > New token)
// Optional; when absent, the live values in LIVE below are used (they are public IDs, shown to buyers by Polar):
//   POLAR_ORG_ID       Polar > Settings > Organization ID
//   POLAR_BENEFIT_6M   ID of the "License Keys" benefit of the 6-month product
//   POLAR_BENEFIT_24M  ID of the "License Keys" benefit of the 24-month product
//                      (several IDs, e.g. sandbox and live, can be separated by commas; a blank value, or one ID
//                      given to both plans, keeps the course closed until it is corrected)
//   POLAR_API          https://sandbox-api.polar.sh while testing in the Polar sandbox
// Binding (optional): DB, the D1 database dut-sync. With it, a key that opens the course also returns the buyer's sync
//   token and key, used by /api/sync (see sync.js) when the buyer switches sync on in the course.

import { syncFor } from "./sync.js";

const POLAR = "https://api.polar.sh";
// DUT RECOVERY THERAPY on Polar: the organization and the "License Keys" benefits of the two products
export const LIVE = {
  POLAR_ORG_ID: "d7ccb4a7-1e0c-4600-8bbd-b2998a2d01d8",
  POLAR_BENEFIT_6M: "ae60a0d3-745b-4295-9d72-963e52f8a1b1",
  POLAR_BENEFIT_24M: "db81a097-59bc-4e94-85eb-c64b6e174ec9",
};
// a Cloudflare variable wins when it exists (even blank: a blank plan keeps the course closed); otherwise the live value
const setting = (env, name) => (env[name] === undefined || env[name] === null ? LIVE[name] : env[name]);
const HEAD = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" };
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: HEAD });

const detail = (b) => (b && typeof b.detail === "string" ? b.detail : b ? JSON.stringify(b) : "");
// "a.person@mail.com" -> "a***n@mail.com": shown in the course as a discreet watermark
function mask(email) {
  const e = String(email || ""), i = e.indexOf("@");
  if (i < 1) return null;
  const u = e.slice(0, i);
  return u[0] + "***" + (u.length > 3 ? u.slice(-1) : "") + e.slice(i);
}
// Polar answers 403/404 for several reasons; its message tells them apart
function reason(status, body) {
  const d = detail(body).toLowerCase();
  if (d.includes("limit")) return "device_limit";
  if (d.includes("expire")) return "expired";
  if (d.includes("revoke")) return "revoked";
  if (d.includes("disable")) return "disabled";
  if (/no longer active|not active|inactive/.test(d)) return "revoked"; // e.g. "License key is no longer active." after a refund
  if (status === 404 || status === 422 || status === 400) return "invalid";
  return null;
}

// benefit ID -> months of access; null when a plan is blank (or one ID is given to both)
export function plans(env) {
  const ids = (v) => String(v || "").split(",").map((s) => s.trim()).filter(Boolean);
  const six = ids(setting(env, "POLAR_BENEFIT_6M")), two = ids(setting(env, "POLAR_BENEFIT_24M"));
  if (!six.length || !two.length || six.some((id) => two.includes(id))) return null;
  return new Map([...six.map((id) => [id, 6]), ...two.map((id) => [id, 24])]);
}
// same day and time `months` later (UTC); a day the month lacks becomes its last day: 31 Aug + 6 months = 28 (or 29) Feb
export function addMonths(t, months) {
  const d = new Date(t), y = d.getUTCFullYear(), m = d.getUTCMonth() + months;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return Date.UTC(y, m, Math.min(d.getUTCDate(), last), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), d.getUTCMilliseconds());
}
// the key's paid period: purchase date + the months of its product, or Polar's own expiry when that is earlier
export function period(lk, plan) {
  const months = plan.get(String(lk.benefit_id || ""));
  if (!months) return { error: "invalid" }; // a key of another product
  const bought = Date.parse(lk.created_at || ""), polarEnd = Date.parse(lk.expires_at || "");
  const ends = [isNaN(bought) ? NaN : addMonths(bought, months), polarEnd].filter((t) => !isNaN(t));
  if (!ends.length) return { error: "setup" }; // nothing says when the period ends: never open without an end
  const end = Math.min(...ends);
  return { months, end, until: new Date(end).toISOString() };
}

export async function handleUnlock(request, env, f = fetch, now = Date.now()) {
  if (request.method !== "POST") return reply({ error: "method" }, 405);
  const org = String(setting(env, "POLAR_ORG_ID") || "").trim(), ck = String(env.CONTENT_KEY || "").trim();
  if (!org || !ck) return reply({ error: "setup" }, 500);
  let b;
  try { b = await request.json(); } catch { return reply({ error: "invalid" }, 400); }
  const key = String((b && b.key) || "").trim();
  if (!key || key.length > 128 || !/^[\x21-\x7e]+$/.test(key)) return reply({ error: "invalid" }, 400);
  let act = String((b && b.activation_id) || "").trim();
  if (!/^[A-Za-z0-9-]{8,64}$/.test(act)) act = "";
  const base = String(env.POLAR_API || POLAR).replace(/\/+$/, "");
  const tok = String(env.POLAR_TOKEN || "").trim();
  const url = tok ? `${base}/v1/license-keys/` : `${base}/v1/customer-portal/license-keys/`;
  const headers = { "content-type": "application/json", accept: "application/json" };
  if (tok) headers.authorization = `Bearer ${tok}`;
  const once = async (path, body) => {
    try {
      const r = await f(url + path, { method: "POST", headers, body: JSON.stringify(body) });
      let j = null;
      try { j = await r.json(); } catch { /* 204 has no body */ }
      return { s: r.status, b: j };
    } catch { return { s: 0, b: null }; }
  };
  // Polar busy (429) or unreachable: one more try after a short pause
  const polar = async (path, body) => {
    const r = await once(path, body);
    if (r.s !== 0 && r.s !== 429) return r;
    await new Promise((done) => setTimeout(done, 700));
    return once(path, body);
  };
  const down = (s) => s === 0 || s === 429 || s >= 500;
  // a token that Polar refuses (wrong, expired or without the licence-key scopes) is a setup problem, not the buyer's
  const badToken = (r) => Boolean(tok) && (r.s === 401 || (r.s === 403 && /scope|token/i.test(JSON.stringify(r.b || ""))));

  // "Remove this device": frees one of the key's device places (3 per key)
  if (b.action === "deactivate") {
    if (!act) return reply({ error: "invalid" }, 400);
    const r = await polar("deactivate", { key, organization_id: org, activation_id: act });
    if (badToken(r)) return reply({ error: "setup" }, 500);
    if (r.s === 204 || r.s === 200 || r.s === 404) return reply({ ok: true });
    return reply({ error: "unavailable" }, 503);
  }

  const plan = plans(env);
  if (!plan) return reply({ error: "setup" }, 500); // without both plans the course never opens

  const fresh = !act;
  let lk = null; // the key as Polar describes it
  if (fresh) { // first time on this device: take one of the key's places
    const label = String(b.device || "").replace(/[^\w .·()/-]/g, "").slice(0, 60) || "Browser";
    const a = await polar("activate", { key, organization_id: org, label });
    if (badToken(a)) return reply({ error: "setup" }, 500);
    if (a.s === 200 || a.s === 201) {
      act = a.b && a.b.id ? String(a.b.id) : "";
      if (!act) return reply({ error: "unavailable" }, 503);
      // Polar's answer to the activation already describes the key: one call to Polar instead of two
      const k = a.b.license_key;
      if (k && typeof k === "object" && k.benefit_id && (k.created_at || k.expires_at)) lk = k;
    } else if (a.s === 403 && /not support activations/i.test(detail(a.b))) {
      act = ""; // a key without a device limit: validate it as it is
    } else if (down(a.s)) {
      return reply({ error: "unavailable" }, 503);
    } else {
      const why = reason(a.s, a.b);
      if (why === "invalid") return reply({ error: "invalid" }, 404);
      // refused: ask for the key's state, so that an ended period is reported before a full device list
      const v = await polar("validate", { key, organization_id: org });
      if (badToken(v)) return reply({ error: "setup" }, 500);
      if (v.s === 200 && v.b) {
        const st = v.b.status;
        if (st && st !== "granted") return reply({ error: st === "revoked" ? "revoked" : "disabled" }, 403);
        const p = period(v.b, plan);
        if (p.error === "invalid") return reply({ error: "invalid" }, 403);
        if (p.end !== undefined && p.end <= now) return reply({ error: "expired", until: p.until }, 403);
      }
      return reply({ error: why || reason(v.s, v.b) || "refused" }, 403);
    }
  }

  // a key that does not open the course must not keep the device place it has just taken
  const release = async () => { if (fresh && act) await polar("deactivate", { key, organization_id: org, activation_id: act }); };
  if (!lk) {
    const v = await polar("validate", act ? { key, organization_id: org, activation_id: act } : { key, organization_id: org });
    if (badToken(v)) { await release(); return reply({ error: "setup" }, 500); }
    if (down(v.s)) { await release(); return reply({ error: "unavailable" }, 503); }
    if (v.s !== 200) {
      const why = reason(v.s, v.b);
      if (!fresh && (why === "invalid" || !why)) return reply({ error: "device_removed" }, 404);
      await release();
      return reply({ error: why || "invalid" }, v.s === 404 ? 404 : 403);
    }
    lk = v.b || {};
  }
  if (lk.status && lk.status !== "granted") { await release(); return reply({ error: lk.status === "revoked" ? "revoked" : "disabled" }, 403); }
  const p = period(lk, plan);
  if (p.error) { await release(); return reply({ error: p.error }, p.error === "setup" ? 500 : 403); }
  if (p.end <= now) { await release(); return reply({ error: "expired", until: p.until }, 403); }
  // sync between the buyer's devices: one copy per Polar customer (one e-mail address), whichever of their keys is used
  const buyer = lk.customer_id || (lk.customer && lk.customer.id) || (lk.id ? "lk:" + lk.id : "");
  const sync = await syncFor(env, buyer ? String(buyer) : "", p.end, now);
  return reply({ ok: true, activation_id: act || null, until: p.until, plan: p.months, who: mask(lk.customer && lk.customer.email), hint: lk.display_key || null, ck,
    ...(sync ? { sy: sync.sy, sk: sync.sk } : {}) });
}

export const onRequestPost = ({ request, env }) => handleUnlock(request, env);
