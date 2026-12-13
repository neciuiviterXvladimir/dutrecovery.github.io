// DUT RECOVERY THERAPY: /api/sync (Cloudflare Pages Function).
// Keeps one copy of a buyer's progress, so that every device and browser of the same buyer shows the same ticks,
// pain scores and notes. It is used only after the buyer has switched sync on in the course (explicit consent).
// The browser encrypts the copy (AES-256-GCM) with a key that /api/unlock gives to the buyer's devices; this function
// only stores and returns the encrypted text and never receives that key.
//
// One buyer = one Polar customer (one e-mail address): every key bought with that address shares the same copy.
// A browser proves it may use the copy with a token from /api/unlock; the database keeps only a hash of the token.
// Saving is compare-and-swap: a save based on an older version is refused and the browser merges first, so two
// devices never overwrite each other's changes.
//
// Settings in Cloudflare: Workers & Pages > (the site's project) > Settings > Bindings > Add > D1 database,
//   variable name DB, database dut-sync. Without it the course works as before and keeps progress on each device only.

const HEAD = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" };
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: HEAD });
const te = new TextEncoder();
export const MAX_COPY = 600000; // characters of base64, about 450 kB: far more than 57 days of ticks, scores and notes
export const KEEP_AFTER_END = 365 * 864e5; // a copy is deleted 12 months after the buyer's last access period ended

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const b64 = (u) => btoa(String.fromCharCode(...u));
const b64u = (u) => b64(u).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function hmac(key, msg) {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, te.encode(msg)));
}
const sha256 = async (s) => hex(await crypto.subtle.digest("SHA-256", te.encode(s)));

// Tables and the server secret (made inside the database, never in the code or in GitHub), once per database and isolate
const READY = new WeakMap();
function secret(db) {
  let p = READY.get(db);
  if (!p) {
    p = (async () => {
      await db.batch([
        db.prepare("CREATE TABLE IF NOT EXISTS sync (id TEXT PRIMARY KEY, until INTEGER NOT NULL, ver INTEGER NOT NULL DEFAULT 0, data TEXT, updated INTEGER NOT NULL DEFAULT 0)"),
        db.prepare("CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)"),
        db.prepare("INSERT OR IGNORE INTO meta (k, v) VALUES ('hmac', lower(hex(randomblob(32))))"),
      ]);
      const r = await db.prepare("SELECT v FROM meta WHERE k = 'hmac'").first();
      if (!r || !/^[0-9a-f]{64}$/.test(String(r.v))) throw new Error("sync secret missing");
      return Uint8Array.from(String(r.v).match(/../g), (h) => parseInt(h, 16));
    })();
    p.catch(() => READY.delete(db)); // a failed start is tried again on the next request
    READY.set(db, p);
  }
  return p;
}

// Called by /api/unlock after a key has opened the course: registers the buyer (or extends the end of the period) and
// returns the token and the encryption key for this buyer's devices. Null when sync is not set up or the database fails:
// the course then opens as before, without sync.
export async function syncFor(env, who, until, now = Date.now()) {
  const db = env && env.DB;
  if (!db || !who || !Number.isFinite(until)) return null;
  try {
    const s = await secret(db);
    const sy = b64u(await hmac(s, "tok|" + who)), sk = b64(await hmac(s, "enc|" + who));
    await db.prepare("INSERT INTO sync (id, until, ver, data, updated) VALUES (?1, ?2, 0, NULL, ?3) ON CONFLICT(id) DO UPDATE SET until = MAX(until, excluded.until)")
      .bind(await sha256(sy), Math.round(until), now).run();
    return { sy, sk };
  } catch {
    return null;
  }
}

export async function handleSync(request, env, now = Date.now(), ctx = null) {
  if (request.method !== "POST") return reply({ error: "method" }, 405);
  const db = env && env.DB;
  if (!db) return reply({ error: "setup" }, 503);
  let b;
  try { b = await request.json(); } catch { return reply({ error: "invalid" }, 400); }
  const t = String((b && b.t) || ""), op = b && b.op;
  if (!/^[A-Za-z0-9_-]{43}$/.test(t) || (op !== "get" && op !== "put")) return reply({ error: "invalid" }, 400);
  try {
    await secret(db);
    const id = await sha256(t);
    const row = await db.prepare("SELECT until, ver, data FROM sync WHERE id = ?1").bind(id).first();
    if (!row) return reply({ error: "unknown" }, 404); // no key of this buyer has been checked since sync exists
    if (row.until <= now) return reply({ error: "expired" }, 403);
    if (op === "get") {
      if (Number.isInteger(b.ver) && b.ver === row.ver) return reply({ ok: true, ver: row.ver, same: true });
      return reply({ ok: true, ver: row.ver, d: row.data || null });
    }
    const d = b.d, base = b.base;
    if (typeof d !== "string" || d.length < 40 || d.length > MAX_COPY || !/^[A-Za-z0-9+/]+={0,2}$/.test(d) || !Number.isInteger(base) || base < 0)
      return reply({ error: "invalid" }, 400);
    const r = await db.prepare("UPDATE sync SET data = ?1, ver = ver + 1, updated = ?2 WHERE id = ?3 AND ver = ?4").bind(d, now, id, base).run();
    if (r && r.meta && r.meta.changes === 1) {
      // now and then, delete the copies of buyers whose access ended more than 12 months ago
      if (Math.random() < 0.02) {
        const tidy = db.prepare("DELETE FROM sync WHERE until < ?1").bind(now - KEEP_AFTER_END).run().catch(() => {});
        if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(tidy); else await tidy;
      }
      return reply({ ok: true, ver: base + 1 });
    }
    const cur = await db.prepare("SELECT ver, data FROM sync WHERE id = ?1").bind(id).first();
    return reply({ error: "conflict", ver: cur ? cur.ver : 0, d: cur ? cur.data || null : null }, 409);
  } catch {
    return reply({ error: "unavailable" }, 503);
  }
}

export const onRequestPost = (ctx) => handleSync(ctx.request, ctx.env, Date.now(), ctx);
