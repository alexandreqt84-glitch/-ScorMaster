// Jeux jouables dans l'appli — partie 6 (v2.84.0) : Bataille, Pouilleux (cartes contre l'ordinateur), Dix mille (Farkle) et Perudo (dés).
// 1 joueur = contre l'ordinateur ; plusieurs noms : Bataille et Dix mille se jouent à tour de rôle sur le même téléphone,
// Pouilleux et Perudo : le premier nom joue, les autres noms sont des ordinateurs. Aides de play-solo.js : shuffle, rnd, later, beep.
(function () {
  "use strict";
  if (!window.PLAY || typeof G !== "function") return;
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  const reg = (meta, run) => {
    window.PLAY[meta.id] = run;
    const ex = [...(window.CAT_CARTES || []), ...(window.CAT_AUTRES || [])].find(x => x.id === meta.id);
    if (ex) Object.assign(ex, { play: meta.id }, ["min", "max", "dp"].reduce((o, k) => (meta[k] !== undefined ? { ...o, [k]: meta[k] } : o), {}));
    else G(meta, run);
  };
  const st = document.createElement("style");
  st.textContent = `button.nvd{border:0;cursor:pointer}.nvd.sel{outline:4px solid var(--a1,#e11d48)}.nvd.dim{opacity:.3}.nvd.sm{width:42px;height:42px;font-size:22px;border-radius:10px}
  .nvd.hit{outline:3px solid #16a34a}.nvback{min-width:52px;height:74px;border-radius:10px;border:2px solid rgba(127,127,127,.6);background:rgba(127,127,127,.28);font-size:26px;color:inherit}
  .nvlog{font-size:13px;opacity:.8;margin:6px 0;min-height:36px}.nvbid{font-size:26px;font-weight:900;text-align:center;margin:8px 0}`;
  document.head.appendChild(st);
  const RANK = { 11: "V", 12: "D", 13: "R", 14: "A" };
  const cv = k => `<span class="cd${"♥♦".includes(k.su) ? " rd" : ""}">${k.r === undefined ? RANK[k.v] || k.v : k.r}${k.su}</span>`;
  const plural = (n, a, b) => n > 1 ? b : a;
  const isBot = n => /^🤖|ordinateur/i.test(n);

  // =============================================================== BATAILLE
  reg({ id: "bataille", min: 1, dp: 1,
    rules: ["Le paquet est partagé en deux. À chaque pli, chacun retourne sa carte du dessus : la plus forte (l'As est la plus forte) gagne les deux cartes.", "Égalité = bataille : chacun pose une carte cachée puis une carte visible, la plus forte gagne tout le tas."],
    scoring: ["Seul, tu joues contre l'ordinateur. À deux noms, vous vous passez le téléphone.", "Après 200 plis, celui qui a le plus de cartes gagne."], winner: ["Celui qui a toutes les cartes, ou le plus de cartes après 200 plis."] }, c => {
    const N = c.players.length >= 2 ? [c.players[0], c.players[1]] : [c.players[0] || "Moi", "Ordinateur"], MAX = 200;
    const deck = shuffle([..."♠♥♦♣"].flatMap(su => [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map(v => ({ v, su }))));
    const H = [deck.slice(0, 26), deck.slice(26)]; let plis = 0, shown = null, msg = "", over = false;
    const finish = () => { over = true; const a = H[0].length, b = H[1].length; draw(); c.end({ text: a === b ? "🤝 Égalité parfaite !" : `🏆 ${N[a > b ? 0 : 1]} gagne avec ${Math.max(a, b)} cartes`, names: N, scores: [a, b], win: a > b || (c.players.length >= 2 && a !== b) }); };
    const pli = () => {
      if (over) return; plis++; const pot = []; let a = H[0].shift(), b = H[1].shift(), bat = 0; pot.push(a, b); shown = [a, b];
      while (a.v === b.v) {
        bat++;
        if (H[0].length < 2 || H[1].length < 2) { const w = H[0].length < 2 ? 1 : 0; H[w].push(...pot, ...H[1 - w].splice(0)); msg = "⚔️ Bataille perdue : plus assez de cartes !"; return; }
        pot.push(H[0].shift(), H[1].shift()); a = H[0].shift(); b = H[1].shift(); pot.push(a, b); shown = [a, b];
      }
      const w = a.v > b.v ? 0 : 1; H[w].push(...shuffle(pot)); msg = (bat ? `⚔️ Bataille${bat > 1 ? " ×" + bat : ""} ! ` : "") + `${N[w]} remporte ${pot.length} cartes`;
    };
    const draw = () => {
      c.box.innerHTML = `<div class="gbar"><span>Pli <b>${plis}/${MAX}</b></span><span>${esc(N[0])} <b>${H[0].length}</b></span><span>${esc(N[1])} <b>${H[1].length}</b></span></div>
        <div class="hand" style="justify-content:center;font-size:42px;margin:16px 0">${shown ? cv(shown[0]) + ' <b style="font-size:22px">VS</b> ' + cv(shown[1]) : "🂠 VS 🂠"}</div><p class="big">${esc(msg || "Retourne ta carte !")}</p>
        ${over ? "" : `<button class="btn main" data-p="1">🃏 Retourner</button><button class="btn" data-p="10">⏩ 10 plis</button>`}`;
    };
    c.box.onclick = e => { const b = e.target.closest("[data-p]"); if (!b || over) return; for (let i = 0; i < Number(b.dataset.p) && !over; i++) { pli(); if (!H[0].length || !H[1].length || plis >= MAX) return finish(); } beep(440, 40); draw(); };
    draw();
  });

  // =============================================================== POUILLEUX (contre 1 à 3 ordinateurs, 3 manches)
  reg({ id: "pouilleux", min: 1, dp: 1,
    rules: ["On joue avec un paquet de 52 cartes et un Joker (le « pouilleux »). On pose toutes les paires (deux cartes de même valeur).", "À ton tour, pioche une carte (cachée) dans la main de ton voisin, et pose la paire si tu en forme une.", "Celui qui reste avec le Joker à la fin perd la manche."],
    scoring: ["3 manches. Premier à finir ses cartes : le plus de points, dernier (le pouilleux) : 0.", "Seul : 2 ordinateurs. Avec d'autres noms : le premier nom joue, les autres sont des ordinateurs."], winner: ["Le plus de points après 3 manches."] }, c => {
    const me = c.players[0] || "Moi", P = [me, ...(c.players.length > 1 ? c.players.slice(1, 4).map(x => "🤖 " + x) : ["🤖 Léo", "🤖 Mia"])], n = P.length, ROUNDS = 3, pts = P.map(() => 0);
    const R = ["A", 2, 3, 4, 5, 6, 7, 8, 9, 10, "V", "D", "R"];
    let round = 0, hands, outs, turn, over = false, msg = "", phase = "play";
    const dropPairs = h => { const by = {}; h.forEach(k => (by[k.r] = by[k.r] || []).push(k)); return Object.keys(by).flatMap(r => r === "🃏" ? by[r] : by[r].length % 2 ? [by[r][0]] : []); };
    const alive = () => P.map((_, i) => i).filter(i => hands[i].length);
    const nextOf = i => { for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (hands[j].length && j !== i) return j; } return -1; };
    const mark = () => { P.forEach((_, i) => { if (!hands[i].length && !outs.includes(i)) outs.push(i); }); };
    const start = () => {
      round++; const d = shuffle([..."♠♥♦♣"].flatMap(su => R.map(r => ({ r, su }))).concat([{ r: "🃏", su: "" }]));
      hands = P.map(() => []); d.forEach((k, i) => hands[i % n].push(k)); hands = hands.map(dropPairs); outs = []; mark(); turn = 0; while (!hands[turn].length) turn = (turn + 1) % n; msg = "Les paires sont posées."; phase = "play"; if (alive().length <= 1) return roundOver(); show(); next();
    };
    const roundOver = () => { phase = "end"; const loser = alive()[0]; outs.forEach((i, k) => { pts[i] += n - 1 - k; }); show(); return loser; };
    const draw1 = (i, idx) => {                                      // i pioche la carte idx chez son voisin
      const j = nextOf(i); const k = hands[j].splice(idx, 1)[0]; hands[i].push(k); const pair = dropPairs(hands[i]).length < hands[i].length; hands[i] = dropPairs(hands[i]);
      msg = `${P[i]} pioche ${i === 0 || j === 0 ? "« " + (k.r === "🃏" ? "🃏 le Joker" : k.r + k.su) + " »" : "une carte"} chez ${P[j]}${pair ? " et pose une paire" : ""}.`; beep(480, 50);
      mark(); if (alive().length <= 1) return roundOver();
      let t = (i + 1) % n; while (!hands[t].length) t = (t + 1) % n; turn = t; show(); next();
    };
    const next = () => { if (over || phase !== "play") return; if (turn !== 0) later(c, () => { if (!over && phase === "play" && turn !== 0) { const j = nextOf(turn); draw1(turn, rnd(hands[j].length)); } }, 800); };
    const show = () => {
      const head = `<div class="gbar"><span>Manche <b>${round}/${ROUNDS}</b></span>${P.map((nm, i) => `<span>${esc(nm)} <b>${pts[i]}</b></span>`).join("")}</div>`;
      const opp = P.map((nm, i) => i === 0 ? "" : `<div class="bjr${phase === "play" && turn === i ? " now" : ""}"><p class="muted">${esc(nm)} · ${hands[i].length} carte${plural(hands[i].length, "", "s")}${!hands[i].length ? " ✅ a fini" : ""}</p></div>`).join("");
      const mine = `<div class="bjr${phase === "play" && turn === 0 ? " now" : ""}"><p class="muted">${esc(me)}${!hands[0].length ? " ✅ tu as fini !" : ""}</p><div class="hand">${hands[0].map(k => k.r === "🃏" ? `<span class="cd">🃏</span>` : cv(k)).join("") || "—"}</div></div>`;
      let act = "";
      if (phase === "play" && turn === 0) { const j = nextOf(0); act = `<p class="big">Pioche une carte chez ${esc(P[j])} :</p><div class="nvrow">${hands[j].map((_, k) => `<button class="nvback" data-d="${k}">🂠</button>`).join("")}</div>`; }
      else if (phase === "play") act = `<p class="muted">${esc(P[turn])} réfléchit…</p>`;
      else { const lose = alive()[0]; act = `<p class="big">${lose === 0 ? "🃏 Tu restes avec le Joker !" : `🃏 ${esc(P[lose])} reste avec le Joker !`}</p><button class="btn main" data-nx="1">${round >= ROUNDS ? "🏁 Résultat" : "Manche suivante"}</button>`; }
      c.box.innerHTML = head + opp + mine + `<p class="nvlog">${esc(msg)}</p>` + act;
    };
    c.box.onclick = e => {
      const d = e.target.closest("[data-d]"); if (d && phase === "play" && turn === 0) return draw1(0, Number(d.dataset.d));
      if (e.target.closest("[data-nx]") && phase === "end") { if (round >= ROUNDS) { over = true; const m = Math.max(...pts); c.end({ text: `🏆 ${P.filter((_, i) => pts[i] === m).join(" et ")} gagne${pts.filter(v => v === m).length > 1 ? "nt" : ""} !`, names: P, scores: pts, win: pts[0] === m }); } else start(); }
    };
    c.onStop(() => { over = true; }); start();
  });

  // =============================================================== DIX MILLE / FARKLE (à tour de rôle, ou contre l'ordinateur)
  const analyze = arr => {
    const cnt = [0, 0, 0, 0, 0, 0, 0]; arr.forEach(v => cnt[v]++);
    if (arr.length === 6 && cnt.slice(1).every(x => x === 1)) return { pts: 1500, unused: 0 };
    if (arr.length === 6 && cnt.slice(1).filter(x => x === 2).length === 3) return { pts: 1500, unused: 0 };
    let pts = 0, unused = 0;
    for (let v = 1; v <= 6; v++) { const k = cnt[v]; if (k >= 3) pts += (v === 1 ? 1000 : v * 100) * 2 ** (k - 3); else if (v === 1) pts += 100 * k; else if (v === 5) pts += 50 * k; else unused += k; }
    return { pts, unused };
  };
  reg({ id: "dix-mille", min: 1, dp: 1,
    rules: ["Lance 6 dés. Garde au moins un dé qui marque, puis relance les autres ou encaisse tes points du tour.", "Si tu ne marques rien : « Farkle » ! Tu perds tous les points du tour. L'ordinateur est plus prudent en facile, plus audacieux en difficile.", "Si les 6 dés marquent, tu relances les 6 (dés chauds)."],
    scoring: ["Un 1 = 100, un 5 = 50. Brelan : 1 → 1000, sinon valeur × 100 (4 dés identiques = ×2, 5 = ×4, 6 = ×8).", "Suite 1-2-3-4-5-6 ou trois paires = 1500.", "Objectif : 5000 points."], winner: ["Le premier à atteindre 5000 points."] }, c => {
    const H = c.players.length >= 2 ? c.players.slice(0, 4) : [c.players[0] || "Moi", "🤖 Ordinateur"], TARGET = 5000, scores = H.map(() => 0);
    let who = 0, turn = 0, dice = [], sel = [], phase = "roll", over = false, msg = "";
    const bot = () => /^🤖/.test(H[who]);
    const autoSel = d => { const cnt = {}; d.forEach(v => (cnt[v] = (cnt[v] || 0) + 1)); const all = d.map((_, i) => i); if (d.length === 6 && analyze(d).unused === 0) return all; return all.filter(i => d[i] === 1 || d[i] === 5 || cnt[d[i]] >= 3); };
    const roll = n => { dice = Array.from({ length: n }, () => 1 + rnd(6)); sel = []; beep(400, 50); if (analyze(dice).pts === 0) { phase = "farkle"; msg = `💥 Farkle ! ${H[who]} perd ses ${turn} points du tour.`; turn = 0; show(); return later(c, nextPlayer, 1700); } phase = "pick"; msg = ""; show(); if (bot()) later(c, botPick, 900); };
    const valid = () => { const v = analyze(sel.map(i => dice[i])); return sel.length > 0 && v.unused === 0 && v.pts > 0 ? v.pts : 0; };
    const nextPlayer = () => { if (over) return; who = (who + 1) % H.length; turn = 0; dice = []; sel = []; phase = "roll"; msg = ""; show(); if (bot()) later(c, () => roll(6), 700); };
    const bank = () => { scores[who] += turn; turn = 0; if (scores[who] >= TARGET) { over = true; phase = "end"; show(); const m = Math.max(...scores); return c.end({ text: `🏆 ${H[who]} atteint ${scores[who]} points !`, names: H, scores, win: !/^🤖/.test(H[who]) }); } nextPlayer(); };
    const keep = again => {
      const p = valid(); if (!p) return; turn += p; const left = dice.length - sel.length;
      if (!again || scores[who] + turn >= TARGET) return bank();
      msg = left === 0 ? "🔥 Dés chauds : tu relances les 6 !" : ""; roll(left === 0 ? 6 : left);
    };
    const botPick = () => {
      if (over || phase !== "pick" || !bot()) return; sel = autoSel(dice); const p = valid(); show();
      later(c, () => {
        if (over || !bot()) return; const left = dice.length - sel.length, nt = turn + p;
        if (!p) return; const lv = SMIA.level(), behind = Math.max(...scores.filter((_, i) => i !== who)) - scores[who] > 1500, thr = lv === 0 ? 300 : lv === 2 ? (behind ? 900 : 550) : 450;
        if (nt >= thr || (left <= 2 && left > 0 && nt >= thr - 150) || scores[who] + nt >= TARGET) { turn += p; bank(); } else keep(true);
      }, 900);
    };
    const show = () => {
      const head = `<div class="gbar">${H.map((nm, i) => `<span>${i === who && !over ? "▶ " : ""}${esc(nm)} <b>${scores[i]}</b></span>`).join("")}</div>`;
      const p = valid(), tot = turn + (phase === "pick" ? p : 0);
      let body = `<p class="big">${esc(H[who])} · points du tour : <b>${tot}</b></p>`;
      if (dice.length) body += `<div class="nvrow">${dice.map((d, i) => `<button class="nvd${sel.includes(i) ? " sel" : ""}${phase !== "pick" ? " dim" : ""}" data-i="${i}" ${phase === "pick" && !bot() ? "" : "disabled"}>${d}</button>`).join("")}</div>`;
      if (msg) body += `<p class="big">${esc(msg)}</p>`;
      if (phase === "roll" && !bot()) body += `<button class="btn main" data-r="1">🎲 Lancer les 6 dés</button>`;
      if (phase === "pick" && !bot()) body += `<p class="muted" style="text-align:center">Touche les dés à garder (${p ? "+" + p : "il faut des dés qui marquent"})</p><button class="btn" data-auto="1">✨ Choisir pour moi</button><button class="btn main" data-k="1" ${p ? "" : "disabled"}>🎲 Garder et relancer</button><button class="btn" data-k="0" ${p ? "" : "disabled"}>💰 Garder et encaisser (${scores[who] + turn + p})</button>`;
      c.box.innerHTML = head + body;
    };
    c.box.onclick = e => {
      if (over || bot()) return; const d = e.target.closest("[data-i]");
      if (d && phase === "pick") { const i = Number(d.dataset.i); sel = sel.includes(i) ? sel.filter(x => x !== i) : [...sel, i]; return show(); }
      if (e.target.closest("[data-r]") && phase === "roll") return roll(6);
      if (e.target.closest("[data-auto]") && phase === "pick") { sel = autoSel(dice); return show(); }
      const k = e.target.closest("[data-k]"); if (k && phase === "pick") keep(k.dataset.k === "1");
    };
    c.onStop(() => { over = true; }); show();
  });

  // =============================================================== PERUDO / DUDO (contre 1 à 5 ordinateurs)
  reg({ id: "perudo", min: 1, dp: 1,
    rules: ["Chacun a 5 dés cachés. À tour de rôle, on annonce un pari : « il y a au moins 4 dés de 3 sur la table » (tous les dés de tous les joueurs).", "Les 1 sont des jokers : ils comptent pour n'importe quelle valeur. On ne parie pas sur les 1.", "Tu dois surenchérir (plus de dés, ou autant de dés mais une valeur plus haute) ou dire « Dudo ! » pour contester le pari précédent."],
    scoring: ["Après un Dudo, tous les dés sont révélés : si le pari est vrai, celui qui a dit Dudo perd un dé ; sinon c'est celui qui a fait le pari.", "Plus de dés = éliminé."], winner: ["Le dernier joueur qui a encore des dés. Ton score = dés restants si tu gagnes."] }, c => {
    const me = c.players[0] || "Moi", P = [me, ...(c.players.length > 1 ? c.players.slice(1, 6).map(x => "🤖 " + x) : ["🤖 Léo", "🤖 Mia", "🤖 Zoé"])], n = P.length;
    const cnt = P.map(() => 5); let dice, bid, turn, starter = 0, over = false, log = [], phase = "bid", uq = 1, uf = 2, reveal = null;
    const total = () => cnt.reduce((a, b) => a + b, 0), alive = i => cnt[i] > 0;
    const nextAlive = i => { let j = (i + 1) % n; while (!alive(j)) j = (j + 1) % n; return j; };
    const count = f => dice.flat().filter(v => v === f || v === 1).length;
    const minRaise = () => bid ? (bid.f < 6 ? { q: bid.q, f: bid.f + 1 } : { q: bid.q + 1, f: 2 }) : { q: 1, f: 2 };
    const okRaise = (q, f) => q <= total() && f >= 2 && f <= 6 && (!bid || q > bid.q || (q === bid.q && f > bid.f));
    const startRound = () => { dice = cnt.map(k => Array.from({ length: k }, () => 1 + rnd(6))); bid = null; reveal = null; phase = "bid"; turn = alive(starter) ? starter : nextAlive(starter); log = ["Nouvelle manche : les dés sont lancés."]; const m = minRaise(); uq = m.q; uf = m.f; show(); step(); };
    const step = () => { if (over || phase !== "bid") return; if (turn !== 0) later(c, botAct, 1000); };
    const place = (q, f) => { bid = { q, f, by: turn }; log.push(`${P[turn]} annonce ${q} × ${f}`); beep(500, 40); turn = nextAlive(turn); const m = minRaise(); uq = m.q; uf = m.f; show(); step(); };
    const dudo = () => {
      const actual = count(bid.f), bidderLoses = actual < bid.q, loser = bidderLoses ? bid.by : turn; cnt[loser]--; reveal = { actual, loser, caller: turn, bidderLoses };
      log.push(`${P[turn]} : « Dudo ! » → il y avait ${actual} × ${bid.f}`); phase = "reveal"; starter = alive(loser) ? loser : nextAlive(loser); beep(200, 200); show();
    };
    const botAct = () => {
      if (over || phase !== "bid" || turn === 0) return; const d = dice[turn], U = total() - d.length, mine = f => d.filter(v => v === f || v === 1).length, ex = f => mine(f) + U / 3;
      if (!bid) { let bf = 2; for (let f = 2; f <= 6; f++) if (mine(f) > mine(bf) || (mine(f) === mine(bf) && rnd(2))) bf = f; return place(Math.max(1, Math.floor(ex(bf) * .8)), bf); }
      const cands = [2, 3, 4, 5, 6].map(f => ({ f, q: f > bid.f ? bid.q : bid.q + 1 })).filter(x => okRaise(x.q, x.f)).sort((a, b) => (a.q - ex(a.f)) - (b.q - ex(b.f)));
      const lv = SMIA.level(), margin = lv === 0 ? 1.9 : lv === 2 ? 0.7 : 1.1, risky = bid.q > ex(bid.f) + (rnd(100) < (lv === 0 ? 40 : 25) ? 0.2 : margin);
      if (risky || !cands.length || cands[0].q > ex(cands[0].f) + (lv === 0 ? 2.4 : lv === 2 ? 1.1 : 1.6)) return dudo();
      place(cands[0].q, cands[0].f);
    };
    const faceHtml = (list, hl) => list.map(v => `<span class="nvd sm${hl && (v === hl || v === 1) ? " hit" : ""}">${v}</span>`).join("");
    const show = () => {
      const head = `<div class="gbar">${P.map((nm, i) => `<span>${i === turn && phase === "bid" ? "▶ " : ""}${esc(nm)} <b>${cnt[i] ? "🎲×" + cnt[i] : "☠️"}</b></span>`).join("")}</div>`;
      const board = phase === "reveal" ? P.map((nm, i) => alive(i) || i === reveal.loser ? `<div class="bjr"><p class="muted">${esc(nm)}</p><div class="hand">${faceHtml(dice[i], bid.f)}</div></div>` : "").join("") : `<div class="bjr"><p class="muted">Tes dés</p><div class="hand">${faceHtml(dice[0])}</div></div>`;
      const bh = bid ? `<div class="nvbid">${bid.q} × <span class="nvd sm">${bid.f}</span> <small class="muted">(${esc(P[bid.by])})</small></div>` : `<p class="muted" style="text-align:center">Aucun pari pour l'instant</p>`;
      let act = "";
      if (phase === "bid" && turn === 0) act = `<p class="big">À toi !</p><div class="nvrow"><button class="nvt" data-q="-1">−</button><b style="align-self:center;font-size:30px">${uq}</b><button class="nvt" data-q="1">+</button></div><div class="nvrow">${[2, 3, 4, 5, 6].map(f => `<button class="nvd sm${uf === f ? " sel" : ""}" data-f="${f}">${f}</button>`).join("")}</div>
        <button class="btn main" data-b="1" ${okRaise(uq, uf) ? "" : "disabled"}>📣 Annoncer ${uq} × ${uf}</button>${bid ? `<button class="btn danger" data-dudo="1">🗣️ Dudo !</button>` : ""}`;
      else if (phase === "bid") act = `<p class="muted">${esc(P[turn])} réfléchit…</p>`;
      else act = `<p class="big">${reveal.bidderLoses ? "Pari faux" : "Pari juste"} : ${esc(P[reveal.loser])} perd un dé${cnt[reveal.loser] ? "" : " et est éliminé ☠️"}.</p><button class="btn main" data-nx="1">Manche suivante</button>`;
      c.box.innerHTML = head + board + bh + `<p class="nvlog">${esc(log.slice(-3).join(" · "))}</p>` + act;
    };
    c.box.onclick = e => {
      if (over) return;
      if (phase === "bid" && turn === 0) {
        const q = e.target.closest("[data-q]"), f = e.target.closest("[data-f]");
        if (q) { uq = Math.max(1, Math.min(total(), uq + Number(q.dataset.q))); return show(); }
        if (f) { uf = Number(f.dataset.f); return show(); }
        if (e.target.closest("[data-b]") && okRaise(uq, uf)) return place(uq, uf);
        if (e.target.closest("[data-dudo]") && bid) return dudo();
      }
      if (e.target.closest("[data-nx]") && phase === "reveal") {
        if (!alive(0) || P.filter((_, i) => alive(i)).length <= 1) {
          over = true; const win = alive(0); c.end({ text: win ? `🏆 Tu gagnes la partie avec ${cnt[0]} dé${plural(cnt[0], "", "s")} !` : `☠️ Tu es éliminé… la partie est perdue.`, scores: [win ? cnt[0] : 0], win: !!win });
        } else startRound();
      }
    };
    c.onStop(() => { over = true; }); startRound();
  });
  window.SMDix = { analyze };
})();
