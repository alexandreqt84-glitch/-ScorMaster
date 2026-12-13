// ScoreMaster v2.86.0 : SONS PLUS SOIGNÉS + ANIMATIONS + VIBRATIONS.
//  - window.SMSound : synthèse Web Audio (enveloppes douces, filtre, compresseur) : tap, ok, undo, star, win, lose, flip, dice, coin, pop, error, levelup
//    FX.sfx(...) et la fonction beep(...) des jeux passent par ce moteur ; respecte le réglage « Sons » (Core.opt("sound")) et « Vibrations » (Core.opt("haptic")).
//  - animations : cartes distribuées, dés lancés, scores qui « pop », entrée de page ; coupées par « réduire les animations », le mode éco et le réglage ci-dessous.
//  - #/sons : réglages (sons des boutons, animations) + écouter chaque son.
(function () {
  "use strict";
  if (typeof Core === "undefined") return;
  const E = Core.esc;
  const get = (k, d) => { try { const v = Core.get(k); return v === undefined || v === null ? d : v; } catch (e) { return d; } };
  const soundOn = () => { try { return !!Core.opt("sound"); } catch (e) { return true; } };
  const hapticOn = () => { try { return !!Core.opt("haptic"); } catch (e) { return false; } };
  const tapsOn = () => get("ui.tap", 1) !== 0;
  const animOn = () => { try { if (get("ui.anim", 1) === 0) return false; if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return false; if (Core.opt("fond") === 0) return false; const eco = document.documentElement.classList.contains("eco") || (document.body && document.body.classList.contains("eco")); return !eco; } catch (e) { return true; } };

  // ---------- moteur audio
  let ctx = null, master = null;
  const ac = () => {
    if (!ctx) { try { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ctx = new A(); master = ctx.createGain(); master.gain.value = .32; const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination); } catch (e) { return null; } }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  };
  function tone(f, d, o) {
    o = o || {}; const c = ac(); if (!c) return; const t = c.currentTime + (o.at || 0), osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || "sine"; osc.frequency.setValueAtTime(f, t); if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + d);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(o.vol || .4, t + (o.attack || .008)); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    osc.connect(g); let out = g; if (o.lp) { const fl = c.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = o.lp; g.connect(fl); out = fl; }
    out.connect(master); osc.start(t); osc.stop(t + d + .03);
  }
  function noise(d, o) {
    o = o || {}; const c = ac(); if (!c) return; const t = c.currentTime + (o.at || 0), n = Math.max(1, Math.floor(c.sampleRate * d)), buf = c.createBuffer(1, n, c.sampleRate), data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = c.createBufferSource(); src.buffer = buf; const fl = c.createBiquadFilter(); fl.type = "bandpass"; fl.frequency.value = o.f || 2400; fl.Q.value = o.q || 1.2; const g = c.createGain(); g.gain.value = o.vol || .5;
    src.connect(fl); fl.connect(g); g.connect(master); src.start(t);
  }
  const P = {
    tap: () => tone(1300, .035, { type: "triangle", vol: .09 }),
    pop: () => tone(620, .09, { to: 300, vol: .3 }),
    ok: () => { tone(659, .09, { vol: .28 }); tone(988, .16, { at: .08, vol: .3 }); },
    undo: () => { tone(494, .08, { vol: .22 }); tone(392, .13, { at: .07, vol: .22 }); },
    star: () => { [784, 1047, 1319].forEach((f, i) => tone(f, .14, { at: i * .07, vol: .25, type: "triangle" })); },
    coin: () => { tone(988, .06, { vol: .25, type: "square", lp: 3000 }); tone(1319, .22, { at: .06, vol: .25, type: "square", lp: 3000 }); },
    flip: () => { noise(.045, { f: 3200, q: .9, vol: .35 }); tone(180, .05, { vol: .12, type: "triangle" }); },
    dice: () => { for (let i = 0; i < 6; i++) noise(.03, { at: i * .045 + Math.random() * .02, f: 1500 + Math.random() * 2000, q: 2, vol: .3 }); tone(140, .08, { at: .3, vol: .2, type: "triangle" }); },
    error: () => { tone(220, .1, { type: "square", vol: .16, lp: 900 }); tone(196, .16, { at: .11, type: "square", vol: .16, lp: 900 }); },
    lose: () => { [440, 370, 311, 262].forEach((f, i) => tone(f, .24, { at: i * .17, type: "sawtooth", vol: .14, lp: 1200 })); },
    win: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, .2, { at: i * .1, type: "triangle", vol: .3 })); [523, 659, 784, 1047].forEach(f => tone(f, .6, { at: .45, type: "sine", vol: .14 })); },
    levelup: () => { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .18, { at: i * .08, type: "triangle", vol: .28 })); tone(1568, .7, { at: .55, vol: .18 }); },
    lead: () => { tone(587, .1, { vol: .25 }); tone(880, .2, { at: .09, vol: .25 }); }
  };
  const play = (name) => { if (!soundOn() || !P[name]) return false; try { P[name](); } catch (e) {} return true; };
  const buzz = p => { if (!hapticOn()) return; try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  window.SMSound = {
    play, names: Object.keys(P), tone,
    beep: (f, ms) => { if (!soundOn()) return true; try { tone(f || 440, Math.max(.04, (ms || 220) / 1000), { type: f > 600 ? "triangle" : "sine", vol: .3, lp: 4000 }); } catch (e) {} return true; },
    haptic: buzz
  };
  // FX.sfx (sons de l'appli) passe par le nouveau moteur
  try { if (typeof FX !== "undefined") { const old = FX.sfx; FX.sfx = function (k) { if (P[k]) return play(k); return old && old.apply(this, arguments); }; } } catch (e) {}
  // fin de partie jouable : fanfare ou petit son triste, vibration
  if (typeof window.endPlay === "function") { const e0 = window.endPlay; window.endPlay = function (g, r) { const x = e0.apply(this, arguments); try { if (r && r.win === false) { play("lose"); buzz([60]); } else { buzz([40, 50, 40]); } } catch (e) {} return x; }; }

  // ---------- sons des boutons (un petit « tick » très discret) et vibration légère
  let lastTap = 0;
  document.addEventListener("click", e => {
    const t = e.target && e.target.closest && e.target.closest(".btn,button,.hcard,.tcard,.mem,.nvt,.nvd,.nvopt,.lvt,.choice,.tile,[data-a]");
    if (!t || t.disabled) return; const n = Date.now(); if (n - lastTap < 70) return; lastTap = n;
    if (tapsOn() && soundOn()) { try { P.tap(); } catch (x) {} } buzz(8);
  }, true);

  // ---------- animations : seulement ce qui CHANGE entre deux affichages
  const st = document.createElement("style");
  st.textContent = `@media (prefers-reduced-motion:no-preference){
  body.sm-anim .sm-deal{animation:smDeal .38s cubic-bezier(.2,.8,.2,1) both}
  body.sm-anim .sm-roll{animation:smRoll .5s cubic-bezier(.2,.9,.3,1.2) both}
  body.sm-anim .sm-pop{animation:smPop .5s ease both}
  body.sm-anim #root.sm-pg>.card,body.sm-anim #root.sm-pg>section{animation:smPg .42s cubic-bezier(.2,.8,.2,1) both}
  body.sm-anim #root.sm-pg>*:nth-child(2){animation-delay:.04s}body.sm-anim #root.sm-pg>*:nth-child(3){animation-delay:.08s}body.sm-anim #root.sm-pg>*:nth-child(4){animation-delay:.12s}body.sm-anim #root.sm-pg>*:nth-child(5){animation-delay:.16s}
  body.sm-anim .btn,body.sm-anim button.lvt,body.sm-anim .hcard,body.sm-anim .tcard,body.sm-anim .mem{transition:transform .12s ease,box-shadow .2s ease,opacity .2s}
  body.sm-anim .btn:active,body.sm-anim .lvt:active,body.sm-anim .mem:active{transform:scale(.96)}
  @keyframes smDeal{from{opacity:0;transform:translateY(-18px) rotate(-8deg) scale(.8)}to{opacity:1;transform:none}}
  @keyframes smRoll{0%{opacity:0;transform:rotate(-260deg) scale(.3)}60%{opacity:1;transform:rotate(14deg) scale(1.14)}100%{transform:none}}
  @keyframes smPop{0%{transform:scale(1)}40%{transform:scale(1.45);color:var(--a2,#f59e0b)}100%{transform:scale(1)}}
  @keyframes smPg{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}}`;
  document.head.appendChild(st);
  const syncBody = () => { try { document.body.classList.toggle("sm-anim", animOn()); } catch (e) {} };
  syncBody(); window.addEventListener("load", syncBody); window.addEventListener("hashchange", syncBody);

  let prevHands = [], prevDice = "", prevBar = [], pgTimer = 0, raf = 0;
  const scan = () => {
    raf = 0; const root = document.getElementById("root"); if (!root) return; const on = animOn();
    // dés : nouveau tirage ?
    const dice = [...root.querySelectorAll(".nvd, .zd")].filter(x => !x.closest("#smDemo")); const sigD = dice.map(x => x.textContent.trim()).join("|");
    if (sigD && sigD !== prevDice) { if (on) dice.forEach((d, i) => { d.classList.add("sm-roll"); d.style.animationDelay = (i * 60) + "ms"; }); play("dice"); buzz(25); }
    prevDice = sigD;
    // cartes : nouvelles cartes dans une main ?
    const hands = [...root.querySelectorAll(".hand, .hhand")]; let fresh = 0;
    hands.forEach((h, i) => { const cur = [...h.querySelectorAll(".cd")], before = (prevHands[i] || []).slice();
      cur.forEach((cd, k) => { const tx = cd.textContent.trim(), j = before.indexOf(tx); if (j >= 0) before.splice(j, 1); else { fresh++; if (on) { cd.classList.add("sm-deal"); cd.style.animationDelay = (Math.min(k, 6) * 40) + "ms"; } } });
    });
    prevHands = hands.map(h => [...h.querySelectorAll(".cd")].map(x => x.textContent.trim()));
    if (fresh) play("flip");
    // scores : un chiffre change ?
    const bars = [...root.querySelectorAll(".gbar b")]; bars.forEach((b, i) => { if (prevBar[i] !== undefined && prevBar[i] !== b.textContent && /^\d/.test(b.textContent.trim()) && on) b.classList.add("sm-pop"); });
    prevBar = bars.map(b => b.textContent);
  };
  try { const root = document.getElementById("root"); if (root) new MutationObserver(() => { if (!raf) raf = requestAnimationFrame(scan); }).observe(root, { childList: true, subtree: true }); } catch (e) {}
  window.addEventListener("hashchange", () => { const r = document.getElementById("root"); if (!r || !animOn()) return; r.classList.add("sm-pg"); clearTimeout(pgTimer); pgTimer = setTimeout(() => r.classList.remove("sm-pg"), 700); prevHands = []; prevDice = ""; prevBar = []; });

  // ---------- page « Sons et animations »
  const onoff = (k, d) => get(k, d) !== 0;
  PAGES.sons = function () {
    const tap = onoff("ui.tap", 1), an = onoff("ui.anim", 1), snd = soundOn();
    const label = { tap: "Clic", ok: "Valider", undo: "Annuler", star: "Étoile", coin: "Pièce", flip: "Carte", dice: "Dés", pop: "Pop", error: "Erreur", lose: "Perdu", win: "Gagné !", levelup: "Niveau !" };
    return `<a class="back" href="#/apparence">← Apparence</a><section class="card"><h1>🔊 Sons et animations</h1><p><small>Rends l'appli plus vivante, ou plus discrète.</small></p></section>
      <section class="card"><h2>Réglages</h2>
      <button class="sw ${tap ? "on" : ""}" data-a="uitoggle" data-v="ui.tap" role="switch" aria-checked="${tap}"><span>🔘 Petits clics sur les boutons</span><i></i></button>
      <button class="sw ${an ? "on" : ""}" data-a="uitoggle" data-v="ui.anim" role="switch" aria-checked="${an}"><span>✨ Animations (cartes, dés, scores)</span><i></i></button>
      <p><small>${snd ? "Les sons sont activés." : "⚠️ Les sons de l'appli sont coupés : active-les dans Paramètres > Préférences."} Les animations se coupent aussi avec le mode éco ou « réduire les animations » de ton téléphone.</small></p></section>
      <section class="card"><h2>🎧 Écouter</h2><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">${Object.keys(label).map(k => `<button class="btn" style="margin:0;padding:12px 4px" data-a="soundtest" data-v="${k}">${E(label[k])}</button>`).join("")}</div>
      <button class="btn" data-a="animtest">🃏 Voir les animations</button><div id="smDemo" class="hand" style="justify-content:center;min-height:70px;margin-top:10px"></div></section>`;
  };
  ACTIONS.uitoggle = k => { Core.set(k, onoff(k, 1) ? 0 : 1); syncBody(); draw(); };
  ACTIONS.soundtest = k => { const was = soundOn(); if (!was) FX && FX.toast && FX.toast("🔇 Les sons sont coupés dans les préférences"); else play(k); };
  ACTIONS.animtest = () => { const d = document.getElementById("smDemo"); if (!d) return; d.innerHTML = ["A♠", "R♥", "7♦", "10♣"].map(x => `<span class="cd${/[♥♦]/.test(x) ? " rd" : ""}">${x}</span>`).join("") + [1, 4, 6].map(v => `<span class="nvd sm" style="width:42px;height:42px;font-size:22px;border-radius:10px">${v}</span>`).join(""); };
  // liens : page Apparence + Paramètres
  const addCard = (h, a) => { const i = h.lastIndexOf("</section>"); return i > 0 ? h.slice(0, i + 10) + a + h.slice(i + 10) : h + a; };
  const app0 = PAGES.apparence;
  if (typeof app0 === "function") PAGES.apparence = function () { const h = app0.apply(this, arguments); return typeof h === "string" && !h.includes('href="#/sons"') ? addCard(h, `<section class="card"><h2>🔊 Sons et animations</h2><p><small>Petits clics, cartes qui se distribuent, dés qui roulent…</small></p><a class="btn" href="#/sons">Régler les sons et animations</a></section>`) : h; };
  if (window.TABMAP) window.TABMAP.sons = "plus";
})();
