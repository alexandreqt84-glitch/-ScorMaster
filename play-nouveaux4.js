// Jeux jouables dans l'appli — partie 8 (v2.86.0) : Huit américain, Menteur (cartes contre les ordinateurs), 421 (dés), Memory en cartes.
// 1 nom = contre l'ordinateur ; plusieurs noms : Memory et 421 se jouent à tour de rôle ; Huit américain et Menteur : le premier nom joue, les autres sont des ordinateurs.
// Niveau des ordinateurs : window.SMIA.level() (0 facile, 1 normal, 2 difficile). Aides de play-solo.js : shuffle, rnd, later, beep.
(function () {
  "use strict";
  if (!window.PLAY || typeof G !== "function") return;
  const IA = () => (window.SMIA ? window.SMIA.level() : 1);
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  const reg = (meta, run) => {
    window.PLAY[meta.id] = run;
    const ex = [...(window.CAT_CARTES || []), ...(window.CAT_AUTRES || [])].find(x => x.id === meta.id);
    if (ex) Object.assign(ex, { play: meta.id }, ["min", "max", "dp"].reduce((o, k) => (meta[k] !== undefined ? { ...o, [k]: meta[k] } : o), {}));
    else G(meta, run);
  };
  const st = document.createElement("style");
  st.textContent = `.hcard{cursor:pointer;border:0;background:none;padding:0;color:inherit}.hcard .cd{font-size:20px;padding:10px 7px}.hcard.dim{opacity:.35;pointer-events:none}.hcard.sel .cd{outline:3px solid var(--a1,#e11d48);transform:translateY(-8px)}.hcard:active{transform:scale(.94)}
  .hhand{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:8px 0}.hcol{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;max-width:360px;margin:10px auto}
  .mem{aspect-ratio:3/4;border-radius:12px;border:2px solid rgba(127,127,127,.5);background:rgba(127,127,127,.2);font-size:24px;color:inherit;cursor:pointer;padding:0}.mem.up{background:#fff;color:#111}.mem.ok{background:rgba(22,163,74,.35);border-color:#16a34a}.mem:disabled{cursor:default}`;
  document.head.appendChild(st);
  const cv = k => `<span class="cd${"♥♦".includes(k.su) ? " rd" : ""}">${k.r}${k.su}</span>`;
  const plural = (n, a, b) => n > 1 ? b : a;
  const botNames = (c, want) => { const me = c.players[0] || "Moi"; const P = [me, ...(c.players.length > 1 ? c.players.slice(1, want).map(x => "🤖 " + x) : [])]; ["🤖 Léo", "🤖 Mia", "🤖 Zoé", "🤖 Max"].forEach(b => { if (P.length < want) P.push(b); }); return P.slice(0, Math.max(want, c.players.length > 1 ? c.players.length : want)); };
  const RK = ["A", 2, 3, 4, 5, 6, 7, 8, 9, 10, "V", "D", "R"], RKV = k => RK.indexOf(k.r), SUV = k => "♠♥♦♣".indexOf(k.su);
  const mkDeck = () => shuffle([..."♠♥♦♣"].flatMap(su => RK.map(r => ({ r, su }))));
  const sortHand = h => h.sort((a, b) => SUV(a) - SUV(b) || RKV(a) - RKV(b));

  // =============================================================== HUIT AMÉRICAIN (contre 1 à 3 ordinateurs, 3 manches)
  reg({ id: "huitAmericain", min: 1, dp: 1,
    rules: ["Chacun reçoit 7 cartes. À ton tour, pose une carte de la même couleur ou de la même valeur que la carte du dessus de la défausse.", "Le 8 est joker : tu peux le poser à tout moment et tu choisis la nouvelle couleur.", "Si tu ne peux rien poser, tu pioches une carte (tu la poses si elle convient). Le premier qui n'a plus de cartes gagne la manche."],
    scoring: ["Le gagnant marque la somme des cartes restantes chez les autres : 8 = 50, figures et 10 = 10, As = 1, les autres leur chiffre.", "3 manches. Seul : 2 ordinateurs ; avec d'autres noms, le premier joue et les autres sont des ordinateurs. Plus malins en difficile."], winner: ["Le plus de points après 3 manches."] }, c => {
    const P = botNames(c, 3), n = P.length, ROUNDS = 3, pts = P.map(() => 0), val = k => k.r === 8 ? 50 : typeof k.r === "number" ? k.r : k.r === "A" ? 1 : 10;
    let deck, disc, hands, turn, suit, phase, msg, round = 0, over = false, drew = false, pending = -1;
    const top = () => disc[disc.length - 1], legal = k => k.r === 8 || k.su === suit || k.r === top().r;
    const refill = () => { if (!deck.length && disc.length > 1) { const t = disc.pop(); deck = shuffle(disc); disc = [t]; } };
    const start = () => {
      round++; deck = mkDeck(); hands = P.map(() => sortHand([deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop()])); disc = [deck.pop()];
      while (top().r === 8) { deck.unshift(disc.pop()); deck = shuffle(deck); disc = [deck.pop()]; }
      suit = top().su; turn = (round - 1) % n; phase = "play"; drew = false; pending = -1; msg = "Les cartes sont distribuées."; show(); next();
    };
    const endRound = w => { const gain = hands.reduce((s, h, i) => s + (i === w ? 0 : h.reduce((a, k) => a + val(k), 0)), 0); pts[w] += gain; phase = "result"; msg = `${P[w]} gagne la manche : +${gain} points !`; beep(w === 0 ? 700 : 300, 150); show(); };
    const advance = () => { turn = (turn + 1) % n; drew = false; show(); next(); };
    const play = (i, idx, ns) => {
      const k = hands[i].splice(idx, 1)[0]; disc.push(k); suit = k.r === 8 ? ns : k.su; msg = `${P[i]} pose ${k.r}${k.su}${k.r === 8 ? " et choisit " + suit : ""}.`; beep(440, 40);
      if (!hands[i].length) return endRound(i); advance();
    };
    const draw1 = i => { refill(); if (!deck.length) return null; const k = deck.pop(); hands[i].push(k); sortHand(hands[i]); return k; };
    const next = () => { if (!over && phase === "play" && turn !== 0) later(c, bot, 950); };
    const bestSuit = h => { const cnt = {}; h.forEach(k => { if (k.r !== 8) cnt[k.su] = (cnt[k.su] || 0) + 1; }); const s = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0]; return s || "♠♥♦♣"[rnd(4)]; };
    const bot = () => {
      if (over || phase !== "play" || turn === 0) return; const lv = IA(), h = hands[turn];
      const pick = () => { const L = h.map((k, i) => ({ k, i })).filter(x => legal(x.k)); if (!L.length) return null; const non8 = L.filter(x => x.k.r !== 8);
        if (lv === 0) return L[rnd(L.length)]; const pool = non8.length ? non8 : L; return pool.sort((a, b) => val(b.k) - val(a.k))[0]; };
      let p = pick();
      if (!p) { const k = draw1(turn); if (!k) { msg = `${P[turn]} passe.`; return advance(); } msg = `${P[turn]} pioche.`; if (!legal(k)) return advance(); p = { k, i: hands[turn].indexOf(k) }; }
      const ns = p.k.r === 8 ? (lv === 0 ? "♠♥♦♣"[rnd(4)] : bestSuit(h.filter((_, j) => j !== p.i))) : null; play(turn, p.i, ns);
    };
    const show = () => {
      const head = `<div class="gbar"><span>Manche <b>${round}/${ROUNDS}</b></span>${P.map((nm, i) => `<span>${esc(nm)} <b>${pts[i]}</b></span>`).join("")}</div>`;
      const opp = P.map((nm, i) => i === 0 ? "" : `<div class="bjr${phase === "play" && turn === i ? " now" : ""}"><p class="muted">${esc(nm)} · ${hands[i].length} carte${plural(hands[i].length, "", "s")}</p></div>`).join("");
      const mid = `<div class="hand" style="justify-content:center;gap:18px;margin:10px 0"><div style="text-align:center"><p class="muted">Pioche (${deck.length})</p><span class="cd">🂠</span></div><div style="text-align:center"><p class="muted">Défausse</p>${cv(top())}</div><div style="text-align:center"><p class="muted">Couleur</p><span class="cd${"♥♦".includes(suit) ? " rd" : ""}" style="font-size:28px">${suit}</span></div></div>`;
      const my = turn === 0 && phase === "play", canPlay = my && hands[0].some(legal);
      const hand = `<div class="hhand">${hands[0].map((k, i) => `<button class="hcard${my && !(phase === "play" && legal(k)) ? " dim" : ""}${phase === "suit" && i === pending ? " sel" : ""}" data-p="${i}" ${phase === "result" || phase === "suit" ? "disabled" : ""}>${cv(k)}</button>`).join("")}</div>`;
      let act = "";
      if (phase === "suit") act = `<p class="big">Choisis la nouvelle couleur</p><div class="nvrow">${[..."♠♥♦♣"].map(s => `<button class="btn" style="width:auto;margin:0;padding:12px 18px;font-size:24px" data-su="${s}">${s}</button>`).join("")}</div>`;
      else if (my && !canPlay && !drew) act = `<p class="big">Aucune carte à poser</p><button class="btn main" data-d="1">🂠 Piocher une carte</button>`;
      else if (my) act = `<p class="big">À toi : pose une carte ${canPlay ? "" : "(la carte piochée ne convient pas)"}</p>`;
      else if (phase === "play") act = `<p class="muted">${esc(P[turn])} joue…</p>`;
      else act = `<button class="btn main" data-nx="1">${round >= ROUNDS ? "🏁 Résultat" : "Manche suivante"}</button>`;
      c.box.innerHTML = head + opp + mid + `<p class="nvlog">${esc(msg)}</p>` + hand + act;
    };
    c.box.onclick = e => {
      if (over) return; const my = turn === 0 && phase === "play";
      const cardB = e.target.closest("[data-p]"); if (cardB && my) { const i = Number(cardB.dataset.p), k = hands[0][i]; if (!legal(k)) return; if (k.r === 8) { phase = "suit"; pending = i; return show(); } return play(0, i, null); }
      const su = e.target.closest("[data-su]"); if (su && phase === "suit") { const i = pending; phase = "play"; pending = -1; return play(0, i, su.dataset.su); }
      if (e.target.closest("[data-d]") && my && !drew) { const k = draw1(0); drew = true; if (!k) { msg = "La pioche est vide, tu passes."; return advance(); } msg = `Tu pioches ${k.r}${k.su}.`; show(); if (!legal(k)) later(c, () => { if (!over && turn === 0) { msg += " Elle ne convient pas : tu passes."; advance(); } }, 1000); return; }
      if (e.target.closest("[data-nx]") && phase === "result") { if (round >= ROUNDS) { over = true; const m = Math.max(...pts); c.end({ text: `🏆 ${P.filter((_, i) => pts[i] === m).join(" et ")} gagne${pts.filter(v => v === m).length > 1 ? "nt" : ""} !`, names: P, scores: pts, win: pts[0] === m }); } else start(); }
    };
    c.onStop(() => { over = true; }); start();
  });

  // =============================================================== MENTEUR / CHEAT (contre 2 à 3 ordinateurs)
  reg({ id: "menteur", min: 1, dp: 1,
    rules: ["Toutes les cartes sont distribuées. À ton tour, tu poses de 1 à 3 cartes face cachée en annonçant la valeur demandée (As, puis 2, 3… jusqu'au Roi, et on recommence). Tu peux mentir !", "Le joueur suivant peut dire « Menteur ! » : on retourne tes cartes. Si tu as menti, tu ramasses toute la pile ; si tu disais vrai, c'est lui qui la ramasse.", "S'il ne dit rien, la partie continue avec la valeur suivante."],
    scoring: ["Le premier qui n'a plus de cartes (et dont la dernière annonce n'est pas démasquée) gagne.", "Seul : 2 ordinateurs ; avec plusieurs noms, le premier joue et les autres sont des ordinateurs."], winner: ["Le premier à se débarrasser de toutes ses cartes."] }, c => {
    const P = botNames(c, 3), n = P.length; let hands, pile, ri, turn, last, phase, msg, over = false, sel = [], reveal = null;
    const rname = i => RK[i % 13], fmt = r => r === "V" ? "Valet" : r === "D" ? "Dame" : r === "R" ? "Roi" : r === "A" ? "As" : String(r);
    const deal = () => { const d = mkDeck(); hands = P.map(() => []); d.forEach((k, i) => hands[i % n].push(k)); hands.forEach(sortHand); pile = []; ri = 0; turn = 0; last = null; phase = "play"; sel = []; reveal = null; msg = "À toi de commencer : pose 1 à 3 cartes en annonçant des As."; show(); };
    const place = (i, cards) => {
      cards.forEach(k => hands[i].splice(hands[i].indexOf(k), 1)); pile.push(...cards); last = { by: i, n: cards.length, rank: rname(ri), cards }; sel = []; beep(420, 40);
      msg = `${P[i]} pose ${cards.length} carte${plural(cards.length, "", "s")} et annonce : « ${cards.length} × ${fmt(last.rank)} ».`;
      phase = "decide"; turn = (i + 1) % n; show(); if (turn !== 0) later(c, botDecide, 1100);
    };
    const pass = () => { const t = last.by; if (!hands[t].length) return finish(t); ri++; phase = "play"; msg += " — personne ne conteste."; show(); next(); };
    const challenge = d => {
      const t = last.by, truth = last.cards.every(k => k.r === last.rank), loser = truth ? d : t; reveal = { cards: last.cards, truth, caller: d, liar: t, loser };
      hands[loser].push(...pile); sortHand(hands[loser]); const taken = pile.length; pile = []; phase = "reveal"; beep(truth ? 300 : 700, 160);
      msg = `${P[d]} : « Menteur ! » → ${truth ? "c'était vrai" : "c'était un mensonge"} : ${P[loser]} ramasse ${taken} cartes.`; show();
      if (truth && !hands[t].length) { reveal.final = true; show(); return later(c, () => finish(t), 1800); }
      if (d !== 0 && t !== 0) later(c, afterReveal, 1800);
    };
    const afterReveal = () => { if (over || phase !== "reveal" || (reveal && reveal.final)) return; ri++; turn = reveal.caller; reveal = null; phase = "play"; show(); next(); };
    const finish = w => { if (over) return; over = true; phase = "end"; show(); c.end({ text: w === 0 ? "🏆 Tu te débarrasses de toutes tes cartes !" : `🏆 ${P[w]} gagne !`, names: P, scores: P.map((_, i) => Math.max(0, 20 - hands[i].length)), win: w === 0 }); };
    const next = () => { if (!over && phase === "play" && turn !== 0) later(c, botPlay, 1000); };
    const botPlay = () => {
      if (over || phase !== "play" || turn === 0) return; const lv = IA(), h = hands[turn], R = rname(ri), mine = h.filter(k => k.r === R);
      let cards; if (mine.length) cards = mine.slice(0, lv === 0 ? 1 : Math.min(3, mine.length)); else { const k = h[rnd(h.length)], extra = lv === 0 && h.length > 3 && rnd(100) < 50 ? [h.filter(x => x !== k)[0]] : []; cards = [k, ...extra]; }
      place(turn, cards);
    };
    const botDecide = () => {
      if (over || phase !== "decide" || turn === 0) return; const lv = IA(), me = turn, R = last.rank, own = hands[me].filter(k => k.r === R).length, nn = last.n, left = hands[last.by].length;
      let call = nn + own > 4; if (!call) { if (!left) call = rnd(100) < (lv === 0 ? 40 : lv === 2 ? 100 : 85); else { const base = lv === 0 ? 0.08 : lv === 1 ? 0.2 + 0.12 * (nn - 1) : (nn + own === 4 ? 0.5 : 0.3 + 0.15 * (nn - 1)); call = Math.random() < base; } }
      if (call) challenge(me); else { msg += ` ${P[me]} laisse passer.`; pass(); }
    };
    const show = () => {
      const R = rname(ri), head = `<div class="gbar"><span>Pile <b>${pile.length}</b></span>${P.map((nm, i) => `<span>${i === turn && !over ? "▶ " : ""}${esc(nm)} <b>${hands[i].length}</b></span>`).join("")}</div>`;
      const ask = `<p class="nvbid">${phase === "decide" ? "Annonce" : "À annoncer"} : <b>${esc(fmt(phase === "decide" ? last.rank : R))}</b></p>`;
      const rv = reveal ? `<div class="hand" style="justify-content:center">${reveal.cards.map(cv).join("")}</div>` : "";
      const hand = `<div class="hhand">${hands[0].map((k, i) => `<button class="hcard${sel.includes(i) ? " sel" : ""}" data-s="${i}" ${phase === "play" && turn === 0 ? "" : "disabled"}>${cv(k)}</button>`).join("")}</div>`;
      let act = "";
      if (phase === "play" && turn === 0) act = `<button class="btn main" data-g="1" ${sel.length >= 1 && sel.length <= 3 ? "" : "disabled"}>📣 Poser ${sel.length || "…"} carte${plural(sel.length, "", "s")} en annonçant « ${esc(fmt(R))} »</button>`;
      else if (phase === "decide" && turn === 0) act = `<p class="big">${esc(P[last.by])} annonce ${last.n} × ${esc(fmt(last.rank))}</p><button class="btn danger" data-m="1">🗣️ Menteur !</button><button class="btn" data-ok="1">🤝 Laisser passer</button>`;
      else if (phase === "reveal" && !reveal.final && (reveal.caller === 0 || reveal.liar === 0)) act = `<button class="btn main" data-nx="1">Continuer</button>`;
      else if (phase !== "end") act = `<p class="muted">${esc(P[turn])} réfléchit…</p>`;
      c.box.innerHTML = head + ask + rv + `<p class="nvlog">${esc(msg)}</p>` + hand + act;
    };
    c.box.onclick = e => {
      if (over) return;
      const s = e.target.closest("[data-s]"); if (s && phase === "play" && turn === 0) { const i = Number(s.dataset.s); sel = sel.includes(i) ? sel.filter(x => x !== i) : sel.length < 3 ? [...sel, i] : sel; return show(); }
      if (e.target.closest("[data-g]") && phase === "play" && turn === 0 && sel.length >= 1 && sel.length <= 3) return place(0, sel.map(i => hands[0][i]));
      if (e.target.closest("[data-m]") && phase === "decide" && turn === 0) return challenge(0);
      if (e.target.closest("[data-ok]") && phase === "decide" && turn === 0) { msg += " Tu laisses passer."; return pass(); }
      if (e.target.closest("[data-nx]") && phase === "reveal") afterReveal();
    };
    c.onStop(() => { over = true; }); deal();
  });

  // =============================================================== 421 (dés, 3 dés, 3 lancers, 5 manches)
  const key421 = d => { const s = [...d].sort((a, b) => b - a), str = s.join(""); if (str === "421") return 1000; if (str === "111") return 900; if (s[0] === s[1] && s[1] === s[2]) return 800 + s[0]; if (s[0] - s[1] === 1 && s[1] - s[2] === 1) return 700 + s[0]; return 100 + s[0] * 36 + s[1] * 6 + s[2]; };
  const pts421 = d => { const k = key421(d); return k === 1000 ? 10 : k === 900 ? 7 : k >= 800 ? k - 800 : k >= 700 ? 2 : 1; };
  const name421 = d => { const k = key421(d); return k === 1000 ? "421 !" : k === 900 ? "Trois As !" : k >= 800 ? "Brelan de " + (k - 800) : k >= 700 ? "Suite" : "Rien de spécial"; };
  window.SM421 = { key: key421, pts: pts421 };
  reg({ id: "quatre-vingt-vingt-un", min: 1, dp: 1,
    rules: ["À ton tour, lance 3 dés, jusqu'à 3 fois : après chaque lancer, tu choisis les dés à garder et tu relances les autres (ou tu t'arrêtes).", "Meilleure combinaison : 4-2-1 (le « 421 »), puis 1-1-1, puis les brelans (6-6-6 …2-2-2), puis les suites (1-2-3, 2-3-4, 3-4-5, 4-5-6), puis le reste (on compare le plus gros dé)."],
    scoring: ["Le meilleur de la manche marque les points de sa combinaison : 421 = 10, 1-1-1 = 7, brelan = valeur du dé, suite = 2, sinon 1.", "5 manches. Seul : contre l'ordinateur ; avec plusieurs noms, à tour de rôle."], winner: ["Le plus de points après 5 manches."] }, c => {
    const P = c.players.length >= 2 ? c.players.slice(0, 6) : [c.players[0] || "Moi", "🤖 Ordinateur"], n = P.length, ROUNDS = 5, pts = P.map(() => 0), bot = () => /^🤖/.test(P[who]);
    let who = 0, round = 1, dice = [], held = [false, false, false], rolls = 0, results = [], phase = "roll", msg = "", over = false;
    const roll = () => { dice = dice.length ? dice.map((d, i) => held[i] ? d : 1 + rnd(6)) : [1 + rnd(6), 1 + rnd(6), 1 + rnd(6)]; rolls++; beep(400, 50); phase = rolls >= 3 ? "done" : "keep"; show(); if (bot()) later(c, botAct, 1000); else if (phase === "done") later(c, endTurn, 1200); };
    const endTurn = () => { if (over) return; results[who] = { d: dice, k: key421(dice), p: pts421(dice) }; who++; if (who >= n) return roundEnd(); dice = []; held = [false, false, false]; rolls = 0; phase = "roll"; msg = ""; show(); if (bot()) later(c, roll, 800); };
    const roundEnd = () => { const best = Math.max(...results.map(r => r.k)), win = results.map((r, i) => r.k === best ? i : -1).filter(i => i >= 0); win.forEach(i => { pts[i] += results[i].p; }); phase = "result"; msg = `🏆 ${win.map(i => P[i]).join(" et ")} remporte${win.length > 1 ? "nt" : ""} la manche (+${results[win[0]].p}).`; beep(win.includes(0) ? 700 : 300, 150); show(); };
    const botHold = () => {
      const lv = IA(), h = [false, false, false], need = [4, 2, 1], used = [];
      if (lv === 0 && rnd(100) < 45) return dice.map(() => rnd(2) === 1);
      need.forEach(v => { const i = dice.findIndex((d, j) => d === v && !h[j]); if (i >= 0) { h[i] = true; used.push(v); } });
      if (used.length < 2) { dice.forEach((d, i) => { h[i] = false; }); const cnt = {}; dice.forEach(d => { cnt[d] = (cnt[d] || 0) + 1; }); const pair = Object.keys(cnt).find(v => cnt[v] >= 2);
        if (pair) dice.forEach((d, i) => { h[i] = d === Number(pair); }); else dice.forEach((d, i) => { h[i] = d === 1 || (lv === 2 && (d === 4 || d === 2)); }); }
      return h;
    };
    const botAct = () => {
      if (over || !bot() || phase === "result") return; if (phase === "done") return endTurn(); const lv = IA(), k = key421(dice), stopAt = lv === 0 ? 700 : lv === 1 ? 800 : 806;
      if (k >= stopAt || k === 1000) { msg = `${P[who]} garde : ${name421(dice)}`; return endTurn(); }
      held = botHold(); if (held.every(Boolean)) return endTurn(); roll();
    };
    const show = () => {
      const head = `<div class="gbar"><span>Manche <b>${round}/${ROUNDS}</b></span>${P.map((nm, i) => `<span>${i === who && phase !== "result" ? "▶ " : ""}${esc(nm)} <b>${pts[i]}</b></span>`).join("")}</div>`;
      const d = phase === "result" ? "" : dice.length ? `<div class="nvrow">${dice.map((v, i) => `<button class="nvd${held[i] ? " sel" : ""}" data-i="${i}" ${phase === "keep" && !bot() ? "" : "disabled"}>${v}</button>`).join("")}</div><p class="big">${esc(name421(dice))} · lancer ${rolls}/3</p>` : "";
      const done = results.map((r, i) => r ? `<div class="salr"><span>${r.d.map(x => x).join("-")}</span><b>${esc(P[i])}</b><em>${esc(name421(r.d))} (${r.p})</em></div>` : "").join("");
      let act = ""; if (phase === "roll" && !bot()) act = `<p class="big">${esc(P[who])}, à toi !</p><button class="btn main" data-r="1">🎲 Lancer les 3 dés</button>`;
      else if (phase === "keep" && !bot()) act = `<p class="muted" style="text-align:center">Touche les dés à garder, puis relance</p><button class="btn main" data-rr="1" ${held.every(Boolean) ? "disabled" : ""}>🎲 Relancer les autres</button><button class="btn" data-st="1">✋ Je garde ce résultat</button>`;
      else if (phase === "result") act = `<button class="btn main" data-nx="1">${round >= ROUNDS ? "🏁 Résultat" : "Manche suivante"}</button>`;
      else if (bot()) act = `<p class="muted">${esc(P[who])} joue…</p>`;
      c.box.innerHTML = head + d + (msg ? `<p class="nvlog">${esc(msg)}</p>` : "") + done + act;
    };
    c.box.onclick = e => {
      if (over || bot()) return;
      const di = e.target.closest("[data-i]"); if (di && phase === "keep") { const i = Number(di.dataset.i); held[i] = !held[i]; return show(); }
      if (e.target.closest("[data-r]") && phase === "roll") return roll();
      if (e.target.closest("[data-rr]") && phase === "keep" && !held.every(Boolean)) return roll();
      if (e.target.closest("[data-st]") && phase === "keep") return endTurn();
      if (e.target.closest("[data-nx]") && phase === "result") {
        if (round >= ROUNDS) { over = true; const m = Math.max(...pts); return c.end({ text: `🏆 ${P.filter((_, i) => pts[i] === m).join(" et ")} gagne${pts.filter(v => v === m).length > 1 ? "nt" : ""} avec ${m} points !`, names: P, scores: pts, win: !/^🤖/.test(P[pts.indexOf(m)]) }); }
        round++; who = 0; results = []; dice = []; held = [false, false, false]; rolls = 0; phase = "roll"; msg = ""; show(); if (bot()) later(c, roll, 800);
      }
    };
    c.onStop(() => { over = true; }); show(); if (bot()) later(c, roll, 800);
  });

  // =============================================================== MEMORY EN CARTES (1 joueur contre l'ordinateur, ou à tour de rôle)
  const PAIRS = ["🐶", "🐱", "🐭", "🐹", "🐰", "🦊", "🐻", "🐼", "🐨", "🐯", "🦁", "🐮"];
  reg({ id: "memory-cartes", min: 1, dp: 1,
    rules: ["24 cartes face cachée (12 paires). À ton tour, retourne 2 cartes : si elles sont identiques, tu les gardes et tu rejoues.", "Sinon elles sont cachées de nouveau et c'est au joueur suivant. Retiens bien où sont les cartes !", "L'ordinateur a une mémoire : très imparfaite en facile, parfaite en difficile."],
    scoring: ["Chaque paire trouvée = 1 point.", "Seul : contre l'ordinateur ; avec plusieurs noms, vous jouez à tour de rôle sur le même téléphone."], winner: ["Celui qui trouve le plus de paires."] }, c => {
    const P = c.players.length >= 2 ? c.players.slice(0, 6) : [c.players[0] || "Moi", "🤖 Ordinateur"], n = P.length, cards = shuffle([...PAIRS, ...PAIRS]), pts = P.map(() => 0), bot = () => /^🤖/.test(P[who]);
    let who = 0, open = [], matched = new Set(), mem = {}, lock = false, over = false, msg = "";
    const see = i => { const lv = IA(); if (rnd(100) < (lv === 0 ? 35 : lv === 1 ? 75 : 100)) mem[i] = cards[i]; };
    const show = () => {
      c.box.innerHTML = `<div class="gbar">${P.map((nm, i) => `<span>${i === who && !over ? "▶ " : ""}${esc(nm)} <b>${pts[i]}</b></span>`).join("")}</div><div class="hcol">${cards.map((e, i) => { const up = matched.has(i) || open.includes(i); return `<button class="mem${matched.has(i) ? " ok" : up ? " up" : ""}" data-m="${i}" ${up || lock || bot() ? "disabled" : ""}>${up ? e : "🂠"}</button>`; }).join("")}</div>${msg ? `<p class="nvlog" style="text-align:center">${esc(msg)}</p>` : ""}${bot() && !over ? `<p class="muted" style="text-align:center">${esc(P[who])} joue…</p>` : ""}`;
    };
    const flip = i => {
      if (over || matched.has(i) || open.includes(i) || open.length >= 2) return; open.push(i); see(i); beep(500, 30); show();
      if (open.length === 2) { lock = true; later(c, resolve, 900); } else if (bot()) later(c, botSecond, 800);
    };
    const resolve = () => {
      const [a, b] = open; open = []; lock = false;
      if (cards[a] === cards[b]) { matched.add(a); matched.add(b); pts[who]++; msg = `${P[who]} trouve une paire ${cards[a]} !`; beep(700, 80); if (matched.size === cards.length) return fin(); }
      else { msg = ""; who = (who + 1) % n; }
      show(); if (bot()) later(c, botFirst, 800);
    };
    const free = () => cards.map((_, i) => i).filter(i => !matched.has(i) && !open.includes(i));
    const botFirst = () => {
      if (over || !bot() || open.length) return; const lv = IA(), idx = Object.keys(mem).map(Number).filter(i => !matched.has(i)), by = {}; let pair = null;
      idx.forEach(i => { (by[mem[i]] = by[mem[i]] || []).push(i); }); Object.values(by).forEach(l => { if (l.length >= 2 && !pair) pair = l; });
      if (pair && rnd(100) < (lv === 0 ? 60 : 100)) { flip(pair[0]); later(c, () => flip(pair[1]), 800); return; }
      const f = free().filter(i => !(i in mem)), pool = f.length ? f : free(); flip(pool[rnd(pool.length)]);
    };
    const botSecond = () => {
      if (over || !bot() || open.length !== 1) return; const a = open[0], known = Object.keys(mem).map(Number).find(i => i !== a && !matched.has(i) && mem[i] === cards[a]);
      const f = free().filter(i => !(i in mem)), pool = f.length ? f : free(); flip(known !== undefined && (IA() > 0 || rnd(100) < 60) ? known : pool[rnd(pool.length)]);
    };
    const fin = () => { over = true; show(); const m = Math.max(...pts), w = P.filter((_, i) => pts[i] === m); c.end({ text: `🏆 ${w.join(" et ")} gagne${w.length > 1 ? "nt" : ""} avec ${m} paire${plural(m, "", "s")} !`, names: P, scores: pts, win: !/^🤖/.test(P[pts.indexOf(m)]) }); };
    c.box.onclick = e => { const b = e.target.closest("[data-m]"); if (!b || lock || bot() || over) return; flip(Number(b.dataset.m)); };
    c.onStop(() => { over = true; }); show(); if (bot()) later(c, botFirst, 800);
  });
})();
