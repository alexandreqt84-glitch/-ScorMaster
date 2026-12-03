// ScoreMaster v2.32.0 : « Mes signalements et retours » (joueur), tableau de bord + retours (admin), carte « À faire » sur l'accueil admin,
// guide « Comment ça marche » dans l'aide et sur Mon compte. Chargé après moderation.js. Tables : signalements, retours (supabase.sql, lot 5).
(function () {
  "use strict";
  if (typeof PAGES === "undefined" || typeof ACTIONS === "undefined" || !window.SMUtil) return;
  const E = Core.esc, { how, dl, csv, dFr, errTxt, colMissing, clean300 } = window.SMUtil, ADM = window.SM_ADM;
  const cloudOn = () => { try { return Cloud.active(); } catch (e) { return false; } };
  const myUid = () => { try { return (Cloud.session() || {}).uid || ""; } catch (e) { return ""; } };
  const noTable = e => /42P01|does not exist|retours|signalements|schema cache/i.test(String((e && e.message) || e));
  const rate = e => /42501|row-level|policy/i.test(String((e && e.message) || e));
  const backPlus = `<a class="back" href="#/plus">← Plus</a>`, backAdm = `<a class="back" href="#/admin">← Mode admin</a>`;
  const jr = t => { try { const k = "sm_admin_journal", l = JSON.parse(localStorage.getItem(k) || "[]"); l.push({ t: Date.now(), x: String(t).slice(0, 140) }); while (l.length > 100) l.shift(); localStorage.setItem(k, JSON.stringify(l)); } catch (e) { } };
  const TYPES = { bug: ["🐞", "Bug"], idee: ["💡", "Idée"], question: ["❓", "Question"], autre: ["💬", "Autre"] };
  const stOf = x => x.statut || (x.traite ? "traite" : "ouvert");

  // ====================================================== JOUEUR : mes signalements et mes retours
  const MY = { sig: null, ret: null, busy: false, msg: "", err: "" };
  async function loadMy() {
    if (MY.busy) return; MY.busy = true; const u = myUid(); MY.err = "";
    try { MY.sig = (await Cloud.rest("GET", "signalements?select=*&reporter=eq." + u + "&order=created_at.desc&limit=50")) || []; } catch (e) { MY.sig = []; if (!noTable(e)) MY.err = errTxt(e); else MY.err = "no"; }
    try { MY.ret = (await Cloud.rest("GET", "retours?select=*&auteur=eq." + u + "&order=created_at.desc&limit=50")) || []; } catch (e) { MY.ret = []; if (noTable(e)) MY.err = "no"; }
    MY.busy = false; if (/^#\/messig/.test(location.hash)) draw();
  }
  const sigState = x => { const s = stOf(x); return s === "traite" ? `<span class="pill ok">✅ Pris en compte</span>` : s === "rejete" ? `<span class="pill no">ℹ️ Sans suite</span>` : `<span class="pill wait">⏳ En attente</span>`; };
  PAGES.messig = function () {
    if (!cloudOn()) return `${backPlus}<section class="card"><h1>🚩 Mes signalements et retours</h1><p>Connecte-toi à ton compte (Plus › Mon compte) pour signaler un joueur ou écrire à l'administrateur.</p></section>`;
    if (MY.sig === null && !MY.busy) loadMy();
    const R = MY.ret || [], S = MY.sig || [];
    return `${backPlus}${how("Comment ça marche ?", [
      "<b>Signaler un joueur</b> : ouvre sa fiche (Classement général › touche son nom), tout en bas : choisis un motif, précise si tu veux, envoie.",
      "<b>Écrire à l'administrateur</b> : un bug, une idée, une question ? Remplis le formulaire ci-dessous.",
      "Ici tu vois si ton message est <b>en attente</b>, <b>pris en compte</b> ou <b>sans suite</b>, avec la réponse de l'administrateur quand il en a écrit une.",
      "Limites : 5 envois par heure, et un seul signalement par joueur et par jour. Les messages sont lus par l'administrateur uniquement."])}
      <section class="card"><h1>💬 Écrire à l'administrateur</h1>${MY.err === "no" ? `<p class="hint">Cette fonction n'est pas encore activée : l'administrateur doit relancer le SQL (lot 5).</p>` : ""}
      <label for="rtType">Sujet</label><select id="rtType">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}">${v[0]} ${v[1]}</option>`).join("")}</select>
      <label for="rtText">Ton message</label><textarea id="rtText" class="sgnote" maxlength="600" placeholder="Explique en quelques mots (que s'est-il passé, sur quel écran ?)"></textarea>
      <p id="rtMsg" class="hint" role="status">${E(MY.msg)}</p><button class="btn main" data-a="rtsend">📨 Envoyer</button></section>
      <section class="card"><h2>📨 Mes messages <small>(${R.length})</small></h2>${MY.ret === null ? "<p>⏳ Chargement…</p>" : R.map(x => `<div class="sg"><span class="pill">${(TYPES[x.type] || TYPES.autre).join(" ")}</span> ${x.reponse ? `<span class="pill ok">Réponse reçue</span>` : x.traite ? `<span class="pill ok">Vu</span>` : `<span class="pill wait">⏳ En attente</span>`} <small>${dFr(x.created_at)}</small><p>${E(x.texte)}</p>${x.reponse ? `<p class="hint">💬 Réponse de l'administrateur : <b>${E(x.reponse)}</b></p>` : ""}</div>`).join("") || "<p class='empty'><small>Aucun message envoyé.</small></p>"}</section>
      <section class="card"><h2>🚩 Mes signalements <small>(${S.length})</small></h2>${MY.sig === null ? "<p>⏳ Chargement…</p>" : S.map(x => `<div class="sg"><b>${E(x.cible_pseudo || "Joueur")}</b> ${sigState(x)} <small>${dFr(x.created_at)}</small><p>${E(x.motif)}${x.detail ? `<br><i>« ${E(x.detail)} »</i>` : ""}</p>${x.note_admin ? `<p class="hint">📝 Note de l'administrateur : ${E(x.note_admin)}</p>` : ""}</div>`).join("") || "<p class='empty'><small>Tu n'as signalé personne.</small></p>"}
      <button class="btn" data-a="mysigrefresh">🔄 Actualiser</button></section>`;
  };
  ACTIONS.mysigrefresh = () => { MY.sig = null; MY.ret = null; draw(); };
  ACTIONS.rtsend = async () => {
    const type = (document.getElementById("rtType") || {}).value || "autre";
    const raw = String((document.getElementById("rtText") || {}).value || "").replace(/[<>]/g, "").trim().slice(0, 600);
    if (raw.length < 3) { MY.msg = "Écris au moins quelques mots."; return draw(); }
    try { await Cloud.rest("POST", "retours", { type, texte: raw, pseudo: String(Cloud.pseudo() || "").slice(0, 30) }, { Prefer: "return=minimal" }); MY.msg = "✅ Message envoyé, merci !"; MY.sig = null; MY.ret = null; FX.toast("📨 Message envoyé"); }
    catch (e) { MY.msg = noTable(e) ? "Pas encore activé : l'administrateur doit relancer le SQL (lot 5)." : rate(e) ? "Trop de messages récents (5 par heure). Réessaie plus tard." : "Échec de l'envoi : " + errTxt(e); }
    draw();
  };

  // ====================================================== ADMIN : retours des joueurs
  const RT = { list: null, busy: false, msg: "", f: "ouvert" };
  async function loadRt() { if (RT.busy) return; RT.busy = true; try { RT.list = (await Cloud.rest("GET", "retours?select=*&order=created_at.desc&limit=300")) || []; RT.msg = ""; } catch (e) { RT.list = []; RT.msg = noTable(e) ? "La table « retours » n'existe pas : relance supabase.sql (lot 5) dans Supabase › SQL Editor." : "Erreur : " + errTxt(e); } RT.busy = false; if (/^#\/admin\/retours/.test(location.hash)) draw(); }
  const rtRows = () => (RT.list || []).filter(x => RT.f === "tous" || (RT.f === "ouvert" ? !x.traite : !!x.traite));
  function retoursPage() {
    if (!cloudOn()) return `${backAdm}<section class="card"><h1>💬 Retours des joueurs</h1><p>Connecte-toi à ton compte administrateur.</p></section>`;
    if (RT.list === null && !RT.busy) loadRt();
    const L = RT.list || [], r = rtRows(), chip = (v, t) => `<button class="${RT.f === v ? "on" : ""}" data-a="rtfilter" data-v="${v}">${t}</button>`;
    return `${backAdm}${how("Comment marchent les retours ?", [
      "Les joueurs écrivent depuis <b>Plus › Mes signalements et retours</b> : bug, idée, question ou autre (5 messages par heure maximum).",
      "<b>💬 Répondre</b> envoie ta réponse : le joueur la voit dans sa page et le message passe en « traité ». <b>✅ Vu</b> le classe sans répondre.",
      "Tu peux filtrer, <b>exporter en CSV</b> ou supprimer un message."])}
      <section class="card"><h1>💬 Retours des joueurs <small>(${L.filter(x => !x.traite).length} à traiter)</small></h1>${RT.msg ? `<p class="hint">${E(RT.msg)}</p>` : ""}
      <div class="chips2">${chip("ouvert", "À traiter")}${chip("traite", "Traités")}${chip("tous", "Tous")}</div>
      ${RT.list === null ? "<p>⏳ Chargement…</p>" : r.slice(0, 80).map(x => `<div class="sg"><span class="pill">${(TYPES[x.type] || TYPES.autre).join(" ")}</span> <b>${E(x.pseudo || "?")}</b> <small>${dFr(x.created_at)}</small><p>${E(x.texte)}</p>${x.reponse ? `<p class="hint">↳ Ta réponse : ${E(x.reponse)}</p>` : ""}
        <div class="acts">${x.traite ? `<button class="btn" data-a="rtclose" data-v="${E(String(x.id))}|0">↩️ Rouvrir</button>` : `<button class="btn main" data-a="rtreply" data-v="${E(String(x.id))}">💬 Répondre</button><button class="btn" data-a="rtclose" data-v="${E(String(x.id))}|1">✅ Vu</button>`}<button class="btn danger" data-a="rtdel" data-v="${E(String(x.id))}">🗑️</button></div></div>`).join("") || "<p class='empty'><small>Rien dans cette liste.</small></p>"}
      <button class="btn" data-a="rtrefresh">🔄 Actualiser</button> <button class="btn" data-a="rtcsv">📤 Exporter en CSV</button></section>`;
  }
  const rtPatch = async (id, body) => { await Cloud.rest("PATCH", "retours?id=eq." + encodeURIComponent(id), body, { Prefer: "return=minimal" }); RT.list = null; TD.t = 0; draw(); };
  ACTIONS.rtfilter = v => { RT.f = v; draw(); };
  ACTIONS.rtrefresh = () => { RT.list = null; draw(); };
  ACTIONS.rtclose = async v => { const [id, f] = String(v).split("|"); try { await rtPatch(id, { traite: f === "1" }); jr("💬 Retour #" + id + (f === "1" ? " vu" : " rouvert")); } catch (e) { alert("Échec : " + errTxt(e)); } };
  ACTIONS.rtreply = async id => { const t = prompt("Ta réponse au joueur (600 caractères maximum) :", ""); if (t === null) return; const rep = String(t).replace(/[<>]/g, "").trim().slice(0, 600); if (!rep) return; try { await rtPatch(id, { reponse: rep, traite: true, repondu_le: new Date().toISOString() }); jr("💬 Réponse au retour #" + id); } catch (e) { alert("Échec : " + errTxt(e)); } };
  ACTIONS.rtdel = async id => { if (!confirm("Supprimer ce message ?")) return; try { await Cloud.rest("DELETE", "retours?id=eq." + encodeURIComponent(id)); RT.list = null; draw(); } catch (e) { alert("Échec : " + errTxt(e)); } };
  ACTIONS.rtcsv = () => dl("retours.csv", csv([["date", "pseudo", "type", "message", "traité", "réponse"], ...rtRows().map(x => [x.created_at, x.pseudo, x.type, x.texte, x.traite ? "oui" : "non", x.reponse])]));

  // ====================================================== ADMIN : « À faire » + tableau de bord
  const TD = { t: 0, sig: null, ret: null, busy: false, errSig: "", errRet: "" };
  async function loadTd(force) {
    if (TD.busy || !cloudOn() || (!force && Date.now() - TD.t < 60000)) return; TD.busy = true; TD.t = Date.now();
    try { const a = (await Cloud.rest("GET", "signalements?select=id,statut,traite&limit=500")) || []; TD.sig = a.filter(x => stOf(x) === "ouvert").length; TD.errSig = ""; } catch (e) { TD.sig = null; TD.errSig = noTable(e) ? "SQL à relancer" : "indisponible"; }
    try { const b = (await Cloud.rest("GET", "retours?select=id,traite&limit=500")) || []; TD.ret = b.filter(x => !x.traite).length; TD.errRet = ""; } catch (e) { TD.ret = null; TD.errRet = noTable(e) ? "SQL à relancer" : "indisponible"; }
    TD.busy = false; if (/^#\/admin(\/tableau)?$/.test(location.hash)) draw();
  }
  const todoCard = () => {
    const sig = TD.sig, ret = TD.ret, M = window.SMMod, sus = M && M.PT.rows ? M.suspList().filter(x => !x.ig).length : null, tot = (sig || 0) + (ret || 0);
    const t = (href, e, n, txt, err) => `<a class="btn${n ? " main" : ""}" href="${href}">${e} ${n === null ? (err || "…") : n} ${txt}</a>`;
    return `<section class="card"><h2>📌 À faire ${TD.busy && TD.sig === null ? "" : tot ? `<small>(${tot})</small>` : "<small>(rien d'urgent ✅)</small>"}</h2><div class="acts" style="display:flex;flex-wrap:wrap;gap:6px">
      ${t("#/admin/signalements", "🚩", sig, "signalement" + (sig > 1 ? "s" : "") + " à traiter", TD.errSig)}${t("#/admin/retours", "💬", ret, "retour" + (ret > 1 ? "s" : "") + " à lire", TD.errRet)}${sus !== null ? t("#/admin/suspects", "🔍", sus, "score" + (sus > 1 ? "s" : "") + " suspect" + (sus > 1 ? "s" : "")) : ""}</div>
      <p class="hint"><a href="#/admin/tableau">📊 Ouvrir le tableau de bord complet</a></p></section>`;
  };
  function tableauPage() {
    if (!cloudOn()) return `${backAdm}<section class="card"><h1>📊 Tableau de bord</h1><p>Connecte-toi à ton compte administrateur.</p></section>`;
    loadTd(); const M = window.SMMod; if (M && M.PT.rows === null && !M.PT.busy && Date.now() - M.PT.t > 300000) M.loadParties();
    const comptes = (Cloud.board || []).length, bannis = (Cloud.bans || []).length, sus = M && M.PT.rows ? M.suspList().filter(x => !x.ig).length : null;
    const k = (href, n, txt, warn) => `<a href="${href}" class="${warn && n ? "warn" : ""}"><b>${n === null || n === undefined ? "…" : n}</b><small>${txt}</small></a>`;
    const quick = [["#/admin/comptes", "👥", "Comptes"], ["#/admin/bans", "🚫", "Bannis"], ["#/admin/visiteurs", "🌐", "Visiteurs"], ["#/admin/stats", "📈", "Stats"], ["#/admin/annonce", "📣", "Annonce"], ["#/admin/depannage", "🔧", "Dépannage"], ["#/admin/securite", "🛡️", "Journal"], ["#/admin/export", "📤", "Export"]];
    let jl = []; try { jl = JSON.parse(localStorage.getItem("sm_admin_journal") || "[]").slice(-5).reverse(); } catch (e) { }
    return `${backAdm}${how("À quoi sert le tableau de bord ?", ["Il rassemble <b>ce qui demande ton attention</b> : signalements, messages des joueurs, scores suspects.", "Les cases <b>jaunes</b> contiennent quelque chose à faire. Touche une case pour ouvrir la page correspondante.", "Les chiffres se rafraîchissent toutes les minutes ; « Actualiser » force la mise à jour."])}
      <section class="card"><h1>📊 Tableau de bord</h1><div class="kpi">${k("#/admin/signalements", TD.sig, TD.errSig ? "signalements (" + E(TD.errSig) + ")" : "signalements à traiter", 1)}${k("#/admin/retours", TD.ret, TD.errRet ? "retours (" + E(TD.errRet) + ")" : "retours à lire", 1)}${k("#/admin/suspects", sus, "scores suspects à vérifier", 1)}${k("#/admin/comptes", comptes, "comptes en ligne")}${k("#/admin/bans", bannis, "joueurs bannis")}${k("#/admin/stats", Cloud.active() ? "🟢" : "🔴", "connexion Supabase")}</div>
      <button class="btn" data-a="tdrefresh">🔄 Actualiser</button></section>
      <section class="card"><h2>⚡ Accès rapide</h2><div class="chips2">${quick.map(q => `<a href="${q[0]}">${q[1]} ${q[2]}</a>`).join("")}</div></section>
      <section class="card"><h2>🧾 Dernières actions</h2>${jl.map(x => `<div class="row"><span>${E(x.x)}</span><small>${dFr(x.t)}</small></div>`).join("") || "<p class='empty'><small>Aucune action enregistrée sur cet appareil.</small></p>"}<a class="btn" href="#/admin/securite">Voir tout le journal</a></section>`;
  }
  ACTIONS.tdrefresh = () => { TD.t = 0; loadTd(true); const M = window.SMMod; if (M) { M.PT.rows = null; } draw(); };

  const admin1 = PAGES.admin;
  PAGES.admin = function () {
    const sub = location.hash.slice(2).split("/")[1];
    if (sub === "tableau" || sub === "retours") { if (!ADM || !ADM.authorized()) return admin1.apply(this, arguments); return sub === "tableau" ? tableauPage() : retoursPage(); }
    let h = admin1.apply(this, arguments);
    const mark = ['<section class="card"><h2>📊 État du site', '<section class="card nav"><h2>Que veux-tu faire ?'].find(m => typeof h === "string" && h.includes(m));
    if (!sub && mark) { loadTd(); h = h.replace(mark, todoCard() + mark); }   // la carte « À faire » passe en haut, avant l'état du site
    return h;
  };

  // ====================================================== GUIDE « COMMENT ÇA MARCHE »
  const GUIDE = () => {
    const g = (t, items) => how(t, items);
    let h = `<section class="card"><h2>🧭 Comment ça marche ?</h2><p class="hint">Touche une rubrique pour l'ouvrir.</p></section>`;
    h += g("🤝 Face à face", ["Dans ton profil et sur la fiche d'un joueur, la liste montre contre qui tu as joué.", "Pour chaque partie jouée à plusieurs, celui qui finit <b>mieux classé</b> marque une victoire 🏆 contre l'autre ; l'autre compte une défaite 💔. Une égalité ne compte pas.", "La barre colorée est la part de victoires : pleine = tu gagnes toujours contre lui, rouge = tu perds toujours."]);
    h += g("🚩 Signaler un joueur", ["Classement général › touche un joueur › en bas de sa fiche : <b>Signaler</b>.", "Choisis un motif, ajoute une précision si tu veux. Tu ne peux pas signaler le même joueur deux fois par jour.", "Suis la réponse dans <a href=\"#/messig\">Mes signalements et retours</a> : en attente, pris en compte ou sans suite."]);
    h += g("💬 Écrire à l'administrateur", ["Un bug, une idée, une question : <a href=\"#/messig\">Mes signalements et retours</a>.", "La réponse de l'administrateur apparaît sur la même page."]);
    h += g("✉️ E-mail de récupération", ["Plus › Mon compte › <b>Ajouter mon e-mail</b>. Avec un e-mail, tu peux retrouver ton mot de passe si tu l'oublies.", "Après l'ajout, tu te connectes avec cet e-mail ; ton pseudo reste ton nom dans l'appli.", "Si un message d'erreur parle d'adresse « invalid », demande à l'administrateur de relancer le SQL (lot 5) : l'ajout se fera alors sans confirmation."]);
    h += g("🧮 Assistants de manche et 📷 photo", ["Plus › Paramètres › Préférences : active <b>Assistants de manche</b> (Tarot, Cribbage, Skyjo) et/ou <b>Photo de la feuille</b>.", "Les assistants calculent et remplissent les cases ; tu valides toujours toi-même."]);
    h += g("🎲 Jeux dans l'appli", ["Échecs, Dames, Bataille navale, Blackjack, Défi du jour : cherche le jeu, touche <b>Jouer dans l'appli</b>.", "Contre l'IA ou à plusieurs sur le même téléphone selon le jeu."]);
    if (ADM && ADM.authorized && ADM.authorized()) h += g("🛡️ Pour l'administrateur", ["<b>Tableau de bord</b> : ce qu'il y a à faire (signalements, retours, scores suspects).", "<b>Signalements</b> : regroupés par joueur, à marquer traité / sans suite, avec une note visible par celui qui a signalé.", "<b>Scores suspects</b> : indices automatiques (score énorme, au-dessus de la limite, 0 partout, scores répétés). Rien n'est sanctionné tout seul.", "<b>Retours</b> : réponds aux messages des joueurs.", "Chaque page admin a son bloc « Comment ça marche » en haut."]);
    return h;
  };
  const aide0 = PAGES.aide;
  if (aide0) PAGES.aide = function () { const h = aide0.apply(this, arguments); return typeof h === "string" ? h + GUIDE() : h; };

  // Mon compte : explication de l'e-mail + accès à mes signalements/retours
  const compte1 = PAGES.compte;
  PAGES.compte = function () {
    const h = compte1.apply(this, arguments); if (typeof h !== "string") return h;
    try { if (!Cloud.enabled() || !Cloud.active()) return h; } catch (e) { return h; }
    return h + how("Comment marche l'e-mail de récupération ?", ["Tu peux ajouter un e-mail <b>quand tu veux</b> : c'est facultatif.", "Une fois ajouté, tu te connectes avec <b>cet e-mail</b> et ton mot de passe. Ton pseudo reste ton nom dans l'appli.", "Mot de passe oublié ? Sur l'écran de connexion, « Mot de passe oublié » envoie un lien à cet e-mail.", "Message « Email address … is invalid » : l'administrateur doit relancer le SQL (lot 5) dans Supabase ; l'e-mail s'enregistre alors sans confirmation."]) +
      `<section class="card"><h2>🚩 Signalements et messages</h2><p class="hint">Suivre ce que tu as signalé ou écrire à l'administrateur.</p><a class="btn" href="#/messig">Ouvrir « Mes signalements et retours »</a></section>`;
  };
})();
