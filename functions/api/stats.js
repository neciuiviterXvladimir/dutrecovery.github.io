// DUT RECOVERY THERAPY: /api/stats (Cloudflare Pages Function). Data for the owner's statistics page.
// Only for the owner: every request carries the dashboard password, which must match the ADMIN_KEY secret.
// After 8 wrong passwords from one connection within 15 minutes, it answers "wait" for 15 minutes.
//
// It combines the visit statistics kept by /api/ev (see ev.js) with the orders and refunds from Polar.
//
// Settings in Cloudflare: Workers & Pages > (the site's project) > Settings > Variables and Secrets
//   ADMIN_KEY    (Secret) the dashboard password, chosen by the owner: at least 10 characters. Never put it in GitHub.
//   POLAR_TOKEN  (Secret) the Polar token also used by /api/unlock; for the sales figures it needs the scopes
//                orders:read and refunds:read besides license_keys:read and license_keys:write.
// Binding: DB, the D1 database dut-sync.

import { ready } from "./ev.js";
import { LIVE } from "./unlock.js";

const HEAD = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex" };
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: HEAD });
const te = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const DAY = 864e5;

async function same(a, b) { // compares two strings in constant time (through their HMACs)
  const k = await crypto.subtle.importKey("raw", crypto.getRandomValues(new Uint8Array(32)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const [x, y] = await Promise.all([crypto.subtle.sign("HMAC", k, te.encode(a)), crypto.subtle.sign("HMAC", k, te.encode(b))]);
  const u = new Uint8Array(x), v = new Uint8Array(y); let d = 0; for (let i = 0; i < u.length; i++) d |= u[i] ^ v[i]; return d === 0;
}

const MORE = [
  "CREATE TABLE IF NOT EXISTS spend (day TEXT PRIMARY KEY, eur REAL NOT NULL, note TEXT)",
  "CREATE TABLE IF NOT EXISTS authfail (h TEXT PRIMARY KEY, n INTEGER NOT NULL, ts INTEGER NOT NULL)",
];

// orders and refunds from Polar (newest first, at most 500), or the reason they are missing
async function polarData(env, f) {
  const tok = String(env.POLAR_TOKEN || "").trim();
  if (!tok) return { error: "no_token" };
  const base = String(env.POLAR_API || "https://api.polar.sh").replace(/\/+$/, ""), org = String(env.POLAR_ORG_ID || LIVE.POLAR_ORG_ID);
  const get = async (path) => {
    const items = [];
    for (let page = 1; page <= 5; page++) {
      const r = await f(`${base}/v1/${path}/?organization_id=${encodeURIComponent(org)}&limit=100&page=${page}&sorting=-created_at`, { headers: { authorization: `Bearer ${tok}`, accept: "application/json" } });
      if (r.status === 401 || r.status === 403) return { error: "scope" };
      if (!r.ok) return { error: "unavailable" };
      const j = await r.json(); items.push(...(j.items || []));
      if (!j.pagination || page >= (j.pagination.max_page || 1)) break;
    }
    return { items };
  };
  try {
    const [o, rf] = await Promise.all([get("orders"), get("refunds")]);
    if (o.error) return { error: o.error };
    const orders = o.items.map((x) => ({ ts: Date.parse(x.created_at), status: x.status, paid: !!x.paid, net: x.net_amount || 0, total: x.total_amount || 0, tax: x.tax_amount || 0,
      refunded: x.refunded_amount || 0, cur: x.currency, plan: /24/.test((x.product && x.product.name) || "") ? "24" : "6", code: (x.discount && x.discount.code) || null,
      cc: (x.customer && x.customer.billing_address && x.customer.billing_address.country) || (x.billing_address && x.billing_address.country) || null }));
    const refunds = rf.error ? null : rf.items.map((x) => ({ ts: Date.parse(x.created_at), amount: x.amount || 0, status: x.status, reason: x.reason || null }));
    return { orders, refunds, refundsError: rf.error || null };
  } catch { return { error: "unavailable" }; }
}

export async function handleStats(request, env, f = fetch, now = Date.now()) {
  const key = String(env.ADMIN_KEY || "");
  const db = env.DB;
  if (key.length < 10 || !db) return reply({ error: "setup", admin: key.length >= 10, db: !!db }, 503);
  await ready(db); await db.batch(MORE.map((s) => db.prepare(s)));
  const ip = request.headers.get("cf-connecting-ip") || "";
  const fh = hex(await crypto.subtle.digest("SHA-256", te.encode("auth|" + ip))).slice(0, 24);
  const fail = await db.prepare("SELECT n, ts FROM authfail WHERE h = ?1").bind(fh).first();
  if (fail && fail.n >= 8 && now - fail.ts < 15 * 60000) return reply({ error: "wait" }, 429);
  const auth = String(request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!(await same(auth, key))) {
    await db.prepare("INSERT INTO authfail (h, n, ts) VALUES (?1, 1, ?2) ON CONFLICT(h) DO UPDATE SET n = CASE WHEN ?2 - ts > 900000 THEN 1 ELSE n + 1 END, ts = ?2").bind(fh, now).run();
    return reply({ error: "password" }, 401);
  }
  if (fail) await db.prepare("DELETE FROM authfail WHERE h = ?1").bind(fh).run();

  if (request.method === "POST") { // advertising spend for one day (euro), used for the cost per purchase
    let b; try { b = await request.json(); } catch { return reply({ error: "invalid" }, 400); }
    const day = String((b && b.day) || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return reply({ error: "invalid" }, 400);
    if (b.action === "spend_del") { await db.prepare("DELETE FROM spend WHERE day = ?1").bind(day).run(); return reply({ ok: true }); }
    const eur = Number(b.eur);
    if (!(eur >= 0 && eur < 1e6)) return reply({ error: "invalid" }, 400);
    await db.prepare("INSERT INTO spend (day, eur, note) VALUES (?1, ?2, ?3) ON CONFLICT(day) DO UPDATE SET eur = ?2, note = ?3").bind(day, Math.round(eur * 100) / 100, String(b.note || "").slice(0, 80) || null).run();
    return reply({ ok: true });
  }

  const u = new URL(request.url);
  const days = Math.max(1, Math.min(400, parseInt(u.searchParams.get("days") || "30", 10) || 30));
  const tz = Math.max(-840, Math.min(840, parseInt(u.searchParams.get("tz") || "0", 10) || 0)); // minutes east of UTC
  const off = tz * 60000;
  const dayOf = (ts) => new Date(ts + off).toISOString().slice(0, 10);
  const start = Date.parse(dayOf(now) + "T00:00:00Z") - off - (days - 1) * DAY; // local midnight, `days` days ago
  const rows = (await db.prepare("SELECT ts, t, p, ref, us, um, uc, cc, reg, city, dev, os, br, lang, plan, x, vid FROM ev WHERE ts >= ?1 ORDER BY ts").bind(start).all()).results || [];
  const spendRows = (await db.prepare("SELECT day, eur, note FROM spend WHERE day >= ?1 ORDER BY day").bind(dayOf(start)).all()).results || [];
  const polar = await polarData(env, f);

  const dayList = []; for (let i = 0; i < days; i++) dayList.push(dayOf(start + i * DAY + 1));
  const S = Object.fromEntries(dayList.map((d) => [d, { d, visitors: new Set(), views: 0, checkout: 0, paid: 0, unlock: 0, orders: 0, revenue: 0 }]));
  const top = { cc: {}, city: {}, src: {}, dev: {}, os: {}, br: {}, p: {}, lang: {}, camp: {} };
  // "today" is shown by the hour (visitors counted within each hour)
  const hourly = days === 1, H = hourly ? Array.from({ length: 24 }, (_, h) => ({ h, visitors: new Set(), views: 0, checkout: 0, paid: 0, orders: 0 })) : null;
  const hourOf = (ts) => Math.min(23, Math.max(0, Math.floor((ts - start) / 3600000)));
  const seen = new Set(), chk = new Set(), members = new Set(), chkPlan = { 6: 0, 24: 0 }, unl = { 6: 0, 24: 0 }, fails = {};
  let views = 0, checkout = 0, paid = 0, unlock = 0;
  const add = (m, k, vkey) => { if (!k) return; const e = m[k] || (m[k] = new Set()); e.add(vkey); };
  for (const r of rows) {
    const d = dayOf(r.ts), s = S[d]; if (!s) continue;
    const vkey = d + "|" + r.vid; // a visitor is known only within one day
    s.visitors.add(r.vid);
    const hh = H && H[hourOf(r.ts)];
    if (hh) { hh.visitors.add(r.vid); if (r.t === "view") hh.views++; else if (r.t === "checkout") hh.checkout++; else if (r.t === "paid") hh.paid++; }
    if (r.t === "view") {
      s.views++; views++;
      if (r.x === "m") members.add(vkey); // a buyer who opened the course (has a saved key)
      if (!seen.has(vkey)) { // the source and place of a visit are those of its first page
        seen.add(vkey);
        add(top.cc, r.cc || "?", vkey); add(top.city, r.city ? r.city + (r.cc ? ", " + r.cc : "") : null, vkey);
        add(top.src, r.us || r.ref || "direct", vkey); add(top.dev, r.dev, vkey); add(top.os, r.os, vkey); add(top.br, r.br, vkey); add(top.lang, r.lang, vkey);
        add(top.camp, r.uc ? (r.us ? r.us + " / " : "") + r.uc : null, vkey);
      }
      add(top.p, r.p, vkey);
    } else if (r.t === "checkout") { s.checkout++; checkout++; chk.add(vkey); if (r.plan) chkPlan[r.plan]++; }
    else if (r.t === "paid") { s.paid++; paid++; }
    else if (r.t === "unlock") { s.unlock++; unlock++; if (r.plan) unl[r.plan]++; }
    else if (r.t === "keyfail") fails[r.x || "?"] = (fails[r.x || "?"] || 0) + 1;
  }
  const visitors = Object.values(S).reduce((n, s) => n + s.visitors.size, 0);
  const rank = (m, n = 12) => Object.entries(m).map(([k, v]) => [k, v.size]).sort((a, b) => b[1] - a[1]).slice(0, n);

  let sales = null;
  if (!polar.error) {
    const inR = polar.orders.filter((o) => o.ts >= start && o.paid);
    const real = inR.filter((o) => o.total > 0), free = inR.length - real.length;
    for (const o of real) { const s = S[dayOf(o.ts)]; if (s) { s.orders++; s.revenue += o.net; } if (H && o.ts >= start) H[hourOf(o.ts)].orders++; }
    const refunded = real.filter((o) => o.refunded > 0);
    const net = real.reduce((n, o) => n + o.net, 0), refundSum = real.reduce((n, o) => n + o.refunded, 0);
    const plans = { 6: real.filter((o) => o.plan === "6").length, 24: real.filter((o) => o.plan === "24").length };
    const countries = {}; for (const o of real) if (o.cc) countries[o.cc] = (countries[o.cc] || 0) + 1;
    sales = { orders: real.length, free, plans, net, tax: real.reduce((n, o) => n + o.tax, 0), total: real.reduce((n, o) => n + o.total, 0), refunded: refunded.length, refundSum,
      aov: real.length ? net / real.length : null, refundRate: real.length ? refunded.length / real.length : null, currency: (real[0] && real[0].cur) || "eur",
      countries: Object.entries(countries).sort((a, b) => b[1] - a[1]).slice(0, 12),
      last: polar.orders.slice(0, 15).map((o) => ({ ts: o.ts, plan: o.plan, net: o.net, total: o.total, refunded: o.refunded, code: o.code ? "code" : null, cc: o.cc })) };
  }
  const spend = spendRows.reduce((n, r) => n + (r.eur || 0), 0);
  const purchases = sales ? sales.orders : null;
  const prospects = Math.max(0, visitors - members.size);
  const feed = rows.slice(-100).reverse().map((r) => ({ ts: r.ts, t: r.t, p: r.p, src: r.us || r.ref || null, camp: r.uc || null, cc: r.cc, reg: r.reg, city: r.city, dev: r.dev, os: r.os, br: r.br, lang: r.lang, plan: r.plan, x: r.x, v: r.vid.slice(0, 4) }));
  return reply({
    now, days, tz, from: dayOf(start),
    // rates are taken over the visitors without access ("prospects"): buyers who open their course are not potential buyers
    kpi: { visitors, views, viewVisitors: seen.size, members: members.size, prospects, checkout, checkoutVisitors: chk.size, chkPlan, paid, unlock, unl, fails, purchases, spend,
      checkoutRate: prospects ? chk.size / prospects : null, conversion: prospects && purchases != null ? purchases / prospects : null,
      completion: chk.size && purchases != null ? purchases / chk.size : null, costPerPurchase: purchases ? spend / purchases : null },
    series: dayList.map((d) => ({ d, visitors: S[d].visitors.size, views: S[d].views, checkout: S[d].checkout, paid: S[d].paid, unlock: S[d].unlock, orders: S[d].orders, revenue: S[d].revenue })),
    hours: H && H.map((x) => ({ h: x.h, visitors: x.visitors.size, views: x.views, checkout: x.checkout, paid: x.paid, orders: x.orders })),
    top: Object.fromEntries(Object.entries(top).map(([k, m]) => [k, rank(m)])),
    sales, polarError: polar.error || polar.refundsError || null, spend: spendRows, feed,
  });
}

export const onRequest = ({ request, env }) => (request.method === "GET" || request.method === "POST" ? handleStats(request, env) : reply({ error: "method" }, 405));
