// Vérification automatique de ScoreMaster (lancée par GitHub à chaque envoi : .github/workflows/verif.yml).
// À la main : node verif-test.js   (depuis le dossier du site). Code de sortie 1 si quelque chose est cassé.
const fs = require("fs"), vm = require("vm"), cp = require("child_process");
let fails = 0, warns = 0;
const ok = (c, t, d) => { console.log((c ? "✅ " : "❌ ") + t + (!c && d ? " : " + d : "")); if (!c) fails++; };
const warn = (c, t) => { if (!c) { console.log("⚠️  " + t); warns++; } };
const read = f => fs.readFileSync(f, "utf8");
const tick = () => new Promise(r => setImmediate(r));
const idx = read("index.html"), sw = read("sw.js"), core = read("core.js");

// 1. Syntaxe de tous les fichiers JavaScript du site
const jsFiles = fs.readdirSync(".").filter(f => f.endsWith(".js") && !/-test\.js$/.test(f));
const bad = jsFiles.filter(f => cp.spawnSync(process.execPath, ["--check", f]).status !== 0);
ok(!bad.length, "Syntaxe de " + jsFiles.length + " fichiers JavaScript", bad.join(", "));

// 2. Fichiers appelés par index.html présents, et mis en cache hors ligne
const scripts = [...idx.matchAll(/<script src="([^"]+\.js)"/g)].map(m => m[1]);
const FILES = JSON.parse((idx.match(/var FILES = (\[[^\]]*\])/) || [0, "[]"])[1]);
const wanted = [...new Set([...scripts, ...FILES])].filter(f => !/^https?:/.test(f));
const missing = wanted.filter(f => !fs.existsSync(f));
ok(!missing.length, wanted.length + " fichiers appelés par index.html existent", "manquants : " + missing.join(", "));
const notCached = wanted.filter(f => !sw.includes('"' + f + '"') && !/^(apk-pont|xlsx\.full\.min)\.js$/.test(f));
warn(!notCached.length, "Fichiers absents du cache hors ligne (sw.js) : " + notCached.join(", "));

// 3. Numéro de version cohérent
const vc = (core.match(/VERSION: "([^"]+)"/) || [])[1], vs = (sw.match(/VERSION = "([^"]+)"/) || [])[1];
ok(vc && vs && vs.startsWith(vc), "Version core.js (" + vc + ") = sw.js (" + vs + ")", "à aligner");

