// ScoreMaster v2.39.0 : bilan de fin de saison. Au premier lancement d'un nouveau mois, une fenêtre résume le mois écoulé (rang, gloire, parties).
// Même règle que les titres de saisons.js : au moins 2 joueurs et 5 parties terminées ce mois-là. Vu une seule fois par mois (localStorage sm_saison_vu).
(function () {
  "use strict";
  const K = "sm_saison_vu", norm = s => (Core.norm ? Core.norm(s) : String(s).toLowerCase());
  const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const ym = d => { const x = new Date(d); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0"); };
  const hist = () => { try { return Core.hist || S.hist || []; } catch (e) { return []; } };
  function recap(now) {
    const nom = ((Core.me() || {}).nom || "").trim(); if (!nom) return null;
    const d = new Date(now || Date.now()); d.setDate(1); d.setMonth(d.getMonth() - 1); const key = ym(d);
    const games = hist().filter(p => p.fini && ym(p.date) === key);
    const rows = Core.stats(games).filter(r => r.jouees > 0).sort((a, b) => b.pg - a.pg || b.victoires - a.victoires || a.nom.localeCompare(b.nom, "fr"));
    if (rows.length < 2 || games.length < 5) return null;
    const pos = rows.findIndex(r => norm(r.nom) === norm(nom)); if (pos < 0) return null;
    const r = rows[pos];
    return { key, mois: MOIS[d.getMonth()] + " " + d.getFullYear(), pos, n: rows.length, pg: r.pg, jouees: r.jouees, vic: r.victoires, top: rows[0].nom };
  }
  function show(x) {
    const med = ["🥇", "🥈", "🥉"][x.pos] || "🏁", ord = x.pos === 0 ? "1er" : (x.pos + 1) + "e";
    const o = document.createElement("div"); o.id = "tuto"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true");
    const E = Core.esc;
    o.innerHTML = `<div class="tbox"><div class="te">${med}</div><h2>Saison de ${E(x.mois)} terminée</h2>
      <p>Tu termines <b>${ord}</b> sur ${x.n} joueurs.<br>⭐ ${x.pg} de gloire · ${x.jouees} partie${x.jouees > 1 ? "s" : ""} · ${x.vic} victoire${x.vic > 1 ? "s" : ""}.${x.pos < 3 ? "<br>Un titre permanent est ajouté à ton profil !" : x.pos > 0 ? "<br>Champion du mois : " + E(x.top) + ". À toi de jouer !" : ""}</p>
      <div class="tb"><a class="btn" href="#/saisons" data-t="end" style="flex:1;display:flex;align-items:center;justify-content:center;border:2px solid #fff;border-radius:12px;color:#fff;text-decoration:none">Voir la saison</a><button class="main" data-t="end">Super !</button></div></div>`;
    o.onclick = ev => { if (ev.target.closest("[data-t=end]")) o.remove(); };
    document.body.appendChild(o);
  }
  function check() {
    try {
      if (document.getElementById("tuto") || /^#\/(live|messages|admin)/.test(location.hash)) return;
      const x = recap(); if (!x || localStorage.getItem(K) === x.key) return;
      localStorage.setItem(K, x.key); show(x);
    } catch (e) {}
  }
  window.SMSaison = { recap, check };
  window.addEventListener("load", () => setTimeout(check, 2000));
})();
