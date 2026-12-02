// ScoreMaster v2.25.0 : SAUVEGARDES AUTOMATIQUES (copies datées + restauration). Chargé après extras16.js, avant site.js.
//  - Une copie par jour (si quelque chose a changé), gardée dans IndexedDB sur CET appareil : 14 copies automatiques max.
//  - Copies manuelles et « avant restauration » : 10 max. Interrupteur pour désactiver l'automatique (localStorage sm_autobk = "0").
//  - Contenu : parties, réglages/records/favoris, couleurs de courbe, tournoi, mode. JAMAIS de session, de clé ni de code admin.
//  - Restaurer : « parties manquantes » (sûr, marche aussi avec un compte) ou « tout remettre » (appareil sans compte seulement).
(function () {
  "use strict";
  const E = Core.esc, DB = "sm_backups", ST = "snaps", KEEP_AUTO = 14, KEEP_OTHER = 10;
  const KEYS = () => [Core.PK, Core.SK, "sm_pcol", "sm_tournoi", "sm_mode"];
  const isOn = () => { try { return localStorage.getItem("sm_autobk") !== "0"; } catch (e) { return true; } };
  const cloud = () => typeof Cloud !== "undefined" && Cloud.active && Cloud.active();
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((ok, ko) => {
    try { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST, { keyPath: "id" }); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }
    catch (e) { ko(e); }
  }));
  const tx = (mode, fn) => open().then(db => new Promise((ok, ko) => {
    const t = db.transaction(ST, mode), s = t.objectStore(ST); let out; const q = fn(s);
    if (q) q.onsuccess = () => { out = q.result; };
    t.oncomplete = () => ok(out); t.onerror = t.onabort = () => ko(t.error);
  }));
  const all = () => tx("readonly", s => s.getAll()).then(a => (a || []).sort((x, y) => y.id - x.id));
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h + ":" + s.length; };
  const capture = () => { const ls = {}; KEYS().forEach(k => { try { const v = localStorage.getItem(k); if (v !== null) ls[k] = v; } catch (e) { } }); return ls; };
  const nbP = ls => { try { return JSON.parse(ls[Core.PK] || "[]").length; } catch (e) { return 0; } };

  async function prune() {
    const l = await all(), a = l.filter(s => s.kind === "auto"), o = l.filter(s => s.kind !== "auto");
    const del = [...a.slice(KEEP_AUTO), ...o.slice(KEEP_OTHER)];
    if (del.length) await tx("readwrite", s => { del.forEach(x => s.delete(x.id)); });
  }
  // kind : "auto" | "manuel" | "avant". Renvoie la copie créée, ou null si rien à faire.
  async function take(kind) {
    const ls = capture(), n = nbP(ls);
    if (!n && !ls[Core.SK]) return null;
    const json = JSON.stringify(ls), h = hash(json), list = await all();
    if (kind === "auto") {
      const d = new Date().toDateString();
      if (list.some(s => s.kind === "auto" && new Date(s.id).toDateString() === d)) return null;
      if (list[0] && list[0].h === h) return null;
    }
    const rec = { id: Date.now(), kind, n, h, size: json.length, ls };
    await tx("readwrite", s => s.put(rec));
    await prune();
    return rec;
  }
  async function addMissing(rec) {
    const have = new Set(Core._lp().map(p => p.id)); let add = 0;
    let ps = []; try { ps = JSON.parse(rec.ls[Core.PK] || "[]"); } catch (e) { }
    for (const p of ps) if (p && p.id && !have.has(p.id)) { if (await Core.save(p)) add++; }
    return add;
  }
  async function restoreAll(rec) {
    await take("avant");
    let ps = []; try { ps = JSON.parse(rec.ls[Core.PK] || "[]"); } catch (e) { }
    Core._sp(ps);
    if (rec.ls[Core.SK]) { try { const st = JSON.parse(rec.ls[Core.SK]); Core.store = st; Core.dirty = {}; Object.keys(st).forEach(k => { Core.dirty[k] = 1; }); Core._save(); } catch (e) { } }
    ["sm_pcol", "sm_tournoi"].forEach(k => { try { if (rec.ls[k] != null) localStorage.setItem(k, rec.ls[k]); } catch (e) { } });
  }
  const find = async id => (await all()).find(s => String(s.id) === String(id));

  // ---------- page ----------
  const LAB = { auto: "🤖 Automatique", manuel: "✋ Manuelle", avant: "🛟 Avant restauration" };
  const dfr = t => new Date(t).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const kb = n => n > 1048576 ? (n / 1048576).toFixed(1) + " Mo" : Math.max(1, Math.round(n / 1024)) + " Ko";
  async function fill() {
    const box = document.getElementById("bk-list"); if (!box) return;
    let l; try { l = await all(); } catch (e) { box.innerHTML = "<p>Les copies automatiques ne sont pas disponibles sur ce navigateur (mode privé ?). Utilise la sauvegarde en fichier.</p>"; return; }
    const cl = cloud();
    box.innerHTML = l.length ? l.map(s => `<div class="card bkc"><b>${LAB[s.kind] || E(s.kind)}</b> · ${E(dfr(s.id))}<br><small>${s.n} partie${s.n > 1 ? "s" : ""} · ${kb(s.size)}</small>
      <div class="bkb"><button class="btn main" data-a="bkadd" data-v="${s.id}">➕ Récupérer les parties manquantes</button>
      ${cl ? "" : `<button class="btn" data-a="bkall" data-v="${s.id}">⏪ Tout remettre comme ce moment-là</button>`}
      <button class="btn" data-a="bkdl" data-v="${s.id}">⬇️ Télécharger</button><button class="btn" data-a="bkdel" data-v="${s.id}" aria-label="Supprimer">🗑️</button></div></div>`).join("")
      : "<p>Aucune copie pour l'instant. La première est créée automatiquement après quelques secondes d'utilisation, ou touche « Créer une copie maintenant ».</p>";
  }
  PAGES.sauvegardes = () => {
    setTimeout(fill, 30);
    return `${backPlus}<section class="card tools"><h1>🗂️ Sauvegardes automatiques</h1>
      <p>Chaque jour, l'appli garde une copie datée de tes parties et réglages sur ce téléphone (les ${KEEP_AUTO} dernières). Si tu supprimes une partie par erreur, tu peux la récupérer ici.</p>
      <label class="bkt"><input type="checkbox" id="bk-on" data-a="bkauto" ${isOn() ? "checked" : ""}> Copie automatique chaque jour</label>
      <button class="btn main" data-a="bknow">💾 Créer une copie maintenant</button>
      <p class="hint">Les copies restent sur cet appareil : si tu effaces les données du navigateur, elles disparaissent aussi. Pour changer de téléphone, utilise la sauvegarde en fichier.</p></section>
      <div id="bk-list"><p>Chargement…</p></div>`;
  };
  if (typeof NEED !== "undefined") NEED.includes("sauvegardes") || NEED.push("sauvegardes");
  const sv0 = PAGES.sauvegarde;
  if (sv0) PAGES.sauvegarde = function () { return sv0.apply(this, arguments) + `<a class="card hubt" href="#/sauvegardes"><i>🗂️</i><b>Copies automatiques</b><small>Retrouver une partie supprimée</small></a>`; };

  Object.assign(ACTIONS, {
    bkauto: () => { const c = document.getElementById("bk-on"); try { localStorage.setItem("sm_autobk", c && c.checked ? "1" : "0"); } catch (e) { } FX.toast(c && c.checked ? "✅ Copies automatiques activées" : "⏸️ Copies automatiques désactivées"); },
    bknow: async () => { try { const r = await take("manuel"); FX.toast(r ? "💾 Copie créée" : "Rien à copier pour l'instant"); } catch (e) { FX.toast("❌ Copie impossible sur ce navigateur"); } fill(); },
    bkadd: async id => { const r = await find(id); if (!r) return; const n = await addMissing(r); FX.toast(n ? "✅ " + n + " partie" + (n > 1 ? "s" : "") + " récupérée" + (n > 1 ? "s" : "") : "Aucune partie manquante"); fill(); },
    bkall: async id => { const r = await find(id); if (!r) return; if (!confirm("Remettre tes parties et réglages comme le " + dfr(r.id) + " ? Une copie de l'état actuel est gardée avant.")) return; await restoreAll(r); FX.toast("⏪ Restauré"); setTimeout(() => location.reload(), 900); },
    bkdl: async id => { const r = await find(id); if (!r) return; const b = new Blob([JSON.stringify({ app: "scoremaster", v: 1, date: new Date(r.id).toISOString(), ls: r.ls })], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "scoremaster-copie-" + new Date(r.id).toISOString().slice(0, 10) + ".json"; a.click(); },
    bkdel: async id => { await tx("readwrite", s => { s.delete(Number(id)); }); fill(); }
  });
  window.SMBackup = { take, all, addMissing, restoreAll, capture, prune };

  // copie automatique : une fois par jour, quelques secondes après l'ouverture
  setTimeout(() => { if (isOn()) take("auto").catch(() => { }); }, 6000);
})();
