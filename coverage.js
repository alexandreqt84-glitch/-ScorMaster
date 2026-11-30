#!/usr/bin/env node
// COVERAGE — mesure quelles lignes du code sont réellement exécutées.
// À lancer seulement quand on le demande :   node outils/coverage.js
//
// Options :
//   --pas=N       nombre de clics du parcours automatique (800 par défaut)
//   --graine=N    graine du hasard (même graine = même parcours)
//   --seuil=N     code de sortie 1 si la couverture totale est sous N %
//   --visible     ouvre une vraie fenêtre Chromium (pour regarder)
//
// Ce que fait l'outil :
//   1. lance server/server.js dans un dossier de données temporaire (tes vraies données ne sont jamais touchées) ;
//   2. ajoute ~30 fausses parties, puis ouvre l'appli dans Chromium (format téléphone) ;
//   3. visite toutes les pages trouvées, puis clique / remplit / change les menus au hasard ;
//   4. appelle toutes les routes de l'API (y compris les erreurs 400 / 403 / 404 / 304) ;
//   5. calcule la couverture par LIGNE, fichier par fichier (V8 : navigateur + serveur Node).
// Écrit : outils/coverage-rapport.txt (lignes non couvertes) et outils/coverage-html/index.html (code coloré).
// Nécessite Playwright (npm i -g playwright && npx playwright install chromium).
const fs = require("fs"), path = require("path"), os = require("os"), http = require("http");
const { spawn, execSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const PUB = path.join(ROOT, "server", "public");
const SERVER = path.join(ROOT, "server", "server.js");
const arg = (n, d) => { const a = process.argv.find(x => x.startsWith("--" + n + "=")); return a ? Number(a.split("=")[1]) : d; };
const PAS = arg("pas", 800), SEUIL = arg("seuil", 0), VISIBLE = process.argv.includes("--visible");
let seed = arg("graine", 20261128);
const rng = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const ri = (a, b) => a + Math.floor(rng() * (b - a + 1)), pick = a => a[ri(0, a.length - 1)];
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Fichiers qu'on ne peut pas mesurer depuis la page : le service worker tourne dans un autre contexte.
const EXCLUS = { "sw.js": "service worker (autre contexte, non mesuré)" };

function loadPlaywright() {
  const tries = ["playwright"];
  try { tries.push(path.join(execSync("npm root -g", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim(), "playwright")); } catch (e) {}
  tries.push("/opt/npm-tools/node_modules/playwright");
  for (const t of tries) { try { return require(t); } catch (e) {} }
  console.error("Playwright est introuvable. Installe-le :  npm i -g playwright && npx playwright install chromium");
  process.exit(2);
}

// ---------- calcul de la couverture par ligne (V8 → lignes) ----------
function lineCoverage(source, functions) {
  const n = source.length, cnt = new Int32Array(n);
  const ranges = [];
  for (const f of functions) for (const r of f.ranges) ranges.push(r);
  ranges.sort((a, b) => a.startOffset - b.startOffset || b.endOffset - a.endOffset);   // du plus englobant au plus imbriqué
  for (const r of ranges) cnt.fill(r.count, Math.max(0, r.startOffset), Math.min(n, r.endOffset));
  const lines = source.split("\n"), out = []; let pos = 0, inBlock = false;
  for (let i = 0; i < lines.length; i++) {
    const L = lines[i], s = pos; pos += L.length + 1;
    const t = L.trim();
    let skip = false;
    if (inBlock) { skip = true; if (t.includes("*/")) inBlock = false; }
    else if (t.startsWith("/*")) { skip = true; if (!t.includes("*/")) inBlock = true; }
    else if (!t || t.startsWith("//") || /^[\s{}()\[\];,]*$/.test(t) || (i === 0 && t.startsWith("#!"))) skip = true;
    if (skip) { out.push(null); continue; }
    let hit = false;
    for (let k = 0; k < L.length; k++) if (!/\s/.test(L[k]) && cnt[s + k] > 0) { hit = true; break; }
    out.push(hit);
  }
  return out;   // null = ligne non comptée, true = couverte, false = non couverte
}
const mergeLines = (a, b) => a ? a.map((v, i) => v === null ? null : (v || (b[i] === true))) : b;
const plages = nums => { const r = []; for (let i = 0; i < nums.length; i++) { let j = i; while (j + 1 < nums.length && nums[j + 1] === nums[j] + 1) j++; r.push(j > i ? nums[i] + "-" + nums[j] : "" + nums[i]); i = j; } return r.join(", "); };

// ---------- serveur de test ----------
async function startServer(tmp, port) {
  const covDir = path.join(tmp, "v8"), dataDir = path.join(tmp, "data");
  fs.mkdirSync(covDir, { recursive: true });
  const wrapper = `process.on("SIGTERM",()=>process.exit(0));require(${JSON.stringify(SERVER)});`;
  const child = spawn(process.execPath, ["-e", wrapper], { cwd: path.dirname(SERVER), env: { ...process.env, PORT: String(port), DATA_DIR: dataDir, NODE_V8_COVERAGE: covDir }, stdio: ["ignore", "pipe", "pipe"] });
  child.stderr.on("data", d => { const s = String(d).trim(); if (s) console.log("  [serveur] " + s); });
  for (let i = 0; i < 60; i++) { try { const r = await fetch(`http://127.0.0.1:${port}/api/settings`); if (r.ok) return { child, covDir }; } catch (e) {} await sleep(100); }
  throw new Error("le serveur ne démarre pas");
}
const stopServer = ({ child }) => new Promise(res => { child.once("exit", res); child.kill("SIGTERM"); setTimeout(() => { try { child.kill("SIGKILL"); } catch (e) {} res(); }, 4000); });

function rawGet(port, p, headers = {}) {
  return new Promise(res => { const q = http.request({ host: "127.0.0.1", port, path: p, headers }, r => { r.resume(); r.on("end", () => res(r.statusCode)); }); q.on("error", () => res(0)); q.end(); });
}

// ---------- fausses parties ----------
function fakeParties() {
  global.window = {}; for (const f of ["cat-cartes.js", "cat-autres.js"]) { try { require(path.join(PUB, f)); } catch (e) {} }
  const games = [...(window.CAT_CARTES || []).map(g => ({ ...g, mode: "cartes" })), ...(window.CAT_AUTRES || []).map(g => ({ ...g, mode: "autres" }))];
  const noms = ["Alice", "Bob", "Chloé", "David", "Emma", "Farid", "Gaëlle"], out = [];
  for (let i = 0; i < 32 && games.length; i++) {
    const g = games[(i * 7) % games.length], np = Math.max(g.min || 2, Math.min(g.max || 4, ri(2, 4)));
    const joueurs = noms.slice(i % 3, i % 3 + np); while (joueurs.length < np) joueurs.push(noms[joueurs.length]);
    const manches = Array.from({ length: ri(3, 7) }, () => joueurs.map(() => ri(0, 40)));
    out.push({ id: "cov" + i, mode: g.mode, jeu: g.name, emoji: g.emoji, low: !!g.low, target: g.target || 0, joueurs, manches, quick: [], fini: true,
      date: new Date(Date.now() - ri(0, 60) * 864e5 - ri(0, 20) * 36e5).toISOString() });
  }
  delete global.window; return out;
}

// ---------- parcours du navigateur ----------
const MARQUE = () => {
  const sel = "[data-a],a[href],button,summary,select,label[for],[role=button]"; let k = 0;
  document.querySelectorAll("[data-cov]").forEach(e => e.removeAttribute("data-cov"));
  for (const el of document.querySelectorAll(sel)) {
    if (el.disabled || el.hasAttribute("download")) continue;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const h = el.getAttribute("href"); if (h && /^(https?:|mailto:|tel:|javascript:|blob:|data:|\/\/)/i.test(h)) continue;
    el.setAttribute("data-cov", String(k++));
  }
  return k;
};
const REMPLIR = (graine) => {
  let s = graine; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const mots = ["Léa", "Max", "Zoé", "Tom", "Inès", "Hugo", "Nina", "Léo"];
  for (const el of document.querySelectorAll("input,textarea,select")) {
    const rc = el.getBoundingClientRect(); if (!rc.width || !rc.height || el.disabled || el.type === "file" || el.type === "password") continue;
    if (r() < .35) continue;
    if (el.tagName === "SELECT") { if (el.options.length) el.selectedIndex = Math.floor(r() * el.options.length); el.dispatchEvent(new Event("change", { bubbles: true })); continue; }
    if (el.type === "checkbox" || el.type === "radio") { el.checked = r() < .5; el.dispatchEvent(new Event("change", { bubbles: true })); continue; }
    if (el.type === "range") { el.value = el.min && el.max ? Math.round(+el.min + r() * (+el.max - +el.min)) : 5; }
    else if (el.type === "number") el.value = String(Math.floor(r() * 60) - (r() < .2 ? 20 : 0));
    else if (el.type === "color") el.value = "#" + Math.floor(r() * 16777215).toString(16).padStart(6, "0");
    else if (el.type === "date") el.value = "2026-0" + (1 + Math.floor(r() * 9)) + "-1" + Math.floor(r() * 9);
    else if (el.type === "time") el.value = "1" + Math.floor(r() * 9) + ":3" + Math.floor(r() * 9);
    else el.value = mots[Math.floor(r() * mots.length)];
    el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
  }
};

async function parcours(page, base, journal) {
  const vus = new Set(), file = ["#/"];
  const routes = await page.evaluate(() => { try { return Object.keys(PAGES); } catch (e) { return []; } });
  for (const r of routes) file.push("#/" + r);
  // 1. visite de toutes les pages connues + liens trouvés (largeur d'abord)
  while (file.length && vus.size < 400) {
    const h = file.shift(); if (vus.has(h)) continue; vus.add(h);
    await page.evaluate(h => { location.hash = h; }, h).catch(() => {}); await sleep(90);
    const liens = await page.evaluate(() => [...document.querySelectorAll("a[href^='#/']")].map(a => a.getAttribute("href"))).catch(() => []);
    for (const l of liens) if (!vus.has(l)) file.push(l);
  }
  journal.pages = vus.size;
  const routesVues = [...vus];
  // 2. parcours au hasard : clics, saisies, menus
  let erreursClic = 0;
  for (let i = 0; i < PAS; i++) {
    if (page.isClosed()) break;
    if (!page.url().startsWith(base)) await page.goto(base + "/#/").catch(() => {});
    if (i % 25 === 24) { await page.evaluate(h => { location.hash = h; }, pick(routesVues)).catch(() => {}); await sleep(70); }
    const n = await page.evaluate(MARQUE).catch(() => 0); if (!n) { await page.evaluate(() => { location.hash = "#/"; }).catch(() => {}); continue; }
    if (rng() < .6) await page.evaluate(REMPLIR, ri(1, 1e9)).catch(() => {});
    const k = ri(0, n - 1);
    try { await page.click(`[data-cov="${k}"]`, { timeout: 500, noWaitAfter: true }); }
    catch (e) { erreursClic++; }
    await sleep(35);
    // petit clavier de temps en temps (raccourcis, saisie de scores)
    if (rng() < .08) await page.keyboard.press(pick(["Enter", "Escape", "ArrowRight", "Tab", "z"])).catch(() => {});
    if (rng() < .03) await page.evaluate(() => { dispatchEvent(new Event("online")); dispatchEvent(new Event("offline")); document.dispatchEvent(new Event("visibilitychange")); }).catch(() => {});
  }
  journal.clics = PAS; journal.clicsRates = erreursClic;
  // 3. actions destructrices en dernier (on a déjà tout vu)
  for (const a of ["wipe", "drop", "logout"]) {
    await page.evaluate(h => { location.hash = h; }, "#/parametres/donnees").catch(() => {}); await sleep(120);
    await page.evaluate(a => { try { ACTIONS[a] && ACTIONS[a](); } catch (e) {} }, a).catch(() => {}); await sleep(120);
  }
}

// Jeux jouables dans l'appli (window.PLAY) : on lance chacun et on clique / tape au hasard dedans.
async function jeuxJouables(page, journal) {
  const ids = await page.evaluate(() => Object.keys(window.PLAY || {})).catch(() => []);
  journal.jeux = ids.length;
  for (const id of ids) {
    await page.evaluate(id => {
      const g = findGame(id), n = g && g.solo ? 1 : Math.max(2, (g && g.min) || 2);
      S.run = { id, names: ["Alice", "Bob", "Chloé", "David"].slice(0, n), comptes: [] }; S.res = null;
      if (location.hash === "#/jouer") draw(); else location.hash = "#/jouer";
    }, id).catch(() => {});
    await sleep(120);
    for (let k = 0; k < 14; k++) {
      const pts = await page.evaluate(() => [...document.querySelectorAll("#gbox *")].map(e => e.getBoundingClientRect()).filter(r => r.width > 4 && r.height > 4 && r.bottom > 0 && r.top < innerHeight).slice(0, 80).map(r => [r.x + r.width / 2, r.y + r.height / 2])).catch(() => []);
      if (pts.length && rng() < .85) { const [x, y] = pick(pts); await page.mouse.click(x, y).catch(() => {}); }
      else await page.keyboard.press(pick(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Enter"])).catch(() => {});
      await sleep(30);
    }
    await page.evaluate(() => { try { ACTIONS.drop && 0; } catch (e) {} }).catch(() => {});
  }
}

async function appelsApi(port, parties) {
  const J = { "Content-Type": "application/json" }, base = `http://127.0.0.1:${port}`;
  const f = (p, o) => fetch(base + p, o).then(r => r.status).catch(() => 0);
  await f("/api/parties"); await f("/api/settings");
  await f("/api/parties", { method: "POST", headers: J, body: "pas du json" });
  await f("/api/parties", { method: "POST", headers: J, body: JSON.stringify({ sans: "id" }) });
  await f("/api/parties", { method: "POST", headers: J, body: JSON.stringify({ ...parties[0], id: "api1" }) });
  await f("/api/parties/api1", { method: "DELETE" });
  await f("/api/settings", { method: "POST", headers: J, body: "{" });
  await f("/api/settings", { method: "POST", headers: J, body: JSON.stringify({ entries: 5 }) });
  await f("/api/settings", { method: "POST", headers: J, body: JSON.stringify({ entries: { a: { v: 1, t: 10 }, b: { v: 2, t: "x" }, ["k".repeat(300)]: { v: 1, t: 1 } } }) });
  await f("/api/settings", { method: "POST", headers: J, body: JSON.stringify({ entries: { a: { v: 3, t: 20 } } }) });
  await f("/api/settings", { method: "POST", headers: J, body: JSON.stringify({ entries: { a: { v: 9, t: 5 } } }) });
  await f("/api/parties", { method: "DELETE" });                                   // 403 : confirmation manquante
  for (const p of ["/", "/app.js", "/style.css", "/manifest.json", "/icon.svg", "/icons/icon-192.png", "/screenshots/1-accueil.jpg", "/LISEZ-MOI-COMPTES.txt", "/supabase.sql", "/nimporte/quoi", "/absent.png", "/icons"]) await f(p);
  await rawGet(port, "/app.js", { "If-None-Match": "xx" });
  const r = await fetch(base + "/app.js"); const et = r.headers.get("etag"); await r.arrayBuffer();
  if (et) await rawGet(port, "/app.js", { "If-None-Match": et });                  // 304
  await rawGet(port, "/../server.js");                                             // sortie du dossier public
  await rawGet(port, "/..%2f..%2fserver.js");
}

// ---------- programme principal ----------
(async () => {
  const t0 = Date.now(), pw = loadPlaywright();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sm-cov-")), port = 3300 + ri(0, 600);
  console.log(`Couverture : serveur de test sur le port ${port}, ${PAS} clics (graine ${arg("graine", 20261128)}).`);
  const srv = await startServer(tmp, port), base = `http://127.0.0.1:${port}`, parties = fakeParties();
  for (const p of parties) await fetch(base + "/api/parties", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(p) });

  const browser = await pw.chromium.launch({ headless: !VISIBLE });
  const ctx = await browser.newContext({ viewport: { width: 430, height: 900 }, serviceWorkers: "block", acceptDownloads: true });
  await ctx.route("**/*", r => r.request().url().startsWith(base) ? r.continue() : r.abort());
  const page = await ctx.newPage(), erreurs = new Map(), journal = {};
  page.on("pageerror", e => erreurs.set(e.message, (erreurs.get(e.message) || 0) + 1));
  page.on("dialog", d => d.accept(d.type() === "prompt" ? "Test" : undefined).catch(() => {}));
  page.on("popup", p => p.close().catch(() => {}));
  await page.coverage.startJSCoverage({ resetOnNavigation: false });
  await page.goto(base + "/#/", { waitUntil: "load" }); await sleep(600);
  await parcours(page, base, journal);
  await jeuxJouables(page, journal);
  const entries = await page.coverage.stopJSCoverage();
  await browser.close();
  await appelsApi(port, parties);
  await stopServer(srv);

  // ---- calcul ----
  const fichiers = {};   // nom -> { lignes: [...], src }
  const ajoute = (nom, src, funcs) => { const l = lineCoverage(src, funcs); fichiers[nom] = { src, lignes: mergeLines(fichiers[nom] && fichiers[nom].lignes, l) }; };
  for (const e of entries) { if (!e.url.startsWith(base)) continue; const nom = "server/public/" + (new URL(e.url).pathname.slice(1) || "index.html"); if (!nom.endsWith(".js")) continue; ajoute(nom, e.source || "", e.functions); }
  for (const f of fs.readdirSync(PUB).filter(f => f.endsWith(".js"))) { const nom = "server/public/" + f; if (!fichiers[nom] && !EXCLUS[f]) { const src = fs.readFileSync(path.join(PUB, f), "utf8"); ajoute(nom, src, []); } }
  for (const f of fs.readdirSync(srv.covDir).filter(f => f.endsWith(".json"))) {
    const d = JSON.parse(fs.readFileSync(path.join(srv.covDir, f), "utf8"));
    for (const s of d.result || []) if (s.url.endsWith("/server/server.js")) ajoute("server/server.js", fs.readFileSync(SERVER, "utf8"), s.functions);
  }
  fs.rmSync(tmp, { recursive: true, force: true });

  const DONNEE = n => /\/(cat-[^/]*|config)\.js$/.test(n);   // catalogues de jeux : de simples données, exécutées au chargement
  const noms = Object.keys(fichiers).sort(), rows = []; let T = 0, C = 0;
  for (const nom of noms) { const L = fichiers[nom].lignes.map((v, i) => [v, i + 1]).filter(x => x[0] !== null), tot = L.length, ok = L.filter(x => x[0]).length;
    const d = DONNEE(nom); rows.push({ nom, tot, ok, pct: tot ? 100 * ok / tot : 100, manque: L.filter(x => !x[0]).map(x => x[1]), d }); if (!d) { T += tot; C += ok; } }
  const pc = x => x.toFixed(1).padStart(5) + " %";
  const out = [`COUVERTURE DU CODE — ${new Date().toISOString().slice(0, 16).replace("T", " ")} — ${PAS} clics, ${journal.pages || 0} pages visitées, ${journal.jeux || 0} jeux jouables essayés, graine ${arg("graine", 20261128)}`, "",
    "fichier".padEnd(40) + "lignes".padStart(8) + "couvertes".padStart(11) + "taux".padStart(10)];
  for (const r of rows.filter(r => !r.d)) out.push(r.nom.padEnd(40) + String(r.tot).padStart(8) + String(r.ok).padStart(11) + pc(r.pct).padStart(10));
  out.push("-".repeat(69), "TOTAL (code, sans catalogues)".padEnd(40) + String(T).padStart(8) + String(C).padStart(11) + pc(T ? 100 * C / T : 100).padStart(10), "");
  const nd = rows.filter(r => r.d); out.push(`Catalogues de données (cat-*.js, config.js) : ${nd.length} fichiers, ${nd.reduce((a, r) => a + r.tot, 0)} lignes, non comptés dans le total.`);
  for (const [f, why] of Object.entries(EXCLUS)) out.push(`Non mesuré : ${f} — ${why}`);
  if (erreurs.size) { out.push("", `ERREURS JAVASCRIPT pendant le parcours (${[...erreurs.values()].reduce((a, b) => a + b, 0)}) :`); for (const [m, n] of [...erreurs].slice(0, 15)) out.push(`  ×${n}  ${m.slice(0, 160)}`); }
  out.push("", "LIGNES NON COUVERTES (par fichier) :");
  for (const r of rows.filter(r => r.manque.length)) out.push(`  ${r.nom} : ${plages(r.manque)}`);
  fs.writeFileSync(path.join(__dirname, "coverage-rapport.txt"), out.join("\n") + "\n");

  // ---- rapport HTML (code coloré) ----
  const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const css = "body{font:14px system-ui;margin:16px;background:#111;color:#ddd}table{border-collapse:collapse}td,th{padding:3px 10px;text-align:right}td:first-child,th:first-child{text-align:left}pre{margin:0;font:12px/1.35 ui-monospace,monospace}.l{display:flex}.n{width:50px;color:#777;text-align:right;padding-right:8px;flex:none}.c{white-space:pre-wrap;word-break:break-all}.y{background:#12301a}.x{background:#4a1519}details{margin:8px 0}summary{cursor:pointer;padding:4px}";
  let h = `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><title>Couverture</title><style>${css}</style><h1>Couverture du code : ${pc(T ? 100 * C / T : 100)}</h1><table><tr><th>fichier<th>lignes<th>couvertes<th>taux`;
  for (const r of rows.filter(r => !r.d)) h += `<tr><td>${r.nom}<td>${r.tot}<td>${r.ok}<td>${pc(r.pct)}`;
  h += "</table><h2>Détail</h2>";
  for (const r of rows.filter(r => r.manque.length)) { const f = fichiers[r.nom], lines = f.src.split("\n");
    h += `<details><summary>${r.nom} — ${pc(r.pct)} (${r.manque.length} ligne(s) non couverte(s))</summary><pre>` + lines.map((L, i) => { const v = f.lignes[i]; return `<div class="l ${v === null ? "" : v ? "y" : "x"}"><span class=n>${i + 1}</span><span class=c>${esc(L.length > 300 ? L.slice(0, 300) + " …" : L)}</span></div>`; }).join("") + "</pre></details>"; }
  fs.mkdirSync(path.join(__dirname, "coverage-html"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "coverage-html", "index.html"), h);

  console.log("\n" + out.slice(0, out.findIndex(l => l.startsWith("Catalogues")) + 1).join("\n"));
  if (erreurs.size) console.log(`\n⚠️  ${erreurs.size} erreur(s) JavaScript différente(s) vues pendant le parcours (détail dans le rapport).`);
  console.log(`\nRapport : outils/coverage-rapport.txt · outils/coverage-html/index.html  (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  const total = T ? 100 * C / T : 100;
  if (SEUIL && total < SEUIL) { console.log(`❌ Sous le seuil de ${SEUIL} %.`); process.exit(1); }
  process.exit(0);
})().catch(e => { console.error("Erreur :", e); process.exit(2); });
