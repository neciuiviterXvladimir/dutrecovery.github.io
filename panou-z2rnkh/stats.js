/* DUT RECOVERY THERAPY: the owner's statistics page (its own folder, outside the course,
   set in build_web.js; not linked from anywhere and never indexed).
   Reads /api/stats with the dashboard password (the ADMIN_KEY secret in Cloudflare).
   Everything that comes from visitors (place names, sites, campaign tags) is shown as plain text, never as markup. */
(() => {
"use strict";
const API = "/api/stats", PW = "dut-admin", RANGE = "dut-admin-range", AUTO = "dut-admin-auto", NOSTAT = "dut-nostat", RANGES = [1, 7, 30, 90, 365];
const $ = (id) => document.getElementById(id);
const SVGNS = "http://www.w3.org/2000/svg";
const NF = new Intl.NumberFormat("ro-RO");
const PF = new Intl.NumberFormat("ro-RO", { style: "percent", maximumFractionDigits: 1 });
const money = (amount, cur) => { try { return new Intl.NumberFormat("ro-RO", { style: "currency", currency: String(cur || "EUR").toUpperCase(), currencyDisplay: "narrowSymbol" }).format(amount); } catch { return amount.toFixed(2) + " " + String(cur || "").toUpperCase(); } };
const cents = (c, cur) => money((c || 0) / 100, cur);
const pct = (x) => (x == null || !isFinite(x) ? "—" : PF.format(x));
/* Romanian plural: 1 comandă, 2–19 comenzi, 20 de comenzi (and 101 de comenzi, 102 comenzi...) */
const pl = (n, one, few) => { const r = n % 100; return NF.format(n) + " " + (n === 1 ? one : n === 0 || (r >= 1 && r <= 19) ? few : "de " + few); };
let REG = null, LNG = null;
try { REG = new Intl.DisplayNames(["ro"], { type: "region" }); LNG = new Intl.DisplayNames(["ro"], { type: "language" }); } catch { /* older browsers: codes */ }

/* ---------- small helpers ---------- */
const local = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* private mode */ } } };
function savedPass() { try { return sessionStorage.getItem(PW) || localStorage.getItem(PW) || ""; } catch { return ""; } }
function keepPass(v, remember) { try { sessionStorage.removeItem(PW); localStorage.removeItem(PW); (remember ? localStorage : sessionStorage).setItem(PW, v); } catch { /* kept for this page only */ } }
function dropPass() { try { sessionStorage.removeItem(PW); localStorage.removeItem(PW); } catch { /* nothing kept */ } }
function el(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else e.setAttribute(k, v === true ? "" : String(v));
  }
  for (const k of kids) if (k != null) e.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return e;
}
function sv(tag, attrs) { const e = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, String(v)); return e; }
const dayDate = (iso) => new Date(iso + "T00:00:00Z");
const fmtDay = (iso) => dayDate(iso).toLocaleDateString("ro-RO", { timeZone: "UTC", day: "numeric", month: "short" });
const fmtDayLong = (iso) => dayDate(iso).toLocaleDateString("ro-RO", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" });
const fmtWhen = (ts) => new Date(ts).toLocaleString("ro-RO", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const todayISO = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

function countryName(cc) {
  if (!cc || cc === "?" || cc === "XX") return "Necunoscută";
  if (cc === "T1") return "Rețeaua Tor";
  try { const n = REG && REG.of(cc); return n && n !== cc ? `${n} (${cc})` : cc; } catch { return cc; }
}
function cityName(v) { const i = v.lastIndexOf(", "); if (i < 0) return v; const cc = v.slice(i + 2); let n = cc; try { n = (REG && REG.of(cc)) || cc; } catch { /* code */ } return v.slice(0, i) + ", " + n; }
function langName(v) { if (!v) return "—"; try { const n = LNG && LNG.of(v); return n ? n.charAt(0).toUpperCase() + n.slice(1) : v; } catch { return v; } }
const SRC = { direct: "Direct (link scris, salvat sau aplicație)", "google.com": "Google", facebook: "Facebook", "facebook.com": "Facebook", "fb.com": "Facebook", "instagram.com": "Instagram",
  instagram: "Instagram", "t.co": "X (Twitter)", "x.com": "X (Twitter)", "tiktok.com": "TikTok", tiktok: "TikTok", "youtube.com": "YouTube", "bing.com": "Bing", "yandex.ru": "Yandex",
  "duckduckgo.com": "DuckDuckGo", "linkedin.com": "LinkedIn", "pinterest.com": "Pinterest", "reddit.com": "Reddit", "polar.sh": "Polar (pagina de plată)", "buy.polar.sh": "Polar (pagina de plată)",
  google: "Google", "web.telegram.org": "Telegram", "away.vk.com": "VK", "vk.com": "VK", "ok.ru": "Odnoklassniki", "mail.google.com": "Gmail", "chatgpt.com": "ChatGPT", "claude.ai": "Claude" };
const srcName = (v) => SRC[v] || (/^google\./.test(v) ? "Google" : v);
const DEV = { phone: "Telefon", tablet: "Tabletă", computer: "Calculator" };
const FAIL = { invalid: "cheie greșită", refused: "cheie refuzată", device_limit: "limita de dispozitive", expired: "acces expirat", revoked: "cheie anulată", disabled: "cheie dezactivată",
  device_removed: "dispozitiv scos", setup: "setare lipsă pe server", unavailable: "Polar ocupat", http0: "fără rețea" };
const failName = (x) => FAIL[x] || (x ? String(x) : "necunoscut");

/* ---------- state ---------- */
let pass = savedPass(), days = +(local.get(RANGE) || 30), data = null, seq = 0, tried = false, lastLoad = 0;
if (!RANGES.includes(days)) days = 30;

function show(w) {
  for (const id of ["login", "setup", "dash"]) $(id).hidden = id !== w;
  $("out").hidden = !pass || w === "login";
  $("reload").hidden = w !== "dash";
}
function banner(t) { const b = $("banner"); b.textContent = t || ""; b.hidden = !t; }
function showLogin(msg) { show("login"); $("upd").textContent = ""; $("lmsg").textContent = msg || ""; setTimeout(() => $("pw").focus(), 0); }
function showSetup(j) {
  show("setup"); $("upd").textContent = "";
  const st = $("setup-st"); st.textContent = "";
  if (j.fn === false) { st.append("Funcția de statistici nu răspunde încă: versiunea nouă a site-ului nu este publicată sau publicarea nu s-a terminat."); return; }
  st.append("Starea acum: ");
  st.append(el("span", { class: "miss " + (j.db ? "yes" : "no"), text: j.db ? "baza de date DB: legată" : "baza de date DB: lipsește" }));
  st.append(el("span", { class: "miss " + (j.admin ? "yes" : "no"), text: j.admin ? "parola ADMIN_KEY: setată" : "parola ADMIN_KEY: lipsește" }));
}

/* ---------- server ---------- */
async function api(method, body) {
  const tz = -new Date().getTimezoneOffset();
  const headers = { authorization: "Bearer " + pass };
  if (body) headers["content-type"] = "application/json";
  const r = await fetch(method === "GET" ? `${API}?days=${days}&tz=${tz}` : API, { method, headers, cache: "no-store", credentials: "omit", body: body ? JSON.stringify(body) : undefined });
  let j = null; try { j = await r.json(); } catch { /* not JSON: the function is not deployed */ }
  j = j && typeof j === "object" ? j : {}; j._s = r.status; return j;
}
function handle(j) {
  if (j._s === 401) { const was = tried; pass = ""; dropPass(); return showLogin(was ? "Parolă greșită." : "Parola salvată nu mai este valabilă. Introduceți-o din nou."); }
  if (j._s === 429) return showLogin("Prea multe încercări greșite de pe această conexiune. Așteptați 15 minute.");
  if (j._s === 503 && j.error === "setup") return showSetup(j);
  if (!j.kpi) { if (j._s >= 500 && j._s !== 503) { show("dash"); return banner(`Serverul a răspuns cu o eroare (${j._s}). Reîncerc automat.`); } return showSetup({ fn: false }); }
  tried = false; data = j; lastLoad = Date.now(); banner(""); show("dash"); render(j);
}
async function load() {
  if (!pass) return showLogin("");
  const my = ++seq; $("reload").disabled = true;
  if (!data) $("upd").textContent = "Se încarcă…";
  let j;
  try { j = await api("GET"); } catch { if (my === seq) { $("reload").disabled = false; if (data) banner("Fără conexiune la server. Reîncerc automat."); else { show("dash"); banner("Fără conexiune la server. Verificați internetul; reîncerc automat."); } } return; }
  if (my !== seq) return;
  $("reload").disabled = false; handle(j);
}

/* ---------- page parts ---------- */
const buys = (j) => (j.kpi.purchases == null ? { n: j.kpi.paid, est: true } : { n: j.kpi.purchases, est: false });
function polarText(err) {
  if (err === "no_token") return "Vânzările (comenzi, venit, rambursări) apar după ce în Cloudflare se adaugă secretul POLAR_TOKEN. Până atunci, „Cumpărări” înseamnă revenirile pe site după plată.";
  if (err === "scope") return "Tokenul Polar din Cloudflare nu are voie să citească comenzile. Creați în Polar un token cu drepturile orders:read și refunds:read (pe lângă license_keys:read și license_keys:write) și puneți-l în locul celui vechi (POLAR_TOKEN).";
  if (err === "unavailable") return "Polar nu a răspuns acum; cifrele de vânzări revin la următoarea actualizare.";
  return "Vânzările din Polar nu sunt disponibile acum.";
}

function render(j) {
  $("upd").textContent = "Actualizat la " + new Date(j.now).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" });
  $("period").textContent = j.days === 1 ? "Azi, " + fmtDayLong(todayISO()) : `${fmtDay(j.from)} – ${fmtDay(todayISO())}`;
  for (const b of $("range").querySelectorAll("button")) b.setAttribute("aria-pressed", String(+b.dataset.d === days));
  const pn = $("pnote"); pn.hidden = !!j.sales; pn.textContent = j.sales ? "" : polarText(j.polarError);
  tiles(j); charts(j); funnel(j); tops(j); sales(j); feed(j); spendList(j);
}

function tiles(j) {
  const k = j.kpi, s = j.sales, b = buys(j), cur = s ? s.currency : "eur";
  const conv = b.est ? (k.prospects ? b.n / k.prospects : null) : k.conversion;
  const T = [
    { hero: true, k: "Vizitatori", v: NF.format(k.visitors), s: pl(k.views, "deschidere a paginii", "deschideri ale paginii") + (k.members ? ` · ${k.members === 1 ? "1 dintre ei este cursant" : `${NF.format(k.members)} dintre ei sunt cursanți`}` : "") },
    { k: "Au apăsat „Cumpără”", v: NF.format(k.checkoutVisitors), s: `${pct(k.checkoutRate)} din vizitatorii fără acces` },
    { k: "Cumpărări", v: NF.format(b.n), s: b.est ? "estimare: reveniri după plată" : `6 luni: ${s.plans[6]} · 24 luni: ${s.plans[24]}` },
    { k: "Conversie în cumpărare", v: pct(conv), s: "cumpărări din vizitatorii fără acces" },
    { k: "Cost pe cumpărare", v: k.spend > 0 && b.n ? money(k.spend / b.n, "EUR") : "—", s: k.spend > 0 ? `reclamă: ${money(k.spend, "EUR")}` : "adăugați mai jos cheltuielile cu reclama" },
    { k: "Valoarea medie a comenzii", v: s && s.aov != null ? cents(s.aov, cur) : "—", s: s ? "fără TVA" : "apare cu Polar conectat" },
    { k: "Rata de rambursare", v: s && s.refundRate != null ? pct(s.refundRate) : "—", s: s ? pl(s.refunded, "comandă rambursată", "comenzi rambursate") : "apare cu Polar conectat" },
  ];
  const box = $("tiles"); box.textContent = "";
  for (const t of T) box.append(el("div", { class: "tile" + (t.hero ? " hero" : "") }, el("p", { class: "k", text: t.k }), el("p", { class: "v", text: t.v }), el("p", { class: "s", text: t.s })));
}

/* ---------- line charts (one axis; a crosshair and tooltip on hover, touch and arrow keys) ---------- */
function niceScale(max) {
  if (!(max > 0)) return { top: 4, step: 1 };
  for (let p = 1; ; p *= 10) for (const s of [1, 2, 5]) { const st = s * p; if (Math.ceil(max / st) <= 4) return { top: Math.ceil(max / st) * st, step: st }; }
}
function xTicks(n, iw) {
  if (n <= 1) return [0];
  const c = Math.max(2, Math.min(n, Math.floor(iw / 72))), out = new Set();
  for (let i = 0; i < c; i++) out.add(Math.round((i * (n - 1)) / (c - 1)));
  return [...out];
}
function lineChart(box, o) {
  box.textContent = "";
  const W = Math.max(240, Math.floor(box.clientWidth) || 600), H = 220, multi = o.series.length > 1, n = o.n;
  const m = { l: 34, r: multi ? 96 : 14, t: 12, b: 26 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
  const { top, step } = niceScale(Math.max(0, ...o.series.flatMap((s) => s.values)));
  const x = (i) => m.l + (n <= 1 ? iw / 2 : (i * iw) / (n - 1));
  const y = (v) => m.t + ih - (v / top) * ih;
  const svg = sv("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", "aria-label": o.aria });
  for (let v = 0; v <= top + 1e-9; v += step) {
    const yy = Math.round(y(v)) + 0.5;
    svg.append(sv("line", { x1: m.l, x2: W - m.r, y1: yy, y2: yy, class: v === 0 ? "axis" : "grid" }));
    const t = sv("text", { x: m.l - 8, y: yy + 4, "text-anchor": "end", class: "tick" }); t.textContent = NF.format(v); svg.append(t);
  }
  for (const i of xTicks(n, iw)) {
    const t = sv("text", { x: x(i), y: H - 6, "text-anchor": n > 1 && i === 0 ? "start" : n > 1 && i === n - 1 ? "end" : "middle", class: "tick" });
    t.textContent = o.fmtX(i); svg.append(t);
  }
  for (const s of o.series) {
    if (n === 1) { svg.append(sv("circle", { cx: x(0), cy: y(s.values[0]), r: 4, class: "pt " + s.c })); continue; }
    const d = s.values.map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1)).join("");
    if (s.area) svg.append(sv("path", { d: d + `L${x(n - 1).toFixed(1)} ${y(0)}L${x(0).toFixed(1)} ${y(0)}Z`, class: "ar " + s.c }));
    svg.append(sv("path", { d, class: "ln " + s.c }));
  }
  if (multi && n > 0) { /* each line named at its end, the labels kept apart */
    const ends = o.series.map((s) => ({ s, v: s.values[n - 1], y: y(s.values[n - 1]) })).sort((a, b) => b.y - a.y);
    let lim = m.t + ih - 2;
    for (const e of ends) { e.y = Math.min(e.y, lim); lim = e.y - 14; }
    for (const e of ends) { const t = sv("text", { x: x(n - 1) + 8, y: e.y + 4, class: "end" }); t.textContent = `${e.s.short} ${NF.format(e.v)}`; svg.append(t); }
  }
  const hair = sv("line", { x1: 0, x2: 0, y1: m.t, y2: m.t + ih, class: "hair", visibility: "hidden" }); svg.append(hair);
  const dots = o.series.map((s) => { const c = sv("circle", { r: 4, class: "pt " + s.c, visibility: "hidden" }); svg.append(c); return c; });
  const hit = sv("rect", { x: Math.max(0, m.l - 12), y: 0, width: iw + 24, height: H, fill: "transparent" }); svg.append(hit);
  box.append(svg);
  const tip = el("div", { class: "tip", hidden: true }); box.append(tip);
  let cur = -1;
  const hide = () => { cur = -1; tip.hidden = true; hair.setAttribute("visibility", "hidden"); for (const d of dots) d.setAttribute("visibility", "hidden"); };
  const showAt = (i) => {
    if (!(n > 0)) return; i = Math.max(0, Math.min(n - 1, i)); cur = i; const xx = x(i);
    hair.setAttribute("x1", xx); hair.setAttribute("x2", xx); hair.setAttribute("visibility", "visible");
    o.series.forEach((s, k) => { dots[k].setAttribute("cx", xx); dots[k].setAttribute("cy", y(s.values[i])); dots[k].setAttribute("visibility", "visible"); });
    tip.textContent = "";
    tip.append(el("b", { text: o.fmtTip(i) }));
    for (const s of o.series) tip.append(el("div", { class: "row" }, el("span", { class: "key " + s.c }), s.name, el("em", { text: NF.format(s.values[i]) })));
    for (const [a, v] of o.extra ? o.extra(i) : []) tip.append(el("div", { class: "row" }, a, el("em", { text: NF.format(v) })));
    tip.hidden = false;
    const bw = box.clientWidth, tw = tip.offsetWidth;
    let left = xx + 14; if (left + tw > bw) left = xx - 14 - tw; if (left < 0) left = Math.max(0, Math.min(bw - tw, xx - tw / 2));
    tip.style.left = left + "px"; tip.style.top = "2px";
  };
  const idxAt = (ev) => { const r = svg.getBoundingClientRect(); const px = ((ev.clientX - r.left) * W) / (r.width || W); return n <= 1 ? 0 : Math.round(((px - m.l) / iw) * (n - 1)); };
  hit.addEventListener("pointermove", (ev) => showAt(idxAt(ev)));
  hit.addEventListener("pointerdown", (ev) => showAt(idxAt(ev)));
  svg.addEventListener("pointerleave", (ev) => { if (ev.pointerType === "mouse") hide(); });
  box.tabIndex = 0;
  box.onfocus = () => { if (cur < 0) showAt(n - 1); };
  box.onblur = hide;
  box.onkeydown = (e) => {
    const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (k) { showAt((cur < 0 ? n - 1 : cur) + k); e.preventDefault(); }
    else if (e.key === "Home") { showAt(0); e.preventDefault(); } else if (e.key === "End") { showAt(n - 1); e.preventDefault(); } else if (e.key === "Escape") hide();
  };
}
function dataTable(box, head, rows, num) {
  box.textContent = "";
  const t = el("table"), tr = el("tr");
  head.forEach((h, i) => tr.append(el("th", { class: num && num.includes(i) ? "num" : null, scope: "col", text: h })));
  t.append(el("thead", null, tr));
  const tb = el("tbody");
  for (const r of rows) { const row = el("tr"); r.forEach((c, i) => row.append(el("td", { class: num && num.includes(i) ? "num" : null, text: c }))); tb.append(row); }
  t.append(tb); box.append(t);
}
function charts(j) {
  const hourly = !!j.hours, rows = hourly ? j.hours : j.series, n = rows.length;
  const hh = (h) => String(h).padStart(2, "0") + ":00";
  const fmtX = (i) => (hourly ? hh(rows[i].h) : fmtDay(rows[i].d));
  const fmtTip = (i) => (hourly ? `${hh(rows[i].h)}–${hh((rows[i].h + 1) % 24)}` : fmtDayLong(rows[i].d));
  const vis = rows.map((r) => r.visitors), peak = Math.max(0, ...vis), at = vis.indexOf(peak);
  $("c1t").textContent = hourly ? "Vizitatori pe oră, azi" : "Vizitatori pe zi";
  $("c1s").textContent = peak ? `Cel mai mult: ${NF.format(peak)} (${fmtX(at)})` : "Încă nu sunt vizite în această perioadă.";
  lineChart($("c1"), { n, fmtX, fmtTip, series: [{ name: "Vizitatori", c: "s1", area: true, values: vis }], extra: (i) => [["Deschideri ale paginii", rows[i].views]],
    aria: `Vizitatori ${hourly ? "pe oră, azi" : "pe zi"}: total ${NF.format(j.kpi.visitors)}, cel mai mult ${NF.format(peak)}.` });
  dataTable($("c1d"), [hourly ? "Ora" : "Ziua", "Vizitatori", "Deschideri"], rows.map((r, i) => [fmtX(i), NF.format(r.visitors), NF.format(r.views)]).reverse(), [1, 2]);

  const est = j.kpi.purchases == null, chk = rows.map((r) => r.checkout), buy = rows.map((r) => (est ? r.paid : r.orders));
  $("c2s").textContent = est ? "Apăsări pe butoanele de plată și reveniri după plată (fără Polar conectat)." : "Apăsări pe butoanele de plată și comenzi plătite în Polar.";
  const lg = $("c2l"); lg.textContent = "";
  lg.append(el("span", null, el("i", { class: "key s1" }), "Apăsări pe „Cumpără”"), el("span", null, el("i", { class: "key s2" }), est ? "Reveniri după plată" : "Cumpărări"));
  lineChart($("c2"), { n, fmtX, fmtTip, series: [{ name: "Apăsări pe „Cumpără”", short: "apăsări", c: "s1", values: chk }, { name: est ? "Reveniri după plată" : "Cumpărări", short: est ? "reveniri" : "cumpărări", c: "s2", values: buy }],
    aria: `Apăsări pe „Cumpără”: ${NF.format(chk.reduce((a, b) => a + b, 0))}; ${est ? "reveniri după plată" : "cumpărări"}: ${NF.format(buy.reduce((a, b) => a + b, 0))}.` });
  dataTable($("c2d"), [hourly ? "Ora" : "Ziua", "Apăsări pe „Cumpără”", est ? "Reveniri după plată" : "Cumpărări"], rows.map((r, i) => [fmtX(i), NF.format(chk[i]), NF.format(buy[i])]).reverse(), [1, 2]);
}

