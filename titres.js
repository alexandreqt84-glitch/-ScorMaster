// ScoreMaster v2.13.0 : TITRES ÉQUIPABLES. Chargé après site.js, avant admin.js.
// Un titre se gagne : chaque rang de Gloire, chaque grade de l'Aventure et chaque succès donne le sien. On en équipe UN, qui s'affiche à côté de ton nom
// (classement, profil, fiche des joueurs). Le titre équipé est public sur le compte cloud (stats.titre) — mais seulement s'il est VRAIMENT gagné.
// Réglage « titre » = identifiant du titre équipé (g:rang, a:grade, s:succès), synchronisé avec tes réglages.
(function () {
  "use strict";
  const E = Core.esc, K = Core.norm, SEEN = "sm_ttl_seen";
  const ST = { src: "all", only: false, lim: 30 };
  const SRC = { g: ["⭐", "Gloire"], a: ["🧬", "Aventure"], s: ["🏆", "Succès"], x: ["✨", "Spécial"] };
  const RARF = [["Commun", "#9aa3b2"], ["Rare", "#38bdf8"], ["Épique", "#a855f7"], ["Légendaire", "#f59e0b"]];
  const RC = r => (window.Aventure && Aventure.RAR && Aventure.RAR[r]) || RARF[r] || RARF[0];
  const rarOf = (i, n) => Math.min(3, Math.floor(4 * i / n));
  const myNom = () => (Core.me().nom || "").trim();
  const adminOn = () => !!(window.SM_ADM && SM_ADM.on() && SM_ADM.opt("titres"));

  // Calcule TOUJOURS le vrai (même pendant l'habillage admin). view=true : on ajoute les titres « offerts » du mode admin (affichage seulement).
  function calc(view, h) {
    const nom = myNom(); if (!nom) return [];
    const was = Core.__adm; Core.__adm = false; const list = [];
    try {
      const hist = h || Core.hist || [], all = Core.stats(hist), r = all.findIndex(x => K(x.nom) === K(nom)), st = all[r];
      const bs = st ? Core.badges(st, r, Core.extras(hist, nom)) : [], pg = st ? st.pg : 0;
      const lvl = window.Aventure ? Aventure.profile(hist, nom).level.n : 1;
      Core.LEVELS.forEach((l, i, a) => list.push({ id: "g:" + l[1], src: "g", e: l[2], n: l[1], d: l[0] ? "Atteindre " + l[0] + " points de Gloire" : "Le point de départ de tout joueur", ok: pg >= l[0], pr: [Math.min(pg, l[0]), l[0]], r: rarOf(i, a.length) }));
      (window.AV_GRADES || []).forEach((g, i, a) => list.push({ id: "a:" + g[1], src: "a", e: g[2], n: g[1], d: "Atteindre le niveau " + g[0] + " de l'Aventure", ok: lvl >= g[0], pr: [Math.min(lvl, g[0]), g[0]], r: rarOf(i, a.length) }));
      bs.forEach(b => list.push({ id: "s:" + b[1], src: "s", e: b[0], n: b[1], d: b[2], ok: !!b[3], pr: b[4], r: b[6] || 0 }));
      special(st, Core.extras(hist, nom), hist, nom).forEach(t => list.push(t));
    } finally { Core.__adm = was; }
    if (view && adminOn()) list.forEach(t => { if (!t.ok) { t.ok = true; t.fake = true; } });
    return list;
  }
  // Titres « Spécial » : jalons de longue haleine + maîtrise de chaque jeu (« Maître · Uno » dès 10 victoires)
  function special(st, x, hist, nom) {
    const out = [], j = st ? st.jouees : 0, v = st ? st.victoires : 0, nj = st ? Object.keys(st.jeux).length : 0, ser = st ? st.meilleureSerie : 0, tx = j ? Math.round(100 * v / j) : 0, n = k => x[k] || 0;
    const P = (id, e, nom, d, cur, goal, r) => out.push({ id: "x:" + id, src: "x", e, n: nom, d, ok: cur >= goal, pr: [Math.min(cur, goal), goal], r });
    P("p500", "🪑", "Pilier de Table", "Jouer 500 parties", j, 500, 2); P("p1000", "🏛️", "Millénaire", "Jouer 1000 parties", j, 1000, 3); P("p2000", "🌋", "Increvable", "Jouer 2000 parties", j, 2000, 3);
    P("v100", "⚔️", "Centurion", "Gagner 100 parties", v, 100, 2); P("v250", "🪖", "Légion à lui seul", "Gagner 250 parties", v, 250, 3); P("v500", "🎖️", "Général d'Armée", "Gagner 500 parties", v, 500, 3);
    P("t50", "📈", "Au-dessus de la mêlée", "50 % de victoires sur au moins 20 parties", j >= 20 ? tx : 0, 50, 1); P("t60", "🦅", "Faucon", "60 % de victoires sur au moins 30 parties", j >= 30 ? tx : 0, 60, 2);
    P("t70", "🦈", "Prédateur", "70 % de victoires sur au moins 30 parties", j >= 30 ? tx : 0, 70, 3); P("t80", "🐺", "Loup Alpha", "80 % de victoires sur au moins 50 parties", j >= 50 ? tx : 0, 80, 3);
    P("s10", "🚜", "Rouleau Compresseur", "10 victoires d'affilée", ser, 10, 2); P("s15", "🧊", "Intouchable", "15 victoires d'affilée", ser, 15, 3); P("s20", "🌪️", "Éternel Vainqueur", "20 victoires d'affilée", ser, 20, 3);
    P("j30", "🧳", "Collectionneur", "Jouer à 30 jeux différents", nj, 30, 2); P("j50", "📚", "Encyclopédie Vivante", "Jouer à 50 jeux différents", nj, 50, 3); P("j100", "🏛️", "Bibliothécaire des Jeux", "Jouer à 100 jeux différents", nj, 100, 3);
    P("f30", "🎯", "Spécialiste", "Jouer 30 parties au même jeu", n("jeuMax"), 30, 2); P("f100", "🌀", "Obsédé", "Jouer 100 parties au même jeu", n("jeuMax"), 100, 3);
    P("a10", "🤝", "Rassembleur", "Affronter 10 joueurs différents", n("adv"), 10, 1); P("a25", "🎉", "Figure de la Soirée", "Affronter 25 joueurs différents", n("adv"), 25, 2); P("a50", "🏘️", "Pilier de la Communauté", "Affronter 50 joueurs différents", n("adv"), 50, 3);
    P("d14", "🔥", "Quinzaine de Feu", "Jouer 14 jours d'affilée", n("jours"), 14, 2); P("d30", "📆", "Inlassable", "Jouer 30 jours d'affilée", n("jours"), 30, 3);
    P("n10", "🦉", "Chouette", "Jouer 10 parties entre minuit et 5 h", n("nuit"), 10, 1); P("m10", "🐓", "Coq du Matin", "Jouer 10 parties entre 5 h et 8 h", n("matin"), 10, 1); P("w25", "🏖️", "Pilier du Week-end", "Jouer 25 parties le week-end", n("weekend"), 25, 1);
    P("po25", "🏅", "Collectionneur de Médailles", "Finir 25 fois dans les 3 premiers (parties à 3+)", n("podiums"), 25, 2); P("gr5", "🏰", "Conquérant de Tablées", "Gagner 5 parties à 5 joueurs ou plus", n("grande"), 5, 2);
    P("ec5", "💥", "Écraseur", "Gagner 5 parties avec une grande marge", n("ecrasant"), 5, 2); P("se5", "😅", "Chasseur de Frissons", "Gagner 5 parties d'un cheveu", n("serre"), 5, 2);
    if (window.Rivals) { const rv = Rivals.stats(hist, nom);   // rivalités (saisons.js)
      P("bou10", "🪓", "Bourreau", "Battre 10 fois le même adversaire", rv.maxW, 10, 2); P("riv20", "🤺", "Rival Juré", "Jouer 20 parties contre le même adversaire", rv.maxG, 20, 2);
      P("rev5", "🔁", "Revanchard", "Gagner 5 revanches (victoire juste après une défaite contre le même adversaire)", rv.rev, 5, 2); }
    if (window.Seasons) Seasons.titles(hist, nom).forEach(t => out.push(t));   // titres de saison : « Champion · déc. 2026 »…
    if (st) {   // maîtrise de chaque jeu : seulement ceux que tu as vraiment gagnés (la liste grandit avec toi)
      const top = (o, min) => Object.keys(o || {}).filter(k => o[k] >= min).sort((a, b) => o[b] - o[a]).slice(0, 15);
      top(st.vic, 25).forEach(k => out.push({ id: "x:leg:" + k, src: "x", e: "🏆", n: ("Légende · " + k).slice(0, 30), d: "Gagner 25 parties de " + k, ok: true, pr: [25, 25], r: 3 }));
      top(st.vic, 10).filter(k => st.vic[k] < 25).forEach(k => out.push({ id: "x:mai:" + k, src: "x", e: "🎯", n: ("Maître · " + k).slice(0, 30), d: "Gagner 10 parties de " + k, ok: true, pr: [10, 10], r: 2 }));
      top(st.jeux, 20).forEach(k => out.push({ id: "x:fan:" + k, src: "x", e: "🔖", n: ("Fan · " + k).slice(0, 30), d: "Jouer 20 parties de " + k, ok: true, pr: [20, 20], r: 1 }));
    }
    return out;
  }
  const eqId = () => Core.get("titre", null);
  // le titre équipé tel que JE le vois (en mode admin, un titre offert peut être équipé : visible seulement sur cet appareil)
  const equipped = () => { const id = eqId(); if (!id) return null; const t = calc(!!Core.__adm).find(x => x.id === id); return t && t.ok ? t : null; };
  // le titre équipé tel que les AUTRES le voient : seulement s'il est vraiment gagné
  const pub = () => { const id = eqId(); if (!id) return null; const t = calc(false).find(x => x.id === id); return t && t.ok ? { e: t.e, n: t.n, r: t.r } : null; };
  const pill = t => { const r = Math.max(0, Math.min(3, (+t.r) | 0)); return `<span class="ttl r${r}" style="--rc:${RC(r)[1]}">${E(String(t.e || "").slice(0, 8))} ${E(String(t.n || "").slice(0, 30))}</span>`; };

  // ---------- affichage à côté des noms (classement, profil, joueurs) ----------
  function tag(nom) {
    try {
      let t = null;
      if (nom && K(nom) === K(myNom())) t = equipped();
      else { const c = typeof cloudOf === "function" ? cloudOf(nom) : null, x = c && c.stats && c.stats.titre; if (x && typeof x === "object" && x.n) t = x; }
      return t ? " · " + pill(t) : "";
    } catch (e) { return ""; }
  }
  if (window.Aventure) { const t0 = Aventure.tag; Aventure.tag = nom => t0(nom) + tag(nom); }
  window.Titres = { calc, equipped, pub, tag };

  // ---------- carte « Mon titre » sur le profil ----------
  const prof0 = PAGES.profil;
  if (prof0) PAGES.profil = function () {
    const h = prof0.apply(this, arguments);
    try {
      if (location.hash.split("/")[2] || !myNom()) return h;
      const l = calc(true), q = equipped(), n = l.filter(t => t.ok).length, i = h.indexOf("</section>");
      const card = `<section class="card"><h2>🎖️ Mon titre</h2><p>${q ? pill(q) : "<small>Aucun titre équipé</small>"}</p><a class="btn" href="#/titres">🎖️ Choisir mon titre <small>(${n}/${l.length})</small></a></section>`;
      return i < 0 ? h : h.slice(0, i + 10) + card + h.slice(i + 10);
    } catch (e) { return h; }
  };

  // ---------- page #/titres ----------
  const seenGet = () => { try { const s = localStorage.getItem(SEEN); return s ? new Set(JSON.parse(s)) : null; } catch (e) { return null; } };
  const seenSet = ids => { try { localStorage.setItem(SEEN, JSON.stringify(ids)); } catch (e) { } };
  PAGES.titres = function () {
    const back = `<a class="back" href="#/plus">← Plus</a>`;
    if (!myNom()) return `${back}<section class="card empty"><h1>🎖️ Titres</h1><p>Crée ton profil (ton nom) puis joue pour gagner des titres.</p><a class="btn main" href="#/profil">Mon profil</a></section>`;
    const l = calc(true), id = eqId(), q = equipped(), got = l.filter(t => t.ok).length, seen = seenGet();
    const realIds = l.filter(t => t.ok && !t.fake).map(t => t.id);
    setTimeout(() => seenSet(realIds), 800);   // les « NEW » ne s'affichent qu'une fois
    let v = l.filter(t => (ST.src === "all" || t.src === ST.src) && (!ST.only || t.ok));
    v.sort((a, b) => (b.ok - a.ok) || (b.r - a.r) || a.n.localeCompare(b.n, "fr"));
    const shown = v.slice(0, ST.lim), fb = (k, t) => `<button class="${ST.src === k ? "on" : ""}" data-a="ttlsrc" data-v="${k}">${t}</button>`;
    const row = t => {
      const c = RC(t.r), isEq = t.ok && t.id === id, nw = t.ok && !t.fake && seen && !seen.has(t.id);
      return `<div class="ttlrow r${t.r} ${t.ok ? "" : "off"} ${isEq ? "eq" : ""}" style="--rc:${c[1]}"><span class="ttle">${E(t.e)}</span>
        <span class="ttlt"><b>${E(t.n)}</b>${nw ? ' <em>NEW</em>' : ""}${t.fake ? " 🛠" : ""}<small>${E(t.d)}</small><small class="rtag" style="--rc:${c[1]}">${c[0]} · ${SRC[t.src][0]} ${SRC[t.src][1]}${!t.ok && t.pr && t.pr[1] > 1 ? " · " + Math.round(t.pr[0]) + "/" + t.pr[1] : ""}</small></span>
        ${isEq ? '<span class="ttleqw"><b class="ttleq">✔ Équipé</b><button class="btn ttlb ttlrm" data-a="ttlunequip">✖ Retirer</button></span>' : t.ok ? `<button class="btn main ttlb" data-a="ttlequip" data-v="${E(t.id)}">Équiper</button>` : '<span class="ttllock">🔒</span>'}</div>`;
    };
    return `${back}<section class="card"><h1>🎖️ Titres</h1><p><b>${got}</b> sur ${l.length} débloqués</p><div class="bar big"><i style="width:${Math.round(100 * got / l.length)}%"></i></div>
      <p>${q ? "Équipé : " + pill(q) : "<small>Aucun titre équipé. Choisis-en un : il s'affichera à côté de ton nom.</small>"}</p>${q ? `<button class="btn" data-a="ttlunequip">Retirer mon titre</button>` : ""}</section>
      <div class="ttlf">${fb("all", "Tous")}${fb("g", "⭐ Gloire")}${fb("a", "🧬 Aventure")}${fb("s", "🏆 Succès")}${fb("x", "✨ Spécial")}<button class="${ST.only ? "on" : ""}" data-a="ttlonly">✔ Gagnés</button></div>
      ${shown.map(row).join("") || '<p class="empty"><small>Aucun titre ici pour l\'instant.</small></p>'}
      ${v.length > shown.length ? `<button class="btn" data-a="ttlmore">Voir plus (${v.length - shown.length})</button>` : ""}`;
  };
  window.TABMAP = window.TABMAP || {}; window.TABMAP.titres = "plus";
  if (typeof NEED !== "undefined") NEED.push("titres");

  // ---------- alerte « Nouveau titre ! » sur l'écran de fin de partie ----------
  const annGet = () => { try { return new Set(JSON.parse(localStorage.getItem("sm_ttl_ann") || "[]")); } catch (e) { return new Set(); } };
  const fin0 = PAGES.fin;
  if (fin0) PAGES.fin = function () {
    const h = fin0.apply(this, arguments);
    try {
      const p = S.last, nom = myNom(); if (!p || !p.id || !nom || !(p.joueurs || []).some(n => K(n) === K(nom))) return h;
      const all = Core.hist || [], before = new Set(calc(false, all.filter(x => x.id !== p.id)).filter(t => t.ok).map(t => t.id)), ann = annGet();
      const nw = calc(false, all).filter(t => t.ok && !before.has(t.id) && !ann.has(t.id)).sort((a, b) => b.r - a.r); if (!nw.length) return h;
      setTimeout(() => { try { const a = annGet(); nw.forEach(t => a.add(t.id)); localStorage.setItem("sm_ttl_ann", JSON.stringify([...a].slice(-400))); } catch (e) { } }, 700);
      const card = `<section class="card newttl"><h2>🎖️ ${nw.length > 1 ? "Nouveaux titres" : "Nouveau titre"} !</h2>${nw.slice(0, 4).map(t => `<div class="ttlrow" style="--rc:${RC(t.r)[1]}"><span class="ttle">${E(t.e)}</span><span class="ttlt"><b>${E(t.n)}</b><small>${E(t.d)}</small></span><button class="btn main ttlb" data-a="ttlequip" data-v="${E(t.id)}">Équiper</button></div>`).join("")}${nw.length > 4 ? `<small>+ ${nw.length - 4} autre${nw.length > 5 ? "s" : ""} dans Titres</small>` : ""}<a class="btn" href="#/titres">🎖️ Voir mes titres</a></section>`;
      const i = h.indexOf("</section>"); return i < 0 ? h + card : h.slice(0, i + 10) + card + h.slice(i + 10);
    } catch (e) { return h; }
  };

  const push = () => { try { if (window.Cloud && Cloud.active()) Cloud.pushProfile(true); } catch (e) { } };
  Object.assign(ACTIONS, {
    ttlsrc: k => { ST.src = k; ST.lim = 30; draw(); },
    ttlonly: () => { ST.only = !ST.only; ST.lim = 30; draw(); },
    ttlmore: () => { ST.lim += 40; draw(); },
    ttlequip: id => {
      const t = calc(true).find(x => x.id === id); if (!t || !t.ok) return;
      Core.set("titre", id); if (!t.fake) push();
      FX.toast(t.fake ? "🎖️ Équipé (🛠 visible seulement par toi)" : "🎖️ Titre équipé : " + t.n); draw();
    },
    ttlunequip: () => { Core.set("titre", null); push(); FX.toast("Titre retiré"); draw(); }
  });
})();
