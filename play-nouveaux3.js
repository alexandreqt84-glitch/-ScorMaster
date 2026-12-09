// Jeux jouables dans l'appli — partie 7 (v2.85.0) : Trente et un (cartes contre l'ordinateur) et Zombie Dice (dés).
// Niveau des ordinateurs : window.SMIA.level() (0 facile, 1 normal, 2 difficile) — réglage dans Paramètres.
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
  st.textContent = `.zd{display:inline-flex;align-items:center;justify-content:center;width:64px;height:64px;border-radius:14px;font-size:34px;box-shadow:0 3px 10px rgba(0,0,0,.3)}
  .zd.g{background:#22c55e}.zd.y{background:#facc15}.zd.r{background:#ef4444}.zd.keep{outline:3px dashed rgba(127,127,127,.8)}
  .tcard{cursor:pointer;border:0;background:none;padding:0;color:inherit}.tcard .cd{font-size:22px;padding:10px 8px}.tcard:active{transform:scale(.94)}.tcard.dis{opacity:.4;pointer-events:none}`;
  document.head.appendChild(st);
  const cv = k => `<span class="cd${"♥♦".includes(k.su) ? " rd" : ""}">${k.r}${k.su}</span>`;
  const plural = (n, a, b) => n > 1 ? b : a;

  // =============================================================== TRENTE ET UN (cartes, contre 1 à 3 ordinateurs)
  reg({ id: "trente-et-un", min: 1, dp: 1,
    rules: ["Chacun reçoit 3 cartes. Ton score = la somme des cartes d'UNE SEULE couleur (l'As vaut 11, les figures et le 10 valent 10, les autres leur chiffre). Trois cartes identiques = 30,5. Le but : s'approcher de 31.", "À ton tour : pioche dans le talon ou prends la carte de la défausse, puis défausse une carte (pas celle que tu viens de prendre dans la défausse). Ou bien « Je frappe » : les autres jouent un dernier tour.", "31 pile : la manche s'arrête tout de suite, seul le détenteur du 31 marque."],
    scoring: ["5 manches. À chaque manche, tous les joueurs marquent 1 point sauf celui qui a le plus petit score (les égalités perdent ensemble).", "Seul : 2 ordinateurs. Avec d'autres noms : le premier joue, les autres sont des ordinateurs. L'ordinateur frappe plus tôt et mieux en difficile."], winner: ["Le plus de points après 5 manches."] }, c => {
    const me = c.players[0] || "Moi", P = [me, ...(c.players.length > 1 ? c.players.slice(1, 4).map(x => "🤖 " + x) : ["🤖 Léo", "🤖 Mia"])], n = P.length, ROUNDS = 5, pts = P.map(() => 0);
    const val = r => r === "A" ? 11 : typeof r === "number" ? r : 10;
    const score = h => { const by = {}; h.forEach(k => { by[k.su] = (by[k.su] || 0) + val(k.r); }); let best = Math.max(0, ...Object.values(by)); if (h.length === 3 && h.every(k => k.r === h[0].r)) best = Math.max(best, 30.5); return best; };
    const fmt = v => String(v).replace(".", ",");
    let round = 0, deck, disc, hands, turn, knocker, phase, fromDisc, taken, msg, over = false, res = null;
    const mk = () => shuffle([..."♠♥♦♣"].flatMap(su => [7, 8, 9, 10, "V", "D", "R", "A"].map(r => ({ r, su }))));
    const refill = () => { if (deck.length < 2 && disc.length > 1) { const top = disc.pop(); deck = shuffle(disc); disc = [top]; } };
    const bestDiscard = (h, forbid) => { let bi = -1, bs = -1; h.forEach((k, i) => { if (k === forbid) return; const s = score(h.filter((_, j) => j !== i)); if (s > bs || (s === bs && rnd(2))) { bs = s; bi = i; } }); return { i: bi, s: bs }; };
    const start = () => {
      round++; deck = mk(); hands = P.map(() => [deck.pop(), deck.pop(), deck.pop()]); disc = [deck.pop()]; turn = (round - 1) % n; knocker = -1; phase = "draw"; fromDisc = false; taken = null; res = null; msg = "Les cartes sont distribuées."; show(); next();
    };
    const endRound = () => {
      const sc = hands.map(score), holders = sc.map((s, i) => s === 31 ? i : -1).filter(i => i >= 0);
      if (holders.length) holders.forEach(i => { pts[i]++; }); else { const m = Math.min(...sc); sc.forEach((s, i) => { if (s > m) pts[i]++; }); }
      res = { sc, holders, low: Math.min(...sc) }; phase = "result"; beep(holders.length ? 700 : 300, 150); show();
    };
    const endTurn = () => {
      if (score(hands[turn]) === 31) return endRound();
      turn = (turn + 1) % n; fromDisc = false; taken = null; phase = "draw";
      if (knocker >= 0 && turn === knocker) return endRound();
      show(); next();
    };
    const next = () => { if (!over && phase === "draw" && turn !== 0) later(c, bot, 1000); };
    const bot = () => {
      if (over || phase !== "draw" || turn === 0) return; const lv = IA(), h = hands[turn], cur = score(h);
      const thr = lv === 0 ? 28 : lv === 2 ? 24.5 : 26;
      if (knocker < 0 && cur >= thr && rnd(100) < (lv === 0 ? 50 : 85)) { knocker = turn; msg = `${P[turn]} frappe ! Dernier tour.`; return endTurn(); }
      refill(); const top = disc[disc.length - 1], d4 = [...h, top], bd = bestDiscard(d4, top);
      let useDisc = bd.s > cur + (lv === 0 ? 3 : lv === 2 ? 0 : 1); if (lv === 0 && rnd(100) < 25) useDisc = !useDisc;
      let take; if (useDisc && top) { h.push(disc.pop()); take = top; msg = `${P[turn]} prend ${top.r}${top.su} dans la défausse.`; } else { take = deck.pop(); h.push(take); msg = `${P[turn]} pioche dans le talon.`; }
      const b2 = lv === 0 && rnd(100) < 30 ? { i: rnd(h.length) } : bestDiscard(h, useDisc ? take : null);
      const out = h.splice(b2.i >= 0 ? b2.i : 0, 1)[0]; disc.push(out); beep(480, 40); endTurn();
    };
    const show = () => {
      const head = `<div class="gbar"><span>Manche <b>${round}/${ROUNDS}</b></span>${P.map((nm, i) => `<span>${esc(nm)} <b>${pts[i]}</b></span>`).join("")}</div>`;
      const opp = P.map((nm, i) => i === 0 ? "" : `<div class="bjr${phase !== "result" && turn === i ? " now" : ""}"><p class="muted">${esc(nm)}${knocker === i ? " ✊ a frappé" : ""}</p>${phase === "result" ? `<div class="hand">${hands[i].map(cv).join("")} <b>${fmt(res.sc[i])}</b>${res.holders.includes(i) ? " 🎉 31 !" : res.sc[i] === res.low && !res.holders.length ? " 😬" : ""}</div>` : `<div class="hand"><span class="cd">🂠</span><span class="cd">🂠</span><span class="cd">🂠</span></div>`}</div>`).join("");
      const top = disc[disc.length - 1], myScore = score(hands[0]);
      const mid = `<div class="hand" style="justify-content:center;gap:16px;margin:10px 0"><div style="text-align:center"><p class="muted">Talon (${deck.length})</p><span class="cd">🂠</span></div><div style="text-align:center"><p class="muted">Défausse</p>${top ? cv(top) : "—"}</div></div>`;
      const mine = `<div class="bjr${phase !== "result" && turn === 0 ? " now" : ""}"><p class="muted">${esc(me)} · score <b>${fmt(myScore)}</b>${phase === "result" ? (res.holders.includes(0) ? " 🎉 31 !" : myScore === res.low && !res.holders.length ? " 😬" : "") : ""}</p><div class="hand">${hands[0].map((k, i) => phase !== "discard" ? `<span>${cv(k)}</span>` : `<button class="tcard${k === taken && fromDisc ? " dis" : ""}" data-x="${i}">${cv(k)}</button>`).join("")}</div></div>`;
      let act = "";
      if (phase === "draw" && turn === 0) act = `<p class="big">À toi :</p><button class="btn main" data-t="deck">🂠 Piocher dans le talon</button><button class="btn" data-t="disc">♻️ Prendre ${top ? top.r + top.su : "—"} (défausse)</button>${knocker < 0 ? `<button class="btn" data-t="knock">✊ Je frappe (${fmt(myScore)})</button>` : ""}`;
      else if (phase === "discard") act = `<p class="big">Touche la carte à défausser</p>`;
      else if (phase === "draw") act = `<p class="muted">${esc(P[turn])} joue…</p>`;
      else act = `<p class="big">${res.holders.length ? "31 ! " + res.holders.map(i => esc(P[i])).join(" et ") + " marque" + (res.holders.length > 1 ? "nt" : "") : "Le plus bas (" + fmt(res.low) + ") ne marque pas"}.</p><button class="btn main" data-nx="1">${round >= ROUNDS ? "🏁 Résultat" : "Manche suivante"}</button>`;
      c.box.innerHTML = head + opp + mid + mine + `<p class="nvlog">${esc(msg)}</p>` + act;
    };
    c.box.onclick = e => {
      if (over) return;
      const t = e.target.closest("[data-t]");
      if (t && phase === "draw" && turn === 0) {
        if (t.dataset.t === "knock") { knocker = 0; msg = "Tu frappes ! Dernier tour pour les autres."; return endTurn(); }
        refill(); if (t.dataset.t === "deck") { taken = deck.pop(); fromDisc = false; } else { taken = disc.pop(); fromDisc = true; }
        hands[0].push(taken); phase = "discard"; msg = "Choisis une carte à défausser."; beep(440, 40); return show();
      }
      const x = e.target.closest("[data-x]");
      if (x && phase === "discard" && turn === 0) { const k = hands[0][Number(x.dataset.x)]; if (fromDisc && k === taken) return; hands[0].splice(Number(x.dataset.x), 1); disc.push(k); msg = ""; return endTurn(); }
      if (e.target.closest("[data-nx]") && phase === "result") {
        if (round >= ROUNDS) { over = true; const m = Math.max(...pts); c.end({ text: `🏆 ${P.filter((_, i) => pts[i] === m).join(" et ")} gagne${pts.filter(v => v === m).length > 1 ? "nt" : ""} !`, names: P, scores: pts, win: pts[0] === m }); } else start();
      }
    };
    c.onStop(() => { over = true; }); start();
  });

  // =============================================================== ZOMBIE DICE (dés, à tour de rôle ou contre l'ordinateur)
  const FACES = { g: ["🧠", "🧠", "🧠", "👣", "👣", "💥"], y: ["🧠", "🧠", "👣", "👣", "💥", "💥"], r: ["🧠", "👣", "👣", "💥", "💥", "💥"] };
  reg({ id: "zombie-dice", min: 1, dp: 1,
    rules: ["Tu es un zombie affamé : mange des cerveaux 🧠 ! Chaque tour, tu tires 3 dés du gobelet (13 dés : 6 verts, 4 jaunes, 3 rouges) et tu les lances.", "🧠 = un cerveau. 👣 = une victime t'échappe : ce dé est relancé au prochain jet. 💥 = un coup de fusil.", "Tu peux relancer ou garder tes cerveaux. À 3 coups de fusil, tu perds tous les cerveaux du tour !"],
    scoring: ["Les dés verts ont le plus de cerveaux, les rouges le plus de fusils.", "Objectif : 13 cerveaux. Seul, tu joues contre l'ordinateur ; avec plusieurs noms, à tour de rôle. L'ordinateur est plus prudent en facile, plus audacieux en difficile."], winner: ["Le premier à 13 cerveaux."] }, c => {
    const H = c.players.length >= 2 ? c.players.slice(0, 4) : [c.players[0] || "Moi", "🤖 Ordinateur"], TARGET = 13, scores = H.map(() => 0);
    let who = 0, cup, hand, brains, shots, last, phase = "start", over = false, msg = "", inBrains;
    const bot = () => /^🤖/.test(H[who]);
    const newCup = () => shuffle([..."gggggg"].concat([..."yyyy"], [..."rrr"]).map(k => ({ k })));
    const newTurn = () => { cup = newCup(); hand = []; inBrains = []; brains = 0; shots = 0; last = []; phase = "start"; msg = ""; show(); if (bot()) later(c, roll, 800); };
    const roll = () => {
      if (over) return; const need = 3 - hand.length; if (cup.length < need) { cup.push(...inBrains); inBrains = []; cup = shuffle(cup); }
      const keep = hand; hand = []; const rolled = [...keep, ...cup.splice(0, need)].map(d => ({ d, f: FACES[d.k][rnd(6)] }));
      last = rolled; rolled.forEach(x => { if (x.f === "🧠") { brains++; inBrains.push(x.d); } else if (x.f === "💥") shots++; else hand.push(x.d); }); beep(400, 50);
      if (shots >= 3) { phase = "bust"; msg = `💥 3 coups de fusil ! ${H[who]} perd ${brains} cerveau${plural(brains, "", "x")}.`; brains = 0; show(); return later(c, nextPlayer, 1800); }
      phase = "choose"; show(); if (bot()) later(c, botChoose, 900);
    };
    const botChoose = () => {
      if (over || !bot() || phase !== "choose") return; const lv = IA(), lead = scores[who] + brains >= TARGET;
      const stop = lead || (shots >= 2 ? brains >= (lv === 2 ? 2 : 1) : brains >= (lv === 0 ? 3 : lv === 2 ? 5 : 4));
      if (stop) bank(); else roll();
    };
    const bank = () => {
      scores[who] += brains; if (scores[who] >= TARGET) { over = true; phase = "end"; show(); const m = Math.max(...scores); return c.end({ text: `🏆 ${H[who]} dévore ${scores[who]} cerveaux !`, names: H, scores, win: !bot() }); }
      msg = `${H[who]} garde ${brains} cerveau${plural(brains, "", "x")}.`; nextPlayer(true);
    };
    const nextPlayer = keepMsg => { if (over) return; const m = msg; who = (who + 1) % H.length; newTurn(); if (keepMsg === true) { msg = m; show(); } };
    const show = () => {
      const head = `<div class="gbar">${H.map((nm, i) => `<span>${i === who && !over ? "▶ " : ""}${esc(nm)} <b>${scores[i]}</b></span>`).join("")}</div>`;
      const dice = last.length ? `<div class="nvrow">${last.map(x => `<span class="zd ${x.d.k}${x.f === "👣" ? " keep" : ""}">${x.f}</span>`).join("")}</div>` : `<p class="muted" style="text-align:center">Gobelet : ${cup.length} dé${plural(cup.length, "", "s")} · ${esc(H[who])} va lancer 3 dés</p>`;
      const stat = `<p class="big">🧠 ${brains} · 💥 ${shots}/3${hand.length ? ` · 👣 ${hand.length} à relancer` : ""}</p>`;
      let act = "";
      if (!bot() && phase === "start") act = `<button class="btn main" data-r="1">🎲 Lancer 3 dés</button>`;
      else if (!bot() && phase === "choose") act = `<button class="btn main" data-r="1">🎲 Relancer</button><button class="btn" data-k="1">✋ Garder mes ${brains} cerveau${plural(brains, "", "x")} (total ${scores[who] + brains})</button>`;
      else if (bot() && phase !== "bust") act = `<p class="muted">${esc(H[who])} joue…</p>`;
      c.box.innerHTML = head + dice + stat + (msg ? `<p class="nvlog">${esc(msg)}</p>` : "") + act;
    };
    c.box.onclick = e => { if (over || bot()) return; if (e.target.closest("[data-r]") && (phase === "start" || phase === "choose")) roll(); else if (e.target.closest("[data-k]") && phase === "choose") bank(); };
    c.onStop(() => { over = true; }); newTurn();
  });
})();