/* ---------- funnel ---------- */
function funnel(j) {
  const k = j.kpi, b = buys(j), box = $("fun"); box.textContent = "";
  const steps = [["Vizitatori fără acces", "au deschis pagina cursului", k.prospects], ["Au apăsat „Cumpără”", "au plecat spre plată", k.checkoutVisitors],
    [b.est ? "Au revenit după plată" : "Au cumpărat", b.est ? "estimare, fără Polar" : "comenzi plătite în Polar", b.n]];
  const base = steps[0][2] || 0;
  steps.forEach(([name, note, v], i) => {
    const bar = el("div", { class: "fun-bar b-f" + (i + 1) }); bar.style.width = base ? `calc((100% - 4.5em) * ${Math.min(1, v / base).toFixed(4)})` : "0";
    const lb = el("div", { class: "lb" }, name, el("small", { text: note }));
    if (i > 0) lb.append(el("small", { text: `${pct(base ? v / base : null)} din vizitatori` + (i > 1 ? ` · ${pct(steps[i - 1][2] ? v / steps[i - 1][2] : null)} din cei care au apăsat „Cumpără”` : "") }));
    box.append(el("div", { class: "fun-row" }, lb, el("div", { class: "fun-track" }, bar, el("span", { class: "fun-val", text: NF.format(v) }))));
  });
  const fails = Object.entries(k.fails || {}).sort((a, c) => c[1] - a[1]);
  box.append(el("p", { class: "sub", text: `Chei acceptate (cursul deschis pe un dispozitiv): ${NF.format(k.unlock)} (6 luni: ${k.unl[6]}, 24 luni: ${k.unl[24]}). `
    + (fails.length ? "Chei respinse: " + fails.map(([r, c]) => `${failName(r)} ${c}`).join(", ") + "." : "Nicio cheie respinsă.") }));
}

