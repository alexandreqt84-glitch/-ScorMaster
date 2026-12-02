// ScoreMaster v2.31.0 : assistants de manche (Tarot, Cribbage, Skyjo) + photo de la feuille de score.
// OPTIONNELS : deux interrupteurs dans Plus > Paramètres > Préférences (opt "assist" et "photo", éteints par défaut).
// Les assistants CALCULENT et remplissent les cases de la manche : on valide toujours soi-même avec « Valider la manche ».
// La photo sert d'aide à la saisie (affichée au-dessus des cases) : aucune lecture automatique des chiffres (pas de reconnaissance de texte hors ligne).
(function () {
  "use strict";
  const E = Core.esc;
  Core.OPTS.assist = 0; Core.OPTS.photo = 0;

  // ---------------------------------------------------------------- calculs (purs, testés en Node)
  const TAROT = {
    // coef : petite 1, garde 2, garde sans 4, garde contre 6 ; contrat selon le nombre de bouts
    calc(o) {
      const need = [56, 51, 41, 36][o.bouts], diff = o.pts - need, win = diff >= 0, coef = [1, 2, 4, 6][o.contrat];
      let base = (win ? 1 : -1) * (25 + Math.abs(diff)) + (o.petit === 1 ? 10 : o.petit === 2 ? -10 : 0);
      let tot = base * coef;
      tot += (win ? 1 : -1) * [0, 20, 30, 40][o.poignee];
      tot += [0, 400, 200, -200][o.chelem];
      return { need, diff, win, total: tot };
    },
    // répartition : n = nombre de joueurs (3 à 5), t = preneur, a = partenaire (5 joueurs, -1 ou = preneur : seul)
    split(n, t, a, tot) {
      const r = Array(n).fill(0);
      if (n === 5 && a >= 0 && a !== t) { r[t] = 2 * tot; r[a] = tot; for (let i = 0; i < 5; i++) if (i !== t && i !== a) r[i] = -tot; }
      else if (n === 5) { r[t] = 4 * tot; for (let i = 0; i < 5; i++) if (i !== t) r[i] = -tot; }
      else { r[t] = (n - 1) * tot; for (let i = 0; i < n; i++) if (i !== t) r[i] = -tot; }
      return r;
    },
  };
  const CRIB = {
    parse(s) {
      const out = []; for (const w of String(s).toUpperCase().replace(/10/g, "T").split(/[\s,;]+/).filter(Boolean)) {
        const m = w.match(/^([A2-9TJQK])([CDHS♣♦♥♠])$/); if (!m) return null;
        out.push({ r: "A23456789TJQK".indexOf(m[1]) + 1, s: { "♣": "C", "♦": "D", "♥": "H", "♠": "S" }[m[2]] || m[2] });
      } return out;
    },
    // hand = 4 cartes, st = carte retournée, crib = true si c'est la crèche
    score(hand, st, crib) {
      const all = [...hand, st], subs = []; for (let m = 1; m < 32; m++) subs.push(all.filter((_, i) => m >> i & 1));
      const v = c => Math.min(c.r, 10); let fifteens = 0, pairs = 0, runs = 0, flush = 0, nobs = 0;
      subs.forEach(s => { if (s.reduce((a, c) => a + v(c), 0) === 15) fifteens += 2; if (s.length === 2 && s[0].r === s[1].r) pairs += 2; });
      for (let L = 5; L >= 3; L--) {
        const rs = subs.filter(s => s.length === L && [...s].sort((a, b) => a.r - b.r).every((c, i, a) => i === 0 || c.r === a[i - 1].r + 1));
        if (rs.length) { runs = rs.length * L; break; }
      }
      if (hand.every(c => c.s === hand[0].s)) { if (st.s === hand[0].s) flush = 5; else if (!crib) flush = 4; }
      if (hand.some(c => c.r === 11 && c.s === st.s)) nobs = 1;
      return { fifteens, pairs, runs, flush, nobs, total: fifteens + pairs + runs + flush + nobs };
    },
  };
  const SKY = {
    // vals = 12 nombres (3 lignes de 4 colonnes) ; une colonne de 3 valeurs identiques est retirée
    sum(vals) { let t = 0; for (let c = 0; c < 4; c++) { const a = [vals[c], vals[c + 4], vals[c + 8]]; if (!(a[0] === a[1] && a[1] === a[2])) t += a[0] + a[1] + a[2]; } return t; },
    // sums = totaux bruts ; fin = joueur qui a fini : doublé s'il n'a pas strictement le plus petit total et que son total est positif
    final(sums, fin) { return sums.map((s, i) => i === fin && s > 0 && sums.some((o, j) => j !== i && o <= s) ? s * 2 : s); },
  };
  window.SMAssist = { TAROT, CRIB, SKY };

  // ---------------------------------------------------------------- interface
  let photoURL = null, photoOpen = false;
  const sel = (id, opts, cur = 0) => `<select id="${id}">${opts.map((t, i) => `<option value="${i}" ${i === cur ? "selected" : ""}>${E(t)}</option>`).join("")}</select>`;
  const row = (l, f) => `<div class="line x18"><label>${l}</label>${f}</div>`;
  const tarotCard = p => {
    const n = p.joueurs.length, names = p.joueurs;
    return `<details class="card x18" data-x18="tarot"><summary>🧮 Assistant Tarot (calcule la donne)</summary>
      ${row("Preneur", sel("xt-t", names))}${n === 5 ? row("Partenaire", sel("xt-a", ["Seul (aucun)", ...names], 0)) : ""}
      ${row("Contrat", sel("xt-c", ["Petite (×1)", "Garde (×2)", "Garde sans (×4)", "Garde contre (×6)"], 1))}
      ${row("Bouts du preneur", sel("xt-b", ["0 (56 pts)", "1 (51 pts)", "2 (41 pts)", "3 (36 pts)"], 1))}
      ${row("Points du preneur", `<input id="xt-p" type="number" inputmode="numeric" min="0" max="91" placeholder="0 à 91">`)}
      ${row("Petit au bout", sel("xt-pb", ["Personne", "Le preneur", "La défense"]))}
      ${row("Poignée", sel("xt-po", ["Aucune", "Simple (20)", "Double (30)", "Triple (40)"]))}
      ${row("Chelem", sel("xt-ch", ["Aucun", "Annoncé et réussi (+400)", "Non annoncé, réussi (+200)", "Annoncé, raté (−200)"]))}
      <button class="btn main" data-x="tarot">🧮 Calculer et remplir les cases</button><p class="x18out" id="xt-out"></p></details>`;
  };
  const cribCard = p => `<details class="card x18" data-x18="crib"><summary>🧮 Assistant Cribbage (compte une main)</summary>
      ${row("Joueur", sel("xc-j", p.joueurs))}
      ${row("4 cartes", `<input id="xc-h" type="text" placeholder="ex : 5H 5D 5S JC" autocomplete="off">`)}
      ${row("Carte retournée", `<input id="xc-s" type="text" placeholder="ex : 5C" autocomplete="off">`)}
      <label class="x18chk"><input id="xc-cr" type="checkbox"> C'est la crèche</label>
      <small>Valeurs : A 2 … 10 J Q K ; couleurs : C trèfle, D carreau, H cœur, S pique.</small>
      <button class="btn main" data-x="crib">🧮 Compter et ajouter au joueur</button><p class="x18out" id="xc-out"></p></details>`;
  const skyCard = p => `<details class="card x18" data-x18="sky"><summary>🧮 Assistant Skyjo (fin de manche)</summary>
      <small>Pour chaque joueur, écris ses 12 cartes ligne par ligne (3 lignes de 4), séparées par des espaces. Les colonnes de 3 cartes identiques sont retirées.</small>
      ${p.joueurs.map((n, i) => row(E(n), `<input class="xs-v" data-i="${i}" type="text" placeholder="ex : 3 -1 12 0 3 5 7 0 3 2 4 0" autocomplete="off">`)).join("")}
      ${row("A fini la manche", sel("xs-f", ["Personne (pas de doublement)", ...p.joueurs]))}
      <button class="btn main" data-x="sky">🧮 Calculer et remplir les cases</button><p class="x18out" id="xs-out"></p></details>`;
  const photoCard = () => `<section class="card x18"><h2>📷 Photo de la feuille</h2>
      <p><small>Prends en photo ta feuille papier : elle reste affichée ici pendant que tu recopies les scores. Les chiffres ne sont pas lus automatiquement.</small></p>
      <label class="btn">📷 Prendre / choisir une photo<input id="xph" type="file" accept="image/*" capture="environment" hidden></label>
      ${photoURL ? `<img src="${photoURL}" alt="Feuille de score" class="x18img${photoOpen ? " big" : ""}" data-x="zoom"><button class="btn" data-x="rmphoto">🗑️ Retirer la photo</button>` : ""}</section>`;

  const part0 = PAGES.partie;
  PAGES.partie = function () {
    let h = part0.apply(this, arguments); const p = S.cur; if (!p) return h;
    const add = [];
    if (Core.opt("assist")) {
      const g = p.gid;
      if (g === "tarot" && p.joueurs.length >= 3 && p.joueurs.length <= 5) add.push(tarotCard(p));
      if (g === "cribbage") add.push(cribCard(p));
      if (g === "skyjo") add.push(skyCard(p));
    }
    if (Core.opt("photo")) add.unshift(photoCard());
    if (!add.length) return h;
    // on place les aides juste avant la carte « Nouvelle manche »
    const k = h.indexOf('<section class="card"><h2>' + (S.edit !== null && S.edit !== undefined ? "✏️" : "➕"));
    return k >= 0 ? h.slice(0, k) + add.join("") + h.slice(k) : h + add.join("");
  };

  const fill = vals => { const ins = [...document.querySelectorAll(".sc")]; vals.forEach((v, i) => { if (ins[i]) { ins[i].value = v; ins[i].dispatchEvent(new Event("input", { bubbles: true })); } }); };
  const $v = id => document.getElementById(id), num = id => Number($v(id).value);
  const out = (id, t, ok = true) => { const e = $v(id); if (e) { e.textContent = t; e.style.color = ok ? "" : "#fca5a5"; } };
  const sg = n => (n > 0 ? "+" : "") + n;

  document.addEventListener("click", e => {
    const b = e.target.closest("[data-x]"); if (!b) return; const p = S.cur; if (!p) return; const x = b.dataset.x;
    if (x === "tarot") {
      const pts = $v("xt-p").value; if (pts === "" || num("xt-p") < 0 || num("xt-p") > 91) return out("xt-out", "Entre les points du preneur (0 à 91).", false);
      const r = TAROT.calc({ pts: num("xt-p"), bouts: num("xt-b"), contrat: num("xt-c"), petit: num("xt-pb"), poignee: num("xt-po"), chelem: num("xt-ch") });
      const t = num("xt-t"), a = $v("xt-a") ? num("xt-a") - 1 : -1, v = TAROT.split(p.joueurs.length, t, a, r.total);
      fill(v); out("xt-out", `${r.win ? "✅ Contrat réussi" : "❌ Contrat chuté"} de ${Math.abs(r.diff)} (il fallait ${r.need}). Valeur de la donne : ${sg(r.total)}. Cases remplies : ${v.map((s, i) => p.joueurs[i] + " " + sg(s)).join(", ")}. Vérifie puis valide la manche.`);
    } else if (x === "crib") {
      const hand = CRIB.parse($v("xc-h").value), st = CRIB.parse($v("xc-s").value);
      if (!hand || hand.length !== 4 || !st || st.length !== 1) return out("xc-out", "Écris 4 cartes puis la carte retournée (ex : 5H 5D 5S JC et 5C).", false);
      const r = CRIB.score(hand, st[0], $v("xc-cr").checked), j = num("xc-j"), ins = document.querySelectorAll(".sc");
      if (ins[j]) { ins[j].value = (Number(ins[j].value) || 0) + r.total; ins[j].dispatchEvent(new Event("input", { bubbles: true })); }
      out("xc-out", `${r.total} point${r.total > 1 ? "s" : ""} : quinzes ${r.fifteens}, paires ${r.pairs}, suites ${r.runs}, couleur ${r.flush}, valet ${r.nobs}. Ajouté à ${p.joueurs[j]}.`);
    } else if (x === "sky") {
      const sums = [], rows = [...document.querySelectorAll(".xs-v")];
      for (const i of rows) {
        const v = i.value.trim().split(/\s+/).filter(Boolean).map(Number);
        if (v.length === 0) { sums.push(null); continue; }
        if (v.length !== 12 || v.some(n => !Number.isFinite(n) || n < -2 || n > 12)) return out("xs-out", "Chaque joueur doit avoir 12 cartes entre −2 et 12.", false);
        sums.push(SKY.sum(v));
      }
      if (sums.some(s => s === null)) return out("xs-out", "Remplis les 12 cartes de chaque joueur.", false);
      const f = num("xs-f") - 1, fin = SKY.final(sums, f); fill(fin);
      out("xs-out", `Totaux : ${fin.map((s, i) => p.joueurs[i] + " " + s).join(", ")}${f >= 0 && fin[f] !== sums[f] ? " (doublé pour celui qui a fini)" : ""}. Vérifie puis valide la manche.`);
    } else if (x === "zoom") { photoOpen = !photoOpen; b.classList.toggle("big", photoOpen); }
    else if (x === "rmphoto") { if (photoURL) URL.revokeObjectURL(photoURL); photoURL = null; photoOpen = false; draw(); }
  });
  document.addEventListener("change", e => {
    if (e.target.id !== "xph" || !e.target.files || !e.target.files[0]) return;
    if (photoURL) URL.revokeObjectURL(photoURL); photoURL = URL.createObjectURL(e.target.files[0]); photoOpen = false; draw();
  });
})();
