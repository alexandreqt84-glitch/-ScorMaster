// Jeux jouables dans l'appli — partie 9 (v2.119.0) : Othello, Sudoku, Allumettes.
// 1 nom = contre l'ordinateur (Othello, Allumettes) ; 2 noms = à deux sur le même écran. Sudoku : solo.
(function () {
  "use strict";
  if (!window.PLAY || typeof G !== "function") return;
  const IA = () => (window.SMIA ? window.SMIA.level() : 1);
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  const rand = n => Math.floor(Math.random() * n);
  const mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const reg = (meta, run) => {
    window.PLAY[meta.id] = run;
    const ex = [...(window.CAT_CARTES || []), ...(window.CAT_AUTRES || [])].find(x => x.id === meta.id);
    if (ex) Object.assign(ex, { play: meta.id }, ["min", "max", "dp"].reduce((o, k) => (meta[k] !== undefined ? { ...o, [k]: meta[k] } : o), {}));
    else G(meta, run);
  };
  const st = document.createElement("style");
  st.textContent = `.oth{display:grid;grid-template-columns:repeat(8,1fr);gap:2px;background:#14532d;padding:4px;border-radius:12px}.oth button{aspect-ratio:1;border:0;background:#15803d;border-radius:4px;font-size:clamp(16px,6vw,28px);padding:0;line-height:1}.oth button.ok{background:#22c55e}
.sdk{display:grid;grid-template-columns:repeat(9,1fr);gap:1px;background:#64748b;padding:2px;border-radius:8px}.sdk button{aspect-ratio:1;border:0;padding:0;font-size:clamp(14px,5vw,22px);font-weight:700;background:#fff;color:#1e293b}.sdk button.g{background:#e2e8f0;color:#0f172a}.sdk button.s{background:#fde68a}.sdk button.e{background:#fecaca;color:#b91c1c}.sdk button:nth-child(9n+3),.sdk button:nth-child(9n+6){margin-right:2px}.sdk button:nth-child(n+19):nth-child(-n+27),.sdk button:nth-child(n+46):nth-child(-n+54){margin-bottom:2px}
.pad{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin-top:10px}.pad button{min-height:46px;font-size:20px;font-weight:700;border-radius:12px}.stk{font-size:30px;letter-spacing:2px;word-break:break-all;text-align:center;margin:12px 0}`;
  document.head.appendChild(st);

  // ---------------- Othello ----------------
  reg({ id: "othello", name: "Othello", emoji: "⚫", cat: "Duel", min: 1, max: 2, dp: 1,
    rules: ["But du jeu : avoir plus de pions de ta couleur que l'adversaire quand la grille est pleine ou que plus personne ne peut jouer.", "À ton tour, pose un pion de façon à encadrer un ou plusieurs pions adverses (ligne, colonne ou diagonale) : ils changent de couleur. Les cases vertes claires sont les coups possibles.", "Si tu ne peux pas jouer, tu passes ton tour. Les coins sont très précieux."],
    scoring: ["1 point par manche gagnée."], winner: ["Celui qui a le plus de pions à la fin gagne la manche. Égalité possible."] }, c => {
    const N = 8, vsIA = c.players.length < 2, names = [c.players[0], vsIA ? "🤖 IA" : c.players[1]], score = [0, 0], icon = ["⚫", "⚪"];
    const Q = [[100, -20, 10, 5], [-20, -50, -2, -2], [10, -2, -1, -1], [5, -2, -1, -1]];
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    let b, turn, over, msg;
    const flips = (bd, x, y, p) => { if (bd[y * N + x] !== null) return []; const out = [];
      for (const [dx, dy] of DIRS) { const line = []; let nx = x + dx, ny = y + dy; while (nx >= 0 && ny >= 0 && nx < N && ny < N && bd[ny * N + nx] === 1 - p) { line.push(ny * N + nx); nx += dx; ny += dy; } if (line.length && nx >= 0 && ny >= 0 && nx < N && ny < N && bd[ny * N + nx] === p) out.push(...line); }
      return out; };
    const moves = (bd, p) => { const m = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const f = flips(bd, x, y, p); if (f.length) m.push([x, y, f]); } return m; };
    const play = (bd, m, p) => { const n = [...bd]; n[m[1] * N + m[0]] = p; m[2].forEach(i => { n[i] = p; }); return n; };
    const cnt = (bd, p) => bd.filter(v => v === p).length;
    const ev = bd => { let s = 0; for (let i = 0; i < 64; i++) { const x = i % 8, y = (i / 8) | 0, w = Q[Math.min(x, 7 - x)][Math.min(y, 7 - y)]; if (bd[i] === 1) s += w; else if (bd[i] === 0) s -= w; } return s; };
    const mm = (bd, d, al, be, p) => { const ms = moves(bd, p);
      if (!d) return [ev(bd)];
      if (!ms.length) { if (!moves(bd, 1 - p).length) return [(cnt(bd, 1) - cnt(bd, 0)) * 100]; return mm(bd, d - 1, al, be, 1 - p); }
      let best = p === 1 ? -1e9 : 1e9, mv = ms[0];
      for (const m of ms) { const v = mm(play(bd, m, p), d - 1, al, be, 1 - p)[0]; if (p === 1 ? v > best : v < best) { best = v; mv = m; } if (p === 1) al = Math.max(al, v); else be = Math.min(be, v); if (be <= al) break; }
      return [best, mv]; };
    const reset = () => { b = Array(64).fill(null); b[27] = 1; b[36] = 1; b[28] = 0; b[35] = 0; turn = 0; over = false; msg = ""; draw(); };
    const draw = () => { const ms = over ? [] : moves(b, turn).map(m => m[1] * N + m[0]), canPlay = !(vsIA && turn === 1);
      c.box.innerHTML = `<div class="gbar"><span>⚫ ${esc(names[0])} <b>${cnt(b, 0)}</b> · manches ${score[0]}</span><span>⚪ ${esc(names[1])} <b>${cnt(b, 1)}</b> · ${score[1]}</span></div>
        <p class="big">${over ? msg : (msg ? msg + " · " : "") + "Tour de " + icon[turn] + " " + esc(names[turn])}</p>
        <div class="oth">${b.map((v, i) => `<button data-c="${i}" class="${canPlay && ms.includes(i) ? "ok" : ""}">${v === null ? "" : icon[v]}</button>`).join("")}</div>
        ${over ? `<button class="btn main" data-n="1">Manche suivante</button><button class="btn" data-f="1">🏁 Terminer</button>` : ""}`; };
    const finish = () => { over = true; const a = cnt(b, 0), z = cnt(b, 1); if (a > z) { score[0]++; msg = `🏆 ${names[0]} gagne ${a} à ${z}`; } else if (z > a) { score[1]++; msg = `🏆 ${names[1]} gagne ${z} à ${a}`; } else msg = "🤝 Égalité " + a + " partout"; draw(); };
    const next = () => { let t = 1 - turn; msg = "";
      if (!moves(b, t).length) { if (!moves(b, turn).length) return finish(); msg = esc(names[t]) + " passe son tour"; t = turn; }
      turn = t; draw(); if (vsIA && turn === 1) later(c, ia, 450); };
    const ia = () => { const ms = moves(b, 1); if (!ms.length) return; const lv = IA(); let m;
      if (lv === 0) m = ms[rand(ms.length)]; else m = mm(b, lv === 2 ? 4 : 2, -1e9, 1e9, 1)[1] || ms[0];
      b = play(b, m, 1); next(); };
    c.box.onclick = e => {
      if (e.target.closest("[data-n]")) return reset(); if (e.target.closest("[data-f]")) return c.end({ text: "Partie terminée", names, scores: score });
      const k = e.target.closest("[data-c]"); if (!k || over || (vsIA && turn === 1)) return;
      const i = Number(k.dataset.c), m = moves(b, turn).find(q => q[1] * N + q[0] === i); if (!m) return; b = play(b, m, turn); next(); };
    reset();
  });

  // ---------------- Sudoku ----------------
  const SOLO5 = { min: 1, max: 1, dp: 1, solo: true, cat: "Solo" };
  reg({ ...SOLO5, id: "sudoku", name: "Sudoku", emoji: "🔢", low: true,
    rules: ["But du jeu : remplir la grille 9×9 avec les chiffres de 1 à 9, sans répéter un chiffre dans une ligne, une colonne ou un carré de 3×3.", "Touche une case vide, puis un chiffre. « ⌫ » efface. « 🔍 Vérifier » colore en rouge les erreurs. « 💡 Indice » révèle la case choisie (+30 secondes)."],
    scoring: ["Ton score est ton temps en secondes. Moins c'est long, mieux c'est."], winner: ["Tu gagnes quand la grille est complète et juste."] }, c => {
    const pop = m => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
    const cand = (g, i) => { const r = (i / 9) | 0, cc = i % 9; let m = 0x3fe; for (let k = 0; k < 9; k++) { m &= ~(1 << g[r * 9 + k]); m &= ~(1 << g[k * 9 + cc]); } const br = r - r % 3, bc = cc - cc % 3; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) m &= ~(1 << g[(br + y) * 9 + bc + x]); return m; };
    const count = (g, lim) => { let best = -1, bm = 0, bn = 10;
      for (let i = 0; i < 81; i++) if (!g[i]) { const m = cand(g, i), n = pop(m); if (n < bn) { bn = n; best = i; bm = m; if (n === 0) return 0; if (n === 1) break; } }
      if (best < 0) return 1; let t = 0;
      for (let d = 1; d <= 9; d++) if (bm & (1 << d)) { g[best] = d; t += count(g, lim - t); g[best] = 0; if (t >= lim) break; }
      return t; };
    const make = rem => { const dg = mix([1, 2, 3, 4, 5, 6, 7, 8, 9]), rg = mix([0, 1, 2]).flatMap(b => mix([0, 1, 2]).map(r => b * 3 + r)), cg = mix([0, 1, 2]).flatMap(b => mix([0, 1, 2]).map(r => b * 3 + r));
      const sol = []; for (const r of rg) for (const cc of cg) sol.push(dg[(3 * (r % 3) + Math.floor(r / 3) + cc) % 9]);
      const pz = [...sol]; let removed = 0;
      for (const i of mix([...Array(81).keys()])) { if (removed >= rem) break; const v = pz[i]; pz[i] = 0; if (count([...pz], 2) !== 1) pz[i] = v; else removed++; }
      return { sol, pz }; };
    let sol, giv, cur, sel, errs, t0, pen;
    const start = rem => { const m = make(rem); sol = m.sol; giv = m.pz; cur = [...giv]; sel = -1; errs = new Set(); t0 = Date.now(); pen = 0; draw(); };
    const secs = () => Math.round((Date.now() - t0) / 1000) + pen;
    const draw = () => { c.box.innerHTML = `<div class="gbar"><span>Cases restantes <b>${cur.filter(v => !v).length}</b></span><span>Record <b>${c.best() ?? "—"}</b></span></div>
      <div class="sdk">${cur.map((v, i) => `<button data-i="${i}" class="${giv[i] ? "g" : ""} ${i === sel ? "s" : ""} ${errs.has(i) ? "e" : ""}">${v || ""}</button>`).join("")}</div>
      <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button class="btn" data-d="${n}">${n}</button>`).join("")}<button class="btn" data-d="0">⌫</button></div>
      <p><button class="btn" data-chk="1">🔍 Vérifier</button> <button class="btn" data-hint="1">💡 Indice (+30 s)</button></p>`; };
    c.box.onclick = e => {
      const l = e.target.closest("[data-lv]"); if (l) return start(Number(l.dataset.lv));
      if (!sol) return;
      const k = e.target.closest("[data-i]"); if (k) { sel = Number(k.dataset.i); return draw(); }
      if (e.target.closest("[data-chk]")) { errs = new Set(); cur.forEach((v, i) => { if (v && !giv[i] && v !== sol[i]) errs.add(i); }); return draw(); }
      if (e.target.closest("[data-hint]")) { if (sel < 0 || giv[sel] || cur[sel] === sol[sel]) return; cur[sel] = sol[sel]; giv[sel] = sol[sel]; pen += 30; errs.delete(sel); }
      const d = e.target.closest("[data-d]"); if (d) { if (sel < 0 || giv[sel]) return; cur[sel] = Number(d.dataset.d); errs.delete(sel); }
      draw();
      if (cur.every((v, i) => v === sol[i])) { const s = secs(); c.end({ text: `✅ Sudoku résolu en ${Math.floor(s / 60)} min ${s % 60} s !`, scores: [s], low: true, win: true }); } };
    c.box.innerHTML = `<p>Choisis le niveau :</p><button class="btn main" data-lv="36">😊 Facile</button><button class="btn main" data-lv="46">🙂 Moyen</button><button class="btn main" data-lv="52">😤 Difficile</button>`;
  });

  // ---------------- Allumettes (jeu de Nim) ----------------
  reg({ id: "allumettes", name: "Allumettes", emoji: "🔥", cat: "Duel", min: 1, max: 2, dp: 1,
    rules: ["But du jeu : ne pas prendre la dernière allumette (version classique) — ou la prendre (version « le dernier gagne »).", "À ton tour, prends 1, 2 ou 3 allumettes du tas. On joue chacun son tour. Astuce : essaie de laisser à l'adversaire un nombre d'allumettes qui le piège !"],
    scoring: ["1 point par manche gagnée."], winner: ["Celui qui évite (ou prend) la dernière allumette selon la version choisie."] }, c => {
    const vsIA = c.players.length < 2, names = [c.players[0], vsIA ? "🤖 IA" : c.players[1]], score = [0, 0];
    let mode = null, left, turn, over, msg;
    const reset = () => { left = 21; turn = 0; over = false; msg = ""; draw(); };
    const draw = () => { if (mode === null) { c.box.innerHTML = `<p>Choisis la version :</p><button class="btn main" data-m="0">☠️ Celui qui prend la dernière perd</button><button class="btn main" data-m="1">🏆 Celui qui prend la dernière gagne</button>`; return; }
      c.box.innerHTML = `<div class="gbar"><span>🔴 ${esc(names[0])} <b>${score[0]}</b></span><span>🟡 ${esc(names[1])} <b>${score[1]}</b></span></div>
        <p class="big">${over ? msg : (msg ? msg + " · " : "") + "Tour de " + ["🔴", "🟡"][turn] + " " + esc(names[turn])}</p><div class="stk">${left ? "🔥".repeat(left) : "·"}</div><p style="text-align:center"><b>${left}</b> allumette${left > 1 ? "s" : ""}</p>
        ${over ? `<button class="btn main" data-n="1">Manche suivante</button><button class="btn" data-f="1">🏁 Terminer</button>` : [1, 2, 3].map(n => `<button class="btn main" data-t="${n}" ${n > left ? "disabled" : ""}>Prendre ${n}</button>`).join("")}`; };
    const take = n => { left -= n; msg = esc(names[turn]) + " prend " + n;
      if (left <= 0) { const w = mode === 1 ? turn : 1 - turn; score[w]++; over = true; msg = `🏆 ${esc(names[w])} gagne la manche !`; return draw(); }
      turn = 1 - turn; draw(); if (vsIA && turn === 1) later(c, ia, 600); };
    const ia = () => { const lv = IA(); let n = Math.min(3, left);
      const smart = mode === 1 ? left % 4 : (left - 1) % 4;
      if ((lv === 2 || (lv === 1 && Math.random() < .6)) && smart > 0) n = Math.min(smart, left); else n = 1 + rand(Math.min(3, left));
      take(n); };
    c.box.onclick = e => {
      const m = e.target.closest("[data-m]"); if (m) { mode = Number(m.dataset.m); return reset(); }
      if (e.target.closest("[data-n]")) return reset(); if (e.target.closest("[data-f]")) return c.end({ text: "Partie terminée", names, scores: score });
      const t = e.target.closest("[data-t]"); if (!t || over || mode === null || (vsIA && turn === 1)) return; const n = Number(t.dataset.t); if (n > left) return; take(n); };
    draw();
  });
})();
