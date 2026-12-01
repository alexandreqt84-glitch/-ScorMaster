// Serveur unique : l'appli + une API JSON. Aucune dépendance npm.
// SÉCURITÉ (v2.19.0) — réglages par variables d'environnement (voir LISEZ-MOI-ADMIN.txt) :
//   ACCESS_PASSWORD  mot de passe demandé pour TOUT le site (page + API). Sans lui, n'importe qui sur le réseau peut lire et écrire.
//   ADMIN_TOKEN      jeton (12 caractères minimum) exigé pour la suppression TOTALE. Sans lui, elle est désactivée.
//   TRUST_PROXY=1    à mettre seulement derrière un reverse-proxy de confiance (HTTPS) : l'adresse IP vient alors de X-Forwarded-For.
//   ALLOWED_ORIGINS  autres adresses autorisées à écrire, séparées par des virgules (ex. https://jeux.mondomaine.fr) si un proxy change l'en-tête Host.
"use strict";
const http = require("http"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || "0.0.0.0";
const ACCESS_PASSWORD = process.env.ACCESS_PASSWORD || "";
const RAW_TOKEN = process.env.ADMIN_TOKEN || "";
const ADMIN_TOKEN = RAW_TOKEN.length >= 12 ? RAW_TOKEN : "";      // jeton trop court = refusé (suppression totale désactivée)
const TRUST_PROXY = process.env.TRUST_PROXY === "1";
const ALLOWED = (process.env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim().replace(/\/+$/, "").toLowerCase()).filter(Boolean);
const DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const FILE = path.join(DIR, "parties.json");
const SFILE = path.join(DIR, "settings.json");
const PUB = path.resolve(__dirname, "public");
const MAX_PARTIES = 50000, MAX_SETTINGS = 5000, KEEP_BACKUPS = 5;
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json", ".ico": "image/x-icon", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".woff": "font/woff", ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".txt": "text/plain; charset=utf-8" };
// Jamais servis, même s'ils se retrouvent dans public/ : bases SQL, notes, sauvegardes, configuration, fichiers cachés.
const BLOCKED_EXT = /\.(sql|md|log|bak|backup|old|orig|env|sh|yml|yaml|conf|ini|key|pem|crt|sqlite|db|zip|tar|gz|map)$/i;
const BLOCKED_NAME = /^(lisez-moi|reprise|readme|dockerfile|docker-compose|package(-lock)?\.json)/i;
// Accessibles SANS mot de passe (installation PWA / PWABuilder / Play Store) : aucune donnée dedans.
const PUBLIC_PATH = /^\/(manifest\.json|manifest\.webmanifest|favicon\.ico|icon\.svg|icons\/[^/]+|screenshots\/[^/]+|\.well-known\/[^/]+)$/;

const log = (ip, msg) => console.log(new Date().toISOString() + " [sécurité] " + (ip ? ip + " " : "") + msg);
const sha = s => crypto.createHash("sha256").update(String(s == null ? "" : s)).digest();
const sameTok = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));             // temps constant, sans fuite de longueur

