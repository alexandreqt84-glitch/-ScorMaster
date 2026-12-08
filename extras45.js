// ScoreMaster v2.84.0 : RECORDS ENTRE AMIS + accueil simplifié.
//  - chaque partie jouable terminée enregistre le score de chaque joueur (hors ordinateurs) : top 8 par jeu, synchronisé comme les autres réglages (Core.set "rec.<jeu>")
//  - page #/records : classement par jeu, bouton « Défier un ami » (partage « Bats mon score de X à ... »), dans Plus > Entre amis
//  - accueil : les cartes « Défis », « Salon » et « Records » sont regroupées en UNE carte « Entre amis » (moins de défilement)
(function () {
  "use strict";
  if (typeof PAGES === "undefined" || typeof ACTIONS === "undefined" || typeof Core === "undefined") return;
  const E = Core.esc, KEEP = 8;
  const isBot = n => /^🤖|ordinateur/i.test(String(n));
  const gameOf = id => { try { return findGame(id); } catch (e) { return null; } };
  const recKeys = () => { try { const s = Core._load(); return Object.keys(s).filter(k => k.startsWith("rec.") && Array.isArray(s[k].v) && s[k].v.length).map(k => k.slice(4)); } catch (e) { return []; } };
  const sorted = (arr, low) => arr.slice().sort((a, b) => low ? a.s - b.s : b.s - a.s || a.d - b.d);

  function logRec(g, r) {
    try {
      if (!g || !r || !Array.isArray(r.scores) || !r.scores.length) return;
      const names = r.names || [], low = !!(r.low ?? g.low), add = [];
      if (r.scores.length === 1) { if (r.win === false || !names[0] || isBot(names[0])) return; add.push({ n: String(names[0]), s: Number(r.scores[0]), d: Date.now() }); }
      else if (r.scores.length === names.length) names.forEach((n, i) => { if (!isBot(n) && n && isFinite(r.scores[i])) add.push({ n: String(n), s: Number(r.scores[i]), d: Date.now() }); });
      if (!add.length) return;
      const old = Core.get("rec." + g.id); const list = sorted((Array.isArray(old) ? old : []).concat(add), low).slice(0, KEEP);
      Core.set("rec." + g.id, list);
    } catch (e) { console.error(e); }
  }
  if (typeof window.endPlay === "function") {                      // enveloppe la fin de partie jouable
    const e0 = window.endPlay;
    window.endPlay = function (g, r) { const x = e0.apply(this, arguments); logRec(g, S.res || r); return x; };
  }

  const fmtD = t => { try { return new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }); } catch (e) { return ""; } };
  PAGES.records = function () {
    const ids = recKeys().map(id => ({ id, g: gameOf(id), list: Core.get("rec." + id) })).filter(x => x.g);
    const head = `<a class="back" href="#/">← Accueil</a><section class="card"><h1>🏅 Records entre amis</h1><p><small>Les meilleurs scores de chaque jeu jouable dans l'appli, par joueur. Joue pour entrer dans le classement, puis défie un ami !</small></p></section>`;
    if (!ids.length) return head + `<section class="card empty"><p>Aucun record pour l'instant. Lance un jeu marqué ▶️ (Perudo, Tape-taupe, Fermer la boîte…) : ton score apparaîtra ici.</p><a class="btn main" href="#/nouvelle">🎮 Choisir un jeu</a></section>`;
    return head + ids.map(({ id, g, list }) => {
      const low = !!g.low, L = sorted(list, low), top = L[0];
      return `<details class="card"><summary>${E(g.emoji || "🎲")} <b>${E(g.name)}</b> · 🥇 ${E(top.n)} <b>${top.s}</b></summary>
        ${L.map((x, k) => `<div class="salr"><span>${["🥇", "🥈", "🥉"][k] || k + 1}</span><b>${E(x.n)}</b><small>${fmtD(x.d)}</small><em>${x.s}</em></div>`).join("")}
        <button class="btn" data-a="recshare" data-v="${E(id)}">📣 Défier un ami</button></details>`;
    }).join("") + `<section class="card"><button class="btn danger" data-a="recreset">🗑️ Effacer tous les records</button></section>`;
  };
  ACTIONS.recshare = async id => {
    const g = gameOf(id), l = Core.get("rec." + id); if (!g || !Array.isArray(l) || !l.length) return;
    const t = sorted(l, !!g.low)[0], txt = `${g.emoji || "🎲"} ${t.n} a fait ${t.s} à ${g.name} sur ScoreMaster : tu fais mieux ?`, u = location.origin + location.pathname;
    try { if (navigator.share) await navigator.share({ title: "Défi ScoreMaster", text: txt, url: u }); else { await navigator.clipboard.writeText(txt + "\n" + u); alert("Défi copié : colle-le dans ta conversation."); } } catch (e) {}
  };
  ACTIONS.recreset = () => { if (!confirm("Effacer tous les records entre amis ? Tes records personnels (🏅 solo) ne changent pas.")) return; recKeys().forEach(id => Core.set("rec." + id, [])); draw(); };

  // menu Plus > rubrique « Entre amis » : ajoute le lien vers les records
  const hub0 = PAGES.hub;
  if (typeof hub0 === "function") PAGES.hub = function () {
    let h = hub0.apply(this, arguments);
    try {
      const id = decodeURIComponent(location.hash.slice(2).split("/")[1] || "");
      if (id === "amis" && typeof h === "string" && !h.includes('href="#/records"')) { const k = h.lastIndexOf("</section>"); if (k > 0) h = h.slice(0, k) + `<a href="#/records"><i>🏅</i><span>Records entre amis<small>Meilleurs scores de chaque jeu, par joueur</small></span><u>›</u></a>` + h.slice(k); }
    } catch (e) {}
    return h;
  };
  if (window.TABMAP) window.TABMAP.records = "plus";

  // accueil : une seule carte « Entre amis »
  const h0 = PAGES[""];
  if (typeof h0 === "function") PAGES[""] = function () {
    let h = h0.apply(this, arguments);
    try {
      if (typeof h !== "string") return h;
      const reD = /<section class="card nav"><a href="#\/defis">[\s\S]*?<\/section>/, reS = /<section class="card nav"><a href="#\/(?:salon[^"]*|partie)"><i>👥<\/i>[\s\S]*?<\/section>/;
      const hasD = reD.test(h), hasS = reS.test(h); if (!hasD && !hasS) return h;
      let host = null, g = null; try { host = JSON.parse(localStorage.getItem("sm_salon_h") || "null"); g = JSON.parse(localStorage.getItem("sm_salon_g") || "null"); } catch (e) {}
      const sHref = host ? "#/partie" : g ? "#/salon/" + g.code : "#/salon", sLab = host ? "Mon salon" : g ? "Salon " + g.code : "Salon";
      h = h.replace(reD, "").replace(reS, "");
      const card = `<section class="card"><h2>🧑‍🤝‍🧑 Entre amis</h2><div class="shortg">${hasD && PAGES.defis ? `<a href="#/defis"><i>🤝</i><span>Défis</span></a>` : ""}<a href="${sHref}"><i>👥</i><span>${E(sLab)}</span></a>${PAGES.records ? `<a href="#/records"><i>🏅</i><span>Records</span></a>` : ""}</div></section>`;
      const k = h.indexOf("</section>", h.indexOf("⚡ Raccourcis")); return k > 0 ? h.slice(0, k + 10) + card + h.slice(k + 10) : h + card;
    } catch (e) { return h; }
  };
})();
