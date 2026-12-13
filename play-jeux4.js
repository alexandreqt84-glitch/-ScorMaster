// Jeux jouables dans l'appli — partie 4 (v2.30.0) : Échecs, Dames, Bataille navale, Blackjack, Défi du jour.
// Utilise les aides de play-solo.js (G, shuffle, pick, rnd, later) et le même contexte c = { box, players, solo, onStop, best, end }.
(function () {
  "use strict";
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  // rend un jeu du catalogue existant jouable (cherche dans les deux listes) ou le crée
  const reg = (meta, run) => {
    window.PLAY[meta.id] = run;
    const ex = [...(window.CAT_CARTES || []), ...(window.CAT_AUTRES || [])].find(x => x.id === meta.id);
    if (ex) Object.assign(ex, { play: meta.id }, ["min", "max", "dp"].reduce((o, k) => (meta[k] !== undefined ? { ...o, [k]: meta[k] } : o), {}));
    else G(meta, run);
  };
  const LEVELS = [["😊 Facile", 0], ["🙂 Normal", 1], ["😈 Fort", 2]];
  const levelMenu = (c, title, go) => {
    c.box.innerHTML = `<p class="big">${title}</p><div class="lvl">${LEVELS.map(([t, v]) => `<button class="btn main" data-lv="${v}">${t}</button>`).join("")}</div>`;
    c.box.onclick = e => { const b = e.target.closest("[data-lv]"); if (b) go(Number(b.dataset.lv)); };
  };

  // =============================================================== ÉCHECS
  const CH = (() => {
    const start = () => {
      const b = Array(64).fill(null), back = "rnbqkbnr";
      for (let i = 0; i < 8; i++) { b[i] = back[i]; b[8 + i] = "p"; b[48 + i] = "P"; b[56 + i] = back[i].toUpperCase(); }
      return { b, turn: 0, c: [1, 1, 1, 1], ep: -1, hm: 0 };
    };
    const isW = p => p === p.toUpperCase();
    const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
    const KG = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    const OR = KG.slice(0, 4), DG = KG.slice(4);
    const attacked = (b, sq, by) => {
      const x = sq & 7, y = sq >> 3, ch = (l) => by ? l.toLowerCase() : l.toUpperCase();
      const py = by ? y - 1 : y + 1;
      for (const dx of [-1, 1]) { const nx = x + dx; if (nx >= 0 && nx < 8 && py >= 0 && py < 8 && b[py * 8 + nx] === ch("P")) return true; }
      for (const [dx, dy] of KN) { const nx = x + dx, ny = y + dy; if (nx >= 0 && nx < 8 && ny >= 0 && ny < 8 && b[ny * 8 + nx] === ch("N")) return true; }
      for (const [dx, dy] of KG) { const nx = x + dx, ny = y + dy; if (nx >= 0 && nx < 8 && ny >= 0 && ny < 8 && b[ny * 8 + nx] === ch("K")) return true; }
      for (const [dirs, a] of [[OR, "R"], [DG, "B"]]) for (const [dx, dy] of dirs) {
        let nx = x + dx, ny = y + dy;
        while (nx >= 0 && nx < 8 && ny >= 0 && ny < 8) { const p = b[ny * 8 + nx]; if (p) { if (p === ch(a) || p === ch("Q")) return true; break; } nx += dx; ny += dy; }
      }
      return false;
    };
    const pseudo = st => {
      const { b, turn, c, ep } = st, out = [], W = turn === 0;
      const add = (f, t, pr) => out.push(pr ? { f, t, p: "q" } : { f, t });
      for (let s = 0; s < 64; s++) {
        const p = b[s]; if (!p || isW(p) !== W) continue; const t = p.toLowerCase(), x = s & 7, y = s >> 3;
        if (t === "p") {
          const d = W ? -1 : 1, sr = W ? 6 : 1, pr = W ? 0 : 7, y1 = y + d;
          if (y1 < 0 || y1 > 7) continue;
          if (!b[y1 * 8 + x]) { add(s, y1 * 8 + x, y1 === pr); if (y === sr && !b[(y + 2 * d) * 8 + x]) out.push({ f: s, t: (y + 2 * d) * 8 + x, dp: 1 }); }
          for (const dx of [-1, 1]) {
            const nx = x + dx; if (nx < 0 || nx > 7) continue; const ts = y1 * 8 + nx, q = b[ts];
            if (q && isW(q) !== W) add(s, ts, y1 === pr); else if (!q && ts === ep) out.push({ f: s, t: ts, e: 1 });
          }
        } else if (t === "n" || t === "k") {
          for (const [dx, dy] of t === "n" ? KN : KG) { const nx = x + dx, ny = y + dy; if (nx < 0 || nx > 7 || ny < 0 || ny > 7) continue; const q = b[ny * 8 + nx]; if (!q || isW(q) !== W) add(s, ny * 8 + nx); }
        } else {
          for (const [dx, dy] of t === "r" ? OR : t === "b" ? DG : KG) {
            let nx = x + dx, ny = y + dy;
            while (nx >= 0 && nx < 8 && ny >= 0 && ny < 8) { const q = b[ny * 8 + nx]; if (q) { if (isW(q) !== W) add(s, ny * 8 + nx); break; } add(s, ny * 8 + nx); nx += dx; ny += dy; }
          }
        }
      }
      // roque
      const e = W ? 60 : 4, by = W ? 1 : 0, kk = W ? "K" : "k", rr = W ? "R" : "r";
      if (b[e] === kk && !attacked(b, e, by)) {
        if (c[W ? 0 : 2] && !b[e + 1] && !b[e + 2] && b[e + 3] === rr && !attacked(b, e + 1, by) && !attacked(b, e + 2, by)) out.push({ f: e, t: e + 2, k: 1 });
        if (c[W ? 1 : 3] && !b[e - 1] && !b[e - 2] && !b[e - 3] && b[e - 4] === rr && !attacked(b, e - 1, by) && !attacked(b, e - 2, by)) out.push({ f: e, t: e - 2, k: 1 });
      }
      return out;
    };
    const apply = (st, m) => {
      const b = st.b.slice(), p = b[m.f], W = st.turn === 0, c = st.c.slice(); let ep = -1;
      const cap = st.b[m.t];
      b[m.t] = m.p ? (W ? m.p.toUpperCase() : m.p) : p; b[m.f] = null;
      if (m.e) b[m.t + (W ? 8 : -8)] = null;
      if (m.dp) ep = (m.f + m.t) / 2;
      if (m.k) { if (m.t === 62) { b[61] = b[63]; b[63] = null; } else if (m.t === 58) { b[59] = b[56]; b[56] = null; } else if (m.t === 6) { b[5] = b[7]; b[7] = null; } else { b[3] = b[0]; b[0] = null; } }
      if (p === "K") c[0] = c[1] = 0; if (p === "k") c[2] = c[3] = 0;
      for (const s of [m.f, m.t]) { if (s === 63) c[0] = 0; if (s === 56) c[1] = 0; if (s === 7) c[2] = 0; if (s === 0) c[3] = 0; }
      return { b, turn: 1 - st.turn, c, ep, hm: p.toLowerCase() === "p" || cap ? 0 : st.hm + 1 };
    };
    const kingSq = (b, turn) => b.indexOf(turn === 0 ? "K" : "k");
    const inCheck = st => attacked(st.b, kingSq(st.b, st.turn), 1 - st.turn);
    const legal = st => pseudo(st).filter(m => { const n = apply(st, m); return !attacked(n.b, kingSq(n.b, st.turn), n.turn); });
    const PV = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
    const evalW = b => {
      let s = 0;
      for (let i = 0; i < 64; i++) {
        const p = b[i]; if (!p) continue; const t = p.toLowerCase(), x = i & 7, y = i >> 3, w = isW(p);
        let v = PV[t];
        if (t === "n" || t === "b") v += (7 - Math.abs(2 * x - 7) - Math.abs(2 * y - 7)) * 3;
        if (t === "p") { v += (w ? 6 - y : y - 1) * 6; if (x > 1 && x < 6) v += 4; }
        s += w ? v : -v;
      }
      return s;
    };
    const order = (st, ms) => ms.map(m => [(st.b[m.t] ? PV[st.b[m.t].toLowerCase()] * 10 - PV[st.b[m.f].toLowerCase()] : 0) + (m.p ? 800 : 0) + Math.random() * 5, m]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
    const nega = (st, d, al, be) => {
      const ms = legal(st);
      if (!ms.length) return inCheck(st) ? -99000 - d : 0;
      if (st.hm >= 100) return 0;
      if (d === 0) return (st.turn === 0 ? 1 : -1) * evalW(st.b);
      let best = -Infinity;
      for (const m of order(st, ms)) { const v = -nega(apply(st, m), d - 1, -be, -al); if (v > best) best = v; if (best > al) al = best; if (al >= be) break; }
      return best;
    };
    const best = (st, depth) => {
      const ms = order(st, legal(st)); let bm = ms[0], bv = -Infinity;
      for (const m of ms) { const v = -nega(apply(st, m), depth - 1, -Infinity, Infinity) + Math.random() * 2; if (v > bv) { bv = v; bm = m; } }
      return bm;
    };
    const lone = b => { const l = b.filter(Boolean).filter(p => p.toLowerCase() !== "k"); return l.length === 0 || (l.length === 1 && "nb".includes(l[0].toLowerCase())); };
    return { start, legal, apply, inCheck, best, lone, isW };
  })();

  reg({ id: "echecs", min: 1, max: 2, dp: 1 }, c => {
    const vsIA = c.players.length < 2, names = [c.players[0], vsIA ? "🤖 IA" : c.players[1]], score = [0, 0];
    const GL = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
    let st, sel = null, over = false, msg = "", lv = 1, lm = null, cache = [];
    const draw = () => {
      const targets = sel === null ? [] : cache.filter(m => m.f === sel).map(m => m.t);
      c.box.innerHTML = `<div class="gbar"><span>⚪ ${esc(names[0])} <b>${score[0]}</b></span><span>⚫ ${esc(names[1])} <b>${score[1]}</b></span></div>
      <p class="big">${esc(msg || (over ? "" : `Tour de ${st.turn ? "⚫" : "⚪"} ${names[st.turn]}${CH.inCheck(st) ? " — échec !" : ""}`))}</p>
      <div class="bd" style="grid-template-columns:repeat(8,1fr)">${st.b.map((p, i) => {
        const x = i & 7, y = i >> 3, cl = ["lt", "dk"][(x + y) % 2] + (i === sel ? " sel" : "") + (targets.includes(i) ? " mv" : "") + (lm && (i === lm.f || i === lm.t) ? " lm" : "");
        return `<button class="${cl}" data-i="${i}">${p ? `<span class="${CH.isW(p) ? "wp" : "bp"}">${GL[p.toLowerCase()]}︎</span>` : ""}</button>`;
      }).join("")}</div>
      ${over ? `<button class="btn main" data-n="1">Manche suivante</button>` : ""}<button class="btn" data-f="1">🏁 Terminer</button>`;
    };
    const finish = () => {
      cache = CH.legal(st);
      if (!cache.length) { over = true; if (CH.inCheck(st)) { const w = 1 - st.turn; score[w]++; msg = `🏆 Échec et mat ! ${names[w]} gagne`; } else msg = "🤝 Pat : égalité"; }
      else if (st.hm >= 100 || CH.lone(st.b)) { over = true; msg = "🤝 Égalité"; }
    };
    const iaPlay = () => {
      if (over) return; const m = CH.best(st, lv + 2);
      const mm = lv === 0 && Math.random() < .3 ? pick(cache) : m;
      lm = mm; st = CH.apply(st, mm); sel = null; msg = ""; finish(); draw();
    };
    const reset = () => { st = CH.start(); sel = null; over = false; msg = ""; lm = null; cache = CH.legal(st); draw(); };
    const play = () => {
      c.box.onclick = e => {
        if (e.target.closest("[data-n]")) return reset();
        if (e.target.closest("[data-f]")) return c.end({ text: "Partie terminée", names, scores: score });
        const k = e.target.closest("[data-i]"); if (!k || over || (vsIA && st.turn === 1)) return; const i = Number(k.dataset.i);
        const mv = sel !== null && cache.find(m => m.f === sel && m.t === i);
        if (mv) { lm = mv; st = CH.apply(st, mv); sel = null; msg = ""; finish(); draw(); if (vsIA && !over) { msg = "🤖 réfléchit…"; draw(); later(c, () => { msg = ""; iaPlay(); }, 60); } return; }
        const p = st.b[i]; sel = p && CH.isW(p) === (st.turn === 0) && cache.some(m => m.f === i) ? i : null; draw();
      };
      reset();
    };
    if (vsIA) levelMenu(c, "Niveau de l'IA (tu joues les blancs)", v => { lv = v; play(); }); else play();
  });

  // =============================================================== DAMES (10 × 10, règles françaises : prise obligatoire, majoritaire, dames volantes)
  const DM = (() => {
    const N = 10, D4 = [[1, 1], [1, -1], [-1, 1], [-1, -1]], inb = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
    const start = () => { const b = Array(100).fill(null); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if ((x + y) % 2 === 1) { if (y < 4) b[y * N + x] = "b"; else if (y > 5) b[y * N + x] = "w"; } return b; };
    const mineOf = side => p => side ? p === "b" || p === "B" : p === "w" || p === "W";
    const moves = (b, side) => {
      const mine = mineOf(side), foe = mineOf(1 - side), caps = []; let max = 0;
      for (let s = 0; s < 100; s++) {
        const p = b[s]; if (!p || !mine(p)) continue; const king = p === p.toUpperCase();
        const dfs = (x, y, taken, path) => {
          let any = false;
          for (const [dx, dy] of D4) {
            if (!king) {
              const mx = x + dx, my = y + dy, lx = x + 2 * dx, ly = y + 2 * dy; if (!inb(lx, ly)) continue;
              const ms = my * N + mx, q = b[ms], ls = ly * N + lx;
              if (q && foe(q) && !taken.includes(ms) && (!b[ls] || ls === s)) { any = true; dfs(lx, ly, [...taken, ms], [...path, ls]); }
            } else {
              let cx = x + dx, cy = y + dy; while (inb(cx, cy) && (!b[cy * N + cx] || cy * N + cx === s)) { cx += dx; cy += dy; }
              if (!inb(cx, cy)) continue; const cs = cy * N + cx; if (!foe(b[cs]) || taken.includes(cs)) continue;
              let lx = cx + dx, ly = cy + dy;
              while (inb(lx, ly) && (!b[ly * N + lx] || ly * N + lx === s)) { any = true; dfs(lx, ly, [...taken, cs], [...path, ly * N + lx]); lx += dx; ly += dy; }
            }
          }
          if (!any && taken.length) { caps.push({ f: s, t: path[path.length - 1], caps: taken }); if (taken.length > max) max = taken.length; }
        };
        dfs(s % N, (s / N) | 0, [], []);
      }
      if (caps.length) return caps.filter(m => m.caps.length === max);
      const out = [];
      for (let s = 0; s < 100; s++) {
        const p = b[s]; if (!p || !mine(p)) continue; const king = p === p.toUpperCase(), x = s % N, y = (s / N) | 0;
        for (const [dx, dy] of D4) {
          if (!king && dy !== (side ? 1 : -1)) continue;
          let cx = x + dx, cy = y + dy;
          while (inb(cx, cy) && !b[cy * N + cx]) { out.push({ f: s, t: cy * N + cx, caps: [] }); if (!king) break; cx += dx; cy += dy; }
        }
      }
      return out;
    };
    const apply = (b, m) => {
      const n = b.slice(); let p = n[m.f]; n[m.f] = null; for (const k of m.caps) n[k] = null;
      const ty = (m.t / N) | 0; if (p === "w" && ty === 0) p = "W"; if (p === "b" && ty === N - 1) p = "B";
      n[m.t] = p; return n;
    };
    const evalW = b => {
      let s = 0;
      for (let i = 0; i < 100; i++) { const p = b[i]; if (!p) continue; const y = (i / N) | 0, w = p === "w" || p === "W", k = p === p.toUpperCase(); const v = k ? 320 : 100 + (w ? 9 - y : y) * 3; s += w ? v : -v; }
      return s;
    };
    const nega = (b, side, d, al, be) => {
      const ms = moves(b, side); if (!ms.length) return -90000 - d;
      if (d === 0) return (side ? -1 : 1) * evalW(b);
      let best = -Infinity;
      for (const m of ms.sort((a, c) => c.caps.length - a.caps.length)) { const v = -nega(apply(b, m), 1 - side, d - 1, -be, -al); if (v > best) best = v; if (best > al) al = best; if (al >= be) break; }
      return best;
    };
    const best = (b, side, depth) => {
      const ms = shuffle(moves(b, side)); let bm = ms[0], bv = -Infinity;
      for (const m of ms) { const v = -nega(apply(b, m), 1 - side, depth - 1, -Infinity, Infinity) + Math.random() * 2; if (v > bv) { bv = v; bm = m; } }
      return bm;
    };
    return { start, moves, apply, best };
  })();

  reg({ id: "dames", min: 1, max: 2, dp: 1 }, c => {
    const vsIA = c.players.length < 2, names = [c.players[0], vsIA ? "🤖 IA" : c.players[1]], score = [0, 0];
    let b, turn, sel = null, over = false, msg = "", lv = 1, ms = [], kq = 0, lm = null;
    const draw = () => {
      const targets = sel === null ? [] : ms.filter(m => m.f === sel).map(m => m.t), froms = ms.map(m => m.f);
      c.box.innerHTML = `<div class="gbar"><span>⚪ ${esc(names[0])} <b>${score[0]}</b></span><span>⚫ ${esc(names[1])} <b>${score[1]}</b></span></div>
      <p class="big">${esc(msg || (over ? "" : `Tour de ${turn ? "⚫" : "⚪"} ${names[turn]}${ms[0] && ms[0].caps.length ? " — prise obligatoire" : ""}`))}</p>
      <div class="bd" style="grid-template-columns:repeat(10,1fr)">${b.map((p, i) => {
        const x = i % 10, y = (i / 10) | 0, dark = (x + y) % 2 === 1;
        const cl = (dark ? "dk" : "lt") + (i === sel ? " sel" : "") + (targets.includes(i) ? " mv" : "") + (!over && sel === null && froms.includes(i) ? " can" : "") + (lm && (i === lm.f || i === lm.t) ? " lm" : "");
        const w = p === "w" || p === "W";
        return `<button class="${cl}" data-i="${i}">${p ? `<span class="${w ? "wp" : "bp"}">${p === p.toUpperCase() ? "♛︎" : "●"}</span>` : ""}</button>`;
      }).join("")}</div>
      ${over ? `<button class="btn main" data-n="1">Manche suivante</button>` : ""}<button class="btn" data-f="1">🏁 Terminer</button>`;
    };
    const next = () => {
      ms = DM.moves(b, turn);
      if (!ms.length) { over = true; score[1 - turn]++; msg = `🏆 ${names[1 - turn]} gagne la manche !`; }
      else if (kq >= 50) { over = true; msg = "🤝 Égalité (50 coups de dames sans prise)"; }
    };
    const doMove = m => {
      const kingMove = b[m.f] === b[m.f].toUpperCase();
      kq = kingMove && !m.caps.length ? kq + 1 : 0; lm = m; b = DM.apply(b, m); turn = 1 - turn; sel = null; msg = ""; next(); draw();
      if (vsIA && !over && turn === 1) { msg = "🤖 réfléchit…"; draw(); later(c, () => { msg = ""; const mm = lv === 0 && Math.random() < .35 ? pick(ms) : DM.best(b, 1, [2, 4, 7][lv]); doMove(mm); }, 60); }
    };
    const reset = () => { b = DM.start(); turn = 0; sel = null; over = false; msg = ""; kq = 0; lm = null; next(); draw(); };
    const play = () => {
      c.box.onclick = e => {
        if (e.target.closest("[data-n]")) return reset();
        if (e.target.closest("[data-f]")) return c.end({ text: "Partie terminée", names, scores: score });
        const k = e.target.closest("[data-i]"); if (!k || over || (vsIA && turn === 1)) return; const i = Number(k.dataset.i);
        const mv = sel !== null && ms.find(m => m.f === sel && m.t === i);
        if (mv) return doMove(mv);
        sel = ms.some(m => m.f === i) ? i : null; draw();
      };
      reset();
    };
    if (vsIA) levelMenu(c, "Niveau de l'IA (tu joues les blancs, en bas)", v => { lv = v; play(); }); else play();
  });

  // =============================================================== BATAILLE NAVALE (contre l'IA)
  reg({ id: "bataille-navale", min: 1, max: 1, dp: 1 }, c => {
    const names = [c.players[0], "🤖 IA"], score = [0, 0], SH = [5, 4, 3, 3, 2];
    const fleet = () => {
      const g = Array(100).fill(-1), ships = [];
      SH.forEach((len, id) => {
        for (;;) {
          const h = Math.random() < .5, x = rnd(h ? 11 - len : 10), y = rnd(h ? 10 : 11 - len), cells = [];
          for (let k = 0; k < len; k++) cells.push((y + (h ? 0 : k)) * 10 + x + (h ? k : 0));
          if (cells.every(i => g[i] < 0)) { cells.forEach(i => g[i] = id); ships.push({ cells, hit: 0 }); break; }
        }
      });
      return { g, ships, shots: Array(100).fill(0) };
    };
    const fire = (f, i) => { // 1 = à l'eau, 2 = touché ; renvoie { hit, sunk }
      if (f.shots[i]) return null; const id = f.g[i];
      if (id < 0) { f.shots[i] = 1; return { hit: false }; }
      f.shots[i] = 2; const s = f.ships[id]; s.hit++; return { hit: true, sunk: s.hit === s.cells.length };
    };
    const lost = f => f.ships.every(s => s.hit === s.cells.length);
    let me, ia, phase, turn, msg, over;
    const nb = i => [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dy]) => [i % 10 + dx, ((i / 10) | 0) + dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < 10 && y < 10).map(([x, y]) => y * 10 + x);
    const iaShot = () => {
      const cand = []; me.shots.forEach((v, i) => { if (v === 2 && !(me.ships[me.g[i]].hit === me.ships[me.g[i]].cells.length)) nb(i).forEach(j => { if (!me.shots[j]) cand.push(j); }); });
      let i; if (cand.length) i = pick(cand); else { const free = me.shots.map((v, k) => v ? -1 : k).filter(k => k >= 0), par = free.filter(k => ((k % 10) + ((k / 10) | 0)) % 2 === 0); i = pick(par.length ? par : free); }
      return fire(me, i);
    };
    const grid = (f, own, tap) => `<div class="bd nv${own ? " mini" : ""}" style="grid-template-columns:repeat(10,1fr)">${f.g.map((id, i) => {
      const s = f.shots[i], sunk = id >= 0 && f.ships[id].hit === f.ships[id].cells.length;
      const cl = s === 2 ? (sunk ? "sk" : "ht") : s === 1 ? "ms" : own && id >= 0 ? "sh" : "wt";
      return `<button class="${cl}" ${tap && !s && !over ? `data-t="${i}"` : ""}>${s === 2 ? (sunk ? "☠" : "💥") : s === 1 ? "·" : ""}</button>`;
    }).join("")}</div>`;
    const draw = () => {
      if (phase === 0) { c.box.innerHTML = `<p class="big">Ta flotte</p>${grid(me, true, false)}<p class="muted">5 · 4 · 3 · 3 · 2 cases. Touche « Mélanger » pour une autre disposition.</p><button class="btn" data-m="1">🔀 Mélanger</button><button class="btn main" data-s="1">⚓ Commencer</button>`; return; }
      c.box.innerHTML = `<div class="gbar"><span>${esc(names[0])} <b>${score[0]}</b></span><span>${esc(names[1])} <b>${score[1]}</b></span></div>
        <p class="big">${esc(msg)}</p><p class="muted">Flotte ennemie (touche pour tirer)</p>${grid(ia, false, true)}<p class="muted">Ta flotte</p>${grid(me, true, false)}
        ${over ? `<button class="btn main" data-n="1">Manche suivante</button>` : ""}<button class="btn" data-f="1">🏁 Terminer</button>`;
    };
    const newRound = () => { me = fleet(); ia = fleet(); phase = 0; over = false; msg = ""; draw(); };
    c.box.onclick = e => {
      if (e.target.closest("[data-m]")) { me = fleet(); return draw(); }
      if (e.target.closest("[data-s]")) { phase = 1; msg = "À toi de tirer !"; return draw(); }
      if (e.target.closest("[data-n]")) return newRound();
      if (e.target.closest("[data-f]")) return c.end({ text: "Partie terminée", names, scores: score });
      const t = e.target.closest("[data-t]"); if (!t || over || turn === 1) return;
      const r = fire(ia, Number(t.dataset.t)); if (!r) return;
      msg = r.hit ? (r.sunk ? "☠ Coulé !" : "💥 Touché !") : "À l'eau…";
      if (lost(ia)) { over = true; score[0]++; msg = "🏆 Flotte ennemie coulée : tu gagnes !"; return draw(); }
      turn = 1; draw();
      later(c, () => {
        const q = iaShot(); msg += q.hit ? (q.sunk ? " · L'IA coule un de tes bateaux !" : " · L'IA te touche.") : " · L'IA tire à l'eau.";
        if (lost(me)) { over = true; score[1]++; msg = "💀 Ta flotte est coulée : l'IA gagne."; } turn = 0; draw();
      }, 450);
    };
    turn = 0; newRound();
  });

  // =============================================================== BLACKJACK (jusqu'à 4 joueurs contre la banque)
  reg({ id: "blackjack", min: 1, max: 4, dp: 1 }, c => {
    const names = c.players.slice(0, 4), n = names.length, bank = names.map(() => 100), MINB = 5;
    let shoe = [], bets, hands, dealer, phase, cur, res, msg = "";
    const mkShoe = () => { const s = []; for (let d = 0; d < 6; d++) for (const su of "♠♥♦♣") for (const r of ["A", 2, 3, 4, 5, 6, 7, 8, 9, 10, "J", "Q", "K"]) s.push({ r, su }); return shuffle(s); };
    const draw1 = () => { if (shoe.length < 52) shoe = mkShoe(); return shoe.pop(); };
    const val = h => { let t = 0, a = 0; for (const k of h) { if (k.r === "A") { a++; t += 11; } else t += typeof k.r === "number" ? k.r : 10; } while (t > 21 && a-- > 0) t -= 10; return t; };
    const nat = h => h.length === 2 && val(h) === 21;
    const card = k => `<span class="cd${"♥♦".includes(k.su) ? " rd" : ""}">${k.r}${k.su}</span>`;
    const hand = (h, hide) => h.map((k, i) => hide && i === 1 ? `<span class="cd bk">🂠</span>` : card(k)).join("") + (hide ? "" : ` <b>${val(h)}</b>`);
    const active = () => names.map((_, i) => i).filter(i => bank[i] >= MINB);
    const nextBetter = () => { const a = active(); return a.find(i => bets[i] === 0); };
    const start = () => { bets = names.map(() => 0); hands = names.map(() => []); dealer = []; res = []; phase = "bet"; msg = ""; if (!active().length) return endAll("Plus de jetons pour personne !"); cur = nextBetter(); draw(); };
    const endAll = text => c.end({ text, names, scores: bank, win: true });
    const deal = () => {
      active().forEach(i => hands[i] = [draw1(), draw1()]); dealer = [draw1(), draw1()]; phase = "play"; cur = -1; advance();
    };
    const advance = () => { // prochain joueur qui peut jouer
      const a = active(); let nx = a.find(i => i > cur && val(hands[i]) < 21 && !nat(hands[i]));
      if (nx === undefined) return dealerTurn(); cur = nx; draw();
    };
    // niveau (Paramètres > Apparence et ordinateurs) : facile = la banque s'arrête à 16 + conseils ; normal = 17 ; difficile = tire sur 17 « souple », blackjack payé 6:5
    const bjLv = () => (window.SMIA ? window.SMIA.level() : 1);
    const isSoft = h => { let t = 0, a = 0; for (const k of h) { if (k.r === "A") { a++; t += 11; } else t += typeof k.r === "number" ? k.r : 10; } while (t > 21 && a > 0) { t -= 10; a--; } return a > 0; };
    const bjRules = () => ["Facile : la banque s'arrête à 16 · Blackjack payé 3:2 · conseils 💡", "Normal : la banque s'arrête à 17 · Blackjack payé 3:2", "Difficile : la banque tire sur 17 « souple » · Blackjack payé 6:5"][bjLv()];
    const advice = (h, d) => {
      const v = val(h), soft = isSoft(h), u = d.r === "A" ? 11 : typeof d.r === "number" ? d.r : 10, two = h.length === 2;
      if (soft) { if (v >= 19) return "Rester"; if (v === 18) return u >= 9 ? "Carte" : u <= 6 && two ? "Doubler (sinon Rester)" : "Rester"; return u >= 5 && u <= 6 && two ? "Doubler (sinon Carte)" : "Carte"; }
      if (v >= 17) return "Rester"; if (v >= 13) return u <= 6 ? "Rester" : "Carte"; if (v === 12) return u >= 4 && u <= 6 ? "Rester" : "Carte";
      if (v === 11) return two ? "Doubler (sinon Carte)" : "Carte"; if (v === 10) return u <= 9 && two ? "Doubler (sinon Carte)" : "Carte"; if (v === 9) return u >= 3 && u <= 6 && two ? "Doubler (sinon Carte)" : "Carte"; return "Carte";
    };
    const dealerTurn = () => {
      phase = "end"; const live = active().some(i => val(hands[i]) <= 21);
      if (live && !active().every(i => nat(hands[i]))) while (val(dealer) < (bjLv() === 0 ? 16 : 17) || (bjLv() === 2 && val(dealer) === 17 && isSoft(dealer))) dealer.push(draw1());
      const dv = val(dealer), dn = nat(dealer);
      active().forEach(i => {
        const pv = val(hands[i]), pn = nat(hands[i]); let net;
        if (pv > 21) net = -bets[i]; else if (pn && !dn) net = Math.floor(bets[i] * (bjLv() === 2 ? 1.2 : 1.5)); else if (dn && !pn) net = -bets[i];
        else if (dv > 21 || pv > dv) net = bets[i]; else if (pv === dv) net = 0; else net = -bets[i];
        bank[i] += net; res[i] = net;
      });
      draw();
    };
    const draw = () => {
      const a = active(), head = `<div class="gbar">${names.map((nm, i) => `<span>${esc(nm)} <b>${bank[i]}</b></span>`).join("")}</div>`;
      let body = "";
      if (phase === "bet") {
        const who = names[cur];
        body = `<p class="big">${esc(who)}, ta mise ? (${bank[cur]} jetons)</p><div class="chips">${[5, 10, 25, 50, 100].filter(v => v <= bank[cur]).map(v => `<button class="chip" data-b="${v}">${v}</button>`).join("")}</div>`;
      } else {
        body = `<div class="bjr"><p class="muted">Banque</p><div class="hand">${hand(dealer, phase === "play")}</div></div>` +
          a.map(i => `<div class="bjr${phase === "play" && i === cur ? " now" : ""}"><p class="muted">${esc(names[i])} · mise ${bets[i]}${phase === "end" ? ` · <b>${res[i] > 0 ? "+" + res[i] + " 🏆" : res[i] < 0 ? res[i] + " ❌" : "égalité 🤝"}</b>` : ""}</p><div class="hand">${hand(hands[i])}</div></div>`).join("");
        if (phase === "play") body += `<p class="big">${esc(names[cur])} : tu joues</p><button class="btn main" data-h="1">➕ Carte</button><button class="btn" data-s="1">✋ Rester</button>${hands[cur].length === 2 && bank[cur] >= bets[cur] * 2 ? `<button class="btn" data-d="1">✖2 Doubler</button>` : ""}${bjLv() === 0 ? `<button class="btn" data-i="1">💡 Conseil</button>` : ""}`;
        else body += `<button class="btn main" data-n="1">Manche suivante</button>`;
      }
      c.box.innerHTML = head + body + `<p class="muted" style="text-align:center;font-size:12px">🏦 ${bjRules()}</p><button class="btn" data-f="1">🏁 Terminer</button>`;
    };
    c.box.onclick = e => {
      const q = s => e.target.closest(s);
      if (q("[data-f]")) return endAll("Partie terminée");
      if (q("[data-i]") && phase === "play") { try { FX.toast("💡 Conseil : " + advice(hands[cur], dealer[0])); } catch (e) {} return; }
      if (phase === "bet" && q("[data-b]")) { bets[cur] = Number(q("[data-b]").dataset.b); const nx = nextBetter(); if (nx === undefined) return deal(); cur = nx; return draw(); }
      if (phase === "play" && q("[data-h]")) { hands[cur].push(draw1()); if (val(hands[cur]) >= 21) return advance(); return draw(); }
      if (phase === "play" && q("[data-s]")) return advance();
      if (phase === "play" && q("[data-d]")) { bets[cur] *= 2; hands[cur].push(draw1()); return advance(); }
      if (phase === "end" && q("[data-n]")) return start();
    };
    start();
  });

  // =============================================================== DÉFI DU JOUR (même code pour tout le monde, 1 essai par jour)
  const COL = ["🔴", "🟠", "🟡", "🟢", "🔵", "🟣"], TRIES = 10;
  const dayKey = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const seeded = str => { let h = 2166136261; for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => { h += 0x6D2B79F5; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const lsGet = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const clue = (code, g) => { let ok = 0; const rc = [], rg = []; g.forEach((v, i) => { if (v === code[i]) ok++; else { rc.push(code[i]); rg.push(v); } }); let bad = 0; rg.forEach(v => { const k = rc.indexOf(v); if (k >= 0) { rc.splice(k, 1); bad++; } }); return [ok, bad]; };
  reg({ id: "defi-du-jour", name: "Défi du jour", emoji: "📅", cat: "Solo", min: 1, max: 1, dp: 1, solo: true, low: true,
    rules: ["But du jeu : trouver le code secret du jour (4 couleurs parmi 6, une couleur peut se répéter). Le code est le même pour tous les joueurs ce jour-là et change chaque jour.", "À chaque essai, tu reçois des indices : ● = bonne couleur bien placée, ○ = bonne couleur mal placée. Tu as 10 essais."],
    scoring: ["Ton score est le nombre d'essais utilisés (moins c'est mieux). Une série compte les jours de suite où tu as trouvé le code."], winner: ["Trouve le code en moins d'essais possible. Une seule partie « officielle » par jour, mais tu peux t'entraîner avec un code au hasard."] }, c => {
    const today = dayKey(), key = "sm_daily_" + today, saved = lsGet(key), streak = lsGet("sm_daily_streak") || { last: "", n: 0 };
    let practice = false, code, guesses, cur, done;
    const newCode = () => practice ? Array.from({ length: 4 }, () => rnd(6)) : (() => { const r = seeded("scoremaster-" + today); return Array.from({ length: 4 }, () => Math.floor(r() * 6)); })();
    const draw = () => {
      const rows = guesses.map(g => { const [ok, bad] = clue(code, g); return `<div class="mmrow"><span>${g.map(v => COL[v]).join("")}</span><em>${"●".repeat(ok)}${"○".repeat(bad)}</em></div>`; }).join("");
      c.box.innerHTML = `<div class="gbar"><span>${practice ? "🏋 Entraînement" : "📅 " + today}</span><span>🔥 Série <b>${streak.n}</b></span></div>
        ${rows}${done ? "" : `<div class="mmrow cur"><span>${Array.from({ length: 4 }, (_, i) => `<button class="slot" data-s="${i}">${cur[i] === undefined ? "▫️" : COL[cur[i]]}</button>`).join("")}</span><em>Essai ${guesses.length + 1}/${TRIES}</em></div>
        <div class="pal">${COL.map((cl, v) => `<button data-c="${v}">${cl}</button>`).join("")}</div>
        <button class="btn" data-u="1">⌫ Effacer</button><button class="btn main" data-ok="1" ${cur.length === 4 ? "" : "disabled"}>Valider</button>`}`;
    };
    const finish = win => {
      done = true; draw();
      if (!practice) { lsSet(key, { win, tries: guesses.length, g: guesses }); if (win) { const y = new Date(); y.setDate(y.getDate() - 1); const yk = y.getFullYear() + "-" + String(y.getMonth() + 1).padStart(2, "0") + "-" + String(y.getDate()).padStart(2, "0"); streak.n = streak.last === yk ? streak.n + 1 : 1; streak.last = today; lsSet("sm_daily_streak", streak); } else { streak.n = 0; lsSet("sm_daily_streak", streak); } }
      later(c, () => c.end({ text: win ? `Code trouvé en ${guesses.length} essai${guesses.length > 1 ? "s" : ""} !` : `Perdu… le code était ${code.map(v => COL[v]).join("")}`, scores: [win ? guesses.length : TRIES + 1], win, low: true }), 900);
    };
    const begin = () => { code = newCode(); guesses = []; cur = []; done = false; draw(); c.box.onclick = tap; };
    const tap = e => {
      const q = s => e.target.closest(s); if (done) return;
      if (q("[data-c]") && cur.length < 4) { cur.push(Number(q("[data-c]").dataset.c)); return draw(); }
      if (q("[data-s]")) { cur.splice(Number(q("[data-s]").dataset.s), 1); return draw(); }
      if (q("[data-u]")) { cur.pop(); return draw(); }
      if (q("[data-ok]") && cur.length === 4) { guesses.push(cur); const win = cur.every((v, i) => v === code[i]); cur = []; if (win || guesses.length >= TRIES) return finish(win); draw(); }
    };
    if (saved && !practice) {
      c.box.innerHTML = `<p class="big">${saved.win ? `✅ Déjà trouvé aujourd'hui en ${saved.tries} essai${saved.tries > 1 ? "s" : ""}` : "❌ Défi du jour raté"}</p>
        <p class="muted">Reviens demain pour un nouveau code. 🔥 Série : ${streak.n}</p><button class="btn main" data-p="1">🏋 S'entraîner (code au hasard)</button>`;
      c.box.onclick = e => { if (e.target.closest("[data-p]")) { practice = true; begin(); } };
    } else begin();
  });
})();
