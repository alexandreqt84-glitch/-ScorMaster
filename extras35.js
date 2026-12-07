// ScoreMaster v2.72.0 — RAPPELS : « partie en pause » et « défi du jour ».
// APK : vraies notifications Android programmées (plugin LocalNotifications, même quand l'appli est fermée).
// Navigateur : notifications tant que la page est ouverte + bandeau à la réouverture (un site ne peut pas programmer sans serveur push).
window.SMRappel = (() => {
  const LN = () => (window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.LocalNotifications) || null;
  const native = () => !!LN();
  const on = () => !!Core.opt("rappel");
  const hour = () => { const h = Number(Core.get("opt.rappelh", 19)); return h >= 0 && h <= 23 ? h : 19; };
  const IDS = [41001, 41002, 41003, 41004, 41005, 41006, 42001, 42002, 42003, 42004, 42005];
  const ls = { g: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, s: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const timers = [];
  const note = () => (typeof S !== "undefined" && S.page) ? 1 : 0;

  // heure silencieuse : jamais entre 22 h et 8 h
  const quiet = d => { const h = d.getHours(); if (h >= 22 || h < 8) { const x = new Date(d); if (h >= 22) x.setDate(x.getDate() + 1); x.setHours(9, 0, 0, 0); return x; } return d; };

  const playedToday = () => { try { const t = new Date().toDateString(); return (Core.hist || (typeof S !== "undefined" && S.hist) || []).some(p => p && p.fini && new Date(p.date).toDateString() === t); } catch (e) { return false; } };

  function defiText() {
    try {
      const hist = Core.hist || (typeof S !== "undefined" && S.hist) || [], me = Core.me().nom;
      if (!me) return ["⚔️ Défi du jour", "Une petite partie ce soir ? Ton premier succès t'attend."];
      const all = Core.stats(hist), k = all.findIndex(s => Core.norm(s.nom) === Core.norm(me));
      if (k < 0) return ["⚔️ Défi du jour", "Termine une partie pour entrer dans le classement."];
      if (k === 0) return ["👑 Défends ta couronne", "Tu es en tête du classement. Une partie de plus pour creuser l'écart ?"];
      const roi = all[0], diff = Math.max(1, roi.pg - all[k].pg);
      return ["⚔️ Défi du jour", `Il te manque ${diff} ⭐ pour rattraper ${roi.nom}. Une victoire t'en rapporte au moins 10.`];
    } catch (e) { return ["⚔️ Défi du jour", "Une petite partie ce soir ?"]; }
  }

  function partieText() {
    try {
      const p = S.cur; if (!p || !p.joueurs) return null;
      const t = Core.totals(p), n = p.manches.length;
      let txt = n ? `Manche ${n + 1} à jouer.` : "La partie n'a pas encore commencé.";
      if (n) { const l = Core.leaders(p); if (l.length === 1) txt += ` ${p.joueurs[l[0]]} mène avec ${t[l[0]]}.`; }
      return [`${p.emoji || "🃏"} Ta partie de ${p.jeu} t'attend`, txt];
    } catch (e) { return null; }
  }


  const pool = () => { try { let h = Core.hist || (typeof S !== "undefined" && S.hist) || []; if (typeof Cloud !== "undefined" && Cloud.active && Cloud.active() && Cloud.sh && Cloud.sh.parties) { const seen = new Set(); h = [...h, ...Cloud.sh.parties].filter(p => p && p.id && !seen.has(p.id) && seen.add(p.id)); } return h; } catch (e) { return []; } };
  const myStat = () => { try { const me = Core.me().nom; if (!me) return null; const all = Core.stats(pool()), k = all.findIndex(x => Core.norm(x.nom) === Core.norm(me)); return k < 0 ? null : { all, k, st: all[k] }; } catch (e) { return null; } };
  function semaineText() {
    try {
      const me = Core.me().nom, lim = Date.now() - 7 * 864e5, mine = pool().filter(p => p && p.fini && new Date(p.date).getTime() >= lim && p.joueurs.some(n => Core.norm(n) === Core.norm(me)));
      if (!mine.length) return ["📊 Ta semaine", "Aucune partie cette semaine : une petite partie pour relancer la machine ?"];
      const v = mine.filter(p => { const r = Core.ranking(p); return r.length && Core.norm(r[0].nom) === Core.norm(me); }).length;
      return ["📊 Ta semaine", `${mine.length} partie${mine.length > 1 ? "s" : ""}, ${v} victoire${v > 1 ? "s" : ""}. Continue comme ça !`];
    } catch (e) { return ["📊 Ta semaine", "Voici ton résumé de la semaine."]; }
  }
  // un ami t'a dépassé : comparé au dernier classement connu (détecté à l'ouverture de l'appli)
  async function checkDepasse() {
    try {
      if (!on() || !Core.opt("rappel_ami")) return;
      const m = myStat(); if (!m) return;
      const prev = JSON.parse(ls.g("sm_rank_me") || "null"), nowRank = m.k + 1;
      ls.s("sm_rank_me", JSON.stringify({ r: nowRank, who: m.all[0] && m.all[0].nom, t: Date.now() }));
      if (prev && nowRank > prev.r) {
        const above = m.all[nowRank - 2], nom = above ? above.nom : "Un ami", msg = `${nom} t'a dépassé au classement (tu passes ${prev.r}e → ${nowRank}e). À toi de jouer !`;
        try { FX.toast("😤 " + msg); } catch (e) {}
        const l = LN(); if (l) await l.schedule({ notifications: [{ id: 41007, title: "😤 Un ami t'a dépassé", body: msg, schedule: { at: new Date(Date.now() + 3000), allowWhileIdle: true } }] });
        else webShow("😤 Un ami t'a dépassé", msg);
      }
    } catch (e) {}
  }

  // liste des rappels à programmer : [id, date, titre, texte]
  function plan() {
    const out = [], now = Date.now();
    const pt = partieText();
    if (pt) { const act = Number(ls.g("sm_rappel_act")) || now; const d = quiet(new Date(Math.max(act + 2 * 3600e3, now + 60e3))); out.push([IDS[0], d, pt[0], pt[1]]); }
    const [dt, dx] = defiText();
    for (let i = 0; i < 3; i++) {
      const d = new Date(); d.setDate(d.getDate() + i); d.setHours(hour(), 0, 0, 0);
      if (d.getTime() <= now + 60e3) continue;
      if (i === 0 && playedToday()) continue;
      out.push([IDS[1 + i], d, dt, dx]);
    }
    // série de victoires en danger (aucune partie aujourd'hui)
    try {
      const m = myStat();
      if (Core.opt("rappel_serie") && m && m.st.serie >= 2 && !playedToday()) {
        const d = new Date(); d.setHours(Math.min(21, hour() + 1), 30, 0, 0);
        if (d.getTime() > now + 60e3) out.push([IDS[4], d, "🔥 Ta série est en danger", `${m.st.serie} victoires d'affilée : une partie aujourd'hui pour la prolonger ?`]);
      }
    } catch (e) {}
    // duels : dernier jour à 10 h
    try { if (window.Defis) Defis.deadlines().forEach(([k, d, t, x]) => out.push([42001 + k, d, t, x])); } catch (e) {}
    // résumé de la semaine : dimanche à 18 h
    if (Core.opt("rappel_sem")) { const d = new Date(); d.setDate(d.getDate() + ((7 - d.getDay()) % 7)); d.setHours(18, 0, 0, 0); if (d.getTime() <= now + 60e3) d.setDate(d.getDate() + 7); const [t, x] = semaineText(); out.push([IDS[5], d, t, x]); }
    return out;
  }

  function cancelAll() {
    timers.splice(0).forEach(clearTimeout);
    const l = LN(); if (l) { try { l.cancel({ notifications: IDS.map(id => ({ id })) }); } catch (e) {} }
  }

  function webShow(title, body) {
    try {
      if (window.Notification && Notification.permission === "granted") {
        if (navigator.serviceWorker && navigator.serviceWorker.ready) navigator.serviceWorker.ready.then(r => r.showNotification(title, { body, icon: "icons/icon-192.png", tag: "sm-rappel" })).catch(() => new Notification(title, { body }));
        else new Notification(title, { body });
        return;
      }
    } catch (e) {}
    try { FX.toast("🔔 " + title); } catch (e) {}
  }

  async function sync() {
    try {
      cancelAll();
      if (!on()) return;
      const l = LN(), list = plan();
      if (l) {
        if (!list.length) return;
        await l.schedule({ notifications: list.map(([id, d, title, body]) => ({ id, title, body, schedule: { at: d, allowWhileIdle: true } })) });
      } else {
        list.forEach(([id, d, title, body]) => { const ms = d.getTime() - Date.now(); if (ms > 0 && ms < 2147e6) timers.push(setTimeout(() => webShow(title, body), ms)); });
      }
    } catch (e) { /* jamais bloquant */ }
  }

  async function askPermission() {
    try {
      const l = LN();
      if (l) { const r = await l.requestPermissions(); return r && r.display === "granted"; }
      if (window.Notification && Notification.requestPermission) { const r = await Notification.requestPermission(); return r === "granted"; }
    } catch (e) {}
    return false;
  }

  async function status() {
    try {
      const l = LN();
      if (l) { const r = await l.checkPermissions(); return r && r.display === "granted" ? "ok" : "no"; }
      if (!window.Notification) return "none";
      return Notification.permission === "granted" ? "ok" : Notification.permission === "denied" ? "no" : "ask";
    } catch (e) { return "none"; }
  }

  function prefsHtml() {
    if (!on()) return "";
    const h = hour();
    return `<div class="rappel"><p><small>🔔 Je te rappelle ta partie en pause (2 h après la dernière manche) et ton défi du jour, jamais entre 22 h et 8 h. ${native() ? "Les rappels arrivent même appli fermée." : "Dans le navigateur, les rappels n'arrivent que page ouverte."}</small></p>
      ${[["rappel_ami", "😤", "Un ami m'a dépassé"], ["rappel_serie", "🔥", "Série de victoires en danger"], ["rappel_sem", "📊", "Résumé de la semaine (dimanche 18 h)"]].map(([k, e, t]) => `<button class="sw ${Core.opt(k) ? "on" : ""}" data-a="opt" data-v="${k}" role="switch" aria-checked="${!!Core.opt(k)}"><span>${e} ${t}</span><i></i></button>`).join("")}
      <div class="chips">${[17, 18, 19, 20, 21].map(x => `<button class="${x === h ? "on" : ""}" data-a="rappelh" data-v="${x}">${x} h</button>`).join("")}</div>
      <button class="btn" data-a="rappeltest">🔔 Tester une notification</button><p class="rst"><small id="rappelSt"></small></p></div>`;
  }

  // actions utilisables depuis les boutons
  if (typeof ACTIONS !== "undefined") {
    ACTIONS.rappelh = v => { Core.setOpt("rappelh", Number(v)); sync(); draw(); };
    ACTIONS.rappeltest = async () => {
      if (!(await askPermission())) { FX.toast("🔕 Notifications refusées : autorise-les dans les réglages du téléphone"); return; }
      const l = LN();
      if (l) { try { await l.schedule({ notifications: [{ id: 41009, title: "🔔 ScoreMaster", body: "Les rappels fonctionnent !", schedule: { at: new Date(Date.now() + 4000), allowWhileIdle: true } }] }); FX.toast("🔔 Notification dans 4 secondes (quitte l'appli pour voir)"); } catch (e) { FX.toast("❌ " + ((e && e.message) || e)); } }
      else { webShow("🔔 ScoreMaster", "Les rappels fonctionnent !"); }
      sync();
    };
  }

  // activation / coupure depuis les préférences
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest('[data-a="opt"][data-v^="rappel"]'); if (!b) return;
    setTimeout(async () => { if (on()) { const ok = await askPermission(); if (!ok) FX.toast("🔕 Autorise les notifications pour recevoir les rappels"); } sync(); try { draw(); } catch (x) {} }, 80);
  });

  // suivi d'activité : chaque action sur une partie repousse le rappel
  const touch = () => { if (typeof S !== "undefined" && S.cur) ls.s("sm_rappel_act", String(Date.now())); sync(); };
  window.addEventListener("hashchange", () => setTimeout(touch, 300));
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") sync(); else touch(); });
  window.addEventListener("pagehide", touch);
  if (typeof ACTIONS !== "undefined") ["add", "end", "drop", "undo", "del"].forEach(k => { const o = ACTIONS[k]; if (typeof o === "function") ACTIONS[k] = function () { const r = o.apply(this, arguments); setTimeout(touch, 400); return r; }; });

  setTimeout(async () => { await checkDepasse(); sync(); }, 2500);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") setTimeout(checkDepasse, 1500); });
  return { sync, prefsHtml, askPermission, status };
})();
setInterval(async () => { const el = document.getElementById("rappelSt"); if (el && window.SMRappel) { const s = await SMRappel.status(); el.textContent = s === "ok" ? "✅ Notifications autorisées" : s === "no" ? "🔕 Notifications bloquées dans les réglages du téléphone" : s === "ask" ? "Autorisation demandée à l'activation" : "Notifications non disponibles ici"; } }, 1200);
