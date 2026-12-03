// ScoreMaster v2.38.0 : tutoriel au premier lancement (4 étapes) + bouton « Revoir le tutoriel » dans l'Aide. Mémorisé : localStorage sm_tuto.
(function () {
  "use strict";
  const K = "sm_tuto";
  const STEPS = [
    ["🎲", "Bienvenue dans ScoreMaster", "Compte les points de tes jeux de cartes et de société, et garde l'historique de toutes vos parties."],
    ["🎮", "Lancer une partie", "Touche « Jouer », choisis un jeu, ajoute les joueurs et valide. Après chaque manche, entre les scores : les totaux se calculent seuls."],
    ["🏅", "Gloire et classement", "Chaque partie rapporte de la gloire ⭐. Monte de rang, débloque des succès et compare-toi aux autres dans « Classement »."],
    ["🌙", "Plus d'idées", "Dans « Plus » : que jouer ce soir, tournoi, gages, partage en direct, messages, aide. Un compte permet de tout retrouver sur un autre téléphone."]
  ];
  const seen = () => { try { return !!localStorage.getItem(K); } catch (e) { return true; } };
  const done = () => { try { localStorage.setItem(K, "1"); } catch (e) {} };
  const st = document.createElement("style");
  st.textContent = "#tuto{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.72)}" +
    "#tuto .tbox{max-width:360px;width:100%;box-sizing:border-box;padding:22px 18px;border-radius:18px;background:#171a22;color:#fff;text-align:center;box-shadow:0 10px 40px rgba(0,0,0,.5)}" +
    "#tuto .te{font-size:54px;line-height:1.1}#tuto h2{margin:8px 0;font-size:1.25em}#tuto p{margin:6px 0 14px;line-height:1.45;opacity:.92}" +
    "#tuto .td{display:flex;gap:6px;justify-content:center;margin:0 0 14px}#tuto .td i{width:9px;height:9px;border-radius:50%;background:#fff;opacity:.3}#tuto .td i.on{opacity:1}" +
    "#tuto .tb{display:flex;gap:8px}#tuto button{flex:1;min-height:46px;border-radius:12px;border:2px solid #fff;background:transparent;color:#fff;font-size:1em;cursor:pointer}#tuto button.main{background:#fff;color:#111;font-weight:700}";
  document.head.appendChild(st);
  function show(i) {
    let o = document.getElementById("tuto"); if (!o) { o = document.createElement("div"); o.id = "tuto"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); o.setAttribute("aria-label", "Tutoriel"); document.body.appendChild(o); }
    const [e, t, d] = STEPS[i], last = i === STEPS.length - 1;
    o.innerHTML = `<div class="tbox"><div class="te">${e}</div><h2>${t}</h2><p>${d}</p><div class="td">${STEPS.map((_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("")}</div>
      <div class="tb">${last ? "" : `<button data-t="skip">Passer</button>`}<button class="main" data-t="${last ? "end" : "next"}">${last ? "C'est parti !" : "Suivant"}</button></div></div>`;
    o.onclick = ev => { const b = ev.target.closest("button"); if (!b) return; if (b.dataset.t === "next") show(i + 1); else { done(); o.remove(); } };
    const m = o.querySelector("button.main"); if (m) m.focus();
  }
  window.SMTuto = { show: () => show(0) };
  const old = () => { try { return S.hist.length > 0 || !!S.cur; } catch (e) { return false; } };
  window.addEventListener("load", () => { if (old()) done(); });
  window.addEventListener("load", () => { if (!seen() && !/^#\/(live|messages|admin)/.test(location.hash)) setTimeout(() => show(0), 600); });
  if (typeof PAGES === "undefined" || typeof ACTIONS === "undefined") return;
  ACTIONS.tuto = () => show(0);
  const a0 = PAGES.aide;
  if (a0) PAGES.aide = function () {
    const h = a0.apply(this, arguments); if (typeof h !== "string" || location.hash.slice(2).split("/")[1]) return h;
    return h + `<section class="card"><button class="btn" data-a="tuto">🎬 Revoir le tutoriel</button></section>`;
  };
})();
