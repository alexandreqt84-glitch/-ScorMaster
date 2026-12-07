// ScoreMaster v2.74.0 — ANIMATION DE LANCEMENT PLUS LÉGÈRE (APK) : plus de gel ni de saccades.
// L'animation est créée par apk-pont.js ; ici on l'allège sans toucher au workflow :
//  - l'appli en dessous est masquée pendant l'intro (rien d'autre à dessiner),
//  - la timeline est ralentie un peu (≈ 13 s, bouton « Passer ») et se ferme toute seule (touche l'écran pour passer),
//  - les décors coûteux (étoiles, symboles, rayons) sont retirés,
//  - elle est sautée si « Fond et effets animés » est coupé, en mode éco, ou si l'appareil est lent.
(function () {
  const html = document.documentElement;
  const ls = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const slow = () => { try { const d = JSON.parse(ls("sm_autoeco") || "null"); return !!(d && d.eco && ls("sm_eco") !== "off"); } catch (e) { return false; } };
  const lite = () => html.classList.contains("eco") || ls("sm_eco") === "on" || slow() || (typeof Core !== "undefined" && !Core.opt("fond"));
  let timer = 0;

  function setup(o) {
    if (o.__lite) return; o.__lite = true;
    html.classList.add("smi-on");
    const skip = lite(), T = skip ? 450 : 13500;
    let allow = false;
    // apk-pont.js ferme l'intro à ~6,2 s : on garde la main pour la laisser durer plus longtemps
    const rm = o.remove.bind(o);
    const st = [...document.head.querySelectorAll("style")].find(x => x.textContent.indexOf("#smIntro") > -1), rms = st ? st.remove.bind(st) : null;
    if (!skip) {
      o.remove = function () { if (allow) rm(); };
      if (st) st.remove = function () { if (allow) rms(); };
      new MutationObserver(() => { if (!allow && o.classList.contains("out")) o.classList.remove("out"); }).observe(o, { attributes: true, attributeFilter: ["class"] });
    }
    const leave = () => { if (allow) return; allow = true; o.classList.add("out"); setTimeout(() => { try { rm(); if (rms) rms(); } catch (e) {} }, 600); };
    requestAnimationFrame(() => requestAnimationFrame(() => {
      try { if (o.getAnimations) o.getAnimations({ subtree: true }).forEach(a => { try { a.playbackRate = skip ? 4 : 0.47; } catch (e) {} }); } catch (e) {}
    }));
    o.addEventListener("click", () => { if (!skip && Date.now() - t0 < 400) return; leave(); });
    const t0 = Date.now();
    clearTimeout(timer);
    timer = setTimeout(leave, T);
    setTimeout(() => { leave(); html.classList.remove("smi-on"); }, 16500);
    if (!skip) { const b = document.createElement("button"); b.id = "smSkip"; b.type = "button"; b.textContent = "Passer ›"; b.setAttribute("aria-label", "Passer l'animation"); o.appendChild(b); }
  }
  function done() { html.classList.remove("smi-on"); clearTimeout(timer); }

  new MutationObserver(ms => {
    ms.forEach(m => {
      m.addedNodes.forEach(n => { if (n.id === "smIntro") setup(n); });
      m.removedNodes.forEach(n => { if (n.id === "smIntro") done(); });
    });
  }).observe(document.body, { childList: true });
  const ex = document.getElementById("smIntro"); if (ex) setup(ex);

  // la mesure de fluidité ne doit pas tourner pendant l'intro (elle la jugeait « lente » à tort)
  if (typeof ACTIONS !== "undefined" && ACTIONS.fltest) { const o = ACTIONS.fltest; ACTIONS.fltest = function () { const a = arguments; if (html.classList.contains("smi-on")) { setTimeout(() => o.apply(null, a), 4500); return; } return o.apply(this, a); }; }
})();