/* ---------- top lists ---------- */
function topCard(title, rows, name, denom) {
  const card = el("section", { class: "card" }, el("h2", { text: title }));
  if (!rows.length) { card.append(el("p", { class: "empty", text: "Încă nu sunt date." })); return card; }
  const max = Math.max(...rows.map((r) => r[1])) || 1, ul = el("ul", { class: "lst" });
  for (const [key, n] of rows) {
    const nm = name(key), br = el("span", { class: "br" }); br.style.width = `${(n / max) * 100}%`;
    ul.append(el("li", null, el("span", { class: "nm", title: nm, text: nm }), el("span", { class: "n", text: NF.format(n) }), el("span", { class: "pc", text: denom ? pct(n / denom) : "" }), br));
  }
  card.append(ul); return card;
}
function tops(j) {
  const t = j.top, d = j.kpi.viewVisitors, box = $("tops"); box.textContent = "";
  box.append(
    topCard("Țări", t.cc, countryName, d), topCard("Orașe", t.city, cityName, d), topCard("De unde vin", t.src, srcName, d),
    topCard("Dispozitive", t.dev, (v) => DEV[v] || v, d), topCard("Sisteme de operare", t.os, (v) => v, d), topCard("Browsere și aplicații", t.br, (v) => v, d),
    topCard("Limba aleasă pe pagină", t.lang, langName, d), topCard("Campanii (etichete utm)", t.camp, (v) => v, d),
    topCard("Planul ales la „Cumpără”", [["6", j.kpi.chkPlan[6]], ["24", j.kpi.chkPlan[24]]].filter((r) => r[1] > 0), (v) => (v === "6" ? "6 luni (7,50 €)" : "24 de luni (12 €)"), j.kpi.checkout));
}

