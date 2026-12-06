// ScoreMaster v2.73.0 — SONS enrichis + ANIMATIONS d'interface (respecte « Sons des jeux » et « Fond et effets animés »)
(function () {
  const calm = () => (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) || !Core.opt("fond");
  // ---------- sons ----------
  // [fréquence ou [fréquences], durée ms, forme, volume]
  const T = {
    tap:   [[1500, 22, "triangle", .035]],
    ok:    [[988, 70, "square", .05], [1319, 170, "square", .05]],
    undo:  [[520, 80, "triangle", .08], [390, 130, "triangle", .08]],
    star:  [[880, 70, "sine", .1], [1175, 90, "sine", .1], [1568, 160, "sine", .08]],
    lead:  [[523, 80, "triangle", .1], [784, 80, "triangle", .1], [1047, 230, "triangle", .1]],
    roll:  [[110, 60, "sawtooth", .05], [110, 60, "sawtooth", .06], [110, 60, "sawtooth", .07], [110, 60, "sawtooth", .08], [110, 60, "sawtooth", .09], [110, 60, "sawtooth", .1], [165, 260, "sawtooth", .12]],
    win:   [[523, 100, "triangle", .11], [659, 100, "triangle", .11], [784, 100, "triangle", .11], [[1047, 523, 659], 420, "triangle", .1]],
    badge: [[784, 90, "sine", .1], [988, 90, "sine", .1], [1319, 90, "sine", .1], [[1568, 784], 420, "sine", .1]],
    coin:  [[1319, 60, "square", .045], [1760, 200, "square", .045]]
  };
  let ac = null, lastTap = 0;
  const ctx = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); return ac; } catch (e) { return null; } };
  function play(seq) {
    const a = ctx(); if (!a) return; let t = a.currentTime + .01;
    seq.forEach(([f, ms, type, vol]) => {
      (Array.isArray(f) ? f : [f]).forEach(fr => {
        const o = a.createOscillator(), g = a.createGain(); o.type = type || "sine"; o.frequency.value = fr;
        g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol || .1, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + ms / 1000);
        o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + ms / 1000 + .03);
      });
      t += ms / 1000 * .82;
    });
  }
  const orig = FX.sfx;
  FX.sfx = function (k) {
    if (!Core.opt("sound")) return;
    if (k === "win" && document.getElementById("achov")) k = "badge";
    if (T[k]) play(T[k]); else orig(k);
  };
  // petit « tic » au toucher
  document.addEventListener("pointerdown", e => {
    if (!Core.opt("sound") || !e.target.closest) return;
    if (!e.target.closest(".btn,.choice,.tabs a,.chips button,.sw,.mini2,.modes button")) return;
    const n = Date.now(); if (n - lastTap < 70) return; lastTap = n; play(T.tap);
  }, { passive: true });

  // ---------- animations ----------
  const root = document.getElementById("root");
  const leaders = {}, totals = {};
  function onRender() {
    if (!root) return;
    // cascade d'arrivée des cartes
    if (root.classList.contains("enter") && !calm()) [...root.children].slice(0, 9).forEach((el, i) => el.style.setProperty("--i", i));
    const live = document.getElementById("live"); if (!live) return;
    const pid = (typeof S !== "undefined" && S.cur && S.cur.id) || "x";
    // +N qui s'envole au-dessus de chaque joueur
    live.querySelectorAll(".lt").forEach(el => {
      const key = pid + ":" + el.dataset.i, end = Number(el.dataset.t), prev = totals[key]; totals[key] = end;
      if (prev === undefined || prev === end || calm()) return;
      const d = Math.round((end - prev) * 100) / 100, f = document.createElement("i"); f.className = "flt " + (d > 0 ? "up" : "dn"); f.textContent = (d > 0 ? "+" : "") + d;
      el.appendChild(f); setTimeout(() => f.remove(), 1300);
    });
    // changement de leader : couronne + son
    const first = live.querySelector(".lt.first .ln"), name = first ? first.textContent : "";
    if (leaders[pid] !== undefined && name && leaders[pid] && leaders[pid] !== name) { try { FX.toast("👑 " + name + " prend la tête !"); } catch (e) {} FX.sfx("lead"); const el = live.querySelector(".lt.first"); if (el) { el.classList.add("crowned"); setTimeout(() => el.classList.remove("crowned"), 1400); } }
    if (name) leaders[pid] = name;
  }
  if (root) new MutationObserver(() => { clearTimeout(onRender.t); onRender.t = setTimeout(onRender, 40); }).observe(root, { childList: true });

  // roulement de tambour avant la victoire
  window.addEventListener("hashchange", () => { if (location.hash === "#/fin") { setTimeout(() => FX.sfx("roll"), 120); } });
  // rebond de l'icône de l'onglet touché
  document.addEventListener("click", e => { const a = e.target.closest && e.target.closest(".tabs a"); if (!a || calm()) return; const sp = a.querySelector("span"); if (sp) { sp.classList.remove("tbn"); void sp.offsetWidth; sp.classList.add("tbn"); } });
  // interrupteur : petit « clic » animé
  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest(".sw"); if (!b || calm()) return; b.classList.remove("swp"); void b.offsetWidth; b.classList.add("swp"); FX.sfx("star"); });
})();