fs.mkdirSync(DIR, { recursive: true });
let parties = [];
try { parties = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch (e) {}
if (!Array.isArray(parties)) parties = [];
const persist = () => { fs.writeFileSync(FILE + ".tmp", JSON.stringify(parties)); fs.renameSync(FILE + ".tmp", FILE); };
// Réglages (favoris, préférences, profil, records, derniers réglages de partie) : { clé: { v, t } }, la valeur la plus récente gagne.
let settings = {};
try { settings = JSON.parse(fs.readFileSync(SFILE, "utf8")); } catch (e) {}
if (!settings || typeof settings !== "object" || Array.isArray(settings)) settings = {};
const persistSettings = () => { fs.writeFileSync(SFILE + ".tmp", JSON.stringify(settings)); fs.renameSync(SFILE + ".tmp", SFILE); };

// Visiteurs (qui a ouvert le site) et bannissements : consultables / modifiables seulement avec ADMIN_TOKEN (page « Visiteurs » du mode admin).
const VFILE = path.join(DIR, "visiteurs.json"), BFILE = path.join(DIR, "bannis.json"), MAX_VISITORS = 20000;
let visitors = {}, bannedList = [];
try { visitors = JSON.parse(fs.readFileSync(VFILE, "utf8")); } catch (e) {}
try { bannedList = JSON.parse(fs.readFileSync(BFILE, "utf8")); } catch (e) {}
if (!visitors || typeof visitors !== "object" || Array.isArray(visitors)) visitors = {};
if (!Array.isArray(bannedList)) bannedList = [];
let vTimer = null;
const saveVisitors = () => { if (vTimer) return; vTimer = setTimeout(() => { vTimer = null; try { fs.writeFileSync(VFILE + ".tmp", JSON.stringify(visitors)); fs.renameSync(VFILE + ".tmp", VFILE); } catch (e) { console.error("Écriture impossible dans " + VFILE + " :", e.message); } }, 1500); vTimer.unref(); };
const saveBans = () => { fs.writeFileSync(BFILE + ".tmp", JSON.stringify(bannedList)); fs.renameSync(BFILE + ".tmp", BFILE); };
const VID = /^[\w-]{8,40}$/;
const banOf = (ip, vid) => bannedList.find(b => (b.type === "ip" && b.key === ip) || (b.type === "vid" && vid && b.key === vid)) || null;
const devOf = ua => { ua = String(ua || ""); const os = /Android/i.test(ua) ? "Android" : /iPhone|iPad|iPod/i.test(ua) ? "iOS" : /Windows/i.test(ua) ? "Windows" : /Mac OS|Macintosh/i.test(ua) ? "Mac" : /Linux/i.test(ua) ? "Linux" : "?"; const br = /Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "?"; return os + " · " + br; };

// ---------- limiteurs (en mémoire) ----------
const fails = new Map();        // échecs de mot de passe / jeton par adresse : { n, first, until }
const hits = new Map();         // nombre d'écritures par minute et par adresse
setInterval(() => { const t = Date.now(); for (const [k, v] of fails) if ((v.until || 0) < t && t - v.first > 15 * 60000) fails.delete(k); for (const [k, v] of hits) if (t - v.first > 60000) hits.delete(k); }, 60000).unref();
const blockedFor = ip => { const f = fails.get(ip); return f && f.until && f.until > Date.now() ? Math.ceil((f.until - Date.now()) / 1000) : 0; };
const fail = (ip, what) => {     // 8 échecs en 15 min = blocage 15 min
  const t = Date.now(); let f = fails.get(ip); if (!f || t - f.first > 15 * 60000) f = { n: 0, first: t, until: 0 };
  f.n++; if (f.n >= 8) { f.until = t + 15 * 60000; log(ip, "bloqué 15 min (trop d'échecs : " + what + ")"); } fails.set(ip, f);
};
const tooMany = ip => { const t = Date.now(); let h = hits.get(ip); if (!h || t - h.first > 60000) h = { n: 0, first: t }; h.n++; hits.set(ip, h); return h.n > 240; };   // 240 écritures / min / adresse
const clientIp = req => { if (TRUST_PROXY) { const x = String(req.headers["x-forwarded-for"] || "").split(",").pop().trim(); if (x) return x; } return req.socket.remoteAddress || "?"; };

// ---------- réponses ----------
const baseHeaders = req => {
  const h = {
    "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Content-Security-Policy": "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'"
  };
  if (TRUST_PROXY && /https/i.test(String(req.headers["x-forwarded-proto"] || ""))) h["Strict-Transport-Security"] = "max-age=15552000";
  return h;
};
const reply = (req, res, code, body, type = "application/json", extra = {}) => {
  const data = Buffer.isBuffer(body) || typeof body === "string" ? body : JSON.stringify(body);
  res.writeHead(code, { "Content-Type": type, "Cache-Control": type === "application/json" ? "no-store" : "no-cache", ...baseHeaders(req), ...extra });
  res.end(req.method === "HEAD" ? undefined : data);
};

// ---------- nettoyage des données reçues ----------
// Une partie ou un réglage envoyé par n'importe qui sur le réseau ne doit jamais pouvoir injecter de HTML dans l'appli :
// < > " deviennent ‹ › ” (même règle que Core.clean côté navigateur).
const SUB = { "<": "‹", ">": "›", '"': "”" };
function clean(v, maxStr, d = 0) {
  if (d > 14) return null;
  if (typeof v === "string") return v.replace(/[<>"]/g, c => SUB[c]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, maxStr);
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (typeof v === "boolean" || v === null) return v;
  if (Array.isArray(v)) return v.slice(0, 5000).map(x => clean(x, maxStr, d + 1));
  if (typeof v === "object") {
    const o = {}; let n = 0;
    for (const k of Object.keys(v)) { if (k === "__proto__" || k === "constructor" || k === "prototype") continue; if (++n > 500) break; o[k.replace(/[<>"]/g, c => SUB[c]).slice(0, 200)] = clean(v[k], maxStr, d + 1); }
    return o;
  }
  return null;
}

// ---------- lecture du corps (taille limitée) ----------
function readBody(req, res, max, cb) {
  let size = 0, dead = false; const chunks = [];
  req.on("data", c => { if (dead) return; size += c.length; if (size > max) { dead = true; reply(req, res, 413, { error: "trop volumineux" }, "application/json", { Connection: "close" }); } else chunks.push(c); });
  req.on("end", () => { if (!dead) cb(Buffer.concat(chunks).toString("utf8")); });
  req.on("error", () => { dead = true; });
}

// ---------- contrôle d'origine (anti-CSRF) ----------
// Un autre site ouvert dans le navigateur ne doit pas pouvoir écrire dans ton serveur : l'origine doit être la nôtre.
function originOk(req) {
  const sf = req.headers["sec-fetch-site"]; if (sf && sf !== "same-origin" && sf !== "none") return false;
  const o = req.headers.origin; if (!o) return true;                                   // curl, scripts : pas d'en-tête Origin
  let h; try { h = new URL(o).host.toLowerCase(); } catch (e) { return false; }
  return h === String(req.headers.host || "").toLowerCase() || ALLOWED.includes(String(o).replace(/\/+$/, "").toLowerCase());
}

function authOk(req, ip) {                                                              // true = autorisé
  if (!ACCESS_PASSWORD) return true;
  const m = /^Basic\s+(.+)$/i.exec(String(req.headers.authorization || ""));
  if (!m) return false;
  let pw = ""; try { const s = Buffer.from(m[1], "base64").toString("utf8"); pw = s.slice(s.indexOf(":") + 1); } catch (e) {}
  if (sameTok(pw, ACCESS_PASSWORD)) return true;
  fail(ip, "mot de passe du site"); return false;
}

function backupParties() {
  try {
    if (!parties.length) return null;
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\..*/, "").replace("T", "-"), name = "parties.backup-" + stamp + ".json";
    fs.writeFileSync(path.join(DIR, name), JSON.stringify(parties));
    const olds = fs.readdirSync(DIR).filter(f => /^parties\.backup-.*\.json$/.test(f)).sort();
    olds.slice(0, Math.max(0, olds.length - KEEP_BACKUPS)).forEach(f => { try { fs.unlinkSync(path.join(DIR, f)); } catch (e) {} });
    return name;
  } catch (e) { return null; }
}

function handle(req, res) {
  const ip = clientIp(req);
  let url; try { url = new URL(req.url, "http://local"); } catch (e) { return reply(req, res, 400, { error: "adresse invalide" }); }
  const pn = url.pathname, isApi = pn === "/api" || pn.startsWith("/api/");
  if (!["GET", "HEAD", "POST", "DELETE"].includes(req.method)) return reply(req, res, 405, { error: "méthode refusée" }, "application/json", { Allow: "GET, HEAD, POST, DELETE" });

  // 1) mot de passe du site (sauf fichiers d'installation PWA)
  if (ACCESS_PASSWORD && !(req.method !== "POST" && req.method !== "DELETE" && PUBLIC_PATH.test(pn))) {
    const wait = blockedFor(ip); if (wait) return reply(req, res, 429, { error: "trop d'essais, réessaie plus tard" }, "application/json", { "Retry-After": String(wait) });
    if (!authOk(req, ip)) return reply(req, res, 401, { error: "mot de passe requis" }, "application/json", { "WWW-Authenticate": 'Basic realm="ScoreMaster", charset="UTF-8"' });
  }

  // 2) écritures : origine + format + limite de débit
  if (req.method === "POST" || req.method === "DELETE") {
    if (!isApi) return reply(req, res, 405, { error: "méthode refusée" });
    if (!originOk(req)) { log(ip, req.method + " " + pn + " refusé (origine " + (req.headers.origin || req.headers["sec-fetch-site"] || "?") + ")"); return reply(req, res, 403, { error: "origine refusée" }); }
    if (tooMany(ip)) return reply(req, res, 429, { error: "trop de requêtes" }, "application/json", { "Retry-After": "60" });
    if (req.method === "POST" && !/^application\/json\b/i.test(String(req.headers["content-type"] || ""))) return reply(req, res, 415, { error: "Content-Type application/json requis" });
  }

  // ---------- visiteurs et administration (jeton) ----------
  const vidH = String(req.headers["x-visitor"] || ""), vid = VID.test(vidH) ? vidH : "";
  if (pn === "/api/visit" && req.method === "POST") {
    return readBody(req, res, 2000, raw => {
      let b = {}; try { b = JSON.parse(raw) || {}; } catch (e) {}
      const id = VID.test(String(b.vid || "")) ? String(b.vid) : vid; if (!id) return reply(req, res, 400, { error: "identifiant invalide" });
      const ban = banOf(ip, id), now = Date.now(); let v = visitors[id];
      if (!v) { if (Object.keys(visitors).length >= MAX_VISITORS) { const old = Object.values(visitors).sort((a, c) => a.last - c.last)[0]; if (old) delete visitors[old.vid]; } v = visitors[id] = { vid: id, first: now, last: 0, n: 0 }; }
      if (now - v.last > 30 * 60000) v.n++;
      v.last = now; v.ip = ip; v.ua = clean(String(req.headers["user-agent"] || ""), 160); v.dev = devOf(req.headers["user-agent"]);
      if (typeof b.pseudo === "string" && b.pseudo.trim()) v.pseudo = clean(b.pseudo.trim(), 40);
      saveVisitors();
      reply(req, res, 200, { ok: true, banned: ban ? { reason: ban.reason || "" } : null });
    });
  }
  if (pn.startsWith("/api/admin/")) {
    const wait = blockedFor(ip); if (wait) return reply(req, res, 429, { error: "trop d'essais, réessaie plus tard" }, "application/json", { "Retry-After": String(wait) });
    if (!ADMIN_TOKEN) return reply(req, res, 403, { error: "ADMIN_TOKEN non défini sur le serveur (12 caractères minimum)" });
    if (!sameTok(req.headers["x-admin-token"], ADMIN_TOKEN)) { fail(ip, "jeton administrateur (visiteurs)"); log(ip, "accès admin refusé (mauvais jeton) " + pn); return reply(req, res, 403, { error: "jeton administrateur requis" }); }
    if (pn === "/api/admin/visitors" && req.method === "GET") {
      const list = Object.values(visitors).sort((a, c) => c.last - a.last).slice(0, 2000).map(v => ({ ...v, banned: !!banOf(v.ip, v.vid), me: v.vid === vid }));
      return reply(req, res, 200, { visitors: list, bans: bannedList, now: Date.now(), you: { vid, ip } });
    }
    if (req.method === "POST") {
      return readBody(req, res, 5000, raw => {
        let b; try { b = JSON.parse(raw); if (!b || typeof b !== "object") throw 0; } catch (e) { return reply(req, res, 400, { error: "requête invalide" }); }
        const reason = clean(String(b.reason || ""), 120);
        if (pn === "/api/admin/ban") {
          const v = VID.test(String(b.vid || "")) ? visitors[String(b.vid)] : null, targets = [];
          if (v) targets.push({ type: "vid", key: v.vid, label: v.pseudo || v.dev || "visiteur" });
          if (b.withIp && v && v.ip) targets.push({ type: "ip", key: v.ip, label: v.pseudo || v.dev || "visiteur" });
          if (typeof b.ip === "string" && b.ip.length <= 64 && /^[0-9a-fA-F:.]+$/.test(b.ip)) targets.push({ type: "ip", key: b.ip, label: "adresse IP" });
          if (!targets.length) return reply(req, res, 400, { error: "visiteur introuvable" });
          if (targets.some(t => (t.type === "vid" && t.key === vid) || (t.type === "ip" && t.key === ip))) return reply(req, res, 400, { error: "tu ne peux pas te bannir toi-même" });
          for (const t of targets) if (!bannedList.some(x => x.type === t.type && x.key === t.key)) bannedList.push({ ...t, reason, t: Date.now() });
          try { saveBans(); } catch (e) { return reply(req, res, 500, { error: "écriture impossible" }); }
          log(ip, "BAN " + targets.map(t => t.type + ":" + t.key).join(", ") + (reason ? " (" + reason + ")" : "")); return reply(req, res, 200, { ok: true, bans: bannedList });
        }
        if (pn === "/api/admin/unban") {
          const key = String(b.key || ""), n = bannedList.length; bannedList = bannedList.filter(x => x.key !== key);
          if (b.vid && visitors[String(b.vid)]) { const vv = visitors[String(b.vid)]; bannedList = bannedList.filter(x => !(x.type === "ip" && x.key === vv.ip)); }
          try { saveBans(); } catch (e) { return reply(req, res, 500, { error: "écriture impossible" }); }
          log(ip, "DÉBAN " + (key || b.vid) + " (" + (n - bannedList.length) + ")"); return reply(req, res, 200, { ok: true, bans: bannedList });
        }
        if (pn === "/api/admin/forget") { const id = String(b.vid || ""); if (visitors[id]) { delete visitors[id]; saveVisitors(); log(ip, "visiteur oublié " + id); } return reply(req, res, 200, { ok: true }); }
        return reply(req, res, 404, { error: "introuvable" });
      });
    }
    return reply(req, res, 404, { error: "introuvable" });
  }
  // un visiteur / une adresse bannis n'ont plus accès aux données
  if (isApi) { const ban = banOf(ip, vid); if (ban) return reply(req, res, 403, { error: "banni", banned: true, reason: ban.reason || "" }); }

  // ---------- API ----------
  if (pn === "/api/settings" && (req.method === "GET" || req.method === "HEAD")) return reply(req, res, 200, { entries: settings });
  if (pn === "/api/settings" && req.method === "POST") {
    return readBody(req, res, 4e6, raw => {
      let inc;
      try { inc = JSON.parse(raw).entries; if (!inc || typeof inc !== "object" || Array.isArray(inc)) throw new Error("entrées manquantes"); } catch (e) { return reply(req, res, 400, { error: "réglages invalides" }); }
      for (const k of Object.keys(inc)) {
        const e = inc[k];
        if (!e || typeof e.t !== "number" || !Number.isFinite(e.t) || k.length > 200 || k === "__proto__" || k === "constructor" || k === "prototype") continue;
        if (!settings[k] && Object.keys(settings).length >= MAX_SETTINGS) continue;
        if (!settings[k] || e.t > settings[k].t) settings[k] = { v: clean(e.v, 400000), t: e.t };
      }
      try { persistSettings(); } catch (e) { console.error("Écriture impossible dans " + SFILE + " :", e.message); return reply(req, res, 500, { error: "écriture impossible" }); }
      reply(req, res, 200, { entries: settings });
    });
  }
  if (pn === "/api/parties" && (req.method === "GET" || req.method === "HEAD")) return reply(req, res, 200, parties);
  if (pn === "/api/parties" && req.method === "POST") {
    return readBody(req, res, 1e6, raw => {
      try {
        const p0 = JSON.parse(raw);
        if (!p0 || typeof p0 !== "object" || Array.isArray(p0) || typeof p0.id !== "string" || !/^[\w.:\-]{1,80}$/.test(p0.id)) throw new Error("id manquant ou invalide");
        const p = clean(p0, 5000);
        if (!parties.some(x => x.id === p.id) && parties.length >= MAX_PARTIES) return reply(req, res, 507, { error: "serveur plein" });
        parties = [p, ...parties.filter(x => x.id !== p.id)];
        try { persist(); } catch (e) { console.error("Écriture impossible dans " + FILE + " :", e.message); return reply(req, res, 500, { error: "écriture impossible" }); }
        reply(req, res, 200, { ok: true });
      } catch (e) { reply(req, res, 400, { error: "partie invalide" }); }
    });
  }
  if (pn === "/api/parties" && req.method === "DELETE") {
    // suppression TOTALE : confirmation + jeton secret (ADMIN_TOKEN), essais limités, copie de sécurité automatique
    const wait = blockedFor(ip); if (wait) return reply(req, res, 429, { error: "trop d'essais, réessaie plus tard" }, "application/json", { "Retry-After": String(wait) });
    if (req.headers["x-confirm"] !== "tout-supprimer") return reply(req, res, 403, { error: "confirmation requise" });
    if (!ADMIN_TOKEN) { log(ip, "suppression totale refusée (ADMIN_TOKEN absent ou < 12 caractères)"); return reply(req, res, 403, { error: "jeton administrateur requis" }); }
    if (!sameTok(req.headers["x-admin-token"], ADMIN_TOKEN)) { fail(ip, "jeton administrateur"); log(ip, "suppression totale refusée (mauvais jeton)"); return reply(req, res, 403, { error: "jeton administrateur requis" }); }
    const bk = backupParties(); parties = [];
    try { persist(); } catch (e) { console.error("Écriture impossible :", e.message); return reply(req, res, 500, { error: "écriture impossible" }); }
    log(ip, "SUPPRESSION TOTALE effectuée" + (bk ? " (copie : data/" + bk + ")" : ""));
    return reply(req, res, 200, { ok: true });
  }
  if (isApi) {
    let del = null; try { del = pn.match(/^\/api\/parties\/([^/]+)$/); if (del) del = decodeURIComponent(del[1]); } catch (e) { return reply(req, res, 400, { error: "identifiant invalide" }); }
    if (del && req.method === "DELETE") {
      parties = parties.filter(x => x.id !== del);
      try { persist(); } catch (e) { return reply(req, res, 500, { error: "écriture impossible" }); }
      return reply(req, res, 200, { ok: true });
    }
    return reply(req, res, 404, { error: "introuvable" });                                // une adresse /api inconnue ne renvoie plus index.html
  }

  // ---------- fichiers de l'appli ----------
  let rel; try { rel = decodeURIComponent(pn); } catch (e) { return reply(req, res, 400, { error: "adresse invalide" }); }
  if (rel.includes("\0") || rel.includes("\\")) return reply(req, res, 400, { error: "adresse invalide" });
  rel = path.posix.normalize("/" + rel);
  const parts = rel.split("/").filter(Boolean);
  if (parts.some(s => (s.startsWith(".") && s !== ".well-known") || BLOCKED_NAME.test(s)) || BLOCKED_EXT.test(rel)) return reply(req, res, 404, { error: "introuvable" });
  let file = path.join(PUB, rel === "/" ? "index.html" : rel);
  let found = false;
  try { const real = fs.realpathSync(file), root = fs.realpathSync(PUB); found = (real === root || real.startsWith(root + path.sep)) && fs.statSync(real).isFile(); if (found) file = real; } catch (e) {}
  if (!found) {                                             // fichier manquant : 404 net (au lieu de renvoyer index.html pour une icône, un script...)
    if (path.extname(rel)) return reply(req, res, 404, { error: "introuvable" });
    file = path.join(PUB, "index.html");
  }
  let st, body; try { st = fs.statSync(file); } catch (e) { return reply(req, res, 404, { error: "introuvable" }); }
  const etag = '"' + st.size + "-" + Math.round(st.mtimeMs) + '"';
  if (req.headers["if-none-match"] === etag) { res.writeHead(304, { ETag: etag, "Cache-Control": "no-cache", ...baseHeaders(req) }); return res.end(); }
  try { body = fs.readFileSync(file); } catch (e) { return reply(req, res, 404, { error: "introuvable" }); }
  reply(req, res, 200, body, TYPES[path.extname(file).toLowerCase()] || "application/octet-stream", { ETag: etag });
}

const server = http.createServer((req, res) => {
  try { handle(req, res); } catch (e) { console.error("Erreur :", e && e.message); try { if (!res.headersSent) reply(req, res, 500, { error: "erreur serveur" }); else res.end(); } catch (e2) {} }
});
server.headersTimeout = 15000; server.requestTimeout = 30000; server.keepAliveTimeout = 5000; server.maxHeadersCount = 60;
process.on("unhandledRejection", e => console.error("Promesse rejetée :", e && e.message));
if (require.main === module) server.listen(PORT, HOST, () => {
  console.log("Serveur prêt sur le port " + PORT);
  if (!ACCESS_PASSWORD) console.log("⚠️  ACCESS_PASSWORD non défini : toute personne qui atteint ce serveur peut lire et écrire les parties. Définis-le (voir LISEZ-MOI-ADMIN.txt).");
  if (RAW_TOKEN && !ADMIN_TOKEN) console.log("⚠️  ADMIN_TOKEN trop court (12 caractères minimum) : la suppression totale reste désactivée.");
});
module.exports = server;
