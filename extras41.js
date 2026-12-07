// ScoreMaster v2.78.0 — DÉFIS ENTRE AMIS (duels). Sans serveur : suivis automatiquement à partir des parties jouées ENSEMBLE sur ce téléphone.
// Création : adversaire, jeu, « premier à N victoires » ou « meilleur sur N parties », durée, gage. Envoi par message (code à coller chez l'ami).
// Fin de duel : célébration (victoire) ou revanche proposée ; rappel 24 h avant l'échéance ; bilan des rivalités.
window.Defis = (() => {
  "use strict";
  const KEY = "sm_duels", DAY = 864e5;
  const load = () => { try { const a = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const save = a => { try { localStorage.setItem(KEY, JSON.stringify(a.slice(-80))); } catch (e) {} };
  const me = () => String((Core.me() || {}).nom || "").trim();
  const nk = s => Core.norm(s || "");
  const hist = () => (typeof S !== "undefined" && S.hist) || Core.hist || [];
  const uid = () => "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  // résultat d'une partie entre a et b : "a" | "b" | "t" | null (pas les deux joueurs)
  function duelOf(p, a, b) {
    if (!p || !p.joueurs || !p.manches) return null;
    const ks = p.joueurs.map(nk), ia = ks.indexOf(nk(a)), ib = ks.indexOf(nk(b)); if (ia < 0 || ib < 0 || ia === ib) return null;
    const t = Core.totals(p); if (t[ia] === t[ib]) return "t"; return (p.low ? t[ia] < t[ib] : t[ia] > t[ib]) ? "a" : "b";
  }
  function relevant(d) { return hist().filter(p => p && p.fini && new Date(p.date).getTime() >= d.start && (!d.end || new Date(p.date).getTime() <= d.end + DAY) && (!d.gid || p.gid === d.gid || p.jeu === d.jeu)); }
  function score(d) { let w = 0, l = 0, t = 0; const seen = new Set(); relevant(d).forEach(p => { if (p.id && seen.has(p.id)) return; p.id && seen.add(p.id); const r = duelOf(p, d.me, d.foe); if (r === "a") w++; else if (r === "b") l++; else if (r === "t") t++; }); return { w, l, t, played: w + l + t }; }

  // état dynamique + figé à la fin
  function state(d) {
    if (d.done) return Object.assign({ w: d.done.w, l: d.done.l, t: d.done.t || 0, played: d.done.w + d.done.l + (d.done.t || 0), fin: true, res: d.done.res }, {});
    const s = score(d), now = Date.now(); let res = null;
    if (d.kind === "first") { if (s.w >= d.n) res = "won"; else if (s.l >= d.n) res = "lost"; }
    else if (s.played >= d.n) res = s.w > s.l ? "won" : s.w < s.l ? "lost" : "draw";
    if (!res && d.end && now > d.end + DAY) res = s.w > s.l ? "won" : s.w < s.l ? "lost" : "draw";
    return Object.assign(s, { fin: !!res, res });
  }
  // fige les duels terminés ; renvoie ceux à célébrer (une seule fois)
  function check() {
    const all = load(), out = []; let ch = false;
    all.forEach(d => { if (!d.done) { const s = state(d); if (s.fin) { d.done = { res: s.res, w: s.w, l: s.l, t: s.t, at: Date.now() }; ch = true; } } if (d.done && !d.shown) { d.shown = 1; out.push(d); ch = true; } });
    if (ch) save(all); return out;
  }
  function celebrate(list) {
    list.forEach((d, i) => setTimeout(() => {
      const r = d.done, txt = `${d.me} ${r.w} – ${r.l} ${d.foe}`;
      if (r.res === "won") { try { FX.badges([["⚔️", "Duel gagné !", `Victoire contre ${d.foe} (${r.w}–${r.l})` + (d.gage ? " · Gage : " + d.gage : "")]]); } catch (e) {} }
      else if (r.res === "lost") { try { FX.toast("😤 Duel perdu : " + txt + (d.gage ? " · Gage : " + d.gage : "") + " — revanche ?"); FX.sfx("undo"); } catch (e) {} }
      else { try { FX.toast("🤝 Duel nul : " + txt); } catch (e) {} }
    }, 800 + i * 4000));
  }

  const descr = d => (d.kind === "first" ? `Premier à ${d.n} victoire${d.n > 1 ? "s" : ""}` : `Meilleur sur ${d.n} partie${d.n > 1 ? "s" : ""}`) + (d.jeu ? " · " + d.jeu : " · tous les jeux");
  const left = d => { if (!d.end) return "sans limite de temps"; const j = Math.ceil((d.end + DAY - Date.now()) / DAY); return j <= 0 ? "dernier jour" : j + " jour" + (j > 1 ? "s" : "") + " restant" + (j > 1 ? "s" : ""); };

  // ---------- envoi / réception ----------
  const enc = o => "SMD1." + btoa(unescape(encodeURIComponent(JSON.stringify(o))));
  const dec = s => { try { const m = /SMD1\.([A-Za-z0-9+/=]+)/.exec(s || ""); return m ? JSON.parse(decodeURIComponent(escape(atob(m[1])))) : null; } catch (e) { return null; } };
  const code = d => enc({ f: d.me, t: d.foe, g: d.gid || "", j: d.jeu || "", k: d.kind, n: d.n, days: d.days || 0, gage: d.gage || "" });
  async function share(d) {
    const txt = `⚔️ ${d.me} te défie sur ScoreMaster !\n${descr(d)} · ${d.days ? d.days + " jours" : "sans limite"}${d.gage ? "\nGage : " + d.gage : ""}\n\nPour relever le défi : ScoreMaster › Défis entre amis › Accepter un défi, puis colle ce code :\n${code(d)}`;
    try { const P = window.Capacitor && Capacitor.Plugins; if (P && P.Share) { await P.Share.share({ title: "Défi ScoreMaster", text: txt, dialogTitle: "Envoyer le défi" }); return; } } catch (e) {}
    try { if (navigator.share) { await navigator.share({ title: "Défi ScoreMaster", text: txt }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(txt); FX.toast("📋 Défi copié : colle-le dans un message"); } catch (e) { FX.toast("Copie impossible : " + code(d)); }
  }

  // ---------- création ----------
  const F = { foe: "", gid: "", jeu: "", kind: "first", n: 3, days: 7, gage: "", typed: "" };
  const keep = () => { const g = document.getElementById("dfGage"), i = document.getElementById("dfFoe"); if (g) F.gage = g.value; if (i) F.typed = i.value; };
  const recentGames = () => { const m = new Map(); hist().slice(0, 60).forEach(p => { const k = p.gid || p.jeu; if (k && !m.has(k)) m.set(k, { gid: p.gid || "", jeu: p.jeu, emoji: p.emoji || "🎲" }); }); return [...m.values()].slice(0, 6); };
  const friends = () => { const set = new Map(); hist().forEach(p => (p.joueurs || []).forEach(n => { n = String(n).trim(); if (n && nk(n) !== nk(me()) && !set.has(nk(n))) set.set(nk(n), n); })); return [...set.values()].slice(0, 12); };

  function create() {
    const foe = String(F.foe || (document.getElementById("dfFoe") || {}).value || "").trim(), gage = String((document.getElementById("dfGage") || {}).value || "").trim().slice(0, 60);
    if (!me()) { FX.toast("Crée d'abord ton profil pour lancer un défi"); return; }
    if (!foe) { FX.toast("Choisis un adversaire"); return; }
    if (nk(foe) === nk(me())) { FX.toast("Choisis un autre joueur que toi 😉"); return; }
    const d = { id: uid(), me: me(), foe, gid: F.gid, jeu: F.jeu, kind: F.kind, n: F.n, days: F.days, start: Date.now(), end: F.days ? Date.now() + F.days * DAY : 0, gage };
    const all = load(); all.push(d); save(all); F.foe = ""; F.typed = ""; F.gage = ""; FX.toast("⚔️ Défi lancé contre " + foe); FX.sfx("lead"); try { SMRappel && SMRappel.sync(); } catch (e) {} draw();
    return d;
  }
  function accept() {
    const raw = (document.getElementById("dfCode") || {}).value, o = dec(raw);
    if (!o || !o.f || !o.k) { FX.toast("Code invalide : colle tout le message reçu"); return; }
    if (!me()) { FX.toast("Crée d'abord ton profil"); return; }
    const d = { id: uid(), me: me(), foe: String(o.f).slice(0, 30), gid: String(o.g || ""), jeu: String(o.j || ""), kind: o.k === "best" ? "best" : "first", n: Math.max(1, Math.min(20, Number(o.n) || 3)), days: Math.max(0, Math.min(90, Number(o.days) || 0)), start: Date.now(), gage: String(o.gage || "").slice(0, 60) };
    d.end = d.days ? d.start + d.days * DAY : 0; const all = load(); all.push(d); save(all);
    FX.toast("⚔️ Défi accepté contre " + d.foe + " !"); FX.sfx("lead"); try { SMRappel && SMRappel.sync(); } catch (e) {} draw();
  }

  // ---------- rivalités (historique complet) ----------
  function rivals() {
    const m = new Map(), name = me(); if (!name) return [];
    hist().forEach(p => { if (!p || !p.fini) return; (p.joueurs || []).forEach(n => { n = String(n).trim(); if (!n || nk(n) === nk(name)) return; const r = duelOf(p, name, n); if (!r) return; const o = m.get(nk(n)) || { nom: n, w: 0, l: 0, t: 0 }; if (r === "a") o.w++; else if (r === "b") o.l++; else o.t++; m.set(nk(n), o); }); });
    return [...m.values()].sort((a, b) => (b.w + b.l + b.t) - (a.w + a.l + a.t)).slice(0, 6);
  }

  // ---------- page ----------
  const chip = (cur, val, label, act) => `<button class="${cur === val ? "on" : ""}" data-a="${act}" data-v="${String(val).replace(/"/g, "")}">${label}</button>`;
  function page() {
    const back = `<a class="back" href="#/">← Accueil</a>`, name = me(), all = load();
    const act = all.filter(d => !d.done && !state(d).fin).reverse(), fin = all.filter(d => d.done).reverse().slice(0, 8);
    const duelCard = d => { const s = state(d), tot = d.kind === "first" ? d.n : Math.max(1, d.n), pm = Math.min(100, Math.round(100 * s.w / tot)), pf = Math.min(100, Math.round(100 * s.l / tot));
      return `<section class="card duel"><div class="dvs"><div class="dside">${face(d.me)}<b>${E(d.me)}</b></div><div class="dsc"><strong class="dn1">${s.w}</strong><span>–</span><strong class="dn2">${s.l}</strong></div><div class="dside">${face(d.foe)}<b>${E(d.foe)}</b></div></div>
        <div class="dbar"><i class="a" style="width:${pm}%"></i><i class="b" style="width:${pf}%"></i></div>
        <p class="dmeta"><b>${E(descr(d))}</b><br><small>${left(d)} · ${s.played} partie${s.played > 1 ? "s" : ""} jouée${s.played > 1 ? "s" : ""}${s.t ? " (" + s.t + " nulle" + (s.t > 1 ? "s" : "") + ")" : ""}</small></p>${d.gage ? `<p class="gage">🎁 Gage : ${E(d.gage)}</p>` : ""}
        <div class="drow"><a class="btn main" href="#/jouer">🎮 Jouer maintenant</a><button class="btn" data-a="dfshare" data-v="${d.id}">📤 Envoyer</button><button class="btn" data-a="dfdrop" data-v="${d.id}">🗑️</button></div></section>`; };
    const finCard = d => { const r = d.done, ic = r.res === "won" ? "🏆" : r.res === "lost" ? "😤" : "🤝"; return `<div class="row"><span>${ic} ${E(d.me)} ${r.w}–${r.l} ${E(d.foe)}<br><small>${E(descr(d))}${d.gage ? " · 🎁 " + E(d.gage) : ""}</small></span><button class="btn mini" data-a="dfrev" data-v="${d.id}">Revanche</button></div>`; };
    const rv = rivals();
    return `${back}<section class="card"><h1>🤝 Défis entre amis</h1><p><small>Lance un duel, joue vos parties ensemble : le score se met à jour tout seul. Le perdant fait le gage !</small></p>${name ? "" : `<p class="warn">⚠️ Crée d'abord ton profil pour lancer ou accepter un défi.</p><a class="btn main" href="#/profil/modifier">👤 Créer mon profil</a>`}</section>
    ${act.length ? act.map(duelCard).join("") : `<section class="card"><p class="empty">Aucun duel en cours. Lance le premier juste en dessous ⚔️</p></section>`}
    <section class="card"><h2>⚔️ Nouveau défi</h2>
      <p class="lbl">Contre qui ?</p><div class="chips">${friends().map(n => chip(F.foe, n, E(n), "dffoe")).join("")}</div><input id="dfFoe" class="inp" placeholder="ou écris un nom…" maxlength="30" value="${E(F.typed)}">
      <p class="lbl">Quel jeu ?</p><div class="chips">${chip(F.gid + F.jeu, "", "🎲 Tous", "dfgame")}${recentGames().map(g => chip(F.gid + F.jeu, (g.gid || "") + g.jeu, g.emoji + " " + E(g.jeu), "dfgame")).join("")}</div>
      <p class="lbl">Format</p><div class="chips">${chip(F.kind, "first", "🏁 Premier à N victoires", "dfkind")}${chip(F.kind, "best", "📊 Meilleur sur N parties", "dfkind")}</div>
      <p class="lbl">N =</p><div class="chips">${[1, 3, 5, 7, 10].map(n => chip(F.n, n, n, "dfn")).join("")}</div>
      <p class="lbl">Durée</p><div class="chips">${[[3, "3 jours"], [7, "1 semaine"], [30, "1 mois"], [0, "Sans limite"]].map(([v, l]) => chip(F.days, v, l, "dfdays")).join("")}</div>
      <p class="lbl">Gage (facultatif)</p><input id="dfGage" class="inp" maxlength="60" placeholder="Le perdant paie le café ☕" value="${E(F.gage)}">
      <button class="btn main" data-a="dfgo">⚔️ Lancer le défi</button></section>
    <section class="card"><h2>📥 Accepter un défi</h2><p><small>Ton ami t'a envoyé un message de défi ? Colle-le ici.</small></p><textarea id="dfCode" class="inp" rows="3" placeholder="Colle le message reçu (avec le code SMD1…)"></textarea><button class="btn" data-a="dfacc">✅ Relever le défi</button></section>
    ${rv.length ? `<section class="card"><h2>🔥 Mes rivalités</h2><p><small>Toutes vos parties jouées ensemble.</small></p>${rv.map(r => `<div class="row rv"><span>${face(r.nom)} ${E(r.nom)}</span><b class="${r.w > r.l ? "pos" : r.w < r.l ? "neg" : ""}">${r.w} – ${r.l}${r.t ? " (" + r.t + " nul" + (r.t > 1 ? "s" : "") + ")" : ""}</b></div>`).join("")}</section>` : ""}
    ${fin.length ? `<section class="card"><h2>📜 Duels terminés</h2>${fin.map(finCard).join("")}</section>` : ""}`;
  }

  // ---------- actions ----------
  if (typeof ACTIONS !== "undefined") {
    const A = ACTIONS;
    A.dffoe = v => { keep(); F.foe = F.foe === v ? "" : v; F.typed = ""; draw(); };
    A.dfgame = v => { keep(); const g = recentGames().find(x => (x.gid || "") + x.jeu === v); F.gid = g ? g.gid : ""; F.jeu = g ? g.jeu : ""; draw(); };
    A.dfkind = v => { keep(); F.kind = v; draw(); }; A.dfn = v => { keep(); F.n = Number(v); draw(); }; A.dfdays = v => { keep(); F.days = Number(v); draw(); };
    A.dfgo = () => { const i = document.getElementById("dfFoe"); if (i && i.value.trim()) F.foe = i.value.trim(); create(); };
    A.dfacc = accept;
    A.dfshare = v => { const d = load().find(x => x.id === v); if (d) share(d); };
    A.dfdrop = v => { if (confirm("Abandonner ce défi ?")) { save(load().filter(x => x.id !== v)); try { SMRappel && SMRappel.sync(); } catch (e) {} draw(); } };
    A.dfrev = v => { const d = load().find(x => x.id === v); if (!d) return; F.foe = d.foe; F.gid = d.gid || ""; F.jeu = d.jeu || ""; F.kind = d.kind; F.n = d.n; F.days = d.days || 7; draw(); window.scrollTo(0, 0); FX.toast("🔁 Revanche prête : modifie si besoin puis lance"); };
  }
  if (typeof PAGES !== "undefined") {
    PAGES.defis = page;
    // accueil : carte d'entrée
    const h0 = PAGES[""]; if (typeof h0 === "function") PAGES[""] = function () { const h = h0.apply(this, arguments); try { const n = load().filter(d => !d.done).length; return h + `<section class="card nav"><a href="#/defis"><i>🤝</i><span>Défis entre amis<small>${n ? n + " duel" + (n > 1 ? "s" : "") + " en cours" : "Lance un duel avec un gage"}</small></span><u>›</u></a></section>`; } catch (e) { return h; } };
    // fin de partie : état des duels concernés
    const f0 = PAGES.fin; if (typeof f0 === "function") PAGES.fin = function () { const h = f0.apply(this, arguments); try { const p = S.last; if (!p) return h; const names = (p.joueurs || []).map(nk), rows = load().filter(d => !d.done && names.includes(nk(d.me)) && names.includes(nk(d.foe))).map(d => { const s = state(d); return `<div class="row"><span>⚔️ ${E(d.me)} <b>${s.w} – ${s.l}</b> ${E(d.foe)}<br><small>${E(descr(d))}</small></span><a class="btn mini" href="#/defis">Voir</a></div>`; }); return rows.length ? h + `<section class="card"><h2>🤝 Tes duels</h2>${rows.join("")}</section>` : h; } catch (e) { return h; } };
  }
  if (typeof NEED !== "undefined" && Array.isArray(NEED) && !NEED.includes("defis")) NEED.push("defis");

  // célébration : au lancement (après l'intro) et à la fin d'une partie
  const when = fn => { const t = setInterval(() => { if (!document.getElementById("smIntro2") && !document.getElementById("smIntro")) { clearInterval(t); fn(); } }, 700); setTimeout(() => clearInterval(t), 25000); };
  when(() => setTimeout(() => { try { if (typeof S !== "undefined" && !S.hist) return; celebrate(check()); } catch (e) {} }, 1500));
  window.addEventListener("hashchange", () => { if (location.hash === "#/fin") setTimeout(() => { try { celebrate(check()); } catch (e) {} }, 5200); });

  // échéances pour les rappels : 24 h avant la fin
  function deadlines() { try { return load().filter(d => !d.done && d.end).map((d, k) => [k, new Date(d.end - 0), `⚔️ Duel contre ${d.foe}`, `Dernier jour pour ${descr(d).toLowerCase()} — ${state(d).w}–${state(d).l}`]).filter(x => x[1].getTime() > Date.now() + 60e3).slice(0, 5).map(([k, dt, a, b]) => { const h = new Date(dt.getTime()); h.setHours(10, 0, 0, 0); return [k, h.getTime() > Date.now() + 60e3 ? h : dt, a, b]; }); } catch (e) { return []; } }
  return { load, state, check, deadlines, duelOf, score, code, dec, rivals };
})();