/* ---------- sales ---------- */
function sales(j) {
  const box = $("sales"), s = j.sales; box.textContent = "";
  if (!s) { box.append(el("p", { class: "empty", text: polarText(j.polarError) })); return; }
  const cur = s.currency, mini = el("div", { class: "mini" });
  const add = (b, t) => mini.append(el("div", null, el("b", { text: b }), el("span", { text: t })));
  add(NF.format(s.orders), `comenzi plătite (6 luni: ${s.plans[6]}, 24 luni: ${s.plans[24]})`);
  add(cents(s.net, cur), "venit fără TVA");
  add(cents(s.tax, cur), "TVA (o declară și plătește Polar)");
  add(cents(s.total, cur), "plătit de clienți");
  add(`${NF.format(s.refunded)} · ${cents(s.refundSum, cur)}`, "rambursări");
  add(NF.format(s.free), "comenzi gratuite sau de test (nu intră în cifre)");
  box.append(mini);
  if (s.countries.length) box.append(el("p", { class: "sub", text: "Țările cumpărătorilor: " + s.countries.map(([c, n]) => `${countryName(c)} ${n}`).join(", ") + "." }));
  box.append(el("h2", { class: "sub", text: "Ultimele comenzi (toate, nu doar din perioada aleasă)" }));
  const tw = el("div", { class: "tw" }); box.append(tw);
  if (!s.last.length) { tw.append(el("p", { class: "empty", text: "Nicio comandă încă." })); return; }
  dataTable(tw, ["Data", "Plan", "Fără TVA", "Total plătit", "Țara", "Cod de reducere", "Rambursat"],
    s.last.map((o) => [fmtWhen(o.ts), o.plan === "24" ? "24 de luni" : "6 luni", cents(o.net, cur), cents(o.total, cur), o.cc ? countryName(o.cc) : "—", o.code ? "da" : "—", o.refunded ? cents(o.refunded, cur) : "—"]), [2, 3, 6]);
}

