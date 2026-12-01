// ScoreMaster v2.15.0 : VITRINE DE PROFIL et CADRES D'AVATAR. Chargé après titres.js et saisons.js, avant admin.js.
//  - Vitrine : ton titre équipé + jusqu'à 3 succès épinglés + ton jeu favori. Réglage « vitrine » = noms des succès épinglés.
//    Elle est publique sur le compte cloud (stats.vit) — seulement avec des succès VRAIMENT débloqués — et s'affiche sur la fiche des autres joueurs.
//  - Cadres : l'anneau autour de l'avatar (et la couleur du nom) dépend de la ligue de Gloire : bronze, argent, or, platine, émeraude, diamant, maître, apex, divin, ultime.
(function () {
  "use strict";
  const E = Core.esc, K = Core.norm, MAXP = 3;
  const myNom = () => (Core.me().nom || "").trim();
  const rc = r => { const x = window.Aventure && Aventure.RAR && Aventure.RAR[Math.max(0, Math.min(3, (+r) | 0))]; return x ? x[1] : "#9aa3b2"; };
  const adminOn = () => !!(window.SM_ADM && SM_ADM.on());

  // ---------- cadres d'avatar ----------
  const TIERS = [[90, "bronze"], [150, "argent"], [190, "or"], [290, "platine"], [450, "emeraude"], [670, "diamant"], [1000, "maitre"], [5200, "apex"], [11500, "divin"], [90000, "ultime"]];
  const tier = pg => { let t = ""; TIERS.forEach(([s, n]) => { if (pg >= s) t = n; }); return t; };
  let cache = { sig: "", rows: [] };
  const rows = () => {
    const h = Core.hist || [], sig = h.length + "|" + h.reduce((a, p) => a + (p.fini ? 1 : 0) + (p.manches ? p.manches.length : 0), 0);
    if (cache.sig !== sig) cache = { sig, rows: Core.stats(h) };
    return cache.rows;
  };
  function pgOf(nom) {
    if (!nom) return 0;
    if (Core.__adm && adminOn() && K(nom) === K(myNom())) {   // habillage admin (affichage seulement) : cadre choisi, sinon le maximum
      const o = SM_ADM.val ? SM_ADM.val("frl") : null; if (o === "none") return 0;
      const t = TIERS.find(x => x[1] === o); if (t) return t[0];
      if (SM_ADM.opt("gloire")) return 1e9;
    }
    const r = rows().find(x => K(x.nom) === K(nom)); if (r) return r.pg;
    const c = typeof cloudOf === "function" ? cloudOf(nom) : null;
    return c && c.stats ? ((c.stats.cartes || {}).pg || 0) + ((c.stats.autres || {}).pg || 0) : 0;
  }
  // cadre de NIVEAU (Niv. d'Aventure) : 2e anneau, à l'extérieur de celui de la ligue (outline) ; 10 paliers
  const LT = [[5, 1], [10, 2], [20, 3], [30, 4], [45, 5], [60, 6], [80, 7], [100, 8], [125, 9], [150, 10]];
  const ltier = n => { let t = 0; LT.forEach(([s, k]) => { if (n >= s) t = k; }); return t; };
  function lvOf(nom) {
    if (!nom) return 0;
    try {
      if (Core.__adm && adminOn() && K(nom) === K(myNom()) && SM_ADM.val) { const o = SM_ADM.val("frn"); if (o === "0") return 0; if (+o >= 1 && +o <= LT.length) return LT[(+o) - 1][0]; }   // admin : cadre de niveau choisi
      if (K(nom) === K(myNom()) && window.Aventure) { const p = Aventure.profile(Core.hist || [], nom); return p ? p.level.n : 0; }
      const c = typeof cloudOf === "function" ? cloudOf(nom) : null; return c && c.stats ? Math.max(0, Math.min(150, (+c.stats.lvl) | 0)) : 0;
    } catch (e) { return 0; }
  }
  window.AvFrame = { TIERS, LT, tier, pgOf, ltier, lvOf, cls: nom => { const t = tier(pgOf(nom)), l = ltier(lvOf(nom)); return (t ? "fr-" + t : "") + (l ? " lv-" + l : ""); } };

  // ---------- vitrine ----------
  const badges = view => (window.Titres ? Titres.calc(view) : []).filter(t => t.src === "s");
  const pinned = view => { const all = badges(view); return (Core.get("vitrine", []) || []).map(n => all.find(t => t.n === n)).filter(t => t && t.ok); };
  function fav() {
    const st = rows().find(r => K(r.nom) === K(myNom())); if (!st) return null;
    const e = Object.entries(st.jeux || {}).sort((a, b) => b[1] - a[1])[0]; return e ? { jeu: e[0], n: e[1] } : null;
  }
  // ce que les AUTRES voient : seulement du vrai
  const pub = () => { const p = pinned(false).map(t => ({ e: t.e, n: t.n, r: t.r })), f = fav(); return p.length || f ? { pins: p, fav: f } : null; };
  window.Vitrine = { pub, pinned };
  const ttl = t => `<span class="ttl" style="--rc:${rc(t.r)}">${E(String(t.e || "").slice(0, 8))} ${E(String(t.n || "").slice(0, 30))}</span>`;
  function card(nom, t, pins, f, mine) {
    return `<section class="card vit"><h2>🖼️ ${mine ? "Ma vitrine" : "Vitrine de " + E(nom)}</h2>${t ? `<p>${ttl(t)}</p>` : ""}
      <div class="vpins">${pins.slice(0, MAXP).map(p => `<div class="vpin" style="--rc:${rc(p.r)}"><span>${E(String(p.e || "").slice(0, 8))}</span><b>${E(String(p.n || "").slice(0, 30))}</b></div>`).join("") || "<small>Aucun succès épinglé</small>"}</div>
      ${f && f.jeu ? `<p><small>❤️ Jeu favori : <b>${E(String(f.jeu).slice(0, 40))}</b> · ${(+f.n) | 0} parties</small></p>` : ""}
      ${mine ? `<a class="btn" href="#/vitrine">✏️ Modifier ma vitrine</a>` : ""}</section>`;
  }
  const after1 = (h, c) => { const i = h.indexOf("</section>"); return i < 0 ? h + c : h.slice(0, i + 10) + c + h.slice(i + 10); };

  const prof0 = PAGES.profil;
  if (prof0) PAGES.profil = function () {
    const h = prof0.apply(this, arguments);
    try { if (location.hash.split("/")[2] || !myNom()) return h; return after1(h, card(myNom(), window.Titres ? Titres.equipped() : null, pinned(!!Core.__adm), fav(), true)); } catch (e) { return h; }
  };
  const joueur0 = PAGES.joueur;
  if (joueur0) PAGES.joueur = function () {
    const h = joueur0.apply(this, arguments); if (!h) return h;
    try {
      const key = decodeURIComponent(location.hash.slice(2).split("/")[1] || ""), raw = key.replace(/^[un]:/, "");
      const c = key.startsWith("u:") ? (Cloud.board || []).find(p => p.user_id === raw) : (typeof cloudOf === "function" ? cloudOf(raw) : null), s = c && c.stats;
      if (!s || (!s.vit && !s.titre)) return h;
      const v = s.vit || {};
      return after1(h, card((s.nom || c.pseudo || "").toString().slice(0, 30), s.titre && s.titre.n ? s.titre : null, Array.isArray(v.pins) ? v.pins.filter(p => p && p.n) : [], v.fav, false));
    } catch (e) { return h; }
  };

  PAGES.vitrine = function () {
    const back = `<a class="back" href="#/profil">← Mon profil</a>`;
    if (!myNom()) return `${back}<section class="card empty"><h1>🖼️ Vitrine</h1><p>Ajoute ton nom dans ton profil pour avoir une vitrine.</p></section>`;
    const view = pinned(true), names = new Set(view.map(t => t.n)), got = badges(true).filter(t => t.ok).sort((a, b) => (names.has(b.n) - names.has(a.n)) || (b.r - a.r) || a.n.localeCompare(b.n, "fr"));
    return `${back}${card(myNom(), window.Titres ? Titres.equipped() : null, view, fav(), true).replace(/<a class="btn"[^>]*>.*?<\/a>/, "")}
      <section class="card"><h2>📌 Succès épinglés <small>(${view.length}/${MAXP})</small></h2><p class="hint">Touche un succès pour l'épingler ou le retirer. Ton titre se change dans <a href="#/titres">Titres</a>.</p>
      ${got.map(t => `<div class="ttlrow ${names.has(t.n) ? "eq" : ""}" style="--rc:${rc(t.r)}"><span class="ttle">${E(t.e)}</span><span class="ttlt"><b>${E(t.n)}</b>${t.fake ? " 🛠" : ""}<small>${E(t.d)}</small></span><button class="btn ${names.has(t.n) ? "" : "main"} ttlb" data-a="vitpin" data-v="${E(t.n)}">${names.has(t.n) ? "Retirer" : "Épingler"}</button></div>`).join("") || "<p class='empty'><small>Débloque des succès pour les épingler.</small></p>"}</section>`;
  };
  window.TABMAP = window.TABMAP || {}; window.TABMAP.vitrine = "plus";
  if (typeof NEED !== "undefined") NEED.includes("vitrine") || NEED.push("vitrine");

  ACTIONS.vitpin = name => {
    const a = (Core.get("vitrine", []) || []).slice(), i = a.indexOf(name);
    if (i >= 0) a.splice(i, 1);
    else { if (a.length >= MAXP) return FX.toast("3 succès maximum : retire-en un d'abord"); const t = badges(true).find(x => x.n === name); if (!t || !t.ok) return; a.push(name); }
    Core.set("vitrine", a); try { if (window.Cloud && Cloud.active()) Cloud.pushProfile(true); } catch (e) { } draw();
  };
})();
