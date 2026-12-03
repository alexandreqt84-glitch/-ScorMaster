// ScoreMaster v2.36.0 : accessibilité (taille du texte, contraste renforcé, animations réduites). Page #/acces. Réglages gardés sur l'appareil (sm_acces).
(function () {
  "use strict";
  const K = "sm_acces", DEF = { t: 0, c: 0, a: 0 }, SZ = [["Normal", 1], ["Grand", 1.15], ["Très grand", 1.3]];
  const get = () => { try { return { ...DEF, ...JSON.parse(localStorage.getItem(K) || "{}") }; } catch (e) { return { ...DEF }; } };
  const st = document.createElement("style");
  st.textContent = "html.a-hc{filter:contrast(1.18)}html.a-hc .card,html.a-hc button,html.a-hc input,html.a-hc select,html.a-hc textarea{border:2px solid currentColor!important}html.a-hc small{opacity:1!important}" +
    "html.a-rm *,html.a-rm *::before,html.a-rm *::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}" +
    ".acopt{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}.acopt button{flex:1;min-width:90px}.acopt button.on{outline:3px solid currentColor}";
  document.head.appendChild(st);
  function apply() {
    const s = get(), r = document.documentElement; r.classList.toggle("a-hc", !!s.c); r.classList.toggle("a-rm", !!s.a);
    const m = document.getElementById("root"); if (m) m.style.zoom = SZ[s.t] ? (SZ[s.t][1] === 1 ? "" : SZ[s.t][1]) : "";
  }
  apply(); document.addEventListener("DOMContentLoaded", apply); window.addEventListener("hashchange", () => setTimeout(apply, 50));
  if (typeof PAGES === "undefined" || typeof ACTIONS === "undefined") return;
  // lien direct (ex. #/live/<code>, #/messages) : les pages ajoutées par extras*.js n'existent pas au premier dessin, on redessine une fois tout chargé
  window.addEventListener("load", () => { if (/^#\/[a-z]/i.test(location.hash) && typeof draw === "function") draw(); });
  ACTIONS.accset = v => { const [k, x] = String(v).split("|"), s = get(); s[k] = Number(x); try { localStorage.setItem(K, JSON.stringify(s)); } catch (e) {} apply(); draw(); };
  ACTIONS.accreset = () => { try { localStorage.removeItem(K); } catch (e) {} apply(); draw(); };
  PAGES.acces = function () {
    const s = get(), b = (k, x, t, on) => `<button class="btn ${on ? "on main" : ""}" data-a="accset" data-v="${k}|${x}" aria-pressed="${!!on}">${t}</button>`;
    return `<a class="back" href="#/hub/appli">← Application</a><section class="card"><h1>♿ Accessibilité</h1><p><small>Ces réglages sont gardés sur cet appareil.</small></p>
      <h2>🔠 Taille du texte</h2><div class="acopt">${SZ.map((z, i) => b("t", i, z[0], s.t === i)).join("")}</div>
      <h2>🌓 Contraste</h2><div class="acopt">${b("c", 0, "Normal", !s.c)}${b("c", 1, "Renforcé", !!s.c)}</div>
      <h2>🎞️ Animations</h2><div class="acopt">${b("a", 0, "Normales", !s.a)}${b("a", 1, "Réduites", !!s.a)}</div>
      <button class="btn" data-a="accreset">↩️ Tout remettre par défaut</button></section>`;
  };
})();
