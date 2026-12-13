// ScoreMaster v2.85.0 : PERSONNALISATION + NIVEAU DES ORDINATEURS + CLASSEMENT DES AMIS.
//  - #/apparence : niveau des ordinateurs (Facile / Normal / Difficile, Core "ia.level", utilisé par window.SMIA) et palette de couleurs (Core "ui.palette")
//  - 24 avatars de plus dans le choix d'avatar du profil
//  - #/amistats : classement des amis (parties, victoires, % de victoires), tableau des médailles aux records, face-à-face entre deux joueurs
(function () {
  "use strict";
  if (typeof PAGES === "undefined" || typeof ACTIONS === "undefined" || typeof Core === "undefined") return;
  const E = Core.esc;
  const st = document.createElement("style");
  st.textContent = '.lvg{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.lvt{border:2px solid rgba(127,127,127,.4);background:rgba(127,127,127,.12);color:inherit;border-radius:18px;padding:14px 4px;display:flex;flex-direction:column;align-items:center;gap:4px;font-size:15px;font-weight:800;cursor:pointer;margin:0}.lvt i{font-style:normal;font-size:32px}.lvt.on{background:linear-gradient(135deg,var(--a1,#e11d48),var(--a2,#f59e0b));color:#fff;border-color:transparent;box-shadow:0 6px 16px rgba(0,0,0,.3)}.lvd{text-align:center;opacity:.9;margin:12px 0 0}.apod{display:flex;align-items:flex-end;justify-content:center;gap:10px;margin:10px 0 16px}.apc{flex:1;max-width:112px;text-align:center}.apc .apm{font-size:32px;display:block}.apc b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.apc small{opacity:.85}.apc .apb{margin-top:6px;border-radius:14px 14px 0 0;background:linear-gradient(180deg,var(--a1,#e11d48),var(--a2,#f59e0b))}.apc.p1 .apb{opacity:.65}.apc.p2 .apb{opacity:.45}.zduel{display:flex;height:14px;border-radius:7px;overflow:hidden;margin:10px 0;background:rgba(127,127,127,.2)}.zduel .zda{background:var(--a1,#e11d48)}.zduel .zde{background:rgba(127,127,127,.55)}.zduel .zdb{background:var(--a2,#f59e0b)}.zvs{display:flex;align-items:center;justify-content:center;gap:12px;font-weight:900;font-size:19px}.zvs .n{font-size:38px}.rrow{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid rgba(127,127,127,.2)}.rrow .zrk{width:30px;text-align:center;font-size:20px}.rrow .zrn{flex:1;min-width:0}.rrow .zrn b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rrow .zrn small{opacity:.7;font-size:12px}.rrow .zbar{display:block;height:6px;border-radius:3px;background:rgba(127,127,127,.22);margin-top:6px;overflow:hidden}.rrow .zbar u{display:block;height:100%;border-radius:3px;background:linear-gradient(90deg,var(--a1,#e11d48),var(--a2,#f59e0b));text-decoration:none}.rrow em{font-style:normal;font-weight:900;font-size:19px}';
  document.head.appendChild(st);

  // ---------- avatars en plus (le tableau AVATARS vient de app.js)
  try { if (typeof AVATARS !== "undefined" && Array.isArray(AVATARS)) ["🐱", "🐶", "🦄", "🐸", "🦉", "🐧", "🦖", "🐝", "🦋", "🐢", "🦈", "🐯", "🍕", "🍩", "🍉", "⚽", "🏀", "🎸", "🎮", "👾", "🧙", "🥷", "🤖", "👽"].forEach(a => { if (!AVATARS.includes(a)) AVATARS.push(a); }); } catch (e) {}

  // ---------- palettes
  const PALS = [
    ["auto", "Auto", "linear-gradient(90deg,#e11d48,#2563eb)", null],
    ["rubis", "Rubis", "linear-gradient(90deg,#e11d48,#f59e0b)", { a1: "#e11d48", a2: "#f59e0b", rgb: "225,29,72", soft: "#ffe1e6", glow: "#fda4af", c1: "#e11d48", c2: "#f59e0b", c3: "#9f1239" }],
    ["ocean", "Océan", "linear-gradient(90deg,#2563eb,#22d3ee)", { a1: "#2563eb", a2: "#22d3ee", rgb: "37,99,235", soft: "#c9e6ff", glow: "#67e8f9", c1: "#2563eb", c2: "#06b6d4", c3: "#1e3a8a" }],
    ["foret", "Forêt", "linear-gradient(90deg,#16a34a,#84cc16)", { a1: "#16a34a", a2: "#84cc16", rgb: "22,163,74", soft: "#dcfce7", glow: "#86efac", c1: "#16a34a", c2: "#65a30d", c3: "#14532d" }],
    ["violet", "Violet", "linear-gradient(90deg,#7c3aed,#d946ef)", { a1: "#7c3aed", a2: "#d946ef", rgb: "124,58,237", soft: "#ede9fe", glow: "#c4b5fd", c1: "#7c3aed", c2: "#c026d3", c3: "#4c1d95" }],
    ["soleil", "Soleil", "linear-gradient(90deg,#f59e0b,#f97316)", { a1: "#f59e0b", a2: "#f97316", rgb: "245,158,11", soft: "#fef3c7", glow: "#fcd34d", c1: "#f59e0b", c2: "#ea580c", c3: "#92400e" }],
    ["rose", "Rose", "linear-gradient(90deg,#ec4899,#f472b6)", { a1: "#ec4899", a2: "#f472b6", rgb: "236,72,153", soft: "#fce7f3", glow: "#f9a8d4", c1: "#ec4899", c2: "#db2777", c3: "#831843" }],
    ["menthe", "Menthe", "linear-gradient(90deg,#14b8a6,#34d399)", { a1: "#14b8a6", a2: "#34d399", rgb: "20,184,166", soft: "#ccfbf1", glow: "#5eead4", c1: "#14b8a6", c2: "#10b981", c3: "#134e4a" }],
    ["ardoise", "Ardoise", "linear-gradient(90deg,#475569,#94a3b8)", { a1: "#475569", a2: "#94a3b8", rgb: "71,85,105", soft: "#e2e8f0", glow: "#cbd5e1", c1: "#475569", c2: "#64748b", c3: "#1e293b" }]
  ];
  const VARS = { a1: "--a1", a2: "--a2", rgb: "--rgb", soft: "--soft", glow: "--glow", c1: "--c1", c2: "--c2", c3: "--c3" };
  const palId = () => { try { return Core.get("ui.palette") || "auto"; } catch (e) { return "auto"; } };
  const PAL_CSS = 'body .modes::before{background:linear-gradient(90deg,var(--a1),var(--a2))!important}#neb,#smi2neb{background:radial-gradient(circle at 20% 25%,rgba(var(--rgb),.16),transparent 38%),radial-gradient(circle at 80% 70%,rgba(var(--rgb),.11),transparent 40%),radial-gradient(circle at 65% 12%,rgba(var(--rgb),.08),transparent 34%)!important}body[data-look="clair"] #neb{background:radial-gradient(circle at 20% 25%,rgba(var(--rgb),.10),transparent 38%),radial-gradient(circle at 80% 70%,rgba(var(--rgb),.07),transparent 40%)!important}.split i,.chal.ok .bar i,#smi2bar i,.dbar .a,#annBar{background:linear-gradient(90deg,var(--a1),var(--a2))!important}';
  function applyPalette() {
    const b = document.body; if (!b) return; const p = PALS.find(x => x[0] === palId()), dark = b.dataset.look === "sombre";
    let ps = document.getElementById("palH"); if (!ps) { ps = document.createElement("style"); ps.id = "palH"; document.head.appendChild(ps); } ps.textContent = p && p[3] ? PAL_CSS : "";   // couleurs de marque écrites en dur (onglets, halo, barres)
    Object.values(VARS).forEach(v => b.style.removeProperty(v));
    if (p && p[3]) Object.entries(p[3]).forEach(([k, v]) => { if (dark && k === "soft") return; b.style.setProperty(VARS[k], v); });
  }
  applyPalette(); window.addEventListener("hashchange", applyPalette); window.addEventListener("load", applyPalette);
  try { new MutationObserver(applyPalette).observe(document.body, { attributes: true, attributeFilter: ["data-look"] }); } catch (e) {}

  // ---------- page Apparence et ordinateurs
  const LV = [["0", "😌", "Facile", "L'ordinateur joue prudemment et fait des erreurs."], ["1", "🙂", "Normal", "Un adversaire équilibré."], ["2", "😈", "Difficile", "L'ordinateur prend de meilleures décisions."]];
  PAGES.apparence = function () {
    const lv = String(window.SMIA ? window.SMIA.level() : 1), pid = palId();
    return `<a class="back" href="#/parametres">← Paramètres</a><section class="card"><h1>🎨 Apparence et ordinateurs</h1><p><small>Personnalise l'appli et règle la force des adversaires.</small></p></section>
      <section class="card"><h2>🤖 Niveau des ordinateurs</h2><p><small>Concerne Perudo, Dix mille, Zombie Dice, Trente et un et Sept et demi.</small></p>
      <div class="lvg">${LV.map(l => `<button class="lvt${lv === l[0] ? " on" : ""}" data-a="ialevel" data-v="${l[0]}"><i>${l[1]}</i>${l[2]}</button>`).join("")}</div><p class="lvd">${E(LV.find(l => l[0] === lv)[3])}</p></section>
      <section class="card"><h2>🎨 Couleurs de l'appli</h2><p><small>« Auto » garde les couleurs par défaut (rouge pour les cartes, bleu pour les autres jeux).</small></p>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">${PALS.map(p => `<button class="btn" data-a="palette" data-v="${p[0]}" style="margin:0;padding:10px 4px;${pid === p[0] ? "outline:3px solid currentColor;" : ""}"><span style="display:block;width:100%;height:22px;border-radius:11px;background:${p[2]};margin-bottom:6px"></span>${p[1]}${pid === p[0] ? " ✓" : ""}</button>`).join("")}</div></section>
      <section class="card"><h2>😀 Avatars</h2><p><small>36 avatars sont disponibles quand tu crées ou modifies ton profil.</small></p><a class="btn" href="#/profil">👤 Choisir mon avatar</a></section>`;
  };
  ACTIONS.ialevel = v => { Core.set("ia.level", Number(v)); FX && FX.toast && FX.toast("🤖 Ordinateurs : " + (window.SMIA ? window.SMIA.names[Number(v)] : v)); draw(); };
  ACTIONS.palette = v => { Core.set("ui.palette", v); applyPalette(); draw(); };

  // liens : Paramètres et rubrique « Application »
  // ajoute une rubrique dans la PREMIÈRE liste « card nav » de la page (et non dans la dernière carte, qui peut être autre chose)
  const addLink = (h, a) => { const i = h.indexOf('<section class="card nav">'); if (i < 0) return h; const k = h.indexOf("</section>", i); return k > 0 ? h.slice(0, k) + a + h.slice(k) : h; };
  const par0 = PAGES.parametres;
  if (typeof par0 === "function") PAGES.parametres = function () {
    const h = par0.apply(this, arguments), add = x => (typeof x === "string" && !x.includes('href="#/apparence"')) ? addLink(x, `<a href="#/apparence"><i>🎨</i><span>Apparence et ordinateurs<small>Couleurs, niveau des adversaires</small></span><u>›</u></a>`) : x;
    return h && h.then ? h.then(add) : add(h);
  };

  // ---------- classement des amis
  let duel = { a: null, b: null };
  const hist = () => { try { const h = Core.hist && Core.hist.length ? Core.hist : Core._lp(); return (h || []).filter(p => p && Array.isArray(p.joueurs) && Array.isArray(p.manches) && p.joueurs.length >= 2 && !p.coop && p.manches.length); } catch (e) { return []; } };
  const recs = () => { try { const s = Core._load(); return Object.keys(s).filter(k => k.startsWith("rec.") && Array.isArray(s[k].v) && s[k].v.length).map(k => ({ id: k.slice(4), list: s[k].v })); } catch (e) { return []; } };
  function stats() {
    const pl = {}, games = hist();
    games.forEach(p => { const t = Core.totals(p), rk = Core.rank(p, t).rk; p.joueurs.forEach((nm, i) => { const k = Core.norm(nm); if (!k) return; const r = pl[k] || (pl[k] = { k, name: nm, g: 0, w: 0, med: [0, 0, 0] }); r.g++; if (rk[i] === 1) r.w++; }); });
    recs().forEach(({ id, list }) => { let g = null; try { g = findGame(id); } catch (e) {} const low = !!(g && g.low); list.slice().sort((a, b) => low ? a.s - b.s : b.s - a.s).slice(0, 3).forEach((x, i) => { const k = Core.norm(x.n); const r = pl[k] || (pl[k] = { k, name: x.n, g: 0, w: 0, med: [0, 0, 0] }); r.med[i]++; }); });
    return { pl, games };
  }
  function h2h(a, b, games) {
    let tog = 0, wa = 0, wb = 0, eq = 0; const by = {};
    games.forEach(p => { const ia = p.joueurs.findIndex(n => Core.norm(n) === a), ib = p.joueurs.findIndex(n => Core.norm(n) === b); if (ia < 0 || ib < 0 || ia === ib) return;
      const t = Core.totals(p), da = p.low ? t[ib] - t[ia] : t[ia] - t[ib]; tog++; const g = by[p.jeu] || (by[p.jeu] = { emoji: p.emoji, a: 0, b: 0 }); if (da > 0) { wa++; g.a++; } else if (da < 0) { wb++; g.b++; } else eq++; });
    return { tog, wa, wb, eq, by };
  }
  PAGES.amistats = function () {
    const { pl, games } = stats(), L = Object.values(pl), head = `<a class="back" href="#/hub/amis">← Entre amis</a><section class="card"><h1>📊 Classement des amis</h1><p><small>Calculé à partir de tes parties enregistrées et des records. Plus il y a de parties, plus c'est précis.</small></p></section>`;
    if (!L.length) return head + `<section class="card empty"><p>Pas encore de parties à plusieurs. Termine une partie avec 2 joueurs ou plus : le classement apparaîtra ici.</p><a class="btn main" href="#/nouvelle">🎮 Nouvelle partie</a></section>`;
    const byWin = L.filter(x => x.g).sort((a, b) => (b.w / b.g) - (a.w / a.g) || b.g - a.g);
    const medals = L.filter(x => x.med.some(Boolean)).sort((a, b) => (b.med[0] * 3 + b.med[1] * 2 + b.med[2]) - (a.med[0] * 3 + a.med[1] * 2 + a.med[2]));
    const names = byWin.map(x => x.k); if (!names.includes(duel.a)) duel.a = names[0]; if (!names.includes(duel.b) || duel.b === duel.a) duel.b = names.find(k => k !== duel.a) || null;
    const chips = (cur, act) => `<div class="chips">${byWin.map(x => `<button data-a="${act}" data-v="${E(x.k)}" class="${x.k === cur ? "on" : ""}">${E(x.name)}</button>`).join("")}</div>`;
    let duelHtml = "";
    if (byWin.length >= 2 && duel.a && duel.b) { const A = pl[duel.a], B = pl[duel.b], r = h2h(duel.a, duel.b, games);
      duelHtml = `<section class="card"><h2>⚔️ Face-à-face</h2><p><small>Joueur 1</small></p>${chips(duel.a, "amisa")}<p><small>Joueur 2</small></p>${chips(duel.b, "amisb")}
        ${r.tog ? `<div class="zvs"><span>${E(A.name)}</span><span class="n"><b>${r.wa}</b> – <b>${r.wb}</b></span><span>${E(B.name)}</span></div><div class="zduel"><span class="zda" style="flex:${r.wa || 0.001}"></span><span class="zde" style="flex:${r.eq || 0.001}"></span><span class="zdb" style="flex:${r.wb || 0.001}"></span></div><p style="text-align:center"><small>${r.tog} partie${r.tog > 1 ? "s" : ""} ensemble${r.eq ? " · " + r.eq + " égalité" + (r.eq > 1 ? "s" : "") : ""}</small></p>
        ${Object.entries(r.by).slice(0, 6).map(([jeu, g]) => `<div class="salr"><span>${E(g.emoji || "🎲")}</span><b>${E(jeu)}</b><em>${g.a} – ${g.b}</em></div>`).join("")}` : `<p>${E(A.name)} et ${E(B.name)} n'ont pas encore joué ensemble.</p>`}</section>`; }
    const pod = byWin.length >= 2 ? `<div class="apod">${[1, 0, 2].map(i => byWin[i] ? `<div class="apc p${i}"><span class="apm">${["🥇", "🥈", "🥉"][i]}</span><b>${E(byWin[i].name)}</b><small>${Math.round(100 * byWin[i].w / byWin[i].g)} %</small><div class="apb" style="height:${[96, 70, 50][i]}px"></div></div>` : "").join("")}</div>` : "";
    return head + `<section class="card"><h2>🏆 Victoires</h2>${pod}${byWin.map((x, i) => `<div class="rrow"><span class="zrk">${["🥇", "🥈", "🥉"][i] || i + 1}</span><span class="zrn"><b>${E(x.name)}</b><small>${x.w} victoire${x.w > 1 ? "s" : ""} sur ${x.g} partie${x.g > 1 ? "s" : ""}</small><i class="zbar"><u style="width:${Math.max(6, Math.round(100 * x.w / x.g))}%"></u></i></span><em>${Math.round(100 * x.w / x.g)} %</em></div>`).join("")}</section>
      ${medals.length ? `<section class="card"><h2>🏅 Médailles aux records</h2><p><small>🥇 3 pts · 🥈 2 pts · 🥉 1 pt, sur les jeux jouables dans l'appli.</small></p>${medals.map(x => `<div class="rrow"><span class="zrn"><b>${E(x.name)}</b><small>🥇${x.med[0]} · 🥈${x.med[1]} · 🥉${x.med[2]}</small></span><em>${x.med[0] * 3 + x.med[1] * 2 + x.med[2]} pts</em></div>`).join("")}<a class="btn" href="#/records">🏅 Voir les records</a></section>` : ""}${duelHtml}`;
  };
  ACTIONS.amisa = v => { duel.a = v; draw(); };
  ACTIONS.amisb = v => { duel.b = v; draw(); };

  // liens dans la rubrique Plus > Entre amis, et sur la page des records
  const hub0 = PAGES.hub;
  if (typeof hub0 === "function") PAGES.hub = function () {
    let h = hub0.apply(this, arguments);
    try { const id = decodeURIComponent(location.hash.slice(2).split("/")[1] || ""); if (id === "amis" && typeof h === "string" && !h.includes('href="#/amistats"')) h = addLink(h, `<a href="#/amistats"><i>📊</i><span>Classement des amis<small>Victoires, médailles et face-à-face</small></span><u>›</u></a>`); } catch (e) {}
    return h;
  };
  const rec0 = PAGES.records;
  if (typeof rec0 === "function") PAGES.records = function () { const h = rec0.apply(this, arguments); return typeof h === "string" && !h.includes('href="#/amistats"') ? h.replace("</section>", `<a class="btn" href="#/amistats">📊 Classement des amis et face-à-face</a></section>`) : h; };
  if (window.TABMAP) { window.TABMAP.apparence = "plus"; window.TABMAP.amistats = "plus"; }
})();