/* ---------- latest events ---------- */
function what(r) {
  if (r.t === "view") return r.x === "m" ? ["member", "Cursant: și-a deschis cursul"] : ["view", "Vizită"];
  if (r.t === "checkout") return ["checkout", `A apăsat „Cumpără” (${r.plan === "24" ? "24 de luni" : r.plan === "6" ? "6 luni" : "plan necunoscut"})`];
  if (r.t === "paid") return ["paid", "A revenit după plată"];
  if (r.t === "unlock") return ["unlock", `Cheie acceptată${r.plan ? ` (${r.plan === "24" ? "24 de luni" : "6 luni"})` : ""}`];
  if (r.t === "keyfail") return ["keyfail", "Cheie respinsă: " + failName(r.x)];
  return ["", r.t];
}
function feed(j) {
  const box = $("feed"); box.textContent = "";
  const hide = $("hidem").checked, rows = j.feed.filter((r) => !(hide && r.t === "view" && r.x === "m"));
  if (!rows.length) { box.append(el("p", { class: "empty", text: "Încă nu sunt vizite în această perioadă." })); return; }
  const t = el("table"), hr = el("tr");
  for (const h of ["Când", "Ce", "Loc", "Dispozitiv", "De unde", "Limba", "Vizitator"]) hr.append(el("th", { scope: "col", text: h }));
  t.append(el("thead", null, hr));
  const tb = el("tbody");
  for (const r of rows) {
    const [cls, txt] = what(r);
    const place = [r.city, r.reg && r.reg !== r.city ? r.reg : null].filter(Boolean).join(", ");
    const src = r.src ? srcName(r.src) + (r.camp ? ` · ${r.camp}` : "") : r.t === "view" && r.x !== "m" ? "Direct" : "—";
    tb.append(el("tr", null,
      el("td", { text: fmtWhen(r.ts) }), el("td", null, el("span", { class: "ev " + cls }, el("i"), txt)),
      el("td", { text: (place ? place + ", " : "") + countryName(r.cc) }), el("td", { text: [DEV[r.dev] || r.dev, r.os, r.br].filter(Boolean).join(" · ") }),
      el("td", { text: src }), el("td", { text: langName(r.lang) }), el("td", { class: "vid mono", text: "#" + r.v })));
  }
  t.append(tb); box.append(t);
}

