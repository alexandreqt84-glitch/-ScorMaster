// ScoreMaster v2.86.0 : NOTIFICATIONS (messages, défis reçus, salon / quiz en direct).
// Les RAPPELS de jeu (partie en pause, défi du jour, série, résumé de la semaine) existent déjà (extras35.js : vraies notifications Android dans l'APK, bandeau dans le navigateur).
// Ici : un point d'entrée unique window.SMNotify.show(titre, texte) qui marche partout (APK = plugin LocalNotifications ; navigateur = service worker, ce qui est
// obligatoire sur Android ; sinon « new Notification » ; sinon un toast), la prise en charge des notifications de messages / défis (extras21 et extras29 utilisaient
// « new Notification », qui est refusé par Chrome sur Android), les notifications du salon quand l'appli est en arrière-plan, et la page #/notifications.
(function () {
  "use strict";
  if (typeof Core === "undefined" || typeof PAGES === "undefined") return;
  const E = Core.esc, KEY = "notif.cfg", NativeN = window.Notification;
  const LN = () => (window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.LocalNotifications) || null;
  const cfg = () => Object.assign({ msg: true, salon: true }, (() => { try { return Core.get(KEY) || {}; } catch (e) { return {}; } })());
  const setCfg = (k, v) => { const c = cfg(); c[k] = v; Core.set(KEY, c); };
  let nativePerm = null;                                                // permission lue une fois dans l'APK
  const refreshNative = async () => { const l = LN(); if (!l) return; try { const r = await l.checkPermissions(); nativePerm = r && r.display === "granted" ? "granted" : r && r.display === "denied" ? "denied" : "default"; } catch (e) {} };
  refreshNative();
  const perm = () => LN() ? (nativePerm || "default") : (NativeN ? NativeN.permission : "unsupported");
  let seq = 0;

  async function show(title, body, opt) {
    opt = opt || {};
    try {
      const l = LN();
      if (l) { if (perm() !== "granted") return false; await l.schedule({ notifications: [{ id: 43000 + (seq++ % 900), title, body: body || "", schedule: { at: new Date(Date.now() + 700), allowWhileIdle: true } }] }); return true; }
      if (perm() !== "granted") return false;
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) { const reg = await navigator.serviceWorker.getRegistration(); if (reg && reg.showNotification) { await reg.showNotification(title, { body: body || "", icon: "icons/icon-192.png", badge: "icons/icon-192.png", tag: opt.tag || "sm", renotify: !!opt.tag, data: { url: opt.url || "./" } }); return true; } }
      new NativeN(title, { body: body || "", tag: opt.tag, icon: "icons/icon-192.png" }); return true;
    } catch (e) { try { new NativeN(title, { body: body || "" }); return true; } catch (x) { return false; } }
  }
  async function ask() {
    const l = LN();
    if (l) { try { const r = await l.requestPermissions(); nativePerm = r && r.display === "granted" ? "granted" : "denied"; } catch (e) {} return nativePerm === "granted"; }
    if (!NativeN) return false; try { const r = await NativeN.requestPermission(); return r === "granted"; } catch (e) { return false; }
  }

  // ---- messages et défis (extras21 / extras29 appellent « new Notification("ScoreMaster", …) ») : on les fait passer par SMNotify
  if (NativeN || LN()) {
    const Shim = function (title, o) { if (cfg().msg === false) return { close() {} }; show(title, o && o.body, { tag: o && o.tag }); return { close() {} }; };
    Shim.requestPermission = (...a) => LN() ? ask().then(ok => ok ? "granted" : "denied") : NativeN.requestPermission(...a);
    Object.defineProperty(Shim, "permission", { get: perm });
    try { window.Notification = Shim; } catch (e) {}
  }

  // ---- salon : manche validée / nouvelle question pendant que l'appli est en arrière-plan
  let lastSalon = 0;
  const salon = (code, text) => { if (!document.hidden || cfg().salon === false) return false; const n = Date.now(); if (n - lastSalon < 4000) return false; lastSalon = n; show("👥 Salon " + code, text, { tag: "salon-" + code, url: "./#/salon/" + code }); return true; };
  window.SMNotify = { show, ask, perm, cfg, salon, native: () => !!LN() };

  // ---- page « Notifications »
  const sw = (on, a, v, txt) => `<button class="sw ${on ? "on" : ""}" data-a="${a}" data-v="${v}" role="switch" aria-checked="${!!on}"><span>${txt}</span><i></i></button>`;
  PAGES.notifications = function () {
    const p = perm(), c = cfg(), nat = !!LN();
    const stat = p === "granted" ? "✅ Activées" : p === "denied" ? "⛔ Bloquées : autorise-les dans les réglages du navigateur ou du téléphone" : p === "unsupported" ? "🚫 Non disponibles sur cet appareil" : "🔕 Pas encore activées";
    return `<a class="back" href="#/parametres">← Paramètres</a><section class="card"><h1>🔔 Notifications</h1><p><small>${E(nat ? "Dans l'appli Android, les notifications arrivent même appli fermée." : "Dans le navigateur, elles arrivent quand l'appli est ouverte ou en arrière-plan (installe l'appli sur l'écran d'accueil pour de meilleurs résultats).")}</small></p>
      <p class="big">${E(stat)}</p>${p === "default" ? `<button class="btn main" data-a="notifask">🔔 Activer les notifications</button>` : ""}${p === "granted" ? `<button class="btn" data-a="notiftest">📨 Envoyer une notification test</button>` : ""}</section>
      <section class="card"><h2>Que veux-tu recevoir ?</h2>
      ${sw(c.msg !== false, "notiftoggle", "msg", "💬 Messages et défis reçus")}${sw(c.salon !== false, "notiftoggle", "salon", "👥 Salon et quiz en direct (quand ton téléphone est en veille)")}
      <a class="btn" href="#/parametres/prefs">⏰ Rappels de jeu : partie en pause, défi du jour, série…</a></section>`;
  };
  ACTIONS.notifask = async () => { const ok = await ask(); FX.toast(ok ? "🔔 Notifications activées" : "🔕 Notifications refusées"); draw(); };
  ACTIONS.notiftest = async () => { const ok = await show("🔔 ScoreMaster", "Les notifications fonctionnent !", { tag: "test" }); FX.toast(ok ? "📨 Notification envoyée" : "❌ Impossible d'envoyer la notification"); };
  ACTIONS.notiftoggle = k => { setCfg(k, cfg()[k] === false); draw(); };

  // liens : Paramètres (première liste) et page Apparence
  const addLink = (h, a) => { const i = h.indexOf('<section class="card nav">'); if (i < 0) return h; const k = h.indexOf("</section>", i); return k > 0 ? h.slice(0, k) + a + h.slice(k) : h; };
  const par0 = PAGES.parametres;
  if (typeof par0 === "function") PAGES.parametres = function () {
    const h = par0.apply(this, arguments), add = x => (typeof x === "string" && !x.includes('href="#/notifications"')) ? addLink(x, `<a href="#/notifications"><i>🔔</i><span>Notifications<small>Messages, défis, salon, rappels</small></span><u>›</u></a>`) : x;
    return h && h.then ? h.then(add) : add(h);
  };
  if (window.TABMAP) window.TABMAP.notifications = "plus";
})();
