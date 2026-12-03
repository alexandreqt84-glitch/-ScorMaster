// ScoreMaster v2.40.0 : page « Mes graphiques » (#/graphiques) : parties et victoires par mois (12 mois), taux de victoire par jeu, répartition des résultats. Graphiques SVG, sans bibliothèque.
(function () {
  "use strict";
  if (typeof PAGES === "undefined") return;
  const E = Core.esc, MC = ["janv", "févr", "mars", "avr", "mai", "juin", "juil", "août", "sept", "oct", "nov", "déc"];
  const hist = () => { try { return Core.hist || S.hist || []; } catch (e) { return []; } };
  const back = `<a class="back" href="#/hub/resultats">← Mes résultats</a>`;
  function monthly(mine, now) {
    const out = []; for (let i = 11; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); out.push({ k: d.getFullYear() * 12 + d.getMonth(), l: MC[d.getMonth()], n: 0, v: 0 }); }
    mine.forEach(g => { const d = new Date(g.date), k = d.getFullYear() * 12 + d.getMonth(), m = out.find(x => x.k === k); if (m) { m.n++; if (g.res === "V") m.v++; } });
    return out;
  }
  const bars = m => {
    const W = 340, H = 150, top = 14, base = H - 22, mx = Math.max(1, ...m.map(x => x.n)), bw = W / m.length;
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Parties et victoires par mois" style="max-width:100%">` + m.map((x, i) => {
      const h = (base - top) * x.n / mx, hv = (base - top) * x.v / mx, X = i * bw + bw * .18, w = bw * .64;
      return `<rect x="${X}" y="${base - h}" width="${w}" height="${h}" rx="3" fill="currentColor" opacity=".3"/><rect x="${X}" y="${base - hv}" width="${w}" height="${hv}" rx="3" fill="#2ecc71"/>` +
        (x.n ? `<text x="${X + w / 2}" y="${base - h - 3}" font-size="9" text-anchor="middle" fill="currentColor">${x.n}</text>` : "") +
        `<text x="${X + w / 2}" y="${H - 8}" font-size="9" text-anchor="middle" fill="currentColor">${x.l}</text>`;
    }).join("") + `</svg>`;
  };
  PAGES.graphiques = function () {
    const nom = ((Core.me() || {}).nom || "").trim();
    if (!nom) return `${back}<section class="card empty"><p>Crée ton profil pour voir tes graphiques.</p><a class="btn main" href="#/profil">👤 Mon profil</a></section>`;
    const mine = Core.profil(hist(), nom).mine;
    if (!mine.length) return `${back}<section class="card empty"><h1>📊 Mes graphiques</h1><p>Termine une partie sous le nom <b>${E(nom)}</b> pour voir tes graphiques.</p><a class="btn main" href="#/nouvelle">🎮 Jouer</a></section>`;
    const m = monthly(mine, new Date()), tot = m.reduce((s, x) => s + x.n, 0), vic = m.reduce((s, x) => s + x.v, 0);
    const R = { V: 0, E: 0, D: 0, S: 0 }; mine.forEach(g => { R[g.res] = (R[g.res] || 0) + 1; });
    const multi = R.V + R.E + R.D, pc = x => multi ? Math.round(100 * x / multi) : 0;
    const by = {}; mine.filter(g => g.res !== "S").forEach(g => { const o = by[g.jeu] = by[g.jeu] || { n: 0, v: 0, e: g.emoji }; o.n++; if (g.res === "V") o.v++; });
    const jeux = Object.entries(by).filter(([, o]) => o.n >= 3).map(([j, o]) => ({ j, ...o, p: Math.round(100 * o.v / o.n) })).sort((a, b) => b.p - a.p || b.n - a.n).slice(0, 8);
    return `${back}<section class="card"><h1>📊 Mes graphiques</h1><p><small>Calculés à partir de tes parties terminées (${E(nom)}).</small></p></section>
      <section class="card"><h2>📅 12 derniers mois</h2>${bars(m)}<p><small>Gris : parties jouées · vert : victoires. Total : ${tot} partie${tot > 1 ? "s" : ""}, ${vic} victoire${vic > 1 ? "s" : ""}.</small></p></section>
      <section class="card"><h2>⚖️ Mes résultats</h2>${multi ? `<div style="display:flex;height:22px;border-radius:11px;overflow:hidden" role="img" aria-label="Victoires ${pc(R.V)} %, égalités ${pc(R.E)} %, défaites ${pc(R.D)} %"><i style="width:${pc(R.V)}%;background:#2ecc71"></i><i style="width:${pc(R.E)}%;background:#f1c40f"></i><i style="flex:1;background:#e74c3c"></i></div>
        <p>🟩 Victoires ${R.V} (${pc(R.V)} %) · 🟨 Égalités ${R.E} · 🟥 Défaites ${R.D}</p>${R.S ? `<p><small>${R.S} partie${R.S > 1 ? "s" : ""} en solo non comptée${R.S > 1 ? "s" : ""}.</small></p>` : ""}` : `<p><small>Joue une partie à plusieurs pour voir tes résultats.</small></p>`}</section>
      <section class="card"><h2>🎯 Taux de victoire par jeu</h2>${jeux.length ? jeux.map(o => `<div style="margin:8px 0"><div style="display:flex;justify-content:space-between"><span>${o.e || "🎲"} ${E(o.j)}</span><b>${o.p} %</b></div><div style="height:10px;border-radius:5px;background:rgba(127,127,127,.25)"><i style="display:block;height:100%;width:${Math.max(3, o.p)}%;border-radius:5px;background:#2ecc71"></i></div><small>${o.v} victoire${o.v > 1 ? "s" : ""} sur ${o.n}</small></div>`).join("") : `<p><small>Joue au moins 3 parties à plusieurs au même jeu pour voir ton taux de victoire.</small></p>`}</section>`;
  };
  if (typeof NEED !== "undefined" && !NEED.includes("graphiques")) NEED.push("graphiques");
  window.SMGraph = { monthly };
})();
