// ScoreMaster v2.32.0 — MODÉRATION (signalements, scores suspects) + STATS DU SITE. Chargé après admin.js.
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

  // ---------- aides communes ----------
  const how = (title, items, ord) => `<details class="card how"><summary>💡 ${E(title)}</summary>${ord ? "<ol>" : "<ul>"}${items.map(t => `<li>${t}</li>`).join("")}${ord ? "</ol>" : "</ul>"}</details>`;
  window.SMHow = how;
  const colMissing = e => /42703|PGRST204|column|schema cache/i.test(String((e && e.message) || e));
  const clean300 = s => String(s || "").replace(/[<>]/g, "").trim().slice(0, 300);
  const dl = (name, text) => { try { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + text], { type: "text/csv;charset=utf-8" })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); } catch (e) { } };
  const csv = rows => rows.map(r => r.map(v => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"').join(";")).join("\r\n");
  window.SMUtil = { how, dl, csv, dFr, errTxt, colMissing, clean300 };

  // ---------- 1) signaler un joueur (fiche d'un joueur en ligne) ----------
  const MOTIFS = ["Pseudo ou photo inappropriés", "Triche / score truqué", "Faux compte ou spam", "Insultes ou harcèlement", "Usurpation d'identité", "Comportement gênant", "Autre"];
  const ST_REP = {};
  const joueur0 = PAGES.joueur;
  if (joueur0) PAGES.joueur = function () {
    const h = joueur0.apply(this, arguments); if (!h || typeof h !== "string") return h;
    try {
      if (!cloudOn()) return h;
      const key = decodeURIComponent(location.hash.slice(2).split("/")[1] || ""); if (!key.startsWith("u:")) return h;
      const uid = key.slice(2); if (!uid || uid === myUid()) return h;
      const c = (Cloud.board || []).find(p => p.user_id === uid); if (!c) return h;
      const st = ST_REP[uid] || "";
      return h + `<section class="card"><h2>🚩 Signaler ce joueur</h2>${st === "ok" ? `<p class="hint">✅ Signalement envoyé à l'administrateur. Merci. <a href="#/messig">Suivre mes signalements</a></p>` : `<p class="hint">Vu quelque chose d'anormal ? Choisis un motif, ajoute une précision si tu veux : l'administrateur regarde et te répond dans « Mes signalements ». Tu peux signaler le même joueur une fois par jour (5 signalements par heure au maximum).</p>
        <label for="sigMotif">Motif</label><select id="sigMotif">${MOTIFS.map(m => `<option>${E(m)}</option>`).join("")}</select>
        <label for="sigDetail">Précision <small>(facultatif)</small></label><textarea id="sigDetail" class="sgnote" maxlength="300" placeholder="Ex : score de 99 999 dans la partie de Belote du 28 nov."></textarea>
        <button class="btn" data-a="sigsend" data-v="${E(uid)}">🚩 Signaler</button>${st && st !== "ok" ? `<p class="hint">${E(st)}</p>` : ""}`}</section>`;
    } catch (e) { return h; }
  };
  ACTIONS.sigsend = async uid => {
    if (!cloudOn()) return; const c = (Cloud.board || []).find(p => p.user_id === uid); if (!c || uid === myUid()) return;
    const motif = ((document.getElementById("sigMotif") || {}).value || "Autre").slice(0, 200), detail = clean300((document.getElementById("sigDetail") || {}).value);
    if (!confirm("Signaler « " + (c.pseudo || "?") + " » ?\nMotif : " + motif + (detail ? "\nPrécision : " + detail : ""))) return;
    const base = { cible: uid, cible_pseudo: String(c.pseudo || "").slice(0, 30), reporter_pseudo: String(Cloud.pseudo() || "").slice(0, 30), motif };
    try {
      try { await Cloud.rest("POST", "signalements", { ...base, type: "joueur", detail: detail || null }, { Prefer: "return=minimal" }); }
      catch (e) { if (!colMissing(e)) throw e; await Cloud.rest("POST", "signalements", { ...base, motif: (motif + (detail ? " — " + detail : "")).slice(0, 200) }, { Prefer: "return=minimal" }); }
      ST_REP[uid] = "ok"; FX.toast("🚩 Signalement envoyé");
    } catch (e) { ST_REP[uid] = noTable(e) ? "Le signalement n'est pas encore activé (l'administrateur doit relancer le SQL)." : /42501|row-level|policy/i.test(String(e.message)) ? "Tu as déjà signalé ce joueur aujourd'hui, ou tu as atteint la limite de 5 signalements par heure. Réessaie plus tard." : "Échec de l'envoi : " + errTxt(e); }
    draw();
  };

  // ---------- 2) pages admin : signalements ----------
  const SG = { list: null, busy: false, msg: "", f: "ouvert", q: "" };
  const stOf = x => x.statut || (x.traite ? "traite" : "ouvert");
  const pill = s => s === "ouvert" ? `<span class="pill wait">À traiter</span>` : s === "traite" ? `<span class="pill ok">Traité</span>` : `<span class="pill no">Sans suite</span>`;
  async function loadSg() { if (SG.busy) return; SG.busy = true; try { SG.list = (await Cloud.rest("GET", "signalements?select=*&order=created_at.desc&limit=400")) || []; SG.msg = ""; } catch (e) { SG.list = []; SG.msg = noTable(e) ? "La table « signalements » n'existe pas : relance supabase.sql dans Supabase (SQL Editor)." : "Erreur : " + errTxt(e); } SG.busy = false; if (/^#\/admin\/signalements/.test(location.hash)) draw(); }
  const sgView = () => {
    const L = SG.list || [], q = K(SG.q), cnt = {};
    L.filter(x => stOf(x) === "ouvert").forEach(x => cnt[x.cible] = (cnt[x.cible] || 0) + 1);
    let r = L.filter(x => SG.f === "tous" || stOf(x) === SG.f);
    if (q) r = r.filter(x => K([x.cible_pseudo, x.reporter_pseudo, x.motif, x.detail].join(" ")).includes(q));
    r = r.slice().sort((a, b) => (SG.f === "ouvert" ? (cnt[b.cible] || 0) - (cnt[a.cible] || 0) : 0) || new Date(b.created_at) - new Date(a.created_at));
    return { L, r, cnt };
  };
  const sgRow = (x, cnt) => {
    const st = stOf(x), n = st === "ouvert" ? cnt[x.cible] || 0 : 0, id = E(String(x.id));
    return `<div class="sg"><b>${E(x.cible_pseudo || pseudoOf(x.cible))}</b> ${n > 1 ? `<span class="pill bad">${n} signalements</span> ` : ""}${pill(st)}<br><small>signalé par ${E(x.reporter_pseudo || "?")} · ${dFr(x.created_at)}</small>
      <p><b>${E(x.motif)}</b>${x.detail ? `<br><i>« ${E(x.detail)} »</i>` : ""}</p>${x.note_admin ? `<p class="hint">📝 Ta note : ${E(x.note_admin)}</p>` : ""}
      <div class="acts"><a class="btn" href="#/joueur/u:${E(x.cible)}">👤 Fiche</a><a class="btn" href="#/admin/bans">🚫 Bannir</a>
      ${st === "ouvert" ? `<button class="btn main" data-a="sgclose" data-v="${id}|traite">✅ Traité</button><button class="btn" data-a="sgclose" data-v="${id}|rejete">⏭️ Sans suite</button>${n > 1 ? `<button class="btn" data-a="sgall" data-v="${E(x.cible)}">✅ Tout traiter (${n})</button>` : ""}` : `<button class="btn" data-a="sgclose" data-v="${id}|ouvert">↩️ Rouvrir</button>`}
      <button class="btn danger" data-a="sigdel" data-v="${id}">🗑️</button></div></div>`;
  };
  const sgListHtml = () => { const { r, cnt } = sgView(); return r.length ? r.slice(0, 80).map(x => sgRow(x, cnt)).join("") + (r.length > 80 ? `<p class="hint">80 premiers sur ${r.length} : affine avec la recherche.</p>` : "") : "<p class='empty'><small>Rien dans cette liste.</small></p>"; };
  function sigPage() {
    if (!cloudOn()) return `${back}<section class="card"><h1>🚩 Signalements</h1><p>Connecte-toi à ton compte administrateur (Plus › Mon compte).</p></section>`;
    if (SG.list === null && !SG.busy) loadSg();
    const { L, cnt } = sgView(), n = s => L.filter(x => stOf(x) === s).length;
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).filter(e => e[1] > 1).slice(0, 3).map(([u, c]) => `${E((L.find(x => x.cible === u) || {}).cible_pseudo || pseudoOf(u))} (${c})`);
    const chip = (v, t) => `<button class="${SG.f === v ? "on" : ""}" data-a="sgfilter" data-v="${v}">${t}</button>`;
    return `${back}${how("Comment marchent les signalements ?", [
      "Un joueur connecté ouvre la fiche d'un autre joueur, choisit un <b>motif</b> et peut ajouter une précision : ça arrive ici.",
      "Les signalements d'un même joueur sont <b>regroupés</b> : plus il en a, plus il remonte en haut de la liste.",
      "<b>✅ Traité</b> = tu as agi (ou vérifié). <b>⏭️ Sans suite</b> = rien à faire. Tu peux ajouter une note : le joueur qui a signalé la voit dans « Mes signalements ».",
      "<b>🚫 Bannir</b> t'emmène sur la page des bannis : rien n'est sanctionné automatiquement.",
      "Un joueur ne peut pas signaler le même joueur deux fois en 24 h, ni plus de 5 fois par heure."])}
      <section class="card"><h1>🚩 Signalements <small>(${n("ouvert")} à traiter)</small></h1>${SG.msg ? `<p class="hint">${E(SG.msg)}</p>` : ""}
      <div class="kpi"><div class="${n("ouvert") ? "warn" : ""}"><b>${n("ouvert")}</b><small>à traiter</small></div><div><b>${n("traite")}</b><small>traités</small></div><div><b>${n("rejete")}</b><small>sans suite</small></div><div><b>${L.length}</b><small>au total</small></div></div>
      ${top.length ? `<p class="hint">🔥 Les plus signalés : ${top.join(", ")}</p>` : ""}
      <div class="chips2">${chip("ouvert", "À traiter")}${chip("traite", "Traités")}${chip("rejete", "Sans suite")}${chip("tous", "Tous")}</div>
      <input id="sgq" type="search" placeholder="🔎 Chercher un pseudo, un motif…" value="${E(SG.q)}" autocomplete="off">
      <div id="sglist">${SG.list === null ? "<p>⏳ Chargement…</p>" : sgListHtml()}</div>
      <button class="btn" data-a="sigrefresh">🔄 Actualiser</button> <button class="btn" data-a="sgcsv">📤 Exporter en CSV</button></section>`;
  }
  document.addEventListener("input", e => { if (e.target.id === "sgq") { SG.q = e.target.value; const el = document.getElementById("sglist"); if (el) el.innerHTML = sgListHtml(); } });
  ACTIONS.sgfilter = v => { SG.f = v; draw(); };
  ACTIONS.sigrefresh = () => { SG.list = null; draw(); };
  ACTIONS.sgcsv = () => { const { r } = sgView(); dl("signalements.csv", csv([["date", "cible", "signalé par", "motif", "précision", "statut", "note admin"], ...r.map(x => [x.created_at, x.cible_pseudo, x.reporter_pseudo, x.motif, x.detail, stOf(x), x.note_admin])])); };
  const sgPatch = async (qs, body) => {
    try { await Cloud.rest("PATCH", "signalements?" + qs, body, { Prefer: "return=minimal" }); }
    catch (e) { if (!colMissing(e)) throw e; await Cloud.rest("PATCH", "signalements?" + qs.replace("statut=eq.ouvert", "traite=eq.false"), { traite: body.traite }, { Prefer: "return=minimal" }); }
  };
  ACTIONS.sgclose = async v => {
    const [id, st] = String(v).split("|"); let note = "";
    if (st !== "ouvert") { note = prompt(st === "traite" ? "Note pour le joueur qui a signalé (facultatif) :" : "Pourquoi sans suite ? (facultatif)", ""); if (note === null) return; }
    try { await sgPatch("id=eq." + encodeURIComponent(id), { statut: st, traite: st !== "ouvert", note_admin: clean300(note) || null, traite_le: st === "ouvert" ? null : new Date().toISOString() }); jr("🚩 Signalement #" + id + " → " + st); } catch (e) { alert("Échec : " + errTxt(e)); }
    SG.list = null; draw();
  };
  ACTIONS.sgall = async uid => {
    if (!confirm("Marquer tous les signalements ouverts de ce joueur comme traités ?")) return;
    try { await sgPatch("cible=eq." + encodeURIComponent(uid) + "&statut=eq.ouvert", { statut: "traite", traite: true, traite_le: new Date().toISOString() }); jr("🚩 Tous les signalements traités : " + pseudoOf(uid)); } catch (e) { alert("Échec : " + errTxt(e)); }
    SG.list = null; draw();
  };
  ACTIONS.sigdone = v => ACTIONS.sgclose(String(v) + "|traite");
  ACTIONS.sigdel = async id => { if (!confirm("Supprimer définitivement ce signalement ?")) return; try { await Cloud.rest("DELETE", "signalements?id=eq." + encodeURIComponent(id)); jr("🚩 Signalement supprimé #" + id); } catch (e) { alert("Échec : " + errTxt(e)); } SG.list = null; draw(); };

  // parties lisibles des autres comptes : scores suspects (règles simples, à vérifier à la main — aucune sanction automatique)
  const PT = { rows: null, busy: false, msg: "", t: 0, f: "todo" };
  async function loadParties() { if (PT.busy) return; PT.busy = true; PT.t = Date.now(); try { PT.rows = (await Cloud.rest("GET", "parties?select=owner,id,data,updated_at&order=updated_at.desc&limit=1000")) || []; PT.msg = ""; } catch (e) { PT.rows = []; PT.msg = "Erreur : " + errTxt(e); } PT.busy = false; if (/^#\/admin(\/(suspects|stats|tableau))?$/.test(location.hash)) draw(); }
  const IGN = "sm_susp_ign", ignSet = () => { try { return new Set(JSON.parse(localStorage.getItem(IGN) || "[]")); } catch (e) { return new Set(); } };
  const ignSave = s => { try { localStorage.setItem(IGN, JSON.stringify([...s].slice(-400))); } catch (e) { } };
  const gname = g => { try { const x = ALL.find(a => a.id === g); return x ? (x.emoji || "") + " " + x.name : String(g || "?"); } catch (e) { return String(g || "?"); } };
  const flags = p => {
    const f = [], man = Array.isArray(p.manches) ? p.manches : [], js = Array.isArray(p.joueurs) ? p.joueurs : [];
    let big = 0, bad = 0, over = 0, all0 = man.length >= 10; const lim = Number(p.limite) || 0, freq = {};
    man.forEach(m => { const row = Array.isArray(m) ? m : []; row.forEach(v => { const n = Number(v); if (v !== "" && v != null && !Number.isFinite(n)) bad++; else { if (Math.abs(n) >= 100000) big++; if (lim > 0 && Math.abs(n) > lim) over++; if (n !== 0) all0 = false; } }); const k = JSON.stringify(row); freq[k] = (freq[k] || 0) + 1; });
    if (big) f.push("score énorme (≥ 100 000) ×" + big); if (bad) f.push("score illisible ×" + bad);
    if (over) f.push("au-dessus de la limite fixée (" + lim + ") ×" + over);
    if (all0) f.push("rien que des 0 sur " + man.length + " manches");
    const rep = Math.max(0, ...Object.entries(freq).filter(([k]) => /[1-9]/.test(k)).map(e => e[1])); if (rep >= 8) f.push("mêmes scores répétés ×" + rep);
    if (man.length > 300) f.push(man.length + " manches"); if (js.length > 30) f.push(js.length + " joueurs");
    if (p.fini && !man.length) f.push("partie terminée sans aucune manche");
    if (new Set(js.map(K)).size < js.length) f.push("deux joueurs au même nom");
    return f;
  };
  const totals = p => { const js = Array.isArray(p.joueurs) ? p.joueurs : [], t = js.map(() => 0); (Array.isArray(p.manches) ? p.manches : []).forEach(m => (Array.isArray(m) ? m : []).forEach((v, i) => { if (i < t.length && Number.isFinite(Number(v))) t[i] += Number(v); })); return js.slice(0, 6).map((n, i) => E(String(n).slice(0, 14)) + " " + t[i]).join(" · ") + (js.length > 6 ? " …" : ""); };
  const suspList = () => {
    const ig = ignSet(), S = [];
    (PT.rows || []).forEach(r => { const p = r.data; if (!p || typeof p !== "object") return; const f = flags(p); if (f.length) S.push({ r, p, f, k: r.owner + ":" + r.id, ig: ig.has(r.owner + ":" + r.id) }); });
    return S;
  };
  function suspPage() {
    if (!cloudOn()) return `${back}<section class="card"><h1>🔍 Scores suspects</h1><p>Connecte-toi à ton compte administrateur.</p></section>`;
    if (PT.rows === null && !PT.busy) loadParties();
    const S = suspList(), shown = S.filter(x => PT.f === "ign" ? x.ig : !x.ig);
    const chip = (v, t) => `<button class="${PT.f === v ? "on" : ""}" data-a="suspfilter" data-v="${v}">${t}</button>`;
    return `${back}${how("Comment marchent les scores suspects ?", [
      "L'appli relit les <b>" + (PT.rows ? PT.rows.length : "…") + " dernières parties</b> enregistrées en ligne par les joueurs et applique des règles simples.",
      "Une partie est signalée si elle contient par exemple : un score ≥ 100 000, un score au-dessus de la <b>limite par manche</b> fixée à la création, que des 0 sur 10 manches ou plus, les mêmes scores répétés 8 fois ou plus, une partie finie sans manche, deux joueurs au même nom.",
      "Ce sont des <b>indices, pas des preuves</b> : une partie de Rami à 120 points peut être normale. Regarde la fiche du joueur, puis décide.",
      "<b>🙈 Ignorer</b> cache la ligne (sur cet appareil) quand tu as vérifié que tout est normal. Rien n'est supprimé ni sanctionné automatiquement."])}
      <section class="card"><h1>🔍 Scores suspects <small>(${S.filter(x => !x.ig).length})</small></h1>${PT.msg ? `<p class="hint">${E(PT.msg)}</p>` : ""}
      <div class="chips2">${chip("todo", "À vérifier")}${chip("ign", "Ignorés (" + S.filter(x => x.ig).length + ")")}</div>
      ${PT.rows === null ? "<p>⏳ Chargement…</p>" : shown.slice(0, 60).map(x => `<div class="sg"><b>${E(gname(x.p.gid))}</b> · ${E(pseudoOf(x.r.owner))}<br><small>${x.r.updated_at ? dFr(x.r.updated_at) : ""} · ${totals(x.p)}</small>
        <p>⚠️ ${x.f.map(E).join(" · ")}</p><div class="acts"><a class="btn" href="#/joueur/u:${E(x.r.owner)}">👤 Fiche</a><a class="btn" href="#/admin/bans">🚫 Bannir</a><button class="btn" data-a="suspign" data-v="${E(x.k)}">${x.ig ? "↩️ Remettre" : "🙈 Ignorer"}</button></div></div>`).join("") || "<p class='empty'><small>Rien de suspect ici. 👍</small></p>"}
      <button class="btn" data-a="susprefresh">🔄 Réanalyser</button></section>`;
  }
  ACTIONS.susprefresh = () => { PT.rows = null; draw(); };
  ACTIONS.suspfilter = v => { PT.f = v; draw(); };
  ACTIONS.suspign = k => { const s = ignSet(); if (s.has(k)) s.delete(k); else s.add(k); ignSave(s); draw(); };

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
    return `${back}${how("Comment lire les stats ?", ["<b>Comptes</b> : joueurs inscrits (visibles + bannis). <b>Appareils</b> : téléphones ou ordinateurs qui ont ouvert le site, avec ou sans compte.","<b>Vus aujourd'hui</b> : appareils dont la dernière ouverture date d'aujourd'hui.","Les courbes montrent les 14 derniers jours. Les « jeux les plus joués » viennent des dernières parties enregistrées en ligne.","Tout est <b>en lecture seule</b> : rien ne se modifie ici."])}<section class="card"><h1>📈 Stats du site</h1>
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
  window.SMMod = { PT, loadParties, suspList };
  window.TABMAP = window.TABMAP || {};
})();
