// ScoreMaster v2.21.4 : CADRES DE PROFIL ÉQUIPABLES (comme les titres). Chargé après titres.js.
// ~30 cadres animés (formes, anneaux, aura, orbites). Chacun se débloque en jouant. On en équipe UN : il s'affiche autour de ta photo
// (profil, fiche des joueurs). Le cadre équipé est public (stats.cadre) mais seulement s'il est VRAIMENT gagné.
(function () {
  "use strict";
  const E = Core.esc, K = Core.norm, RAR = [["Commun", "#9aa3b2"], ["Rare", "#38bdf8"], ["Épique", "#a855f7"], ["Légendaire", "#f59e0b"]];
  const SH = { circle: ["50%", "none"], squircle: ["32%", "none"], hex: ["0", "polygon(25% 5%,75% 5%,100% 50%,75% 95%,25% 95%,0 50%)"], oct: ["0", "polygon(30% 0,70% 0,100% 30%,100% 70%,70% 100%,30% 100%,0 70%,0 30%)"], diamond: ["0", "polygon(50% 0,100% 50%,50% 100%,0 50%)"] };
  const RB = "conic-gradient(#ef4444,#f59e0b,#fde047,#22c55e,#06b6d4,#8b5cf6,#ec4899,#ef4444)";
  // id, nom, emoji, description, rareté, forme, anneau, c1, c2, vitesse(s), r2 (anneau extérieur), orbites, condition [clé, seuil]
  const F = [
    ["bronze", "Bronze", "🥉", "Jouer 1 partie", 0, "circle", "conic", "#b45309", "#fbbf77", 6, "", 0, ["j", 1]],
    ["neon", "Néon Rose", "💗", "Jouer 3 parties", 0, "circle", "glow", "#ff2d95", "#ff9de0", 7, "", 0, ["j", 3]],
    ["ocean", "Océan", "🌊", "Jouer 5 parties", 0, "circle", "conic", "#0ea5e9", "#a5f3fc", 5, "dot", 0, ["j", 5]],
    ["braise", "Braise", "🔥", "Gagner 1 partie", 0, "circle", "fire", "#ef4444", "#fb923c", 4, "", 0, ["v", 1]],
    ["foret", "Forêt Mystique", "🌲", "Jouer 10 parties", 0, "squircle", "conic", "#16a34a", "#bef264", 7, "", 0, ["j", 10]],
    ["argent", "Argent Poli", "🥈", "Gagner 3 parties", 0, "circle", "split", "#94a3b8", "#f8fafc", 6, "", 0, ["v", 3]],
    ["glace", "Glace Éternelle", "❄️", "Jouer 20 parties", 1, "hex", "conic", "#7dd3fc", "#ffffff", 8, "", 0, ["j", 20]],
    ["soleil", "Soleil Levant", "🌅", "Gagner 5 parties", 1, "circle", "dash", "#f97316", "#fde047", 9, "dash", 0, ["v", 5]],
    ["sakura", "Sakura", "🌸", "Jouer 30 parties", 1, "squircle", "glow", "#f9a8d4", "#fbcfe8", 8, "dot", 0, ["j", 30]],
    ["toxic", "Toxique", "☣️", "Jouer à 5 jeux différents", 1, "oct", "split", "#84cc16", "#1a2e05", 4, "", 0, ["nj", 5]],
    ["or", "Or Pur", "🥇", "Atteindre 100 ⭐ de gloire", 1, "circle", "conic", "#f59e0b", "#fef08a", 5, "dash", 0, ["pg", 100]],
    ["cyber", "Cyber Grille", "🤖", "Jouer 50 parties", 1, "hex", "dash", "#22d3ee", "#a855f7", 10, "dash", 0, ["j", 50]],
    ["matrix", "Matrix", "🟩", "Jouer 100 parties", 2, "oct", "dash", "#22c55e", "#052e16", 7, "dot", 1, ["j", 100]],
    ["royal", "Royal", "👑", "Gagner 25 parties", 2, "squircle", "conic", "#7c3aed", "#facc15", 6, "double", 0, ["v", 25]],
    ["foudre", "Foudre", "⚡", "5 victoires d'affilée", 2, "circle", "split", "#facc15", "#38bdf8", 1.6, "", 1, ["ser", 5]],
    ["galaxie", "Galaxie", "🌌", "Jouer à 15 jeux différents", 2, "circle", "conic", "#6366f1", "#ec4899", 6, "dot", 1, ["nj", 15]],
    ["lave", "Lave", "🌋", "Gagner 50 parties", 2, "oct", "fire", "#dc2626", "#fbbf24", 3, "dash", 0, ["v", 50]],
    ["aurore", "Aurore Boréale", "🌌", "Atteindre 300 ⭐ de gloire", 2, "circle", "conic", "#34d399", "#a78bfa", 4, "double", 1, ["pg", 300]],
    ["eclipse", "Éclipse", "🌑", "Jouer 200 parties", 2, "circle", "split", "#fbbf24", "#111827", 5, "double", 0, ["j", 200]],
    ["sang", "Sang Noir", "🩸", "Gagner 100 parties", 3, "diamond", "fire", "#7f1d1d", "#ef4444", 3, "", 1, ["v", 100]],
    ["phenix", "Phénix", "🐦‍🔥", "Gagner 150 parties", 3, "circle", "fire", "#f97316", "#fde047", 2.4, "dash", 1, ["v", 150]],
    ["arcenciel", "Arc-en-ciel", "🌈", "Atteindre 500 ⭐ de gloire", 3, "circle", "rainbow", "#ec4899", "#22d3ee", 3, "dot", 1, ["pg", 500]],
    ["roi", "Couronne du Roi", "🤴", "10 victoires d'affilée", 3, "squircle", "conic", "#facc15", "#a855f7", 3, "double", 1, ["ser", 10]],
    ["dragon", "Dragon", "🐉", "Atteindre 1000 ⭐ de gloire", 3, "oct", "fire", "#16a34a", "#fde047", 2.6, "dash", 1, ["pg", 1000]],
    ["diamant", "Diamant", "💎", "Atteindre 2000 ⭐ de gloire", 3, "diamond", "rainbow", "#67e8f9", "#e0f2fe", 2.8, "", 1, ["pg", 2000]],
    ["neant", "Néant", "🕳️", "Jouer 500 parties", 3, "circle", "split", "#a855f7", "#020617", 2.2, "double", 1, ["j", 500]],
    ["divin", "Divin", "🔱", "Atteindre 5000 ⭐ de gloire", 3, "hex", "rainbow", "#fde047", "#ffffff", 2, "double", 1, ["pg", 5000]]
  ];
  const BG = { conic: (a, b) => `conic-gradient(${a},${b},${a},${b},${a})`, split: (a, b) => `conic-gradient(${a} 0 25%,${b} 0 50%,${a} 0 75%,${b} 0 100%)`, dash: (a, b) => `repeating-conic-gradient(${a} 0 9deg,${b} 9deg 18deg)`,
    rainbow: () => RB, glow: (a, b) => `linear-gradient(135deg,${a},${b},${a})`, fire: (a, b) => `conic-gradient(#450a0a,${a},${b},#fff7ae,${b},${a},#450a0a)` };
  // CSS généré depuis le catalogue (une seule source de vérité)
  (function css() {
    const s = F.map(f => { const [id, , , , , sh, ring, a, b, sp, r2, orb] = f, S = SH[sh], x = ".pring.cd-" + id;
      return `${x}{--c1:${a};--c2:${b};--g1:color-mix(in srgb,${a} 75%,transparent);--g2:color-mix(in srgb,${b} 40%,transparent);--bg:${BG[ring](a, b)};--rad:${S[0]};--clip:${S[1]};--sp:${sp}s}` +
        (r2 && sh !== "hex" && sh !== "oct" && sh !== "diamond" ? `${x} .r2{display:block;border-style:${r2 === "dash" ? "dashed" : r2 === "dot" ? "dotted" : "double"};border-width:${r2 === "double" ? 4 : 2}px}` : "") + (orb ? `${x} .orb{display:block}` : "");
    }).join("\n");
    const el = document.createElement("style"); el.id = "cadresCss"; el.textContent = s; document.head.appendChild(el);
  })();

  const myNom = () => (Core.me().nom || "").trim(), byId = id => F.find(f => f[0] === id), adminOn = () => !!(window.SM_ADM && SM_ADM.on && SM_ADM.on());
  function metrics() {
    const nom = myNom(), m = { j: 0, v: 0, pg: 0, ser: 0, nj: 0 }; if (!nom) return m;
    const was = Core.__adm; Core.__adm = false;
    try { const st = Core.stats(Core.hist || []).find(x => K(x.nom) === K(nom)); if (st) { m.j = st.jouees; m.v = st.victoires; m.pg = st.pg; m.ser = st.meilleureSerie || 0; m.nj = Object.keys(st.jeux || {}).length; } } catch (e) { }
    Core.__adm = was; return m;
  }
  function calc(view) {
    const m = metrics(), fake = view && adminOn();
    return F.map(f => { const [k, n] = f[12], cur = m[k] || 0, real = cur >= n; return { id: f[0], n: f[1], e: f[2], d: f[3], r: f[4], ok: real || fake, fake: !real && fake, pr: [Math.min(cur, n), n] }; });
  }
  const eqId = () => Core.get("cadre", null);
  const equipped = () => { const id = eqId(); if (!id) return null; const t = calc(true).find(x => x.id === id); return t && t.ok ? t : null; };
  const pub = () => { const id = eqId(); if (!id) return null; const t = calc(false).find(x => x.id === id); return t && t.ok ? id : null; };
  const av = () => (typeof avatarHtml === "function" ? avatarHtml(Core.me()) : "🎲");
  const prev = id => `<div class="cdprev"><div class="pring cd-${id}"><i class="aura"></i><i class="r2"></i><i class="orb"><b></b><b></b><b></b></i><div class="av big">${av()}</div></div></div>`;

  // entoure l'avatar d'un joueur (profil d'un autre joueur) de son cadre équipé, si on le connaît
  function wrap(nom, avDiv) {
    try {
      let id = null;
      if (nom && K(nom) === K(myNom())) { const q = equipped(); id = q && q.id; }
      else { const c = typeof cloudOf === "function" ? cloudOf(nom) : null; id = c && c.stats && c.stats.cadre; }
      if (!id || !byId(id) || !/^[a-z]+$/.test(id)) return avDiv;
      return `<div class="pring cd-${id} big" style="margin:10px auto 14px"><i class="aura"></i><i class="r2"></i><i class="orb"><b></b><b></b><b></b></i>${avDiv.replace('class="av big', 'class="av big')}</div>`;
    } catch (e) { return avDiv; }
  }
  window.Cadres = { calc, equipped, pub, wrap, F };

  // ---------- profil : le cadre équipé remplace le cadre automatique ----------
  const prof0 = PAGES.profil;
  if (prof0) PAGES.profil = function () {
    let h = prof0.apply(this, arguments);
    try {
      if (location.hash.split("/")[2] || !myNom()) return h;
      const q = equipped(), l = calc(true), n = l.filter(t => t.ok).length;
      if (q) { h = h.replace(/class="card prof (?:played t\d|fresh)"/, 'class="card prof cadre"').replace('<div class="pring">', `<div class="pring cd-${q.id}">`).replace(/<span class="ptag">[^<]*<\/span>/, `<span class="ptag cdtag">${E(q.e)} ${E(q.n)}</span>`); }
      const card = `<section class="card"><h2>🖼️ Mon cadre</h2><p>${q ? `<b>${E(q.e)} ${E(q.n)}</b>` : "<small>Automatique (selon ta gloire)</small>"}</p><a class="btn main" href="#/cadres">🖼️ Choisir mon cadre <small>(${n}/${l.length})</small></a></section>`;
      const i = h.indexOf("</section>"); return i < 0 ? h : h.slice(0, i + 10) + card + h.slice(i + 10);
    } catch (e) { return h; }
  };

  // ---------- page #/cadres ----------
  const ST = { only: false };
  PAGES.cadres = function () {
    const back = `<a class="back" href="#/profil">← Profil</a>`;
    if (!myNom()) return `${back}<section class="card empty"><h1>🖼️ Cadres</h1><p>Crée ton profil (ton nom) puis joue pour débloquer des cadres.</p><a class="btn main" href="#/profil">Mon profil</a></section>`;
    const l = calc(true), id = eqId(), q = equipped(), got = l.filter(t => t.ok).length;
    const v = l.filter(t => !ST.only || t.ok).sort((a, b) => (b.ok - a.ok) || (b.r - a.r));
    const row = t => { const c = RAR[t.r], isEq = t.ok && t.id === id;
      return `<div class="ttlrow ${t.ok ? "" : "off"} ${isEq ? "eq" : ""}" style="--rc:${c[1]}">${t.ok ? prev(t.id) : `<div class="cdprev"><div class="pring locked"><i class="aura"></i><div class="av big">${av()}</div></div></div>`}
        <span class="ttlt"><b>${E(t.e)} ${E(t.n)}</b>${t.fake ? " 🛠" : ""}<small>${E(t.d)}</small><small class="rtag" style="--rc:${c[1]}">${c[0]}${!t.ok ? " · " + Math.round(t.pr[0]) + "/" + t.pr[1] : ""}</small></span>
        ${isEq ? '<b class="ttleq">✔ Équipé</b>' : t.ok ? `<button class="btn main ttlb" data-a="cdequip" data-v="${t.id}">Équiper</button>` : '<span class="ttllock">🔒</span>'}</div>`; };
    return `${back}<section class="card"><h1>🖼️ Cadres</h1><p><b>${got}</b> sur ${l.length} débloqués</p><div class="bar big"><i style="width:${Math.round(100 * got / l.length)}%"></i></div>
      <p>${q ? "Équipé : <b>" + E(q.e) + " " + E(q.n) + "</b>" : "<small>Aucun cadre équipé : le cadre automatique s'affiche selon ta gloire.</small>"}</p>${q ? `<button class="btn" data-a="cdunequip">Remettre le cadre automatique</button>` : ""}
      <button class="btn ${ST.only ? "main" : ""}" data-a="cdonly">✔ Seulement les gagnés</button></section>${v.map(row).join("")}`;
  };
  window.TABMAP = window.TABMAP || {}; window.TABMAP.cadres = "profil";
  if (typeof NEED !== "undefined") NEED.push("cadres");

  const push = () => { try { if (window.Cloud && Cloud.active()) Cloud.pushProfile(true); } catch (e) { } };
  Object.assign(ACTIONS, {
    cdonly: () => { ST.only = !ST.only; draw(); },
    cdequip: id => { const t = calc(true).find(x => x.id === id); if (!t || !t.ok) return; Core.set("cadre", id); if (!t.fake) push(); FX.toast("🖼️ Cadre équipé : " + t.n); draw(); },
    cdunequip: () => { Core.set("cadre", null); push(); FX.toast("Cadre automatique"); draw(); }
  });
})();
