// ScoreMaster v2.15.0 : SAISONS MENSUELLES et RIVALITÉS. Chargé après titres.js.
// Saison = un mois civil. Le classement du mois = les points de Gloire gagnés dans les parties terminées ce mois-là.
// Un mois terminé (au moins 2 joueurs et 5 parties) donne des titres PERMANENTS : « Champion · déc. 2026 », « Vice-champion · … », « Podium · … ».
// Rivalités : pour chaque adversaire, ton bilan face à lui (victoires / nuls / défaites), ton « Némésis » (celui qui te bat le plus),
// ton « Souffre-douleur » (celui que tu bats le plus) et un bouton « Revanche » qui relance la dernière partie jouée ensemble.
(function () {
  "use strict";
  const E = Core.esc, K = Core.norm;
  const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const MC = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  const myNom = () => (Core.me().nom || "").trim();
  const ym = d => { const x = new Date(d); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0"); };
  const label = (k, short) => { const [y, m] = k.split("-"); return (short ? MC : MOIS)[+m - 1] + " " + y; };
  const hist = () => Core.hist || [];

  // ---------- saisons ----------
  function board(h, key) {
    const games = h.filter(p => p.fini && ym(p.date) === key);
    const rows = Core.stats(games).filter(r => r.jouees > 0).sort((a, b) => b.pg - a.pg || b.victoires - a.victoires || a.nom.localeCompare(b.nom, "fr"));
    return { games: games.length, rows };
  }
  const monthsOf = h => [...new Set(h.filter(p => p.fini).map(p => ym(p.date)))].sort().reverse();
  const MINJ = 2, MING = 5;
  // titres de saison gagnés (mois terminés seulement, 24 derniers mois)
  function titles(h, nom) {
    const out = [], cur = ym(new Date()), k = K(nom);
    monthsOf(h).filter(m => m < cur).slice(0, 24).forEach(m => {
      const b = board(h, m); if (b.rows.length < MINJ || b.games < MING) return;
      const pos = b.rows.findIndex(r => K(r.nom) === k); if (pos < 0 || pos > 2) return;
      const T = [["🥇", "Champion", 3], ["🥈", "Vice-champion", 2], ["🥉", "Podium", 1]][pos];
      out.push({ id: "x:sea:" + m, src: "x", e: T[0], n: (T[1] + " · " + label(m, true)).slice(0, 30), d: "Terminer " + (pos + 1) + (pos ? "e" : "er") + " de la saison de " + label(m), ok: true, pr: [1, 1], r: T[2] });
    });
    return out;
  }

  // ---------- rivalités (face-à-face) ----------
  function h2h(h, nom) {
    const k = K(nom), out = {};
    Core.explode(h).filter(p => p.fini && !p.coop).sort((a, b) => new Date(a.date) - new Date(b.date)).forEach(p => {
      const i = p.joueurs.findIndex(n => K(n) === k); if (i < 0) return;
      const rk = Core.rank(p, Core.totals(p)).rk;
      p.joueurs.forEach((n, j) => {
        const kk = K(n); if (j === i || !kk || kk === k) return;
        if (p.teamOf && p.teamOf[i] === p.teamOf[j]) return;                 // coéquipier, pas adversaire
        const o = out[kk] || (out[kk] = { k: kk, nom: n.trim(), g: 0, w: 0, d: 0, l: 0, rev: 0, prev: "", last: "", gid: "" });
        const r = rk[i] < rk[j] ? "W" : rk[i] > rk[j] ? "L" : "N";
        o.g++; if (r === "W") o.w++; else if (r === "L") o.l++; else o.d++;
        if (o.prev === "L" && r === "W") o.rev++;
        o.prev = o.last = r; o.gid = p.id;
      });
    });
    return out;
  }
  function stats(h, nom) {
    const l = Object.values(h2h(h, nom));
    return { maxG: Math.max(0, ...l.map(o => o.g)), maxW: Math.max(0, ...l.map(o => o.w)), rev: l.reduce((a, o) => a + o.rev, 0) };
  }
  const nemesis = l => l.filter(o => o.g >= 5 && o.l > o.w && o.l / o.g >= 0.55).sort((a, b) => (b.l - b.w) / b.g - (a.l - a.w) / a.g)[0];
  const souffre = l => l.filter(o => o.g >= 5 && o.w > o.l && o.w / o.g >= 0.6).sort((a, b) => (b.w - b.l) / b.g - (a.w - a.l) / a.g)[0];
  window.Seasons = { titles, board, label };
  window.Rivals = { h2h, stats };

  // ---------- pages ----------
  const back = `<a class="back" href="#/hub/amis">← Entre amis</a>`;
  const noname = t => `${back}<section class="card empty"><h1>${t}</h1><p>Ajoute ton nom dans ton profil et joue quelques parties pour voir ça apparaître.</p><a class="btn main" href="#/profil">Mon profil</a></section>`;
  PAGES.saisons = function () {
    const nom = myNom(); if (!nom) return noname("📅 Saisons");
    const h = hist(), now = new Date(), cur = ym(now), b = board(h, cur), left = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate();
    const pos = b.rows.findIndex(r => K(r.nom) === K(nom)), medal = i => ["🥇", "🥈", "🥉"][i] || (i + 1) + ".";
    const rows = b.rows.slice(0, 10).map((r, i) => `<div class="row ${K(r.nom) === K(nom) ? "me" : ""}"><span>${medal(i)} <b>${E(r.nom)}</b><small style="display:block;opacity:.7">${r.jouees} partie${r.jouees > 1 ? "s" : ""} · ${r.victoires} victoire${r.victoires > 1 ? "s" : ""}</small></span><b>${r.pg} ⭐</b></div>`).join("");
    const past = monthsOf(h).filter(m => m < cur).slice(0, 12).map(m => {
      const pb = board(h, m), valid = pb.rows.length >= MINJ && pb.games >= MING, mp = pb.rows.findIndex(r => K(r.nom) === K(nom));
      return `<div class="row"><span><b>${label(m)}</b><small style="display:block;opacity:.7">${valid ? "🥇 " + E(pb.rows[0].nom) + " · " + pb.games + " parties" : "Saison trop calme (il faut 2 joueurs et " + MING + " parties)"}</small></span><b>${mp >= 0 && valid ? (mp < 3 ? ["🥇", "🥈", "🥉"][mp] : (mp + 1) + "e") : "—"}</b></div>`;
    }).join("");
    const mine = titles(h, nom);
    return `${back}<section class="card"><h1>📅 Saison de ${label(cur)}</h1>
      <p>${b.games ? b.games + " partie" + (b.games > 1 ? "s" : "") + " ce mois-ci" : "Aucune partie ce mois-ci"} · encore <b>${left}</b> jour${left > 1 ? "s" : ""}</p>
      <p><small>${pos >= 0 ? "Tu es <b>" + (pos + 1) + (pos ? "e" : "er") + "</b> sur " + b.rows.length + "." : "Joue une partie pour entrer au classement du mois."} Finis dans le top 3 à la fin du mois pour gagner un titre de saison.</small></p></section>
      <section class="card"><h2>🏁 Classement du mois</h2>${rows || "<p class='empty'><small>Personne n'a encore joué ce mois-ci.</small></p>"}</section>
      <section class="card"><h2>🎖️ Mes titres de saison</h2>${mine.length ? mine.map(t => `<div class="row"><span>${t.e} <b>${E(t.n)}</b></span></div>`).join("") + `<a class="btn" href="#/titres">Les équiper</a>` : "<p><small>Aucun pour l'instant : termine dans le top 3 d'un mois complet.</small></p>"}</section>
      <section class="card"><h2>🗓️ Saisons passées</h2>${past || "<p class='empty'><small>Les mois terminés apparaîtront ici.</small></p>"}</section>`;
  };
  PAGES.rivalites = function () {
    const nom = myNom(); if (!nom) return noname("🤺 Rivalités");
    const l = Object.values(h2h(hist(), nom)).sort((a, b) => b.g - a.g), nm = nemesis(l), sd = souffre(l);
    const chip = r => r === "W" ? "🏆 dernière : victoire" : r === "L" ? "😖 dernière : défaite" : "🤝 dernière : nul";
    const row = o => { const pw = Math.round(100 * o.w / o.g), pl = Math.round(100 * o.l / o.g), pd = 100 - pw - pl;
      return `<section class="card"><h2>${nm && nm.k === o.k ? "😈 " : sd && sd.k === o.k ? "🎯 " : ""}${E(o.nom)}</h2>
        <p><b>${o.w}</b> V · <b>${o.d}</b> N · <b>${o.l}</b> D <small>sur ${o.g} partie${o.g > 1 ? "s" : ""}</small></p>
        <div style="display:flex;height:10px;border-radius:99px;overflow:hidden;background:rgba(255,255,255,.1)"><i style="width:${pw}%;background:#34d399"></i><i style="width:${pd}%;background:#9aa3b2"></i><i style="width:${pl}%;background:#f87171"></i></div>
        <p><small>${nm && nm.k === o.k ? "😈 Ton Némésis : il te bat le plus souvent. " : sd && sd.k === o.k ? "🎯 Ton souffre-douleur : tu le bats le plus souvent. " : ""}${chip(o.last)}${o.rev ? " · " + o.rev + " revanche" + (o.rev > 1 ? "s" : "") + " réussie" + (o.rev > 1 ? "s" : "") : ""}</small></p>
        <button class="btn main" data-a="rivrev" data-v="${E(o.k)}">⚔️ Revanche</button></section>`; };
    return `${back}<section class="card"><h1>🤺 Rivalités</h1><p><small>Ton bilan face à chaque adversaire, d'après toutes vos parties. Un Némésis ou un souffre-douleur apparaît à partir de 5 parties ensemble.</small></p></section>${l.slice(0, 12).map(row).join("") || `<section class="card empty"><p>Joue des parties contre d'autres joueurs : tes rivalités apparaîtront ici.</p></section>`}`;
  };
  if (typeof NEED !== "undefined") ["saisons", "rivalites"].forEach(k => NEED.includes(k) || NEED.push(k));
  window.TABMAP = window.TABMAP || {}; window.TABMAP.saisons = "plus"; window.TABMAP.rivalites = "plus";

  // revanche : relance la dernière partie jouée avec cet adversaire (mêmes joueurs, mêmes réglages), manches vides
  ACTIONS.rivrev = k => {
    const o = h2h(hist(), myNom())[k]; if (!o) return;
    const p = hist().find(x => x.id === o.gid); if (!p) return FX.toast("Partie introuvable");
    Core.setMode(p.mode === "autres" ? "autres" : "cartes");
    S.cur = { ...p, victoire: undefined, id: Core.uid(), manches: [], fini: false, date: new Date().toISOString() }; S.edit = null; save();
    FX.toast("⚔️ Revanche contre " + o.nom + " !"); location.hash = "#/partie";
  };
})();
