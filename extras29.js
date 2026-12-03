// ScoreMaster v2.59.0 : VRAIE MESSAGERIE — liste de conversations, contacts (tous les comptes), groupes de discussion, bulles, lu/non lu.
// Messages 1 à 1 : table « messages » (supabase.sql lot 7, extras21.js). Groupes : tables groupes / groupe_membres / groupe_messages (lot 9). Chargé après extras21.js.
(function () {
  "use strict";
  if (typeof PAGES === "undefined" || typeof ACTIONS === "undefined" || !window.SMMsg) return;
  const M = window.SMMsg, E = Core.esc, me = M.me, on = M.on, R = (m, p, b, x) => Cloud.rest(m, p, b, x);
  const G = { groups: null, members: [], msgs: [], err: "", busy: false, seen: new Set(), first: true, stick: false, tick: 0, rx: [], reply: null };
  const en = () => { try { return !!(window.SMLang && SMLang.get() === "en"); } catch (e) { return false; } }, L = (f, e) => en() ? e : f, loc = () => en() ? "en-GB" : "fr-FR";
  const T = x => { if (!en()) return x; const d = window.SM_EN || {}, m = String(x).match(/^([^A-Za-zÀ-ÿ0-9]*)([^]*)$/); return Object.prototype.hasOwnProperty.call(d, m[2]) ? m[1] + d[m[2]] : x; };
  const alert = x => window.alert(T(x)), confirm = x => window.confirm(T(x)), toast = x => { try { FX.toast(T(x)); } catch (e) {} };
  const noTable = e => /42P01|schema cache|does not exist|PGRST20[0-9]/i.test(String((e && e.message) || e));
  const touch = () => { try { return matchMedia("(pointer:coarse)").matches; } catch (e) { return false; } };
  const typingNow = () => /^(INPUT|SELECT|TEXTAREA)$/.test((document.activeElement || {}).tagName || "");
  const seg = () => location.hash.split("/").slice(2).map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } });
  const inMsg = () => /^#\/messages/.test(location.hash);
  const hm = t => new Date(t).toLocaleTimeString(loc(), { hour: "2-digit", minute: "2-digit" });
  const day = t => { const d = new Date(t), n = new Date(), y = new Date(Date.now() - 864e5), s = x => x.toDateString(); return s(d) === s(n) ? L("Aujourd'hui", "Today") : s(d) === s(y) ? L("Hier", "Yesterday") : d.toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" }); };
  const short = t => { const d = new Date(t); return d.toDateString() === new Date().toDateString() ? hm(t) : d.toLocaleDateString(loc(), { day: "2-digit", month: "2-digit" }); };
  const norm = s => (Core.norm ? Core.norm(s) : String(s || "").toLowerCase());
  const br = s => E(s || "").replace(/\n/g, "<br>");
  const gname = id => { const g = (G.groups || []).find(x => String(x.id) === String(id)); return g; };
  const hs = h => { let x = 0; for (let i = 0; i < h.length; i++) x = (x * 31 + h.charCodeAt(i)) | 0; return h.length + ":" + x; };
  const hue = s => [...String(s)].reduce((h, c) => h * 31 + c.charCodeAt(0), 7) % 360;
  const board = () => (Array.isArray(Cloud.board) ? Cloud.board : []);

  // ---------- styles ----------
  const st = document.createElement("style");
  st.textContent = `
.msgh h1{margin-top:0}.msgtop{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 6px}.msgtop input{flex:1 1 100%}
.msgtop .btn{flex:1;padding:11px 10px;font-size:15px;text-align:center}
.crow{display:flex;align-items:center;gap:12px;padding:10px 2px;border-top:1px solid rgba(255,255,255,.1);text-decoration:none;color:inherit;cursor:pointer}
.crow:first-child{border-top:0}.cav{display:grid;place-items:center;width:46px;height:46px;border-radius:50%;overflow:hidden;background:rgba(255,255,255,.12);font-size:24px;flex:none;font-weight:800}
.cav img{width:100%;height:100%;object-fit:cover}.cav.g{background:rgba(var(--rgb),.25)}
.cmid{flex:1;min-width:0;display:flex;flex-direction:column}.cmid b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cmid small{opacity:.75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cside{display:flex;flex-direction:column;align-items:flex-end;gap:4px;flex:none}.cside small{opacity:.7;font-size:11px}
.ubadge{background:#ef4444;color:#fff;border-radius:99px;min-width:20px;padding:1px 6px;font-size:12px;font-weight:800;text-align:center}
.lett{font-size:12px;font-weight:800;opacity:.6;margin:10px 0 2px;letter-spacing:.08em}
.chead{display:flex;align-items:center;gap:10px;margin-bottom:6px}.chead .cmid{flex:1}.chead a{text-decoration:none;color:inherit}.cback{font-size:24px;font-weight:800;padding:4px 8px}
.chead .ibtn{font-size:22px;padding:4px 8px}
#msgBox{height:calc(100dvh - 250px);min-height:200px;max-height:none;overflow-y:auto;padding:4px 2px;scroll-behavior:auto}
.dsep{align-self:center;font-size:11px;opacity:.75;background:rgba(127,127,127,.2);padding:2px 10px;border-radius:99px;margin:6px 0}
.grow{display:flex;gap:6px;align-items:flex-end;align-self:flex-start;max-width:92%}.grow.mine{align-self:flex-end;flex-direction:row-reverse}
.grow .msg{max-width:none;align-self:auto}.grow .cav{width:28px;height:28px;font-size:15px}
.msgs .msg .who{font-size:12px;font-weight:800;opacity:.85;display:block}.msg .mt{font-size:10.5px;opacity:.65;text-align:right;display:block;margin-top:1px}
.msg .md{background:none;border:0;color:inherit;opacity:.45;font-size:11px;padding:0 0 0 6px;cursor:pointer}
.cbar{display:flex;gap:8px;align-items:flex-end;position:sticky;bottom:0;padding:8px 0 max(8px,env(safe-area-inset-bottom))}
.cbar textarea{flex:1;resize:none;max-height:120px;border-radius:18px;padding:10px 14px}.cbar .btn{width:auto;padding:12px 18px;font-size:18px;margin:0}
.chk{display:flex;align-items:center;gap:12px;padding:8px 2px;border-top:1px solid rgba(255,255,255,.1)}.chk input{width:22px;height:22px;flex:none}
.emos{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}.emos button{font-size:22px;padding:4px 8px;border-radius:12px;background:rgba(255,255,255,.1);border:1px solid transparent}
.emos button.on{border-color:rgba(var(--rgb),.9)}.pill.adm{background:rgba(var(--rgb),.3)}
.msg{cursor:pointer;-webkit-tap-highlight-color:transparent}.quote{border-left:3px solid rgba(var(--rgb),.85);background:rgba(127,127,127,.16);padding:3px 8px;border-radius:6px;font-size:12px;opacity:.9;margin-bottom:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:240px}
#replyBar{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 10px;border-left:3px solid rgba(var(--rgb),.9);background:rgba(127,127,127,.16);border-radius:8px;font-size:13px}#replyBar span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#replyBar button{background:none;border:0;color:inherit;font-size:16px}
.rx{display:flex;gap:4px;flex-wrap:wrap;margin-top:3px}.rxc{font-size:12px;padding:1px 7px;border-radius:99px;background:rgba(127,127,127,.22);border:1px solid transparent;color:inherit}.rxc.on{border-color:rgba(var(--rgb),.9)}
#msheet{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:80;display:flex;align-items:flex-end;justify-content:center}#msheet .card{width:min(440px,100%);border-radius:24px 24px 0 0;margin:0;padding:14px 16px max(16px,env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:8px}.rxbar{justify-content:space-around;margin:0}.rxbar button{font-size:28px}
body.inchat .tabs{display:none}body.inchat #root{padding-bottom:0}`;
  document.head.appendChild(st);

  // ---------- réactions et citations ----------
  const RX = ["👍", "❤️", "😂", "😮", "😢", "🔥"];
  const rxOf = (k, id) => { const m = new Map(); G.rx.filter(x => x.kind === k && String(x.msg_id) === String(id)).forEach(x => { let e = m.get(x.emoji); if (!e) { e = { n: 0, mine: false }; m.set(x.emoji, e); } e.n++; if (x.user_id === me()) e.mine = true; }); return m; };
  const rxHtml = (k, id) => { const m = rxOf(k, id); return m.size ? `<div class="rx">${[...m].map(([e, o]) => `<button class="rxc ${o.mine ? "on" : ""}" data-a="mreact" data-v="${k}|${id}|${e}">${e} ${o.n}</button>`).join("")}</div>` : ""; };
  const quoteHtml = m => m.reponse ? `<div class="quote">${E(m.reponse)}</div>` : "";

  // ---------- éléments d'interface ----------
  const person = u => board().find(p => p.user_id === u);
  function ava(u, fbName) {
    const c = person(u), nm = (c && c.pseudo) || fbName || "?";
    if (c && typeof avHtml === "function" && (c.avatar || (c.stats && c.stats.photo))) return `<span class="cav">${avHtml(c)}</span>`;
    return `<span class="cav" style="background:hsl(${hue(nm)} 55% 34%)">${E((nm.trim()[0] || "?").toUpperCase())}</span>`;
  }
  const gava = g => `<span class="cav g">${E((g && g.emoji) || "👥")}</span>`;
  const back = (h, t) => `<a class="back" href="${h}">← ${t}</a>`;
  const needLogin = () => `${back("#/hub/amis", "Entre amis")}<section class="card empty"><p>Connecte-toi à un compte pour échanger avec les autres joueurs.</p><a class="btn" href="#/compte">👥 Mon compte</a></section>`;
  const loading = () => `${back("#/messages", "Messages")}<section class="card empty" id="msgLoading"><p>Chargement…</p></section>`;
  function ensureBoard() {
    if (board().length || Cloud._mb) return;
    Cloud._mb = 1; Promise.resolve(Cloud.loadBoard && Cloud.loadBoard()).catch(() => {}).finally(() => { Cloud._mb = 0; if (inMsg() && !typingNow()) draw(); });
  }
  const contacts = () => board().filter(p => p.user_id && p.user_id !== me() && !M.blk().includes(p.user_id)).sort((a, b) => norm(a.pseudo).localeCompare(norm(b.pseudo)));

  // ---------- chargement des groupes ----------
  async function loadG() {
    if (G.busy || !on()) return; G.busy = true;
    try {
      const [gs, ms, msgs, rx] = await Promise.all([
        R("GET", "groupes?select=*&order=created_at.desc&limit=100"),
        R("GET", "groupe_membres?select=*&limit=1500"),
        R("GET", "groupe_messages?select=*&order=created_at.desc&limit=500"),
        R("GET", "reactions?select=*&limit=3000").catch(() => [])]);
      G.rx = Array.isArray(rx) ? rx : [];
      const mine = new Set((ms || []).filter(x => x.user_id === me()).map(x => x.groupe_id));
      G.groups = (gs || []).filter(g => mine.has(g.id)); G.members = (ms || []).filter(x => mine.has(x.groupe_id)); G.msgs = (msgs || []).filter(x => mine.has(x.groupe_id)); G.err = "";
    } catch (e) { G.groups = G.groups || []; G.err = noTable(e) ? "nogroups" : "err"; }
    G.busy = false; newOnes(); mineRead(); after(); badge();
  }
  const myRow = gid => G.members.find(x => String(x.groupe_id) === String(gid) && x.user_id === me());
  const gUnread = gid => { const r = myRow(gid), t = r ? new Date(r.dernier_lu).getTime() : 0; return G.msgs.filter(m => String(m.groupe_id) === String(gid) && m.de !== me() && new Date(m.created_at).getTime() > t).length; };
  const gMsgs = gid => G.msgs.filter(m => String(m.groupe_id) === String(gid)).slice().reverse();
  const amAdmin = gid => { const r = myRow(gid); return !!r && r.role === "admin"; };
  function mineRead() {   // ouvrir un groupe = tout marquer comme lu
    const s = seg(); if (!inMsg() || s[0] !== "g" || s[2] === "infos" || document.hidden) return;
    const r = myRow(s[1]); if (!r || !gUnread(s[1])) return;
    const last = gMsgs(s[1]).slice(-1)[0]; r.dernier_lu = last ? last.created_at : new Date().toISOString();
    R("PATCH", "groupe_membres?groupe_id=eq." + encodeURIComponent(s[1]) + "&user_id=eq." + me(), { dernier_lu: r.dernier_lu }).catch(() => {});
  }
  function newOnes() {
    const cur = seg();
    G.msgs.forEach(m => {
      if (G.seen.has(m.id)) return; G.seen.add(m.id);
      if (G.first || m.de === me() || (inMsg() && cur[0] === "g" && cur[1] === String(m.groupe_id) && !document.hidden)) return;
      const g = gname(m.groupe_id), t = "👥 " + ((g && g.nom) || L("Groupe", "Group")) + " · " + (m.de_pseudo || "?") + " : " + (m.texte || "").slice(0, 80);
      try { FX.toast(t); } catch (e) {}
      try { if (window.Notification && Notification.permission === "granted") new Notification("ScoreMaster", { body: t }); } catch (e) {}
    });
    G.first = false;
  }

  // ---------- liste des conversations ----------
  function convs() {
    const out = [], g1 = new Map();
    (M.D.list || []).forEach(m => { const o = m.de === me() ? m.a : m.de; let x = g1.get(o); if (!x) { x = { m, n: 0 }; g1.set(o, x); } if (m.a === me() && !m.lu) x.n++; });
    g1.forEach((x, o) => {
      const nm = M.nameOf(o, x.m.de === me() ? x.m.a_pseudo : x.m.de_pseudo);
      out.push({ href: "#/messages/" + encodeURIComponent(o), t: new Date(x.m.created_at).getTime(), av: ava(o, nm), title: nm, n: x.n, name: nm,
        prev: (x.m.de === me() ? L("Toi : ", "You: ") : "") + (x.m.type === "defi" ? L("🎯 Défi : ", "🎯 Challenge: ") + (x.m.jeu || "") : (x.m.texte || "")) });
    });
    (G.groups || []).forEach(g => {
      const l = G.msgs.find(m => String(m.groupe_id) === String(g.id));
      out.push({ href: "#/messages/g/" + g.id, t: l ? new Date(l.created_at).getTime() : new Date(g.created_at).getTime(), av: gava(g), title: g.nom, name: g.nom, n: gUnread(g.id),
        prev: l ? (l.de === me() ? L("Toi : ", "You: ") : (l.de_pseudo || "?") + L(" : ", ": ")) + l.texte : L("Groupe créé · dis bonjour !", "Group created · say hi!") });
    });
    return out.sort((a, b) => b.t - a.t);
  }
  const convHtml = () => convs().map(c => `<a class="crow" href="${E(c.href)}" data-s="${E(norm(c.name))}">${c.av}<span class="cmid"><b>${E(c.title)}</b><small>${E(c.prev.replace(/\s+/g, " ").slice(0, 70))}</small></span><span class="cside"><small>${E(short(c.t))}</small>${c.n ? `<span class="ubadge">${c.n}</span>` : ""}</span></a>`).join("")
    || `<p class="empty"><small>Aucune conversation pour l'instant.<br>Touche « ✏️ Nouveau » pour écrire à un joueur, ou « 👥 Groupe » pour en créer un.</small></p>`;
  function listPage() {
    const perm = window.Notification ? Notification.permission : "denied", tot = convs().reduce((s, c) => s + c.n, 0);
    return `${back("#/hub/amis", "Entre amis")}<section class="card msgh"><h1>💬 Messages${tot ? ` <span class="ubadge">${tot}</span>` : ""}</h1>
      <div class="msgtop"><input id="cq" type="search" placeholder="🔍 Chercher une conversation…" autocomplete="off"><a class="btn main" href="#/messages/contacts">✏️ Nouveau</a><a class="btn" href="#/messages/groupe-new">👥 Groupe</a></div>
      ${G.err === "nogroups" ? `<p><small>⚠️ Les groupes ne sont pas encore activés : relance <b>supabase.sql</b> (lot 9) dans Supabase.</small></p>` : ""}
      <div id="convList">${convHtml()}</div></section>
      ${perm === "default" ? `<section class="card"><h2>🔔 Notifications</h2><p><small>Reçois une alerte quand on t'écrit (l'appli doit être ouverte).</small></p><button class="btn" data-a="msgnotif">Activer</button></section>` : ""}`;
  }

  // ---------- contacts ----------
  function contactsPage() {
    ensureBoard(); const L = contacts();
    let cur = "", h = "";
    L.forEach(p => { const l = (norm(p.pseudo)[0] || "#").toUpperCase(); if (l !== cur) { cur = l; h += `<div class="lett">${E(l)}</div>`; }
      h += `<a class="crow" href="#/messages/${E(p.user_id)}" data-s="${E(norm(p.pseudo))}">${ava(p.user_id)}<span class="cmid"><b>${E(p.pseudo || L("Joueur", "Player"))}</b><small>${p.updated_at ? L("vu le ", "seen ") + E(new Date(p.updated_at).toLocaleDateString(loc(), { day: "2-digit", month: "2-digit" })) : ""}</small></span></a>`; });
    return `${back("#/messages", "Messages")}<section class="card msgh"><h1>✏️ Nouveau message</h1>
      <div class="msgtop"><input id="cq" type="search" placeholder="🔍 Chercher un joueur…" autocomplete="off"></div>
      <a class="crow" href="#/messages/groupe-new"><span class="cav g">👥</span><span class="cmid"><b>Nouveau groupe</b><small>Discuter à plusieurs</small></span></a>
      <div id="convList">${h || `<p class="empty"><small>${E(Cloud.boardErr || (board().length ? "Aucun autre joueur." : "Chargement des joueurs…"))}</small></p>`}</div></section>`;
  }

  // ---------- nouveau groupe ----------
  const EMOS = ["👥", "🎲", "🃏", "🔥", "🍻", "🏆", "🎯", "🧠", "⚔️", "🌙"];
  const pickRows = (L, cls) => L.map(p => `<label class="chk" data-s="${E(norm(p.pseudo))}"><input type="checkbox" class="${cls}" value="${E(p.user_id)}">${ava(p.user_id)}<span class="cmid"><b>${E(p.pseudo || L("Joueur", "Player"))}</b></span></label>`).join("");
  function newGroupPage() {
    ensureBoard();
    return `${back("#/messages", "Messages")}<section class="card msgh"><h1>👥 Nouveau groupe</h1>
      <input id="gnom" maxlength="40" placeholder="Nom du groupe (ex. Soirée tarot)" autocomplete="off">
      <div class="emos" id="gemos">${EMOS.map((e, i) => `<button type="button" data-a="gemo" data-v="${e}" class="${i ? "" : "on"}">${e}</button>`).join("")}</div><input id="gemo" type="hidden" value="👥">
      <h2>Membres <small id="gcount">(0)</small></h2><input id="cq" type="search" placeholder="🔍 Chercher un joueur…" autocomplete="off">
      <div id="convList">${pickRows(contacts(), "gsel") || `<p class="empty"><small>Chargement des joueurs…</small></p>`}</div>
      <button class="btn main" data-a="gcreate">✅ Créer le groupe</button><p><small>Jusqu'à 30 membres. Tu seras administrateur du groupe.</small></p></section>`;
  }

  // ---------- fils de discussion ----------
  function bubbles1(u) {
    const th = (M.D.list || []).filter(m => m.de === u || m.a === u).slice().reverse();
    if (!th.length) return `<p class="empty"><small>Aucun message. Écris le premier !</small></p>`;
    let last = "", h = "";
    th.forEach(m => { const d = day(m.created_at); if (d !== last) { last = d; h += `<div class="dsep">${E(d)}</div>`; }
      const mine = m.de === me();
      h += `<div class="msg ${mine ? "mine" : ""}" data-a="mopen" data-v="u|${m.id}">${quoteHtml(m)}<p>${m.type === "defi" ? `🎯 <b>${L("Défi : ", "Challenge: ")}${E(m.jeu || "")}</b>${m.texte ? "<br>" : ""}` : ""}${br(m.texte)}</p><span class="mt">${E(hm(m.created_at))}${mine ? (m.lu ? " ✓✓" : " ✓") : ""}</span>${rxHtml("u", m.id)}</div>`; });
    return h;
  }
  function chat1(u) {
    if (M.D.list === null) { M.load(); return loading(); }
    ensureBoard();
    const th = (M.D.list || []).filter(m => m.de === u || m.a === u), nm = M.nameOf(u, th[0] && (th[0].de === u ? th[0].de_pseudo : th[0].a_pseudo));
    const names = (typeof ALL !== "undefined" ? ALL : []).map(g => g.nom || g.name || "").filter(Boolean);
    return `<div class="chead"><a class="cback" href="#/messages">←</a>${ava(u, nm)}<a class="cmid" href="#/joueur/u:${E(u)}"><b>${E(nm)}</b><small>Voir le profil</small></a></div>
      <div class="msgs" id="msgBox" data-sig="">${bubbles1(u)}</div>
      <div class="cbar"><textarea id="msgTxt" maxlength="300" rows="1" placeholder="Écrire un message…"></textarea><button class="btn main" data-a="msgsend" data-v="${E(u)}|msg" aria-label="Envoyer">➤</button></div>
      <details class="card"><summary>🎯 Défier ${E(nm)} · options</summary>
        <input id="msgJeu" list="msgJeux" placeholder="Choisis un jeu" maxlength="60"><datalist id="msgJeux">${names.map(n => `<option value="${E(n)}">`).join("")}</datalist>
        <button class="btn" data-a="msgsend" data-v="${E(u)}|defi">🎯 Envoyer le défi</button><p><small>Le texte écrit plus haut est joint au défi.</small></p>
        <button class="btn danger" data-a="msgblock" data-v="${E(u)}">🚫 Masquer ce joueur</button><p><small>Pour un abus, utilise aussi « Signaler ce joueur » sur sa fiche.</small></p></details>`;
  }
  function bubblesG(gid) {
    const L = gMsgs(gid); if (!L.length) return `<p class="empty"><small>Aucun message. Écris le premier !</small></p>`;
    let last = "", h = "";
    L.forEach(m => { const d = day(m.created_at); if (d !== last) { last = d; h += `<div class="dsep">${E(d)}</div>`; }
      const mine = m.de === me(), nm = M.nameOf(m.de, m.de_pseudo);
      h += `<div class="grow ${mine ? "mine" : ""}">${mine ? "" : ava(m.de, nm)}<div class="msg ${mine ? "mine" : ""}" data-a="mopen" data-v="g|${m.id}">${mine ? "" : `<span class="who" style="color:hsl(${hue(m.de)} 80% 72%)">${E(nm)}</span>`}${quoteHtml(m)}<p>${br(m.texte)}</p><span class="mt">${E(hm(m.created_at))}</span>${rxHtml("g", m.id)}</div></div>`; });
    return h;
  }
  function chatG(gid) {
    if (G.groups === null) { loadG(); return loading(); }
    const g = gname(gid);
    if (!g) return `${back("#/messages", "Messages")}<section class="card empty"><p>${G.err === "nogroups" ? "Les groupes ne sont pas encore activés (supabase.sql, lot 9)." : "Ce groupe n'existe plus ou tu n'en fais plus partie."}</p></section>`;
    const n = G.members.filter(x => String(x.groupe_id) === String(gid)).length;
    return `<div class="chead"><a class="cback" href="#/messages">←</a>${gava(g)}<a class="cmid" href="#/messages/g/${g.id}/infos"><b>${E(g.nom)}</b><small>${L(n + " membre" + (n > 1 ? "s" : "") + " · touche pour les infos", n + " member" + (n > 1 ? "s" : "") + " · tap for info")}</small></a><a class="ibtn" href="#/messages/g/${g.id}/infos" title="Infos du groupe">ⓘ</a></div>
      <div class="msgs" id="msgBox" data-sig="">${bubblesG(gid)}</div>
      <div class="cbar"><textarea id="gTxt" maxlength="500" rows="1" placeholder="Écrire au groupe…"></textarea><button class="btn main" data-a="gsend" data-v="${g.id}" aria-label="Envoyer">➤</button></div>`;
  }
  function infoG(gid) {
    if (G.groups === null) { loadG(); return loading(); }
    const g = gname(gid); if (!g) return chatG(gid);
    const mem = G.members.filter(x => String(x.groupe_id) === String(gid)), adm = amAdmin(gid), ids = new Set(mem.map(x => x.user_id));
    const addable = contacts().filter(p => !ids.has(p.user_id));
    return `${back("#/messages/g/" + g.id, "Discussion")}<section class="card msgh"><div style="text-align:center">${gava(g).replace("cav g", "cav g\" style=\"width:72px;height:72px;font-size:38px;margin:0 auto")}<h1>${E(g.nom)}</h1><small>${L(mem.length + " membre" + (mem.length > 1 ? "s" : ""), mem.length + " member" + (mem.length > 1 ? "s" : ""))}</small></div></section>
      <section class="card"><h2>👥 Membres</h2>${mem.map(x => `<div class="crow">${ava(x.user_id, x.pseudo)}<span class="cmid"><b>${E(M.nameOf(x.user_id, x.pseudo))}${x.user_id === me() ? L(" (toi)", " (you)") : ""}</b>${x.role === "admin" ? `<small>👑 administrateur</small>` : ""}</span>${adm && x.user_id !== me() ? `<button class="btn danger" style="width:auto;padding:6px 12px" data-a="gkick" data-v="${g.id}|${E(x.user_id)}">Retirer</button>` : ""}</div>`).join("")}</section>
      ${adm ? `<section class="card"><h2>✏️ Renommer</h2><input id="gren" maxlength="40" value="${E(g.nom)}"><div class="emos">${EMOS.map(e => `<button type="button" data-a="gemo" data-v="${e}" class="${e === g.emoji ? "on" : ""}">${e}</button>`).join("")}</div><input id="gemo" type="hidden" value="${E(g.emoji)}"><button class="btn" data-a="grename" data-v="${g.id}">Enregistrer</button></section>
      <section class="card"><h2>➕ Ajouter des membres</h2>${addable.length ? `<input id="cq" type="search" placeholder="🔍 Chercher un joueur…" autocomplete="off"><div id="convList">${pickRows(addable, "gsel")}</div><button class="btn main" data-a="gadd" data-v="${g.id}">Ajouter</button>` : `<p><small>Tous les joueurs sont déjà dans le groupe.</small></p>`}</section>` : ""}
      <section class="card"><button class="btn danger" data-a="gleave" data-v="${g.id}">🚪 Quitter le groupe</button>${adm ? `<button class="btn danger" data-a="gdelete" data-v="${g.id}">🗑 Supprimer le groupe pour tous</button>` : ""}</section>`;
  }

  // ---------- page ----------
  PAGES.messages = function () {
    if (!on()) return needLogin();
    if (M.D.list === null) { M.load(); } if (G.groups === null) loadG();
    const s = seg();
    if (!s[0]) return M.D.list === null && G.groups === null ? loading() : listPage();
    if (s[0] === "contacts") return contactsPage();
    if (s[0] === "groupe-new") return newGroupPage();
    if (s[0] === "g") return s[2] === "infos" ? infoG(s[1]) : chatG(s[1]);
    return chat1(s[0]);
  };

  // ---------- mise à jour sans perdre ce qu'on tape ----------
  function after() {
    if (!inMsg()) return;
    const root = document.getElementById("root"); if (!root) return;
    if (root.querySelector("#msgLoading")) return void draw();
    const s = seg(), box = document.getElementById("msgBox");
    if (box) {
      const html = s[0] === "g" ? bubblesG(s[1]) : bubbles1(s[0]);
      if (box.dataset.sig !== hs(html)) {
        const near = box.scrollHeight - box.scrollTop - box.clientHeight < 90 || G.stick;
        box.innerHTML = html; box.dataset.sig = hs(html); if (near) box.scrollTop = box.scrollHeight; G.stick = false;
      }
    } else if (!s[0]) { const l = document.getElementById("convList"); if (l && !typingNow()) l.innerHTML = convHtml(); }
  }
  M.onload = after;
  function enhance() {
    const s = seg(), chat = inMsg() && ((s[0] === "g" && s[2] !== "infos") || (s[0] && !["contacts", "groupe-new", "g"].includes(s[0])));
    document.body.classList.toggle("inchat", !!chat);
    const box = document.getElementById("msgBox");
    if (box && !box.dataset.sig) { const html = box.innerHTML; box.dataset.sig = hs(html); box.scrollTop = box.scrollHeight; }
    if (G.reply && !document.getElementById(G.reply.k === "u" ? "msgTxt" : "gTxt")) G.reply = null;
    showReply(); mineRead();
  }
  new MutationObserver(() => enhance()).observe(document.getElementById("root") || document.body, { childList: true });
  window.addEventListener("hashchange", () => { G.reply = null; closeSheet(); setTimeout(enhance, 60); });

  // ---------- saisie : recherche, Entrée, hauteur ----------
  document.addEventListener("input", e => {
    const t = e.target; if (!t) return;
    if (t.id === "cq") { const q = norm(t.value).split(" ").filter(Boolean); document.querySelectorAll("#convList [data-s]").forEach(el => { el.hidden = !q.every(w => el.dataset.s.includes(w)); }); }
    if (t.id === "msgTxt" || t.id === "gTxt") { t.style.height = "auto"; t.style.height = Math.min(t.scrollHeight, 120) + "px"; }
    if (t.classList && t.classList.contains("gsel")) { const c = document.getElementById("gcount"); if (c) c.textContent = "(" + document.querySelectorAll(".gsel:checked").length + ")"; }
  });
  document.addEventListener("keydown", e => {
    const t = e.target; if (!t || e.key !== "Enter" || e.shiftKey || e.isComposing || touch()) return;
    if (t.id === "msgTxt") { e.preventDefault(); const b = document.querySelector('[data-a="msgsend"][data-v$="|msg"]'); if (b) b.click(); }
    if (t.id === "gTxt") { e.preventDefault(); const b = document.querySelector('[data-a="gsend"]'); if (b) b.click(); }
  });

  // ---------- actions ----------
  const err = e => /42501|row-level|policy/i.test(String(e && e.message)) ? "Action refusée (trop de messages envoyés ou tu n'es plus membre)." : noTable(e) ? "Fonction pas encore activée : relance supabase.sql (lots 9 et 10)." : (String((e && e.message) || "").match(/"message":"([^"]+)"/) || [])[1] || "Action impossible pour le moment.";
  const s1 = ACTIONS.msgsend;
  ACTIONS.msgsend = async v => {
    const [u, type] = String(v).split("|");
    if (type === "msg") {
      const t = document.getElementById("msgTxt"), texte = ((t && t.value) || "").trim().slice(0, 300); if (!texte) return alert("Écris un message.");
      const body = { de: me(), a: u, a_pseudo: M.nameOf(u).slice(0, 30), type: "msg", jeu: null, texte }; if (G.reply && G.reply.k === "u") body.reponse = (G.reply.who + " : " + G.reply.txt).slice(0, 120);
      G.stick = true;
      try {
        try { await R("POST", "messages", body, { Prefer: "return=minimal" }); } catch (e) { if (body.reponse && /reponse|PGRST204/i.test(String(e && e.message))) { delete body.reponse; await R("POST", "messages", body, { Prefer: "return=minimal" }); } else throw e; }
        if (t) { t.value = ""; t.style.height = "auto"; } G.reply = null; showReply(); await M.load();
      } catch (e) { alert(/42501|row-level|policy/i.test(String(e && e.message)) ? "Trop de messages envoyés. Réessaie plus tard." : "Envoi impossible."); }
      return;
    }
    G.stick = true; await s1(v); const b = document.getElementById("msgBox"); if (b) b.scrollTop = b.scrollHeight; const t = document.getElementById("msgTxt"); if (t) t.style.height = "auto"; };
  ACTIONS.mdel = async id => { if (!confirm("Supprimer ce message ? Il disparaît pour vous deux.")) return; try { await R("DELETE", "messages?id=eq." + encodeURIComponent(id)); M.D.list = (M.D.list || []).filter(m => String(m.id) !== String(id)); after(); } catch (e) { alert(err(e)); } };
  ACTIONS.gsend = async gid => {
    const t = document.getElementById("gTxt"), texte = ((t && t.value) || "").trim().slice(0, 500); if (!texte) return;
    const body = { groupe_id: Number(gid), de: me(), de_pseudo: ((Cloud.pseudo && Cloud.pseudo()) || "").slice(0, 30), texte }; if (G.reply && G.reply.k === "g") body.reponse = (G.reply.who + " : " + G.reply.txt).slice(0, 120);
    try {
      try { await R("POST", "groupe_messages", body, { Prefer: "return=minimal" }); } catch (e) { if (body.reponse && /reponse|PGRST204/i.test(String(e && e.message))) { delete body.reponse; await R("POST", "groupe_messages", body, { Prefer: "return=minimal" }); } else throw e; }
      if (t) { t.value = ""; t.style.height = "auto"; t.focus(); } G.reply = null; showReply(); G.stick = true; await loadG(); }
    catch (e) { alert(err(e)); }
  };
  ACTIONS.gdel = async id => { if (!confirm("Supprimer ce message pour tout le groupe ?")) return; try { await R("DELETE", "groupe_messages?id=eq." + encodeURIComponent(id)); G.msgs = G.msgs.filter(m => String(m.id) !== String(id)); after(); } catch (e) { alert(err(e)); } };
  const findMsg = (k, id) => k === "u" ? (M.D.list || []).find(m => String(m.id) === String(id)) : G.msgs.find(m => String(m.id) === String(id));
  const closeSheet = () => { const d = document.getElementById("msheet"); if (d) d.remove(); };
  function showReply() {
    const bar = document.querySelector(".cbar"); let b = document.getElementById("replyBar"); if (!bar) return;
    if (!G.reply) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement("div"); b.id = "replyBar"; bar.parentNode.insertBefore(b, bar); }
    b.innerHTML = `<span>↩ <b>${E(G.reply.who)}</b> : ${E(G.reply.txt)}</span><button data-a="mrx" aria-label="Annuler">✕</button>`;
  }
  ACTIONS.mnop = () => {};
  ACTIONS.mclose = closeSheet;
  ACTIONS.mopen = v => {
    const [k, id] = String(v).split("|"), m = findMsg(k, id); if (!m) return; closeSheet();
    const can = m.de === me() || (k === "g" && amAdmin(m.groupe_id)), d = document.createElement("div"); d.id = "msheet"; d.dataset.a = "mclose";
    d.innerHTML = `<div class="card" data-a="mnop"><div class="emos rxbar">${RX.map(e => `<button data-a="mreact" data-v="${k}|${id}|${e}">${e}</button>`).join("")}</div>
      <button class="btn" data-a="mreply" data-v="${k}|${id}">↩ Répondre</button><button class="btn" data-a="mcopy" data-v="${k}|${id}">📋 Copier</button>${can ? `<button class="btn danger" data-a="${k === "u" ? "mdel" : "gdel"}" data-v="${id}">🗑 Supprimer</button>` : ""}<button class="btn" data-a="mclose">Fermer</button></div>`;
    document.body.appendChild(d);
  };
  ACTIONS.mcopy = v => { const [k, id] = String(v).split("|"), m = findMsg(k, id); closeSheet(); if (m && navigator.clipboard) navigator.clipboard.writeText(m.texte || "").then(() => toast("📋 Copié")).catch(() => {}); };
  ACTIONS.mreply = v => {
    const [k, id] = String(v).split("|"), m = findMsg(k, id); closeSheet(); if (!m) return;
    G.reply = { k, who: m.de === me() ? L("Toi", "You") : M.nameOf(m.de, m.de_pseudo), txt: (m.texte || (m.jeu ? "🎯 " + m.jeu : "")).replace(/\s+/g, " ").slice(0, 80) }; showReply();
    const t = document.getElementById(k === "u" ? "msgTxt" : "gTxt"); if (t) t.focus();
  };
  ACTIONS.mrx = () => { G.reply = null; showReply(); };
  ACTIONS.mreact = async v => {
    const [k, id, e] = String(v).split("|"); closeSheet();
    const mine = G.rx.find(x => x.kind === k && String(x.msg_id) === id && x.user_id === me()), row = { kind: k, msg_id: Number(id), user_id: me(), emoji: e };
    G.rx = G.rx.filter(x => x !== mine);
    try {
      if (mine && mine.emoji === e) { after(); await R("DELETE", "reactions?kind=eq." + k + "&msg_id=eq." + id + "&user_id=eq." + me()); }
      else { G.rx.push(row); after(); await R("POST", "reactions?on_conflict=kind,msg_id,user_id", row, { Prefer: "resolution=merge-duplicates,return=minimal" }); }
    } catch (x) { alert(err(x)); await loadG(); }
  };
  const md0 = ACTIONS.mdel, gd0 = ACTIONS.gdel; ACTIONS.mdel = v => { closeSheet(); return md0(v); }; ACTIONS.gdel = v => { closeSheet(); return gd0(v); };
  ACTIONS.gemo = v => { const i = document.getElementById("gemo"); if (i) i.value = v; document.querySelectorAll(".emos button").forEach(b => b.classList.toggle("on", b.dataset.v === v)); };
  ACTIONS.gcreate = async () => {
    const nom = ((document.getElementById("gnom") || {}).value || "").trim(), emo = (document.getElementById("gemo") || {}).value || "👥", ids = [...document.querySelectorAll(".gsel:checked")].map(x => x.value);
    if (!nom) return alert("Donne un nom au groupe."); if (!ids.length) return alert("Choisis au moins un joueur.");
    try { const id = await R("POST", "rpc/creer_groupe", { p_nom: nom, p_emoji: emo, p_membres: ids }); await loadG(); G.stick = true; location.hash = "#/messages/g/" + id; toast("👥 Groupe créé"); }
    catch (e) { alert(err(e)); }
  };
  ACTIONS.gadd = async gid => {
    const ids = [...document.querySelectorAll(".gsel:checked")].map(x => x.value); if (!ids.length) return alert("Coche au moins un joueur.");
    try { await R("POST", "rpc/ajouter_membres", { p_groupe: Number(gid), p_membres: ids }); await loadG(); toast("✅ Membres ajoutés"); draw(); } catch (e) { alert(err(e)); }
  };
  ACTIONS.gkick = async v => { const [gid, u] = String(v).split("|"); if (!confirm("Retirer ce membre du groupe ?")) return; try { await R("DELETE", "groupe_membres?groupe_id=eq." + encodeURIComponent(gid) + "&user_id=eq." + encodeURIComponent(u)); await loadG(); draw(); } catch (e) { alert(err(e)); } };
  ACTIONS.grename = async gid => {
    const nom = ((document.getElementById("gren") || {}).value || "").trim(), emo = (document.getElementById("gemo") || {}).value || "👥"; if (!nom) return alert("Le nom ne peut pas être vide.");
    try { await R("PATCH", "groupes?id=eq." + encodeURIComponent(gid), { nom, emoji: emo }, { Prefer: "return=minimal" }); await loadG(); toast("✅ Enregistré"); draw(); } catch (e) { alert(err(e)); }
  };
  ACTIONS.gleave = async gid => { if (!confirm("Quitter ce groupe ?")) return; try { await R("POST", "rpc/quitter_groupe", { p_groupe: Number(gid) }); await loadG(); location.hash = "#/messages"; } catch (e) { alert(err(e)); } };
  ACTIONS.gdelete = async gid => { if (!confirm("Supprimer ce groupe et tous ses messages pour TOUS les membres ? Impossible à annuler.")) return; try { await R("POST", "rpc/supprimer_groupe", { p_groupe: Number(gid) }); await loadG(); location.hash = "#/messages"; } catch (e) { alert(err(e)); } };

  // ---------- pastille de non-lus (onglet « Plus » + titre de la fenêtre) ----------
  const bst = document.createElement("style"); bst.textContent = ".tabs a{position:relative}.tbadge{position:absolute;top:2px;right:calc(50% - 22px);background:#ef4444;color:#fff;border-radius:99px;min-width:17px;padding:0 5px;font:800 10.5px/17px inherit;text-align:center;pointer-events:none}";
  document.head.appendChild(bst);
  function badge() {
    const n = (on() ? (M.D.unread || 0) + (G.groups || []).reduce((s, g) => s + gUnread(g.id), 0) : 0), a = document.querySelector('.tabs a[data-p="plus"]');
    if (a) { let b = a.querySelector(".tbadge"); if (!n) { if (b) b.remove(); } else { if (!b) { b = document.createElement("i"); b.className = "tbadge"; a.appendChild(b); } b.textContent = n > 99 ? "99+" : n; } }
    document.title = (n ? "(" + n + ") " : "") + document.title.replace(/^\(\d+\) /, "");
  }
  // ---------- rafraîchissement : vite quand la messagerie est ouverte, doucement sinon ----------
  setInterval(() => {
    if (document.hidden || !on()) return; G.tick++; badge();
    if (inMsg()) { loadG(); M.load(); } else if (G.tick % 6 === 0) loadG();
  }, 4000);
  setTimeout(loadG, 3500);
  window.SMMsg.G = G;
})();