/* ---------- advertising spend ---------- */
function spendList(j) {
  const box = $("spend"); box.textContent = "";
  if (!j.spend.length) { box.append(el("p", { class: "empty", text: "Nicio cheltuială introdusă în această perioadă." })); return; }
  const t = el("table"), hr = el("tr");
  for (const h of ["Ziua", "Suma", "Notă", ""]) hr.append(el("th", { scope: "col", text: h }));
  t.append(el("thead", null, hr));
  const tb = el("tbody");
  for (const r of [...j.spend].reverse()) {
    const del = el("button", { type: "button", class: "btn quiet small", text: "Șterge" });
    del.addEventListener("click", async () => {
      if (!confirm(`Ștergeți suma din ${fmtDayLong(r.day)}?`)) return;
      del.disabled = true;
      try { const a = await api("POST", { action: "spend_del", day: r.day }); if (a.ok) load(); else handleSpendError(a); } catch { $("smsg").textContent = "Fără conexiune. Încercați din nou."; }
      del.disabled = false;
    });
    tb.append(el("tr", null, el("td", { text: fmtDayLong(r.day) }), el("td", { class: "num", text: money(r.eur, "EUR") }), el("td", { text: r.note || "—" }), el("td", null, del)));
  }
  t.append(tb); box.append(t);
}
function handleSpendError(a) { if (a._s === 401 || a._s === 429 || a._s === 503) return handle(a); $("smsg").textContent = "Nu s-a salvat: verificați ziua și suma."; }
$("sform").addEventListener("submit", async (e) => {
  e.preventDefault();
  const day = $("sday").value, eur = Number(String($("seur").value).replace(",", "."));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !(eur >= 0)) { $("smsg").textContent = "Completați ziua și suma."; return; }
  $("sgo").disabled = true; $("smsg").textContent = "";
  try { const a = await api("POST", { day, eur, note: $("snote").value.trim() }); if (a.ok) { $("smsg").textContent = "Salvat."; $("seur").value = ""; $("snote").value = ""; load(); } else handleSpendError(a); }
  catch { $("smsg").textContent = "Fără conexiune. Încercați din nou."; }
  $("sgo").disabled = false;
});

