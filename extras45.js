// ScoreMaster v2.84.0 : RECORDS ENTRE AMIS + accueil simplifié.
//  - chaque partie jouable terminée enregistre le score de chaque joueur (hors ordinateurs) : top 8 par jeu, synchronisé comme les autres réglages (Core.set "rec.<jeu>")
//  - page #/records : classement par jeu, bouton « Défier un ami » (partage « Bats mon score de X à ... »), dans Plus > Entre amis
//  - accueil : les cartes « Défis », « Salon » et « Records » sont regroupées en UNE carte « Entre amis » (moins de défilement)
(function () {
  "use strict";
  if (typeof PAGES === "undefined" || typeof ACTIONS === "undefined" || typeof Core === "undefined") return;
  const E = Core.esc, KEEP = 8;
  const st = document.createElement("style");
  st.textContent = ".rcg>summary{list-style:none;display:flex;align-items:center;gap:12px;cursor:pointer}.rcg>summary::-webkit-details-marker{display:none}.rcg>summary::before{display:none!important}.rcg>summary::after{content:'›';font-size:26px;opacity:.6;transition:transform .2s}.rcg[open]>summary::after{transform:rotate(90deg)}.rcg .zico{width:48px;height:48px;border-radius:15px;display:grid;place-items:center;font-size:27px;background:linear-gradient(135deg,var(--a1,#e11d48),var(--a2,#f59e0b));box-shadow:0 4px 12px rgba(0,0,0,.25);flex:none}.rcg .zmid{flex:1;min-width:0}.rcg .zmid b{display:block;font-size:17px}.rcg .zmid small{opacity:.8}.rcg .zpill{font-weight:900;font-size:21px;padding:6px 14px;border-radius:99px;background:rgba(127,127,127,.2)}.rcg .zrows{margin-top:12px}.rrow{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid rgba(127,127,127,.2)}.rrow .zrk{width:30px;text-align:center;font-size:20px}.rrow .zrn{flex:1;min-width:0}.rrow .zrn b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rrow .zrn small{opacity:.7;font-size:12px}.rrow .zbar{display:block;height:6px;border-radius:3px;background:rgba(127,127,127,.22);margin-top:6px;overflow:hidden}.rrow .zbar u{display:block;height:100%;border-radius:3px;background:linear-gradient(90deg,var(--a1,#e11d48),var(--a2,#f59e0b));text-decoration:none}.rrow em{font-style:normal;font-weight:900;font-size:19px}";
  document.head.appendChild(st);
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
    return head + ids.map(({ id, g, list }, gi) => {
      const low = !!g.low, L = sorted(list, low), top = L[0], best = low ? Math.min(...L.map(x => x.s)) : Math.max(...L.map(x => x.s));
      const pct = x => !isFinite(x.s) ? 8 : low ? (x.s > 0 ? Math.max(8, Math.round(100 * best / x.s)) : 100) : (best > 0 ? Math.max(8, Math.round(100 * x.s / best)) : 8);
      return `<details class="card rcg" ${gi === 0 ? "open" : ""}><summary><span class="zico">${E(g.emoji || "🎲")}</span><span class="zmid"><b>${E(g.name)}</b><small>🥇 ${E(top.n)} · ${L.length} score${L.length > 1 ? "s" : ""}</small></span><span class="zpill">${top.s}</span></summary>
        <div class="zrows">${L.map((x, k) => `<div class="rrow"><span class="zrk">${["🥇", "🥈", "🥉"][k] || k + 1}</span><span class="zrn"><b>${E(x.n)}</b><small>${fmtD(x.d)}</small><i class="zbar"><u style="width:${pct(x)}%"></u></i></span><em>${x.s}</em></div>`).join("")}</div>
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
      const card = `<section class="card"><h2>🧑‍🤝‍🧑 Entre amis</h2><div class="shortg" style="grid-template-columns:repeat(3,1fr)">${hasD && PAGES.defis ? `<a href="#/defis"><i>🤝</i><span>Défis</span></a>` : ""}<a href="${sHref}"><i>👥</i><span>${E(sLab)}</span></a>${PAGES.records ? `<a href="#/records"><i>🏅</i><span>Records</span></a>` : ""}</div></section>`;
      const k = h.indexOf("</section>", h.indexOf("⚡ Raccourcis")); return k > 0 ? h.slice(0, k + 10) + card + h.slice(k + 10) : h + card;
    } catch (e) { return h; }
  };
})();
