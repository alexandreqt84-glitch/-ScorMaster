// ScoreMaster v2.27.0 — MODÉRATION (signalements, scores suspects) + STATS DU SITE. Chargé après admin.js.
// Signaler : bouton sur la fiche d'un joueur en ligne. Admin : #/admin/signalements, #/admin/suspects, #/admin/stats (lecture seule, sauf « traité » / suppression d'un signalement).
(function () {
  "use strict";
  if (typeof PAGES === "undefined" || typeof ACTIONS === "undefined" || !window.SM_ADM) return;
  const E = Core.esc, K = Core.norm, ADM = window.SM_ADM;
  const cloudOn = () => { try { return Cloud.active(); } catch (e) { return false; } };
  const myUid = () => { try { return (Cloud.session() || {}).uid || ""; } catch (e) { return ""; } };
  const errTxt = e => { const m = String((e && e.message) || e); try { const j = JSON.parse(m); return String(j.message || j.hint || m).slice(0, 160); } catch (x) { return m.slice(0, 160); } };
  const noTable = e => /42P01|does not exist|signalements/i.test(String((e && e.message) || e));
  const back = `<a class="back" href="#/admin">← Mode admin</a>`;
  const dFr = d => { try { return new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }); } catch (e) { return ""; } };
  const jr = t => { try { const k = "sm_admin_journal", l = JSON.parse(localStorage.getItem(k) || "[]"); l.push({ t: Date.now(), x: String(t).slice(0, 140) }); while (l.length > 100) l.shift(); localStorage.setItem(k, JSON.stringify(l)); } catch (e) { } };
  const pseudoOf = uid => { const p = (Cloud.board || []).find(x => x.user_id === uid); return p ? String(p.pseudo || "?") : "?"; };

  // ---------- 1) signaler un joueur (fiche d'un joueur en ligne) ----------
  const MOTIFS = ["Pseudo ou photo inappropriés", "Triche / score truqué", "Spam ou faux compte", "Comportement gênant", "Autre"];
  const joueur0 = PAGES.joueur;
  if (joueur0) PAGES.joueur = function () {
    const h = joueur0.apply(this, arguments); if (!h || typeof h !== "string") return h;
    try {
      if (!cloudOn()) return h;
      const key = decodeURIComponent(location.hash.slice(2).split("/")[1] || ""); if (!key.startsWith("u:")) return h;
      const uid = key.slice(2); if (!uid || uid === myUid()) return h;
      const c = (Cloud.board || []).find(p => p.user_id === uid); if (!c) return h;
      const st = ST_REP[uid] || "";
      return h + `<section class="card"><h2>🚩 Signaler ce joueur</h2>${st === "ok" ? `<p class="hint">✅ Signalement envoyé à l'administrateur. Merci.</p>` : `<p class="hint">Vu quelque chose d'anormal ? L'administrateur sera prévenu (5 signalements par heure maximum).</p>
        <select id="sigMotif">${MOTIFS.map(m => `<option>${E(m)}</option>`).join("")}</select>
        <button class="btn" data-a="sigsend" data-v="${E(uid)}">🚩 Signaler</button>${st && st !== "ok" ? `<p class="hint">${E(st)}</p>` : ""}`}</section>`;
    } catch (e) { return h; }
  };
  const ST_REP = {};
  ACTIONS.sigsend = async uid => {
    if (!cloudOn()) return; const c = (Cloud.board || []).find(p => p.user_id === uid); if (!c || uid === myUid()) return;
    const motif = ((document.getElementById("sigMotif") || {}).value || "Autre").slice(0, 200);
    if (!confirm("Signaler « " + (c.pseudo || "?") + " » ?\nMotif : " + motif)) return;
    try { await Cloud.rest("POST", "signalements", { cible: uid, cible_pseudo: String(c.pseudo || "").slice(0, 30), reporter_pseudo: String(Cloud.pseudo() || "").slice(0, 30), motif }, { Prefer: "return=minimal" }); ST_REP[uid] = "ok"; FX.toast("🚩 Signalement envoyé"); }
    catch (e) { ST_REP[uid] = noTable(e) ? "Le signalement n'est pas encore activé (l'administrateur doit relancer le SQL)." : /42501|row-level|policy/i.test(String(e.message)) ? "Trop de signalements récents, réessaie plus tard." : "Échec de l'envoi."; }
    draw();
  };

  // ---------- 2) pages admin ----------
  const SG = { list: null, busy: false, msg: "" };
  async function loadSg() { if (SG.busy) return; SG.busy = true; try { SG.list = (await Cloud.rest("GET", "signalements?select=id,cible,cible_pseudo,reporter,reporter_pseudo,motif,created_at,traite&order=created_at.desc&limit=200")) || []; SG.msg = ""; } catch (e) { SG.list = []; SG.msg = noTable(e) ? "La table « signalements » n'existe pas : relance supabase.sql (lot 3)." : "Erreur : " + errTxt(e); } SG.busy = false; if (/^#\/admin\/signalements/.test(location.hash)) draw(); }
  function sigPage() {
    if (!cloudOn()) return `${back}<section class="card"><h1>🚩 Signalements</h1><p>Connecte-toi à ton compte administrateur (Plus › Mon compte).</p></section>`;
    if (SG.list === null && !SG.busy) loadSg();
    const L = SG.list || [], open = L.filter(x => !x.traite), done = L.filter(x => x.traite);
    const row = x => `<div class="row" style="display:block"><b>${E(x.cible_pseudo || pseudoOf(x.cible))}</b> <small>← ${E(x.reporter_pseudo || "?")} · ${dFr(x.created_at)}</small><p style="margin:4px 0">${E(x.motif)}</p>
      <a class="btn" href="#/admin/bans">🚫 Bannir</a> <a class="btn" href="#/joueur/u:${E(x.cible)}">👤 Fiche</a> ${x.traite ? "" : `<button class="btn main" data-a="sigdone" data-v="${E(String(x.id))}">✅ Traité</button>`} <button class="btn danger" data-a="sigdel" data-v="${E(String(x.id))}">🗑️</button></div>`;
    return `${back}<section class="card"><h1>🚩 Signalements <small>(${open.length} à traiter)</small></h1>${SG.msg ? `<p class="hint">${E(SG.msg)}</p>` : ""}
      ${SG.list === null ? "<p>⏳ Chargement…</p>" : open.map(row).join("") || "<p class='empty'><small>Aucun signalement à traiter.</small></p>"}<button class="btn" data-a="sigrefresh">🔄 Actualiser</button></section>
      ${done.length ? `<section class="card"><h2>Déjà traités <small>(${done.length})</small></h2>${done.slice(0, 30).map(row).join("")}</section>` : ""}`;
  }
  ACTIONS.sigrefresh = () => { SG.list = null; draw(); };
  ACTIONS.sigdone = async id => { try { await Cloud.rest("PATCH", "signalements?id=eq." + encodeURIComponent(id), { traite: true }, { Prefer: "return=minimal" }); jr("🚩 Signalement traité #" + id); } catch (e) { alert("Échec : " + errTxt(e)); } SG.list = null; draw(); };
  ACTIONS.sigdel = async id => { if (!confirm("Supprimer ce signalement ?")) return; try { await Cloud.rest("DELETE", "signalements?id=eq." + encodeURIComponent(id)); jr("🚩 Signalement supprimé #" + id); } catch (e) { alert("Échec : " + errTxt(e)); } SG.list = null; draw(); };

  // parties lisibles des autres comptes : scores suspects (règles simples, à vérifier à la main — aucune sanction automatique)
  const PT = { rows: null, busy: false, msg: "", t: 0 };
  async function loadParties() { if (PT.busy) return; PT.busy = true; PT.t = Date.now(); try { PT.rows = (await Cloud.rest("GET", "parties?select=owner,id,data,updated_at&order=updated_at.desc&limit=1000")) || []; PT.msg = ""; } catch (e) { PT.rows = []; PT.msg = "Erreur : " + errTxt(e); } PT.busy = false; if (/^#\/admin\/(suspects|stats)/.test(location.hash)) draw(); }
  const flags = p => {
    const f = [], man = Array.isArray(p.manches) ? p.manches : [], js = Array.isArray(p.joueurs) ? p.joueurs : [];
    let big = 0, bad = 0; man.forEach(m => (Array.isArray(m) ? m : []).forEach(v => { const n = Number(v); if (v !== "" && v != null && !Number.isFinite(n)) bad++; else if (Math.abs(n) >= 100000) big++; }));
    if (big) f.push("score énorme (≥ 100 000) ×" + big); if (bad) f.push("score illisible ×" + bad);
    if (man.length > 300) f.push(man.length + " manches"); if (js.length > 30) f.push(js.length + " joueurs");
    if (p.fini && !man.length) f.push("partie terminée sans aucune manche");
    if (new Set(js.map(K)).size < js.length) f.push("deux joueurs au même nom");
    return f;
  };
  function suspPage() {
    if (!cloudOn()) return `${back}<section class="card"><h1>🔍 Scores suspects</h1><p>Connecte-toi à ton compte administrateur.</p></section>`;
    if (PT.rows === null && !PT.busy) loadParties();
    const S = [];
    (PT.rows || []).forEach(r => { const p = r.data; if (!p || typeof p !== "object") return; const f = flags(p); if (f.length) S.push({ r, p, f }); });
    return `${back}<section class="card"><h1>🔍 Scores suspects <small>(${S.length})</small></h1>
      <p class="hint">Analyse des ${PT.rows ? PT.rows.length : "…"} dernières parties en ligne. Ce sont des <b>indices</b>, pas des preuves : une grosse partie peut être normale. Rien n'est supprimé ni sanctionné automatiquement.</p>${PT.msg ? `<p class="hint">${E(PT.msg)}</p>` : ""}
      ${PT.rows === null ? "<p>⏳ Chargement…</p>" : S.slice(0, 60).map(x => `<div class="row" style="display:block"><b>${E(String(x.p.gid || "?").slice(0, 40))}</b> · ${E(pseudoOf(x.r.owner))} <small>${x.r.updated_at ? dFr(x.r.updated_at) : ""}</small><p style="margin:4px 0">⚠️ ${x.f.map(E).join(" · ")}</p><a class="btn" href="#/joueur/u:${E(x.r.owner)}">👤 Fiche</a> <a class="btn" href="#/admin/bans">🚫 Bannir</a></div>`).join("") || "<p class='empty'><small>Rien de suspect.</small></p>"}
      <button class="btn" data-a="susprefresh">🔄 Réanalyser</button></section>`;
  }
  ACTIONS.susprefresh = () => { PT.rows = null; draw(); };

  // stats du site : visiteurs (table visiteurs), comptes (profils), parties (jeux les plus joués, parties par jour)
  const SV = { rows: null, busy: false, msg: "" };
  async function loadVis() { if (SV.busy) return; SV.busy = true; try { SV.rows = (await Cloud.rest("GET", "visiteurs?select=vid,user_id,first,last,n&order=last.desc&limit=2000")) || []; SV.msg = ""; } catch (e) { SV.rows = []; SV.msg = "Visiteurs indisponibles : " + errTxt(e); } SV.busy = false; if (/^#\/admin\/stats/.test(location.hash)) draw(); }
  const day = d => { const t = new Date(d); return isNaN(t) ? "" : t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0"); };
  const lastDays = n => Array.from({ length: n }, (_, i) => day(Date.now() - (n - 1 - i) * 864e5));
  const bars = (arr, max) => arr.map(([l, v]) => `<div class="row" style="gap:8px"><small style="width:46px;opacity:.7">${E(l)}</small><span style="flex:1;background:rgba(255,255,255,.08);border-radius:6px;height:10px;display:block"><i style="display:block;height:10px;border-radius:6px;background:var(--acc,#7c5cff);width:${max ? Math.round(100 * v / max) : 0}%"></i></span><b style="min-width:28px;text-align:right">${v}</b></div>`).join("");
  function statsPage() {
    if (!cloudOn()) return `${back}<section class="card"><h1>📈 Stats du site</h1><p>Connecte-toi à ton compte administrateur.</p></section>`;
    if (SV.rows === null && !SV.busy) loadVis(); if (PT.rows === null && !PT.busy) loadParties();
    if (SV.rows === null || PT.rows === null) return `${back}<section class="card"><h1>📈 Stats du site</h1><p>⏳ Chargement…</p></section>`;
    const days = lastDays(14), v = SV.rows, p = PT.rows.map(r => r.data).filter(x => x && typeof x === "object");
    const seen = days.map(d => [d.slice(5), v.filter(x => day(x.last) === d).length]), news = days.map(d => [d.slice(5), v.filter(x => day(x.first) === d).length]);
    const played = days.map(d => [d.slice(5), p.filter(x => day(x.date) === d).length]);
    const games = {}; p.forEach(x => { const g = String(x.gid || "?").slice(0, 40); games[g] = (games[g] || 0) + 1; });
    const top = Object.entries(games).sort((a, b) => b[1] - a[1]).slice(0, 10), accounts = (Cloud.board || []).length + (Cloud.bans || []).length;
    const mx = a => Math.max(1, ...a.map(x => x[1]));
    return `${back}<section class="card"><h1>📈 Stats du site</h1>
      <div class="row"><span>👥 Comptes</span><b>${accounts}</b></div><div class="row"><span>📱 Appareils connus</span><b>${v.length}</b></div>
      <div class="row"><span>🟢 Vus aujourd'hui</span><b>${seen[seen.length - 1][1]}</b></div><div class="row"><span>🎲 Parties lues (récentes)</span><b>${p.length}</b></div>${SV.msg ? `<p class="hint">${E(SV.msg)}</p>` : ""}</section>
      <section class="card"><h2>Visiteurs par jour (14 j)</h2>${bars(seen, mx(seen))}</section>
      <section class="card"><h2>Nouveaux appareils par jour</h2>${bars(news, mx(news))}</section>
      <section class="card"><h2>Parties jouées par jour</h2>${bars(played, mx(played))}</section>
      <section class="card"><h2>Jeux les plus joués</h2>${top.map(([g, n]) => `<div class="row"><span>${E(g)}</span><b>${n}</b></div>`).join("") || "<p class='empty'><small>Aucune partie.</small></p>"}
      <p class="hint">Chiffres calculés sur les ${PT.rows.length} dernières parties lisibles et les 2 000 derniers appareils. « Vus » = dernière ouverture de l'appli.</p><button class="btn" data-a="statsrefresh">🔄 Actualiser</button></section>`;
  }
  ACTIONS.statsrefresh = () => { SV.rows = null; PT.rows = null; draw(); };

  const admin0 = PAGES.admin;
  PAGES.admin = function () {
    const s = location.hash.slice(2).split("/")[1];
    if (s === "signalements" || s === "suspects" || s === "stats") { if (!ADM.authorized()) return admin0.apply(this, arguments); return s === "signalements" ? sigPage() : s === "suspects" ? suspPage() : statsPage(); }
    return admin0.apply(this, arguments);
  };
  window.TABMAP = window.TABMAP || {};
})();
