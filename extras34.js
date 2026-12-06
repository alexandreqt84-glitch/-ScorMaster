// ScoreMaster v2.70.4 : IMPORT EXCEL — fichier de n'importe quelle taille, PLUSIEURS parties à la suite, dates/heures lues si présentes.
// Disposition reconnue (n'importe où dans la feuille, n'importe quelle colonne de départ) :
//   ligne d'en-tête :  [jeu] | Anto | Alex | Sof | Did | Totaux | Anto | ...   (noms jusqu'à « Totaux » ou la 1re case vide)
//   lignes suivantes : [n° de manche] | score | score | score | score
//   Une date et/ou une heure (case Date Excel, « 12/03/2026 », « 20h30 », « 21:15 ») sur la ligne d'en-tête ou juste au-dessus est utilisée pour la partie.
// Chaque partie devient une vraie partie terminée : Gloire, XP, niveaux, succès, classement. Ré-importer le même fichier ne crée pas de doublons.
(function () {
  "use strict";
  if (typeof PAGES === "undefined" || typeof ACTIONS === "undefined" || !window.SM_ADM) return;
  const ADM = window.SM_ADM, E = s => Core.esc(String(s));
  const IMP = { games: [], warn: [], file: "", busy: false };

  function loadXLSX() {
    return new Promise((res, rej) => {
      if (typeof XLSX !== "undefined") return res();
      const s = document.createElement("script");
      s.src = "https://cdn.sheetjs.com/xlsx-0.20.2/package/dist/xlsx.full.min.js";
      s.onload = () => res(); s.onerror = () => rej(new Error("Impossible de charger la librairie Excel (connexion internet nécessaire pour cet import)."));
      document.head.appendChild(s);
    });
  }

  const admin0 = PAGES.admin;
  PAGES.admin = function () {
    const h = admin0.apply(this, arguments);
    if (location.hash === "#/admin/danger" && ADM.authorized() && !/id="excelFile"/.test(h)) {
      return h.replace('<section class="card danger"><h2>🗑️ Supprimer toutes les parties</h2>',
        `<section class="card"><h2>📥 Importer un fichier Excel de parties</h2>
          <p class="hint">Fichier de n'importe quelle taille, avec autant de parties que tu veux à la suite (toutes les feuilles sont lues) : nom du jeu + noms des joueurs sur une ligne, puis une ligne par manche. Si une date ou une heure est écrite sur la ligne du jeu (ou juste au-dessus), elle est utilisée. Toutes les parties comptent pour la Gloire, l'XP, les niveaux et le classement. Ré-importer le même fichier ne crée pas de doublons.</p>
          <input type="file" id="excelFile" accept=".xlsx,.xlsm,.xls,.csv" style="margin-bottom:10px">
          <label class="hint" style="display:block;margin:6px 0">Date par défaut (parties sans date dans le fichier) : <input type="date" id="excelDate" value="${new Date().toISOString().slice(0, 10)}"></label>
          <label class="hint" style="display:block;margin:6px 0"><input type="checkbox" id="excelLow"> Pour les jeux inconnus du site : le plus petit score gagne</label>
          <button class="btn" data-a="admxlread">🔍 Lire le fichier (aperçu)</button>
          <div id="excelMsg" class="hint" style="margin-top:10px"></div>
        </section>
        <section class="card danger"><h2>🗑️ Supprimer toutes les parties</h2>`);
    }
    return h;
  };

  // ---------- cellules ----------
  const isD = v => v instanceof Date && !isNaN(v);
  const isTot = v => /^(totaux?|points?|scores?|total)\b/i.test(String(v).trim());
  const num = v => { if (isD(v)) return NaN; if (typeof v === "number") return Number.isFinite(v) ? v : NaN; const s = String(v).replace(/\u2212/g, "-").replace(",", ".").trim(); return s === "" ? NaN : Number(s); };
  const blank = v => v === "" || v === null || v === undefined;
  const txt = v => !blank(v) && !isD(v) && isNaN(num(v));
  // date / heure trouvées dans une cellule : { d:{y,m,d}, t:{h,mi} }
  function when(v, o) {
    if (isD(v)) { const y = v.getFullYear(); if (y < 1950) o.t = o.t || { h: v.getHours(), mi: v.getMinutes() }; else { o.d = o.d || { y, m: v.getMonth() + 1, d: v.getDate() }; if (v.getHours() || v.getMinutes()) o.t = o.t || { h: v.getHours(), mi: v.getMinutes() }; } return; }
    if (typeof v !== "string") return;
    const s = v.trim();
    let m = s.match(/(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/);
    if (m) { let y = +m[3]; if (y < 100) y += 2000; if (+m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31) o.d = o.d || { y, m: +m[2], d: +m[1] }; }
    else { m = s.match(/(\d{4})-(\d{2})-(\d{2})/); if (m) o.d = o.d || { y: +m[1], m: +m[2], d: +m[3] }; }
    m = s.match(/(?:^|\D)(\d{1,2})\s*(?:h|:)\s*(\d{2})?(?:\D|$)/i);
    if (m && +m[1] < 24 && !(o.t)) o.t = { h: +m[1], mi: +(m[2] || 0) };
  }

  // ---------- analyse d'une feuille ----------
  async function parseRows(rows, sheet, out, warn) {
    let cur = null;
    const close = () => { if (cur && cur.manches.length) out.push(cur); cur = null; };
    for (let i = 0; i < rows.length; i++) {
      if (i % 4000 === 3999) await tick();
      const row = rows[i] || [], nxt = rows[i + 1] || [];
      // colonne du numéro de manche = 1re case non vide de la ligne suivante, si c'est un nombre
      let nc = -1; for (let j = 0; j < nxt.length; j++) if (!blank(nxt[j])) { nc = !isNaN(num(nxt[j])) && !isD(nxt[j]) ? j : -1; break; }
      if (nc >= 0) {
        const names = [], cols = [];
        for (let j = nc + 1; j < row.length; j++) { const v = row[j]; if (!txt(v) || isTot(v)) break; names.push(String(v).trim()); cols.push(j); }
        if (names.length >= 2) {
          close();
          const tot = {}; for (let j = cols[cols.length - 1] + 1; j < nxt.length; j++) if (isTot(nxt[j])) { for (let k = 0; k < names.length; k++) { const t = num(nxt[j + 1 + k]); if (!isNaN(t)) tot[k] = t; } break; }
          let gname = ""; for (let j = nc; j >= 0; j--) if (txt(row[j]) && !isTot(row[j])) { gname = String(row[j]).trim(); break; }
          // date / heure : ligne d'en-tête (hors noms) puis ligne au-dessus
          const w = {}, prev = rows[i - 1] || [];
          row.forEach((v, j) => { if (!cols.includes(j)) when(v, w); });
          if (!w.d) prev.forEach(v => when(v, w));
          cur = { jeu: gname || sheet, joueurs: names, cols, nc, manches: [], tot, ligne: i + 1, sheet, when: w.d ? w : null };
          continue;
        }
      }
      if (!cur) continue;
      if (!blank(row[cur.nc]) && !isD(row[cur.nc]) && !isNaN(num(row[cur.nc]))) {
        if (!cur.cols.some(c => !blank(row[c]))) continue;
        cur.manches.push(cur.cols.map(c => { const v = num(row[c]); return isNaN(v) ? 0 : v; }));
      } else if (txt(row[cur.nc]) && !isTot(row[cur.nc])) close();
    }
    close();
    out.forEach(g => { if (g._chk) return; g._chk = 1; const bad = []; g.joueurs.forEach((n, k) => { if (g.tot[k] === undefined) return; const s = g.manches.reduce((a, m) => a + m[k], 0); if (Math.abs(s - g.tot[k]) > 1e-9) bad.push(`${n} : fichier ${g.tot[k]} / calculé ${s}`); }); if (bad.length) warn.push(`« ${g.jeu} » (ligne ${g.ligne}) : totaux différents → ${bad.join(" ; ")}`); });
  }

  function findGame(name) {
    const k = Core.norm(name).replace(/\(.*?\)/g, "").trim(), all = (typeof ALL !== "undefined" ? ALL : [...(window.CAT_CARTES || []), ...(window.CAT_AUTRES || [])]);
    if (!k) return null;
    const toks = g => Core.norm(g.name).split(/[^a-z0-9]+/).filter(Boolean);
    return all.find(g => Core.norm(g.id) === k) || all.find(g => Core.norm(g.name) === k) || all.find(g => Core.norm(g.name).replace(/\(.*?\)/g, "").trim() === k) ||
      all.find(g => toks(g).includes(k)) || all.find(g => Core.norm(g.name).startsWith(k)) || null;
  }
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
  const msg = h => { const el = document.getElementById("excelMsg"); if (el) el.innerHTML = h; };
  const tick = () => new Promise(r => setTimeout(r, 0));
  const fmt = d => d.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });

  // ---------- 1) lecture + aperçu ----------
  ACTIONS.admxlread = async () => {
    if (!ADM.authorized()) return alert("🔒 Réservé à l'administrateur.");
    const f = (document.getElementById("excelFile") || {}).files && document.getElementById("excelFile").files[0];
    if (!f) return alert("Choisis d'abord un fichier Excel.");
    msg(`⏳ Lecture du fichier (${(f.size / 1048576).toFixed(1)} Mo)… patiente, ça peut prendre un moment pour un gros fichier.`); await tick();
    try {
      await loadXLSX();
      const buf = await f.arrayBuffer();
      const wb = XLSX.read(new Uint8Array(buf), { type: "array", cellDates: true, dense: true });
      const games = [], warn = [];
      for (let s = 0; s < wb.SheetNames.length; s++) {
        const sn = wb.SheetNames[s]; msg(`⏳ Feuille ${s + 1}/${wb.SheetNames.length} : ${E(sn)}… (${games.length} parties trouvées)`); await tick();
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, defval: "", raw: true });
        await parseRows(rows, sn, games, warn);
      }
      if (!games.length) throw new Error("Aucune partie trouvée. Il faut : le nom du jeu et les noms des joueurs sur une ligne, puis les manches numérotées (1, 2, 3…) en dessous.");
      IMP.games = games; IMP.warn = warn; IMP.file = f.name;
      if (typeof Cloud !== "undefined" && Cloud.active() && !Cloud.board) { try { await Cloud.loadBoard(); } catch (e) { } }
      const board = (typeof Cloud !== "undefined" && Cloud.board) || [];
      const players = new Map(); games.forEach(g => g.joueurs.forEach(n => players.set(Core.norm(n), n)));
      const linkedN = [...players.keys()].filter(k => board.some(p => p.pseudo && Core.norm(p.pseudo) === k)).map(k => players.get(k));
      const unk = [...new Set(games.filter(g => !findGame(g.jeu)).map(g => g.jeu))];
      const byGame = {}; games.forEach(g => { byGame[g.jeu] = (byGame[g.jeu] || 0) + 1; });
      const dated = games.filter(g => g.when).length;
      msg(`✅ <b>${games.length} partie(s)</b>, ${games.reduce((a, g) => a + g.manches.length, 0)} manches au total.<br>
        🎮 ${Object.entries(byGame).slice(0, 25).map(([k, v]) => `${E(k)} ×${v}`).join(", ")}${Object.keys(byGame).length > 25 ? "…" : ""}<br>
        👥 Joueurs (${players.size}) : ${[...players.values()].slice(0, 40).map(E).join(", ")}${players.size > 40 ? "…" : ""}<br>
        🔗 Comptes liés (reçoivent Gloire/XP) : ${linkedN.length ? linkedN.map(E).join(", ") : "aucun (les noms ne correspondent à aucun pseudo)"}<br>
        🕒 ${dated ? `${dated} partie(s) avec date/heure lue(s) dans le fichier` : "Aucune date dans le fichier"}${dated < games.length ? ` — ${games.length - dated} utilisent la date par défaut choisie plus haut` : ""}.<br>
        ${unk.length ? `🆕 Jeux inconnus du site (créés tels quels) : ${unk.slice(0, 15).map(E).join(", ")}<br>` : ""}
        ${warn.length ? `⚠️ ${warn.length} contrôle(s) de totaux :<br>${warn.slice(0, 8).map(E).join("<br>")}${warn.length > 8 ? "<br>…" : ""}<br>` : "✔️ Les totaux du fichier correspondent aux manches.<br>"}
        <button class="btn main" data-a="admxlgo" style="margin-top:8px">📥 Importer ces ${games.length} partie(s)</button>`);
    } catch (e) { console.error(e); msg("❌ " + E(e.message || e)); }
  };

  // ---------- 2) import (enregistrement groupé : rapide même avec des milliers de parties) ----------
  ACTIONS.admxlgo = async () => {
    if (!ADM.authorized()) return alert("🔒 Réservé à l'administrateur.");
    if (IMP.busy || !IMP.games.length) return;
    IMP.busy = true;
    const dEl = document.getElementById("excelDate"), low = !!(document.getElementById("excelLow") || {}).checked;
    let base = dEl && dEl.value ? new Date(dEl.value + "T12:00:00") : new Date(); if (isNaN(base)) base = new Date();
    const board = (typeof Cloud !== "undefined" && Cloud.board) || [], me = (typeof Cloud !== "undefined" && Cloud.active()) ? Cloud.session().uid : null;
    const parties = IMP.games.map((g, i) => {
      const cat = findGame(g.jeu), comptes = [];
      g.joueurs.forEach(n => { const m = board.find(p => p.user_id !== me && p.pseudo && Core.norm(p.pseudo) === Core.norm(n)); if (m && !comptes.includes(m.user_id)) comptes.push(m.user_id); });
      let date;
      if (g.when && g.when.d) { const w = g.when; date = new Date(w.d.y, w.d.m - 1, w.d.d, w.t ? w.t.h : 12, w.t ? w.t.mi : 0, i % 60); }
      else date = new Date(base.getTime() + i * 60000);
      return {
        id: "xl" + hash(g.jeu + "|" + g.joueurs.join(",") + "|" + JSON.stringify(g.manches)) + "-" + g.manches.length,
        mode: cat ? cat.mode : "cartes", jeu: cat ? cat.name : g.jeu, emoji: cat ? cat.emoji : "🃏", low: cat ? !!cat.low : low, target: 0,
        joueurs: g.joueurs, manches: g.manches, quick: [], date: date.toISOString(), fini: true, solo: g.joueurs.length < 2,
        ...(comptes.length ? { comptes, par: Cloud.pseudo() } : {}), import: "excel"
      };
    });
    // 1) enregistrement local en une seule écriture
    const ids = new Set(parties.map(p => p.id)), sorted = [...parties].sort((a, b) => new Date(b.date) - new Date(a.date));
    if (!Core._sp([...sorted, ...Core._lp().filter(x => !ids.has(x.id))])) { IMP.busy = false; return msg("❌ Le stockage de l'appareil est plein ou bloqué : rien n'a été importé. (Fichier trop gros pour ce téléphone : coupe-le en plusieurs fichiers.)"); }
    if (Core.hist) Core.hist = [...sorted, ...Core.hist.filter(x => !ids.has(x.id))];
    // 2) envoi au serveur / au compte, par paquets de 6 en parallèle
    let done = 0, failed = [];
    for (let i = 0; i < parties.length; i += 6) {
      await Promise.all(parties.slice(i, i + 6).map(async p => {
        try { await Core._json(Core.API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(p) }); Core.server = true; }
        catch (e) { if (Core.server !== false) failed.push(p.id); }
        done++;
      }));
      msg(`⏳ Envoi en ligne… ${done}/${parties.length}`); await tick();
    }
    if (failed.length) Core._spq([...new Set([...Core._pq(), ...failed])]);
    if (typeof Cloud !== "undefined" && Cloud.active()) { try { await Cloud.pushProfile(true); } catch (e) { } }
    IMP.busy = false; IMP.games = [];
    msg(`🎉 <b>${parties.length} partie(s) importée(s)</b> ! Gloire, XP, niveaux et classement sont recalculés pour tous les joueurs du fichier.${failed.length ? `<br>⚠️ ${failed.length} partie(s) sont sauvegardées sur cet appareil mais pas encore en ligne : elles seront renvoyées automatiquement à la prochaine connexion.` : ""}`);
  };
  ACTIONS.admimportexcel = ACTIONS.admxlread;
  ACTIONS._xlparse = parseRows;
})();