/* ---------- controls ---------- */
$("lform").addEventListener("submit", async (e) => {
  e.preventDefault();
  const v = $("pw").value;
  if (v.length < 10) { $("lmsg").textContent = "Parola are cel puțin 10 caractere."; return; }
  pass = v; tried = true; $("lgo").disabled = true; $("lmsg").textContent = "Se verifică…";
  let j;
  try { j = await api("GET"); } catch { $("lmsg").textContent = "Fără conexiune. Încercați din nou."; $("lgo").disabled = false; return; }
  $("lgo").disabled = false;
  if (j._s !== 401 && j._s !== 429) { keepPass(v, $("remember").checked); $("pw").value = ""; }
  handle(j);
});
for (const b of $("range").querySelectorAll("button")) b.addEventListener("click", () => { days = +b.dataset.d; local.set(RANGE, String(days)); for (const x of $("range").querySelectorAll("button")) x.setAttribute("aria-pressed", String(x === b)); load(); });
$("reload").addEventListener("click", load);
$("setup-retry").addEventListener("click", load);
$("out").addEventListener("click", () => { pass = ""; data = null; dropPass(); showLogin("Ați ieșit. Parola nu mai este păstrată pe acest dispozitiv."); });
$("hidem").addEventListener("change", () => { if (data) feed(data); });
$("nostat").checked = local.get(NOSTAT) === "1";
$("nostat").addEventListener("change", (e) => local.set(NOSTAT, e.target.checked ? "1" : null));
$("auto").checked = local.get(AUTO) !== "0";
$("auto").addEventListener("change", (e) => local.set(AUTO, e.target.checked ? null : "0"));
$("sday").value = todayISO(); $("sday").max = todayISO();
setInterval(() => { if (document.visibilityState === "visible" && $("auto").checked && pass && !$("dash").hidden) load(); }, 60000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && pass && data && Date.now() - lastLoad > 60000) load(); });
let rz = 0;
if ("ResizeObserver" in window) new ResizeObserver(() => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { if (data && !$("dash").hidden) charts(data); }); }).observe($("c1"));

if (pass) load(); else showLogin("");
})();