// 4. Sécurité de base
ok(/Content-Security-Policy/.test(idx), "Politique de sécurité (CSP) présente dans index.html");
const evalFiles = wanted.filter(f => fs.existsSync(f) && /\beval\(|new Function\(/.test(read(f)));
ok(!evalFiles.length, "Aucun eval() dans le code du site", evalFiles.join(", "));

// Faux navigateur
const stub = () => new Proxy(function () { }, { get: (o, k) => k === Symbol.toPrimitive ? () => 0 : k === "length" ? 0 : stub(), apply: () => stub(), set: () => true, construct: () => stub() });
function monde(hash) {
  const ls = [], writes = [], lsd = {}, timers = [];
  const root = { set innerHTML(v) { writes.push(String(v)); }, get innerHTML() { return ""; }, insertAdjacentHTML() { } };
  const sb = { console, setTimeout: f => { timers.push(f); setImmediate(f); return 1; }, clearTimeout() { }, setInterval: () => 1, clearInterval() { }, Math, Date, JSON, Array, Object, Number, String, Promise, isNaN, Set, Map, Infinity, Error, RegExp, CAT_AUTRES: [], CAT_CARTES: [], ALL: [], PAGES: {},
    Core: { VERSION: "t", opt: () => false, esc: s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), norm: s => String(s).toLowerCase(), get: () => undefined, set() { }, me: () => ({ nom: "A" }), list: async () => [], totals: () => [], rank: () => ({ rk: [] }) },
    E: s => String(s), requestAnimationFrame: () => 1, cancelAnimationFrame() { },
    localStorage: { getItem: k => lsd[k] ?? null, setItem: (k, v) => { lsd[k] = String(v); }, removeItem() { } }, navigator: {}, location: { hash }, addEventListener() { }, scrollTo() { } };
  sb.window = sb; sb.document = { addEventListener: (t, f) => ls.push([t, f]), removeEventListener() { }, createElement: () => ({ style: {}, dataset: {}, classList: { add() { }, toggle() { } }, appendChild() { }, getContext: () => stub(), setAttribute() { }, remove() { }, insertAdjacentHTML() { } }), getElementById: id => id === "root" ? root : null, querySelector: () => stub(), querySelectorAll: () => [], head: { appendChild() { }, insertAdjacentHTML() { } }, body: stub(), documentElement: stub() };
  vm.createContext(sb); return { sb, ls, writes };
}
const run = (w, f) => vm.runInContext(read(f), w.sb, { filename: f });

(async () => {
  // 5. Jeux : chargement, démarrage de chacun, parties complètes
  const g = monde("#/jouer/x"); const lf = [];
  for (const f of FILES.filter(x => x.startsWith("play-"))) { try { run(g, f); } catch (e) { lf.push(f + " : " + e.message.split("\n")[0]); } }
  ok(!lf.length, "Chargement des fichiers de jeux", lf.join(" | "));
  const box = () => new Proxy({ innerHTML: "", onclick: null }, { get: (o, k) => k in o ? o[k] : stub(), set: (o, k, v) => { o[k] = v; return true; } });
  const ko = []; for (const id of Object.keys(g.sb.PLAY)) for (const pl of [["Ana"], ["Ana", "Bob", "Cy"]]) { try { g.sb.PLAY[id]({ players: pl, box: box(), onStop() { }, end() { }, best: () => null, solo: pl.length < 2 }); } catch (e) { ko.push(id + "(" + pl.length + "j) " + e.message.split("\n")[0]); } }
  ok(!ko.length, Object.keys(g.sb.PLAY).length + " jeux démarrent (1 et 3 joueurs)", ko.join(" | "));
  const mk = p => { const c = { players: p, box: { innerHTML: "", onclick: null }, onStop() { }, end(r) { c.ended = r; }, best: () => null }; return c; };
  const click = (c, attr, val) => c.box.onclick({ target: { closest: sel => sel.includes(attr) ? { dataset: { [attr.replace(/[\[\]]|data-/g, "")]: val } } : null } });
  { // Puissance 4 : variantes
    const res = [];
    for (const [o, pl, lab] of [[{ v: "p4", m: 0, d: 4 }, ["Moi"], "contre l’IA"], [{ v: "p3", m: 0, d: 4 }, ["Moi"], "Puissance 3"], [{ v: "p5", m: 1, d: 2 }, ["Moi"], "Puissance 5 misère"], [{ v: "p4", m: 0, d: 4 }, ["A", "B"], "2 joueurs"]]) {
      const c = mk(pl); g.sb.PLAY.puissance4(c); for (const [k, v] of Object.entries(o)) click(c, "[data-k]", "") || c.box.onclick({ target: { closest: () => ({ dataset: { k, v: String(v) } }) } });
      c.box.onclick({ target: { closest: () => ({ dataset: { go: "1" } }) } });
      let fin = false, W = (c.box.innerHTML.match(/class="col"/g) || []).length;
      for (let i = 0; i < 70 && !fin; i++) { if (/gagne la manche|Égalité/.test(c.box.innerHTML)) { fin = true; break; } c.box.onclick({ target: { closest: s => s.includes("[data-x]") ? { dataset: { x: String((i * 3) % W) } } : null } }); await tick(); await tick(); }
      if (!fin) res.push(lab);
    }
    ok(!res.length, "Puissance 4 : 4 parties jouées jusqu’au bout", "bloqué : " + res.join(", "));
  }
  { // Othello, Sudoku, Allumettes
    g.sb.SMIA = { level: () => 1 };
    let c = mk(["Ana", "Bob"]); g.sb.PLAY.othello(c); let fin = false;
    for (let n = 0; n < 200 && !fin; n++) { await tick(); const h = c.box.innerHTML; if (/gagne \d|Égalité/.test((h.match(/<p class="big">([^<]*)<\/p>/) || [, ""])[1])) { fin = true; break; } const okc = [...h.matchAll(/data-c="(\d+)" class="ok"/g)].map(m => m[1]); if (okc.length) click(c, "[data-c]", okc[0]); }
    ok(fin, "Othello : partie jouée jusqu’au bout");
    c = mk(["Ana"]); g.sb.PLAY.sudoku(c); click(c, "[data-lv]", "46");
    const gr = Array(81).fill(0); [...c.box.innerHTML.matchAll(/data-i="(\d+)" class="(g?)[^"]*">(\d*)</g)].forEach(m => { gr[+m[1]] = m[2] ? +m[3] : 0; });
    const solve = q => { let bi = -1, bm = 0, bn = 10; for (let i = 0; i < 81; i++) if (!q[i]) { let m = 0x3fe; const r = (i / 9) | 0, cc = i % 9; for (let k = 0; k < 9; k++) { m &= ~(1 << q[r * 9 + k]); m &= ~(1 << q[k * 9 + cc]); } const br = r - r % 3, bc = cc - cc % 3; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) m &= ~(1 << q[(br + y) * 9 + bc + x]); let n = 0; for (let d = 1; d <= 9; d++) if (m & (1 << d)) n++; if (n < bn) { bn = n; bi = i; bm = m; } } if (bi < 0) return true; for (let d = 1; d <= 9; d++) if (bm & (1 << d)) { q[bi] = d; if (solve(q)) return true; q[bi] = 0; } return false; };
    const so = [...gr]; solve(so); for (let i = 0; i < 81; i++) if (!gr[i]) { click(c, "[data-i]", String(i)); click(c, "[data-d]", String(so[i])); }
    ok(!!c.ended && c.ended.win, "Sudoku : grille générée puis résolue");
    c = mk(["Ana"]); g.sb.PLAY.allumettes(c); click(c, "[data-m]", "0"); fin = false;
    for (let n = 0; n < 60 && !fin; n++) { await tick(); const h = c.box.innerHTML; if (/gagne la manche/.test(h)) { fin = true; break; } click(c, "[data-t]", "1"); }
    ok(fin, "Allumettes : manche jouée jusqu’au bout");
  }
  // 6. Page Événements : pages, boutons, et aucun conflit avec les jeux
  if (fs.existsSync("events.js")) {
    const w = monde("#/evenements"); w.sb.window.SM_ADM = { on: () => true }; let err = null;
    try { run(w, "events.js"); } catch (e) { err = e.message; }
    ok(!err, "events.js se charge", err);
    if (!err) {
      const P = w.sb.PAGES, badPages = Object.keys(P).filter(k => { try { const h = P[k](); return typeof h !== "string"; } catch (e) { return true; } });
      ok(!badPages.length, Object.keys(P).length + " pages d’événements s’affichent", badPages.join(", "));
      const names = [...new Set([...read("events.js").matchAll(/data-x="(\w+)"/g)].map(m => m[1]))], own = ["start", "win", "reset"], stray = [];
      const clicks = w.ls.filter(l => l[0] === "click");
      for (const x of names) { w.writes.length = 0; for (const [, f] of clicks) { try { await Promise.race([new Promise(r => setTimeout(r, 5)), f({ target: { closest: s => (s === "[data-x]" || s.includes('"' + x + '"')) ? { dataset: { x, i: "0", k: "avatar" }, remove() { }, classList: { add() { } }, textContent: "" } : null } })]); } catch (e) { } } if (!own.includes(x) && w.writes.some(t => /Tournoi de soirée|Lancer le tournoi/.test(t))) stray.push(x); }
      ok(!stray.length, names.length + " boutons : aucun ne renvoie vers le tournoi", stray.join(", "));
      // dans un jeu, mes boutons ne doivent rien faire
      w.sb.location.hash = "#/jouer/puissance4"; w.writes.length = 0;
      for (const [, f] of clicks) { try { f({ target: { closest: s => s.includes("[data-x]") ? { dataset: { x: "3" }, closest() { return this; } } : null } }); } catch (e) { } }
      ok(!w.writes.length, "Un clic dans un jeu (data-x) ne remplace jamais la page");
    }
  }
  console.log("\n" + (fails ? "❌ " + fails + " problème(s) à corriger avant d’installer." : "✅ Tout est bon.") + (warns ? " (" + warns + " avertissement(s))" : ""));
  process.exit(fails ? 1 : 0);
})();
