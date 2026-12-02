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
  // nouveaux cadres (effet spécial = dernier champ : sparkle, rise, fall, shine, ripple, glitch, flicker)
  const N = [
    ["etincelle", "Étincelle", "✨", "Jouer 2 parties", 0, "circle", "glow", "#fde047", "#fff7ae", 6, "", 0, ["j", 2], "sparkle"],
    ["menthe", "Menthe", "🍃", "Jouer 7 parties", 0, "circle", "conic", "#2dd4bf", "#d1fae5", 6, "", 0, ["j", 7], "ripple"],
    ["bonbon", "Bonbon", "🍬", "Gagner 2 parties", 0, "squircle", "stripes", "#ec4899", "#fbcfe8", 8, "", 0, ["v", 2], ""],
    ["lagon", "Lagon", "🏝️", "Jouer 15 parties", 1, "circle", "pastel", "#22d3ee", "#a7f3d0", 7, "dot", 0, ["j", 15], "fall"],
    ["cendres", "Cendres", "🌫️", "Jouer 25 parties", 1, "squircle", "split", "#78716c", "#fb923c", 6, "", 0, ["j", 25], "rise"],
    ["rubis", "Rubis", "♦️", "Gagner 10 parties", 1, "diamond", "conic", "#be123c", "#fda4af", 5, "", 0, ["v", 10], "shine"],
    ["saphir", "Saphir", "💠", "Gagner 15 parties", 1, "hex", "conic", "#1d4ed8", "#93c5fd", 5, "", 0, ["v", 15], "shine"],
    ["emeraude", "Émeraude", "🟢", "Jouer 40 parties", 1, "squircle", "conic", "#059669", "#6ee7b7", 6, "", 0, ["j", 40], "sparkle"],
    ["neige", "Neige", "☃️", "Jouer 60 parties", 1, "circle", "split", "#bae6fd", "#ffffff", 9, "dot", 0, ["j", 60], "fall"],
    ["tonnerre", "Tonnerre", "🌩️", "3 victoires d'affilée", 1, "circle", "split", "#818cf8", "#fde047", 3, "", 0, ["ser", 3], "flicker"],
    ["hologramme", "Hologramme", "📺", "Jouer 80 parties", 2, "hex", "prism", "#22d3ee", "#e879f9", 4, "", 0, ["j", 80], "glitch"],
    ["tempete", "Tempête", "🌪️", "Gagner 40 parties", 2, "circle", "dash", "#64748b", "#e2e8f0", 3, "dash", 1, ["v", 40], "ripple"],
    ["vaisseau", "Vaisseau", "🚀", "Jouer à 25 jeux différents", 2, "oct", "conic", "#38bdf8", "#f472b6", 4, "", 1, ["nj", 25], "rise"],
    ["vampire", "Vampire", "🧛", "Gagner 60 parties", 2, "diamond", "fire", "#7f1d1d", "#f43f5e", 3.5, "", 0, ["v", 60], "rise"],
    ["cristal", "Cristal", "🔮", "Atteindre 200 ⭐ de gloire", 2, "hex", "prism", "#a78bfa", "#67e8f9", 5, "", 0, ["pg", 200], "sparkle"],
    ["samourai", "Samouraï", "⚔️", "60 % de victoires (20 parties min.)", 2, "oct", "dash", "#dc2626", "#fafafa", 6, "dash", 0, ["tx", 60], "shine"],
    ["sorcier", "Sorcier", "🧙", "Jouer à 20 jeux différents", 2, "circle", "conic", "#7c3aed", "#38bdf8", 5, "double", 1, ["nj", 20], "sparkle"],
    ["pirate", "Pirate", "🏴‍☠️", "Jouer 150 parties", 2, "squircle", "stripes", "#111827", "#f59e0b", 7, "dash", 0, ["j", 150], ""],
    ["ange", "Ange", "😇", "Atteindre 700 ⭐ de gloire", 3, "circle", "glow", "#fef9c3", "#fde047", 7, "double", 1, ["pg", 700], "shine"],
    ["demon", "Démon", "😈", "Gagner 250 parties", 3, "diamond", "fire", "#450a0a", "#ef4444", 2.4, "", 1, ["v", 250], "glitch"],
    ["infini", "Infini", "♾️", "Jouer 1000 parties", 3, "circle", "rainbow", "#a78bfa", "#22d3ee", 2.2, "double", 1, ["j", 1000], "ripple"],
    ["supernova", "Supernova", "💥", "Atteindre 3000 ⭐ de gloire", 3, "oct", "prism", "#fde047", "#f43f5e", 1.8, "dash", 1, ["pg", 3000], "ripple"],
    ["titan", "Titan", "🗿", "Gagner 500 parties", 3, "hex", "split", "#57534e", "#fbbf24", 3, "double", 0, ["v", 500], "shine"],
    ["legende", "Légende Vivante", "🏆", "15 victoires d'affilée", 3, "squircle", "rainbow", "#fde047", "#f472b6", 2.4, "double", 1, ["ser", 15], "sparkle"],
    ["cosmos", "Cosmos", "🪐", "Jouer à 40 jeux différents", 3, "circle", "conic", "#312e81", "#f0abfc", 3.5, "dot", 1, ["nj", 40], "sparkle"]
  ];
  F.push(...N);
  const N2 = [
    ["noctambule", "Noctambule", "🦉", "Jouer 10 parties entre minuit et 5 h", 1, "circle", "split", "#312e81", "#a5b4fc", 6, "dot", 0, ["nuit", 10], "sparkle"],
    ["leve", "Lève-tôt", "🐓", "Jouer 10 parties entre 5 h et 8 h", 1, "circle", "glow", "#fb923c", "#fef08a", 6, "", 0, ["matin", 10], "shine"],
    ["weekend", "Week-end", "🏖️", "Jouer 25 parties le week-end", 1, "squircle", "pastel", "#38bdf8", "#fda4af", 7, "dot", 0, ["weekend", 25], "fall"],
    ["rassembleur", "Rassembleur", "🤝", "Affronter 10 joueurs différents", 1, "circle", "conic", "#22c55e", "#bbf7d0", 6, "dash", 0, ["adv", 10], "ripple"],
    ["specialiste", "Spécialiste", "🎯", "Jouer 30 parties au même jeu", 2, "hex", "dash", "#ef4444", "#fef2f2", 7, "", 0, ["jeuMax", 30], "shine"],
    ["marathon", "Marathon", "🏃", "Jouer 14 jours d'affilée", 2, "circle", "fire", "#f97316", "#fde047", 3, "dash", 1, ["jours", 14], "rise"],
    ["medaille", "Médaillé", "🏅", "Finir 25 fois sur le podium", 2, "squircle", "conic", "#f59e0b", "#e5e7eb", 5, "double", 0, ["podiums", 25], "shine"],
    ["ecraseur", "Écraseur", "💥", "Gagner 5 parties avec une grande marge", 2, "oct", "split", "#b91c1c", "#fbbf24", 3.5, "", 1, ["ecrasant", 5], "glitch"],
    ["frisson", "Frisson", "😅", "Gagner 5 parties d'un cheveu", 2, "diamond", "split", "#06b6d4", "#facc15", 4, "", 0, ["serre", 5], "flicker"],
    ["soiree", "Reine de la Soirée", "🎉", "Affronter 25 joueurs différents", 2, "circle", "prism", "#ec4899", "#fde047", 4, "dot", 1, ["adv", 25], "sparkle"],
    ["fidele", "Inlassable", "📆", "Jouer 30 jours d'affilée", 3, "hex", "fire", "#dc2626", "#fde047", 2.4, "double", 1, ["jours", 30], "rise"],
    ["obsession", "Obsession", "🌀", "Jouer 100 parties au même jeu", 3, "circle", "prism", "#8b5cf6", "#22d3ee", 2.2, "dash", 1, ["jeuMax", 100], "ripple"],
    ["communaute", "Pilier de la Communauté", "🏘️", "Affronter 50 joueurs différents", 3, "squircle", "rainbow", "#34d399", "#fde047", 2.8, "double", 1, ["adv", 50], "sparkle"],
    ["empereur", "Empereur", "🏯", "Atteindre 10000 ⭐ de gloire", 3, "oct", "prism", "#fde047", "#dc2626", 1.8, "double", 1, ["pg", 10000], "shine"]
  ];
  F.push(...N2);
  const TH = { dash: 10, stripes: 11, glow: 16, split: 15, pastel: 12, prism: 12, rainbow: 12, fire: 14 };
  const BG = { conic: (a, b) => `conic-gradient(${a},${b},${a},${b},${a})`, split: (a, b) => `conic-gradient(${a} 0 25%,${b} 0 50%,${a} 0 75%,${b} 0 100%)`, dash: (a, b) => `repeating-conic-gradient(${a} 0 9deg,${b} 9deg 18deg)`,
    rainbow: () => RB, stripes: (a, b) => `repeating-conic-gradient(${a} 0 12deg,${b} 12deg 24deg)`, pastel: () => "conic-gradient(#fda4af,#fde68a,#bbf7d0,#a5f3fc,#c4b5fd,#fda4af)",
    prism: () => "conic-gradient(#f43f5e 0 16%,#f59e0b 0 33%,#22c55e 0 50%,#06b6d4 0 66%,#6366f1 0 83%,#d946ef 0 100%)", glow: (a, b) => `linear-gradient(135deg,${a},${b},${a})`, fire: (a, b) => `conic-gradient(#450a0a,${a},${b},#fff7ae,${b},${a},#450a0a)` };
  // CSS généré depuis le catalogue (une seule source de vérité)
  (function css() {
    const s = F.map(f => { const [id, , , , , sh, ring, a, b, sp, r2, orb] = f, S = SH[sh], x = ".pring.cd-" + id;
      return `${x}{--c1:${a};--c2:${b};--g1:color-mix(in srgb,${a} 75%,transparent);--g2:color-mix(in srgb,${b} 40%,transparent);--bg:${BG[ring](a, b)};--rad:${S[0]};--clip:${S[1]};--sp:${sp}s;--th:${TH[ring] || 13}px}` +
        (r2 && sh !== "hex" && sh !== "oct" && sh !== "diamond" ? `${x} .r2{display:block;border-style:${r2 === "dash" ? "dashed" : r2 === "dot" ? "dotted" : "double"};border-width:${r2 === "double" ? 4 : 2}px}` : "") + (orb ? `${x} .orb{display:block}` : "");
    }).join("\n");
    const el = document.createElement("style"); el.id = "cadresCss"; el.textContent = s; document.head.appendChild(el);
  })();

  const myNom = () => (Core.me().nom || "").trim(), byId = id => F.find(f => f[0] === id), adminOn = () => !!(window.SM_ADM && SM_ADM.on && SM_ADM.on() && (SM_ADM.opt("cadres") || SM_ADM.opt("titres")));
  function metrics() {
    const nom = myNom(), m = { j: 0, v: 0, pg: 0, ser: 0, nj: 0 }; if (!nom) return m;
    const was = Core.__adm; Core.__adm = false;
    try { const st = Core.stats(Core.hist || []).find(x => K(x.nom) === K(nom)); if (st) { m.j = st.jouees; m.v = st.victoires; m.pg = st.pg; m.ser = st.meilleureSerie || 0; m.nj = Object.keys(st.jeux || {}).length; m.tx = st.jouees >= 20 ? Math.round(100 * st.victoires / st.jouees) : 0; const x = Core.extras ? Core.extras(Core.hist || [], nom) : {}; Object.keys(m).forEach(k => { if (x[k] != null && ["nuit", "matin", "weekend", "adv", "jours", "jeuMax", "podiums", "ecrasant", "serre"].includes(k)) m[k] = x[k] || 0; }); } } catch (e) { }
    Core.__adm = was; return m;
  }
  function calc(view) {
    const m = metrics(), fake = view && adminOn();
    return F.map(f => { const [k, n] = f[12], cur = m[k] || 0, real = cur >= n; return { id: f[0], n: f[1], e: f[2], d: f[3], r: f[4], ok: real || fake, fake: !real && fake, pr: [Math.min(cur, n), n] }; });
  }
  const eqId = () => Core.get("cadre", null), noFrame = () => eqId() === "none";
  const equipped = () => { const id = eqId(); if (!id) return null; const t = calc(true).find(x => x.id === id); return t && t.ok ? t : null; };
  const pub = () => { const id = eqId(); if (!id) return null; const t = calc(false).find(x => x.id === id); return t && t.ok ? id : null; };
  const av = () => (typeof avatarHtml === "function" ? avatarHtml(Core.me()) : "🎲");
  const cls = id => { const f = byId(id); return "cd-" + id + (f && f[13] ? " fx-" + f[13] : ""); };
  const FXE = '<i class="aura"></i><i class="fx"></i><i class="r2"></i><i class="orb"><b></b><b></b><b></b></i>';
  const prev = id => `<div class="cdprev"><div class="pring ${cls(id)}">${FXE}<div class="av big">${av()}</div></div></div>`;

  // entoure l'avatar d'un joueur (profil d'un autre joueur) de son cadre équipé, si on le connaît
  function wrap(nom, avDiv) {
    try {
      let id = null;
      if (nom && K(nom) === K(myNom())) { const q = equipped(); id = q && q.id; }
      else { const c = typeof cloudOf === "function" ? cloudOf(nom) : null; id = c && c.stats && c.stats.cadre; }
      if (!id || !byId(id) || !/^[a-z]+$/.test(id)) return avDiv;
      return `<div class="pring ${cls(id)} big" style="margin:10px auto 14px">${FXE}${avDiv}</div>`;
    } catch (e) { return avDiv; }
  }
  // ---------- AMBIANCES : fond animé de la carte profil (équipable aussi) ----------
  const A = [
    ["star", "Étoilé", "✨", "Jouer 1 partie", 0, ["j", 1]], ["neon", "Néon", "💜", "Gagner 3 parties", 0, ["v", 3]], ["braise", "Braises", "🔥", "Jouer 10 parties", 0, ["j", 10]],
    ["neige", "Chutes de neige", "❄️", "Jouer 20 parties", 1, ["j", 20]], ["ocean", "Vagues", "🌊", "Jouer 30 parties", 1, ["j", 30]], ["aurore", "Aurore", "🌌", "Atteindre 100 ⭐ de gloire", 1, ["pg", 100]],
    ["matrix", "Matrix", "🟩", "Jouer 60 parties", 2, ["j", 60]], ["orage", "Orage", "⛈️", "5 victoires d'affilée", 2, ["ser", 5]], ["cosmos", "Galaxie", "🪐", "Atteindre 500 ⭐ de gloire", 3, ["pg", 500]],
    ["or", "Or Royal", "👑", "Atteindre 1500 ⭐ de gloire", 3, ["pg", 1500]]
  ];
  const aId = () => Core.get("ambiance", null);
  const calcA = view => { const m = metrics(), fake = view && adminOn(); return A.map(a => { const [k, n] = a[5], cur = m[k] || 0, real = cur >= n; return { id: a[0], n: a[1], e: a[2], d: a[3], r: a[4], ok: real || fake, fake: !real && fake, pr: [Math.min(cur, n), n] }; }); };
  const equippedA = () => { const id = aId(); if (!id) return null; const t = calcA(true).find(x => x.id === id); return t && t.ok ? t : null; };

  window.Cadres = { calc, equipped, pub, wrap, F };

  // ---------- profil : le cadre et l'ambiance équipés remplacent l'automatique ----------
  const prof0 = PAGES.profil;
  if (prof0) PAGES.profil = function () {
    let h = prof0.apply(this, arguments);
    try {
      if (location.hash.split("/")[2] || !myNom()) return h;
      try { // alerte « Nouveau cadre / ambiance débloqué » (pas au tout premier passage)
        const ids = [...calc(false).filter(t => t.ok).map(t => "c:" + t.id), ...calcA(false).filter(t => t.ok).map(t => "a:" + t.id)], seen = Core.get("cadresVus", null);
        if (seen === null) Core.set("cadresVus", ids); else { const nw = ids.filter(i => !seen.includes(i)); if (nw.length) { Core.set("cadresVus", ids); const nm = nw.map(i => { const t = (i[0] === "c" ? calc(false) : calcA(false)).find(x => x.id === i.slice(2)); return t ? t.e + " " + t.n : ""; }).filter(Boolean).slice(0, 3).join(", "); FX.toast("🎉 Nouveau débloqué : " + nm); } }
      } catch (e) { }
      const q = equipped(), qa = equippedA(), l = calc(true), n = l.filter(t => t.ok).length, la = calcA(true), na = la.filter(t => t.ok).length;
      if (noFrame()) h = h.replace(/class="card prof (?:played t\d|fresh)"/, 'class="card prof nocadre"').replace('<div class="pring">', '<div class="pring none">').replace(/<span class="ptag">[^<]*<\/span>/, "");
      if (q) { h = h.replace(/class="card prof (?:played t\d|fresh)"/, 'class="card prof cadre"').replace('<div class="pring">', `<div class="pring ${cls(q.id)}">`).replace('<i class="aura"></i>', '<i class="aura"></i><i class="fx"></i>').replace(/<span class="ptag">[^<]*<\/span>/, `<span class="ptag cdtag">${E(q.e)} ${E(q.n)}</span>`); }
      if (qa) h = h.replace(/(<section class="card prof[^"]*)(">)/, `$1 hasamb$2<i class="amb amb-${qa.id}"></i>`);
      const card = `<section class="card"><h2>🖼️ Mon cadre &amp; mon ambiance</h2><p>${q ? `<b>${E(q.e)} ${E(q.n)}</b>` : noFrame() ? "<small>Aucun cadre</small>" : "<small>Cadre automatique (selon ta gloire)</small>"}<br>${qa ? `<b>${E(qa.e)} ${E(qa.n)}</b>` : "<small>Pas d'ambiance</small>"}</p><a class="btn main" href="#/cadres">🖼️ Cadres <small>(${n}/${l.length})</small> · 🌠 Ambiances <small>(${na}/${la.length})</small></a>${noFrame() ? `<button class="btn" data-a="cdauto">↺ Remettre le cadre automatique</button>` : `<button class="btn" data-a="cdunequip">✖ Retirer mon cadre</button>`}${qa ? `<button class="btn" data-a="amunequip">✖ Retirer mon ambiance</button>` : ""}</section>`;
      const i = h.indexOf("</section>"); return i < 0 ? h : h.slice(0, i + 10) + card + h.slice(i + 10);
    } catch (e) { return h; }
  };

  // ---------- page #/cadres (2 onglets : cadres, ambiances) ----------
  const ST = { only: false, tab: "cadres" };
  PAGES.cadres = function () {
    const back = `<a class="back" href="#/profil">← Profil</a>`;
    if (!myNom()) return `${back}<section class="card empty"><h1>🖼️ Cadres</h1><p>Crée ton profil (ton nom) puis joue pour débloquer des cadres.</p><a class="btn main" href="#/profil">Mon profil</a></section>`;
    const isA = ST.tab === "amb", l = isA ? calcA(true) : calc(true), id = isA ? aId() : eqId(), q = isA ? equippedA() : equipped(), got = l.filter(t => t.ok).length;
    const v = l.filter(t => !ST.only || t.ok).sort((a, b) => (b.ok - a.ok) || (b.r - a.r));
    const lockPrev = isA ? `<div class="cdprev"><div class="ambprev"></div></div>` : `<div class="cdprev"><div class="pring locked"><i class="aura"></i><div class="av big">${av()}</div></div></div>`;
    const okPrev = t => isA ? `<div class="cdprev"><div class="ambprev"><i class="amb amb-${t.id}"></i></div></div>` : prev(t.id);
    const row = t => { const c = RAR[t.r], isEq = t.ok && t.id === id;
      return `<div class="ttlrow ${t.ok ? "" : "off"} ${isEq ? "eq" : ""}" style="--rc:${c[1]}">${t.ok ? okPrev(t) : lockPrev}
        <span class="ttlt"><b>${E(t.e)} ${E(t.n)}</b>${t.fake ? " 🛠" : ""}<small>${E(t.d)}</small><small class="rtag" style="--rc:${c[1]}">${c[0]}${!t.ok ? " · " + Math.round(t.pr[0]) + "/" + t.pr[1] : ""}</small></span>
        ${isEq ? `<span class="ttleqw"><b class="ttleq">✔ Équipé</b><button class="btn ttlb ttlrm" data-a="${isA ? "amunequip" : "cdunequip"}">✖ Retirer</button></span>` : t.ok ? `<button class="btn main ttlb" data-a="${isA ? "amequip" : "cdequip"}" data-v="${t.id}">Équiper</button>` : '<span class="ttllock">🔒</span>'}</div>`; };
    return `${back}<section class="card"><h1>${isA ? "🌠 Ambiances" : "🖼️ Cadres"}</h1>
      <div class="seg"><button class="btn ${isA ? "" : "main"}" data-a="cdtab" data-v="cadres">🖼️ Cadres</button><button class="btn ${isA ? "main" : ""}" data-a="cdtab" data-v="amb">🌠 Ambiances</button></div>
      <p><b>${got}</b> sur ${l.length} débloqués</p><div class="bar big"><i style="width:${Math.round(100 * got / l.length)}%"></i></div>
      <p>${q ? "Équipé : <b>" + E(q.e) + " " + E(q.n) + "</b>" : isA ? "<small>Aucune ambiance équipée.</small>" : "<small>" + (noFrame() ? "Aucun cadre : ton profil n'en affiche plus." : "Aucun cadre équipé : le cadre automatique s'affiche selon ta gloire.") + "</small>"}</p>${isA ? (q ? `<button class="btn" data-a="amunequip">✖ Retirer l'ambiance</button>` : "") : (noFrame() ? `<button class="btn main" data-a="cdauto">↺ Remettre le cadre automatique</button>` : `<button class="btn" data-a="cdunequip">✖ Retirer le cadre (aucun cadre)</button>`)}${((eqId() && !noFrame()) || aId() || !noFrame()) ? `<button class="btn" data-a="cdclear">✖ Tout retirer (cadre + ambiance)</button>` : ""}
      <button class="btn ${ST.only ? "main" : ""}" data-a="cdonly">✔ Seulement les gagnés</button></section>${v.map(row).join("")}`;
  };
  window.TABMAP = window.TABMAP || {}; window.TABMAP.cadres = "profil";
  if (typeof NEED !== "undefined") NEED.push("cadres");

  const push = () => { try { if (window.Cloud && Cloud.active()) Cloud.pushProfile(true); } catch (e) { } };
  Object.assign(ACTIONS, {
    cdonly: () => { ST.only = !ST.only; draw(); },
    cdtab: v => { ST.tab = v === "amb" ? "amb" : "cadres"; draw(); },
    cdequip: id => { const t = calc(true).find(x => x.id === id); if (!t || !t.ok) return; Core.set("cadre", id); if (!t.fake) push(); FX.toast("🖼️ Cadre équipé : " + t.n); draw(); },
    cdunequip: () => { Core.set("cadre", "none"); push(); FX.toast("Cadre retiré : plus aucun cadre"); draw(); },
    cdauto: () => { Core.set("cadre", null); push(); FX.toast("Cadre automatique remis"); draw(); },
    amequip: id => { const t = calcA(true).find(x => x.id === id); if (!t || !t.ok) return; Core.set("ambiance", id); FX.toast("🌠 Ambiance équipée : " + t.n); draw(); },
    cdclear: () => { Core.set("cadre", "none"); Core.set("ambiance", null); push(); FX.toast("Cadre et ambiance retirés"); draw(); },
    amunequip: () => { Core.set("ambiance", null); FX.toast("Ambiance retirée"); draw(); }
  });
})();
