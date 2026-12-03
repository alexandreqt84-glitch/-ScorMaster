// ScoreMaster v2.34.0 : messages et défis entre joueurs + notifications (table « messages », supabase.sql lot 7). Chargé après extras20.js.
(function () {
  "use strict";
  if (typeof PAGES === "undefined" || typeof ACTIONS === "undefined") return;
  const E = Core.esc, on = () => { try { return Cloud.active(); } catch (e) { return false; } };
  const me = () => { try { return (Cloud.session() || {}).uid || ""; } catch (e) { return ""; } };
  const R = (m, p, b, x) => Cloud.rest(m, p, b, x);
  const D = { list: null, thread: {}, err: "", busy: false, seen: new Set(), first: true, unread: 0 };
  const noTable = e => /42P01|schema cache|does not exist/i.test(String((e && e.message) || e));
  const nameOf = (u, fb) => { const c = (Cloud.board || []).find(p => p.user_id === u); return (c && c.pseudo) || fb || "Joueur"; };
  const when = t => { const d = new Date(t); return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }) + " " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }); };
  const here = () => location.hash.split("/")[1] === "messages" ? decodeURIComponent(location.hash.split("/")[2] || "") : null;
  const blk = () => { try { return JSON.parse(localStorage.getItem("sm_msg_block") || "[]"); } catch (e) { return []; } };
  const orQ = () => "or=(de.eq." + me() + ",a.eq." + me() + ")";
  const fail = e => { D.err = noTable(e) ? "Relance supabase.sql (lot 7) dans Supabase pour activer les messages." : "Chargement impossible pour le moment."; };

  async function load() {
    if (D.busy || !on()) return; D.busy = true;
    try { D.list = ((await R("GET", "messages?select=*&" + orQ() + "&order=created_at.desc&limit=300")) || []).filter(m => !blk().includes(m.de === me() ? m.a : m.de)); D.err = ""; } catch (e) { D.list = D.list || []; fail(e); }
    D.busy = false; const n = D.list.filter(m => m.a === me() && !m.lu);
    D.unread = n.length; document.title = (n.length ? "(" + n.length + ") " : "") + document.title.replace(/^\(\d+\) /, "");
    n.forEach(m => { if (!D.seen.has(m.id)) { D.seen.add(m.id); if (!D.first) notify(m); } }); D.first = false;
    if (/^#\/messages/.test(location.hash)) { const u = here(); if (u && n.some(m => m.de === u)) { R("PATCH", "messages?a=eq." + me() + "&de=eq." + u + "&lu=eq.false", { lu: true }).catch(() => {}); } (window.SMMsg && SMMsg.onload ? SMMsg.onload() : draw()); }
  }
  function notify(m) {
    const en = window.SMLang && SMLang.get() === "en", jeu = en && m.jeu ? (SMLang.tr(m.jeu) || m.jeu) : (m.jeu || "");
    const t = en ? (m.type === "defi" ? "🎯 Challenge from " : "💬 ") + (m.de_pseudo || "a player") + (m.type === "defi" ? ": " + jeu : "")
      : (m.type === "defi" ? "🎯 Défi de " : "💬 ") + (m.de_pseudo || "un joueur") + (m.type === "defi" ? " : " + (m.jeu || "") : "");
    try { FX.toast(t); } catch (e) {}
    try { if (window.Notification && Notification.permission === "granted") new Notification("ScoreMaster", { body: t + (m.texte ? "\n" + m.texte : "") }); } catch (e) {}
  }
  setInterval(() => { if (!document.hidden) load(); }, 20000); setTimeout(load, 3000);

  ACTIONS.msgsend = async (v) => {
    const [u, type] = String(v).split("|"), t = document.getElementById("msgTxt"), j = document.getElementById("msgJeu");
    const texte = ((t && t.value) || "").trim().slice(0, 300), jeu = type === "defi" ? ((j && j.value) || "").trim().slice(0, 60) : null;
    if (type === "defi" ? !jeu : !texte) return alert(type === "defi" ? "Choisis un jeu pour le défi." : "Écris un message.");
    try { await R("POST", "messages", { de: me(), a: u, a_pseudo: nameOf(u).slice(0, 30), type: type === "defi" ? "defi" : "msg", jeu, texte }, { Prefer: "return=minimal" }); if (t) t.value = ""; if (j) j.value = ""; FX.toast(type === "defi" ? "🎯 Défi envoyé" : "✅ Envoyé"); load(); }
    catch (e) { alert(/42501|row-level|policy/i.test(String(e && e.message)) ? "Trop de messages envoyés. Réessaie plus tard." : "Envoi impossible."); }
  };
  ACTIONS.msgblock = u => { const l = blk(), i = l.indexOf(u); if (i < 0) { if (!confirm("Masquer ce joueur ? Tu ne verras plus ses messages ni ses défis.")) return; l.push(u); } else l.splice(i, 1); localStorage.setItem("sm_msg_block", JSON.stringify(l)); D.list = null; location.hash = "#/messages"; };
  ACTIONS.msgnotif = async () => { try { await Notification.requestPermission(); } catch (e) {} draw(); };

  PAGES.messages = function () {
    const back = `<a class="back" href="#/hub/amis">← Entre amis</a>`;
    if (!on()) return `${back}<section class="card empty"><p>Connecte-toi à un compte pour échanger avec les autres joueurs.</p><a class="btn" href="#/compte">👥 Mon compte</a></section>`;
    if (D.list === null) { load(); return `${back}<section class="card empty"><p>Chargement…</p></section>`; }
    const u = here(), L = D.list;
    if (D.err && !L.length) return `${back}<section class="card empty"><p>${E(D.err)}</p></section>`;
    if (u) {
      const th = L.filter(m => m.de === u || m.a === u).slice().reverse(), nm = nameOf(u, (th[0] && (th[0].de === u ? th[0].de_pseudo : th[0].a_pseudo)));
      const names = (typeof ALL !== "undefined" ? ALL : []).map(g => g.nom || g.name || "").filter(Boolean);
      return `<a class="back" href="#/messages">← Messages</a><section class="card"><h1>💬 ${E(nm)}</h1>
        <div class="msgs">${th.map(m => `<div class="msg ${m.de === me() ? "mine" : ""}"><small>${E(when(m.created_at))}</small><p>${m.type === "defi" ? `🎯 <b>Défi : ${E(m.jeu || "")}</b>${m.texte ? "<br>" : ""}` : ""}${E(m.texte || "")}</p></div>`).join("") || "<p><small>Aucun message. Écris le premier !</small></p>"}</div>
        <textarea id="msgTxt" maxlength="300" rows="2" placeholder="Ton message…"></textarea>
        <button class="btn main" data-a="msgsend" data-v="${E(u)}|msg">📨 Envoyer</button></section>
        <section class="card"><h2>🎯 Défier ${E(nm)}</h2><input id="msgJeu" list="msgJeux" placeholder="Choisis un jeu" maxlength="60"><datalist id="msgJeux">${names.map(n => `<option value="${E(n)}">`).join("")}</datalist>
        <button class="btn" data-a="msgsend" data-v="${E(u)}|defi">🎯 Envoyer le défi</button><p><small>Ton message ci-dessus est joint au défi.</small></p></section>
        <section class="card"><button class="btn danger" data-a="msgblock" data-v="${E(u)}">🚫 Masquer ce joueur</button><p><small>Pour un abus, utilise aussi « Signaler ce joueur » sur sa fiche.</small></p></section>`;
    }
    const g = new Map(); L.forEach(m => { const o = m.de === me() ? m.a : m.de; if (!g.has(o)) g.set(o, { o, m, n: 0 }); if (m.a === me() && !m.lu) g.get(o).n++; });
    const perm = window.Notification ? Notification.permission : "denied";
    return `${back}<section class="card"><h1>💬 Messages et défis</h1><p><small>Écris à un joueur depuis sa fiche (Classement > joueur) ou depuis cette liste.</small></p>
      ${[...g.values()].map(x => `<a class="row" href="#/messages/${E(x.o)}"><b>${E(nameOf(x.o, x.m.de === me() ? x.m.a_pseudo : x.m.de_pseudo))}</b> ${x.n ? `<span class="pill wait">${x.n}</span>` : ""}<br><small>${x.m.type === "defi" ? "🎯 Défi : " + E(x.m.jeu || "") : E((x.m.texte || "").slice(0, 60))} · ${E(when(x.m.created_at))}</small></a>`).join("") || "<p><small>Aucune conversation.</small></p>"}</section>
      ${perm === "default" ? `<section class="card"><h2>🔔 Notifications</h2><p><small>Reçois une alerte quand un joueur t'écrit ou te défie (l'appli doit être ouverte).</small></p><button class="btn" data-a="msgnotif">Activer</button></section>` : ""}`;
  };

  const j0 = PAGES.joueur;
  if (j0) PAGES.joueur = function () {
    const h = j0.apply(this, arguments); if (typeof h !== "string" || !on()) return h;
    const k = decodeURIComponent(location.hash.slice(2).split("/")[1] || ""); if (!k.startsWith("u:") || k.slice(2) === me()) return h;
    return h + `<section class="card"><a class="btn main" href="#/messages/${E(k.slice(2))}">💬 Écrire / défier</a></section>`;
  };
  window.SMMsg = { D, load, nameOf, me, on, blk };   // v2.59.0 : utilisé par extras29.js (vraie messagerie)
})();
