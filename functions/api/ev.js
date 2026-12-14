// DUT RECOVERY THERAPY: /api/ev (Cloudflare Pages Function). Visit statistics for the owner's statistics page.
//
// Privacy by design, no cookies and nothing stored in the visitor's browser:
//  - the IP address is never stored. Country and city come from Cloudflare's own lookup of the request;
//  - a visitor is counted with a daily code: a hash of a random value that changes every day, the IP address and the
//    browser name. The day's random value is deleted the next day, so a visitor cannot be followed from one day to the next;
//  - the browser name is reduced to its kind (phone, tablet or computer; operating system; browser);
//  - the referring site is kept as its domain only (google.com, facebook.com...), with the campaign tags (utm_*) of the link;
//  - nothing typed in the course (progress, notes, pain scores, the access key) is ever sent here;
//  - a browser that sends "Global Privacy Control" or "Do Not Track" is not counted at all (checked in the page too);
//  - rows are deleted after 13 months.
// Events: view (a page was opened), checkout (a buy button was pressed: plan 6 or 24), paid (back from Polar after a
// payment), unlock (a key opened the course on a new device: plan 6 or 24), keyfail (a key was refused: the reason).
//
// Binding: DB, the D1 database dut-sync (the same as for /api/sync). Without it the function answers 204 and keeps nothing.

const ANS = () => new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
const te = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
export const KEEP = 395 * 864e5; // 13 months
const TYPES = new Set(["view", "checkout", "paid", "unlock", "keyfail"]);
const OWN = /(^|\.)dutrecovery\.(pages\.dev|github\.io)$/i;

export const TABLES = [
  "CREATE TABLE IF NOT EXISTS ev (ts INTEGER NOT NULL, t TEXT NOT NULL, p TEXT, ref TEXT, us TEXT, um TEXT, uc TEXT, cc TEXT, reg TEXT, city TEXT, dev TEXT, os TEXT, br TEXT, lang TEXT, plan TEXT, x TEXT, vid TEXT NOT NULL)",
  "CREATE INDEX IF NOT EXISTS ev_ts ON ev (ts)",
  "CREATE INDEX IF NOT EXISTS ev_vid ON ev (vid, ts)",
  "CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)",
];
const READY = new WeakMap();
export function ready(db) {
  let p = READY.get(db);
  if (!p) { p = db.batch(TABLES.map((s) => db.prepare(s))); p.catch(() => READY.delete(db)); READY.set(db, p); }
  return p;
}

// the day's random value: made on the first visit of the (UTC) day, older ones deleted
async function salt(db, now) {
  const day = new Date(now).toISOString().slice(0, 10), k = "salt:" + day;
  let r = await db.prepare("SELECT v FROM meta WHERE k = ?1").bind(k).first();
  if (!r) {
    await db.batch([
      db.prepare("INSERT OR IGNORE INTO meta (k, v) VALUES (?1, lower(hex(randomblob(32))))").bind(k),
      db.prepare("DELETE FROM meta WHERE k LIKE 'salt:%' AND k <> ?1").bind(k),
    ]);
    r = await db.prepare("SELECT v FROM meta WHERE k = ?1").bind(k).first();
  }
  return String(r.v);
}

// "Mozilla/5.0 (iPhone; ...) ... Safari/604.1" -> phone / iOS / Safari. Bots and previews return null (not counted).
export function agent(ua) {
  const u = String(ua || "");
  if (!u || /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|monitor|curl|wget|python|axios|node-fetch|go-http|facebookexternalhit|whatsapp|telegrambot/i.test(u)) return null;
  const os = /iPhone|iPad|iPod/.test(u) ? "iOS" : /Android/.test(u) ? "Android" : /Windows/.test(u) ? "Windows" : /Mac OS X|Macintosh/.test(u) ? (/Mobile\//.test(u) ? "iOS" : "macOS") : /CrOS/.test(u) ? "ChromeOS" : /Linux/.test(u) ? "Linux" : "other";
  const dev = /iPad|Tablet/.test(u) || (/Android/.test(u) && !/Mobile/.test(u)) ? "tablet" : /Mobi|iPhone|iPod|Android/.test(u) ? "phone" : "computer";
  const br = /FBAN|FBAV|FB_IAB/.test(u) ? "Facebook app" : /Instagram/.test(u) ? "Instagram app" : /musical_ly|TikTok|BytedanceWebview/i.test(u) ? "TikTok app"
    : /Telegram/i.test(u) ? "Telegram app" : /; wv\)|WebView/.test(u) ? "app browser" : /Edg\//.test(u) ? "Edge" : /OPR\/|Opera/.test(u) ? "Opera" : /SamsungBrowser/.test(u) ? "Samsung Internet"
    : /YaBrowser/.test(u) ? "Yandex" : /Firefox|FxiOS/.test(u) ? "Firefox" : /CriOS|Chrome\//.test(u) ? "Chrome" : /Safari\//.test(u) ? "Safari" : "other";
  return { dev, os, br };
}

const cut = (v, n) => { const s = String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim(); return s ? s.slice(0, n) : null; };
function refDomain(r) {
  try { const h = new URL(String(r)).hostname.toLowerCase().replace(/^www\.|^m\.|^l\.|^lm\./, ""); return OWN.test(h) ? null : cut(h, 80); } catch { return null; }
}

export async function handleEv(request, env, now = Date.now()) {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const db = env && env.DB;
  if (!db) return ANS();
  if (request.headers.get("sec-gpc") === "1" || request.headers.get("dnt") === "1") return ANS();
  const a = agent(request.headers.get("user-agent"));
  if (!a) return ANS();
  let b;
  try { const txt = await request.text(); if (txt.length > 2000) return ANS(); b = JSON.parse(txt); } catch { return ANS(); }
  const t = String((b && b.t) || "");
  if (!TYPES.has(t)) return ANS();
  const cf = request.cf || {};
  const ip = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "";
  try {
    await ready(db);
    const vid = hex(await crypto.subtle.digest("SHA-256", te.encode((await salt(db, now)) + "|" + ip + "|" + (request.headers.get("user-agent") || "")))).slice(0, 16);
    // at most 40 events a minute from one visitor
    const n = await db.prepare("SELECT COUNT(*) AS n FROM ev WHERE vid = ?1 AND ts > ?2").bind(vid, now - 60000).first();
    if (n && n.n >= 40) return ANS();
    const plan = b.plan === "6" || b.plan === 6 ? "6" : b.plan === "24" || b.plan === 24 ? "24" : null;
    await db.prepare("INSERT INTO ev (ts, t, p, ref, us, um, uc, cc, reg, city, dev, os, br, lang, plan, x, vid) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17)")
      .bind(now, t, cut(b.p, 100), refDomain(b.r), cut(b.us, 60), cut(b.um, 60), cut(b.uc, 80), cut(cf.country, 2), cut(cf.region, 60), cut(cf.city, 60),
        a.dev, a.os, a.br, cut(b.l, 5), plan, cut(b.x, 30), vid).run();
    if (Math.random() < 0.02) await db.prepare("DELETE FROM ev WHERE ts < ?1").bind(now - KEEP).run();
  } catch { /* statistics never break the page */ }
  return ANS();
}

export const onRequestPost = ({ request, env }) => handleEv(request, env);
