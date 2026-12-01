// ScoreMaster v2.12.0 : MODE ADMIN — réservé au propriétaire, activable / désactivable. Chargé après site.js (voir LISEZ-MOI-ADMIN.txt).
//
// Principes :
//  - CACHÉ : aucune entrée dans les menus. On y accède en touchant 7 fois la version (en haut), ou via #/admin, puis il faut le CODE.
//    Le code n'est jamais dans les fichiers : seulement son empreinte (admin-config.js, voir outils/code-admin.js). Option : lier le mode à ton compte (pseudos).
//  - LOCAL : l'autorisation et l'interrupteur sont gardés sur CET appareil uniquement (localStorage « sm_admin_v1 »), jamais synchronisés (ni NAS, ni cloud).
//  - NON DESTRUCTIF : les « bonus » (tous les succès, niveau Aventure 99, rang de Gloire max, quêtes faites) ne sont qu'un habillage de l'AFFICHAGE, appliqué
//    pendant le dessin des pages et seulement pour TON nom. Rien n'est écrit dans les parties, rien n'est envoyé au cloud/NAS (profil public, classement,
//    exports et sauvegardes restent calculés avec tes vraies données). Les succès « offerts » sont marqués 🛠 (cadre en pointillés).
//  - Les MODIFICATIONS (partie, réglage/record) ne touchent que TES données ; chacune garde l'ancienne version pour pouvoir l'annuler (↩️).
(function () {
  "use strict";
  const E = Core.esc, K = Core.norm, KEY = "sm_admin_v1", LOG = "sm_admin_log", TRY = "sm_admin_try";
  const CFG = () => window.SM_ADMIN || {};

  // ---------- SHA-256 en JavaScript pur (crypto.subtle n'existe pas en http:// sur un NAS) ----------
  const sha256hex = (() => {
    const P = []; for (let n = 2; P.length < 64; n++) if (P.every(p => n % p)) P.push(n);
    const fr = x => Math.floor((x - Math.floor(x)) * 4294967296), KK = P.map(p => fr(Math.cbrt(p))), H0 = P.slice(0, 8).map(p => fr(Math.sqrt(p)));
    const rr = (x, n) => (x >>> n) | (x << (32 - n)), enc = new TextEncoder();
    return str => {
      const b = enc.encode(str), l = b.length, n = ((l + 9 + 63) >> 6) << 6, w = new Uint8Array(n), bits = l * 8;
      w.set(b); w[l] = 0x80; w[n - 4] = bits >>> 24; w[n - 3] = bits >>> 16; w[n - 2] = bits >>> 8; w[n - 1] = bits;
      const h = H0.slice(), W = new Uint32Array(64);
      for (let o = 0; o < n; o += 64) {
        for (let i = 0; i < 16; i++) W[i] = (w[o + 4 * i] << 24) | (w[o + 4 * i + 1] << 16) | (w[o + 4 * i + 2] << 8) | w[o + 4 * i + 3];
        for (let i = 16; i < 64; i++) { const a = W[i - 15], c = W[i - 2]; W[i] = (W[i - 16] + (rr(a, 7) ^ rr(a, 18) ^ (a >>> 3)) + W[i - 7] + (rr(c, 17) ^ rr(c, 19) ^ (c >>> 10))) >>> 0; }
        let [a, b2, c, d, e, f, g, hh] = h;
        for (let i = 0; i < 64; i++) {
          const t1 = (hh + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & f) ^ (~e & g)) + KK[i] + W[i]) >>> 0, t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & b2) ^ (a & c) ^ (b2 & c))) >>> 0;
          hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b2; b2 = a; a = (t1 + t2) >>> 0;
        }
        [a, b2, c, d, e, f, g, hh].forEach((v, i) => { h[i] = (h[i] + v) >>> 0; });
      }
      return h.map(x => x.toString(16).padStart(8, "0")).join("");
    };
  })();
  // même calcul que outils/code-admin.js
  const smHash = (code, salt, iter) => { let h = sha256hex(salt + ":" + String(code).normalize("NFC").trim()); for (let i = 0; i < iter; i++) h = sha256hex(h + ":" + salt); return h; };

  // ---------- état (local à cet appareil) ----------
  const rd = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const wr = o => { try { if (o && Object.keys(o).length) localStorage.setItem(KEY, JSON.stringify(o)); else localStorage.removeItem(KEY); } catch (e) { } };
  const authorized = () => { const s = rd(), c = CFG(); return !!(s.auth && c.hash && s.h === c.hash.slice(0, 12)); };   // changer le code déconnecte tous les appareils
  const pseudoOk = () => { const l = CFG().pseudos; if (!l || !l.length) return true; try { return Cloud.active() && l.map(K).includes(K(Cloud.pseudo() || "")); } catch (e) { return false; } };
  const on = () => authorized() && !!rd().on && pseudoOk();
  const opt = k => (rd().o || {})[k] !== 0;                 // chaque bonus est actif par défaut
  const tries = () => { try { return JSON.parse(localStorage.getItem(TRY)) || { n: 0, until: 0 }; } catch (e) { return { n: 0, until: 0 }; } };
  const ADM = window.SM_ADM = { authorized, on, opt, smHash, _fake: new Set() };

  // ---------- journal d'annulation (ancienne version de chaque chose modifiée) ----------
  const rdLog = () => { try { return JSON.parse(localStorage.getItem(LOG)) || []; } catch (e) { return []; } };
  const logPush = e => { try { const l = rdLog(); l.push({ ...e, t: Date.now() }); while (l.length > 20) l.shift(); localStorage.setItem(LOG, JSON.stringify(l)); return true; } catch (er) { return false; } };

  // ---------- l'habillage d'affichage (uniquement pendant le dessin d'une page, uniquement pour MON nom) ----------
  const mine = nom => { const m = Core.me().nom; return !!(nom && m && K(nom) === K(m)); };
  const bd1 = Core.badges;
  Core.badges = function (s) {
    const out = bd1.apply(this, arguments);
    if (!(Core.__adm && s && mine(s.nom) && on() && opt("succes"))) return out;
    return out.map(b => { if (b[3]) return b; const c = b.slice(); c[3] = true; c[4] = [b[4][1], b[4][1]]; c[7] = 1; ADM._fake.add(b[1]); return c; });
  };
  const st1 = Core.stats;
  Core.stats = function () {
    const out = st1.apply(this, arguments);
    if (!(Core.__adm && !Core.__nostat && on() && opt("gloire") && Core.me().nom)) return out;
    return out.map(r => mine(r.nom) ? { ...r, niveau: Core.level(1e12) } : r);   // seul le TITRE change : points, classement et courbes restent vrais
  };
  const pf1 = Core.profil;
  Core.profil = function () { const was = Core.__nostat; Core.__nostat = true; try { return pf1.apply(this, arguments); } finally { Core.__nostat = was; } };

  const SKIP = new Set(["fin", "jouer", "partie", "nouvelle", "admin"]);   // jamais d'habillage sur l'écran de fin de partie (gain d'XP réel) ni pendant une partie
  function wrapPages() {
    Object.keys(PAGES).forEach(k => {
      const f = PAGES[k]; if (typeof f !== "function" || f.__adm || SKIP.has(k)) return;
      const w = function () { if (!on()) return f.apply(this, arguments); Core.__adm = true; ADM._fake = new Set(); try { return f.apply(this, arguments); } finally { Core.__adm = false; } };
      w.__adm = true; PAGES[k] = w;
    });
  }

  // ---------- Historique : bouton « Modifier (admin) » sur chaque partie ----------
  const hist0 = PAGES.historique;
  if (hist0) PAGES.historique = function () {
    const h = hist0.apply(this, arguments); if (!on()) return h;
    return h.replace(/(<button class="btn danger" data-a="rm" data-v="([^"]+)">)/g, (m, a, id) => `<a class="btn" href="#/admin/partie/${encodeURIComponent(id)}">🛠 Modifier (admin)</a>` + a);
  };

  // ---------- pastille dans l'en-tête (seulement sur un appareil autorisé) + 7 touches sur la version ----------
  function pill() {
    const old = document.getElementById("admPill"); if (old) old.remove();
    if (!authorized()) return;
    const tg = document.querySelector("header .tag"); if (!tg) return;
    const a = document.createElement("a"); a.id = "admPill"; a.href = "#/admin"; a.className = "admpill" + (on() ? "" : " off"); a.textContent = on() ? "🛠 ADMIN" : "🛠 off"; tg.appendChild(a);
  }
  let taps = [];
  document.addEventListener("click", e => {
    if (!e.target.closest("[data-ver]")) return;
    const t = Date.now(); taps = taps.filter(x => t - x < 5000); taps.push(t);
    if (taps.length >= 7) { taps = []; location.hash = "#/admin"; }
  });

  // marque les succès « offerts » (cadre en pointillés + 🛠) : l'écran montre toujours ce qui est vrai et ce qui est offert
  const root = document.getElementById("root");
  const decorate = () => { if (!ADM._fake.size) return; root.querySelectorAll(".a.ok").forEach(el => { const b = el.querySelector("b"); if (b && ADM._fake.has(b.textContent.trim())) el.classList.add("admfake"); }); };
  if (root) new MutationObserver(decorate).observe(root, { childList: true, subtree: true });

  // ---------- page #/admin ----------
  const ST = { f: "", msg: "" };
  const sub = () => location.hash.slice(2).split("/").slice(1).map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } });
  const back = (href, t) => `<a class="back" href="${href}">← ${t}</a>`;
  const noteNas = () => (Core.server === true && !(typeof Cloud !== "undefined" && Cloud.active())) ? `<p class="hint">⚠️ Tes données sont sur le NAS, commun à tous ceux qui l'utilisent : une modification ici sera vue par eux aussi.</p>` : "";
  const sw = (k, e, t, d) => `<button class="sw ${opt(k) ? "on" : ""}" data-a="admopt" data-v="${k}" role="switch" aria-checked="${opt(k)}"><span>${e} ${t}<small style="display:block;opacity:.7">${d}</small></span><i></i></button>`;
  const short = v => { let s; try { s = JSON.stringify(v); } catch (e) { s = String(v); } return s.length > 40 ? s.slice(0, 40) + "…" : s; };
  const dFr = d => (typeof dateFr === "function" ? dateFr(d) : String(d).slice(0, 10));

  function lockPage() {
    const c = CFG(), t = tries(), wait = Math.max(0, Math.ceil((t.until - Date.now()) / 1000));
    if (!c.hash) return `${back("#/", "Accueil")}<section class="card"><h1>🔐 Accès protégé</h1><p>Rien n'est configuré ici.</p></section>`;
    return `${back("#/", "Accueil")}<section class="card"><h1>🔐 Accès protégé</h1><p>Entre ton code.</p>
      <input id="admCode" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Code" ${wait ? "disabled" : ""}>
      <button class="btn main" data-a="admcode" ${wait ? "disabled" : ""}>Entrer</button><p id="admMsg" role="status"><small>${E(ST.msg || (wait ? "Trop d'essais : attends " + wait + " s." : ""))}</small></p></section>`;
  }
  function homePage() {
    const log = rdLog(), last = log[log.length - 1], lock = CFG().pseudos && CFG().pseudos.length && !pseudoOk();
    return `${back("#/", "Accueil")}<section class="card"><h1>🛠 Mode admin</h1>
      <button class="sw ${rd().on ? "on" : ""}" data-a="admtoggle" role="switch" aria-checked="${!!rd().on}"><span>Mode admin ${rd().on ? "activé" : "désactivé"}</span><i></i></button>
      ${lock ? `<p class="hint">🔒 Lié à un compte : connecte-toi avec le bon compte pour qu'il s'active.</p>` : ""}
      <p class="hint">Visible et actif <b>uniquement sur cet appareil</b>. Rien de ce qui suit n'est envoyé aux autres : leur profil, leurs parties et le classement ne changent pas.</p></section>
      <section class="card"><h2>👁️ Ce que je vois en plus</h2>
      ${sw("succes", "🏆", "Tous les succès", "débloqués à l'affichage (marqués 🛠)")}${sw("lvl", "🧬", "Niveau Aventure maximal", "niveau 150, titre et anneau au maximum")}${sw("gloire", "⭐", "Rang de Gloire maximal", "seul le titre change, pas tes points")}${sw("quetes", "📜", "Quêtes accomplies", "du jour et de la semaine")}${sw("titres", "🎖️", "Tous les titres", "équipables ; jamais montrés aux autres")}
      <p class="hint">Ce sont des habillages : tes vraies stats, ton vrai classement et tes sauvegardes restent exacts. Désactive pour revoir l'appli telle que les autres la voient.</p></section>
      <section class="card nav"><h2>✏️ Modifier</h2>
      <a href="#/admin/parties"><i>🎲</i><span>Mes parties<small>Changer joueurs, scores, manches, date</small></span><u>›</u></a>
      <a href="#/admin/donnees"><i>🗄️</i><span>Réglages et records<small>Profil, records, favoris, préférences</small></span><u>›</u></a>
      ${log.length ? `<button class="btn" data-a="admundo">↩️ Annuler la dernière modification (${E(last.label || last.key || "")})</button>` : ""}</section>
      <section class="card"><button class="btn danger" data-a="admlock">🔒 Verrouiller sur cet appareil</button><p class="hint">Oublie le code ici : il faudra le retaper pour revenir.</p></section>`;
  }
  function partiesPage() {
    const mineIds = new Set(Core._lp().map(p => p.id)), l = (Core.hist || []).slice().sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 80);
    return `${back("#/admin", "Mode admin")}<section class="card"><h1>🎲 Mes parties</h1><p class="hint">Touche une partie pour la modifier. Les parties qui viennent d'un autre compte (🔒) ne sont jamais modifiées.</p></section>
      <section class="card nav">${l.map(p => mineIds.has(p.id) ? `<a href="#/admin/partie/${encodeURIComponent(p.id)}"><i>${p.emoji || "🎲"}</i><span>${E(p.jeu)}<small>${dFr(p.date)} · ${E((p.joueurs || []).join(", "))}${p.fini ? "" : " · en cours"}</small></span><u>›</u></a>` : `<div class="row"><span>🔒 ${p.emoji || ""} ${E(p.jeu)}<small style="display:block;opacity:.7">${dFr(p.date)} · autre compte</small></span></div>`).join("") || "<p class='empty'><small>Aucune partie.</small></p>"}</section>`;
  }
  function gamePage(id) {
    const p = Core._lp().find(x => x.id === id);
    if (!p) return `${back("#/admin/parties", "Parties")}<section class="card"><h1>🔒 Partie introuvable</h1><p>Cette partie n'est pas dans tes données (elle appartient peut-être à un autre compte) : je ne la modifie pas.</p></section>`;
    return `${back("#/admin/parties", "Parties")}<section class="card"><h1>✏️ ${p.emoji || ""} ${E(p.jeu)}</h1>${noteNas()}
      <p class="hint">Modifie le texte puis enregistre. L'identifiant (id) ne peut pas changer. Chaque manche = un nombre par joueur, dans l'ordre. Tu pourras annuler (↩️) juste après.</p>
      <textarea id="admGame" class="admta" rows="18" spellcheck="false" autocapitalize="off">${E(JSON.stringify(p, null, 2))}</textarea>
      <button class="btn main" data-a="admsave" data-v="${E(id)}">💾 Enregistrer</button></section>`;
  }
  function dataPage() {
    const all = Core._load(), f = K(ST.f || ""), keys = Object.keys(all).filter(k => all[k] && (!f || K(k).includes(f))).sort();
    return `${back("#/admin", "Mode admin")}<section class="card"><h1>🗄️ Réglages et records</h1>${noteNas()}
      <p class="hint">Chaque ligne est une valeur enregistrée (profil « me », records « best.… », favoris « fav.… », préférences « opt.… »). Écris la valeur en JSON : 12, true, "texte" ou {…}.</p>
      <input id="admFilt" placeholder="Filtrer (ex. best, me, fav)" value="${E(ST.f)}"><button class="btn" data-a="admfilt">🔎 Filtrer</button></section>
      ${keys.slice(0, 40).map(k => `<section class="card"><details><summary><b>${E(k)}</b> <small>${E(short(all[k].v))}</small></summary>
        <textarea class="admta" data-kv="${E(k)}" rows="5" spellcheck="false" autocapitalize="off">${E(JSON.stringify(all[k].v, null, 2) ?? "null")}</textarea>
        <button class="btn main" data-a="admkeysave" data-v="${E(k)}">💾 Enregistrer</button></details></section>`).join("")}
      ${keys.length > 40 ? `<p class="hint">${keys.length - 40} autres : précise le filtre.</p>` : ""}
      <section class="card"><h2>➕ Nouvelle valeur</h2><input id="admNk" placeholder="Nom (ex. best.uno)" autocapitalize="off"><input id="admNv" placeholder="Valeur en JSON (ex. 120)" autocapitalize="off"><button class="btn" data-a="admkeynew">Ajouter</button></section>`;
  }
  PAGES.admin = function () {
    if (!authorized()) return lockPage();
    const [s, id] = sub();
    return s === "parties" ? partiesPage() : s === "partie" ? gamePage(id) : s === "donnees" ? dataPage() : homePage();
  };
  window.TABMAP = window.TABMAP || {}; window.TABMAP.admin = "plus";
  if (typeof NEED !== "undefined") NEED.push("admin");

  // ---------- vérifications avant d'écrire ----------
  function checkGame(p, id) {
    if (!p || typeof p !== "object" || Array.isArray(p)) return "Ce n'est pas une partie (un objet { … } est attendu).";
    if (p.id !== id) return "L'identifiant « id » doit rester « " + id + " ».";
    if (!Array.isArray(p.joueurs) || !p.joueurs.length || p.joueurs.some(n => typeof n !== "string" || !n.trim())) return "« joueurs » : une liste de noms non vides.";
    if (!Array.isArray(p.manches) || p.manches.some(m => !Array.isArray(m) || m.length !== p.joueurs.length || m.some(x => !Number.isFinite(Number(x))))) return "« manches » : chaque manche doit contenir un nombre par joueur (" + p.joueurs.length + ").";
    if (isNaN(new Date(p.date).getTime())) return "« date » invalide.";
    return "";
  }
  const keyEdit = (k, val) => {
    const had = Object.prototype.hasOwnProperty.call(Core._load(), k), before = had ? Core._load()[k].v : null;
    if (!logPush({ kind: "key", key: k, had, before, label: k })) return FX.toast("❌ Pas assez de place pour garder l'ancienne valeur : rien modifié.");
    Core.set(k, val); FX.toast("✅ « " + k + " » modifié (↩️ annulable)"); draw();
  };

  // ---------- actions ----------
  Object.assign(ACTIONS, {
    admcode: async () => {
      const el = document.getElementById("admCode"), msg = document.getElementById("admMsg"), c = CFG(); if (!el || !c.hash) return;
      const t = tries(); if (t.until > Date.now()) return;
      if (msg) msg.innerHTML = "<small>⏳ Vérification…</small>"; await new Promise(r => setTimeout(r, 40));
      const ok = smHash(el.value, c.salt, c.iter) === c.hash;
      if (!ok) { const n = (t.n || 0) + 1; try { localStorage.setItem(TRY, JSON.stringify({ n, until: n >= 5 ? Date.now() + Math.min(3600, 60 * Math.pow(2, n - 5)) * 1000 : 0 })); } catch (e) { } ST.msg = "❌ Code incorrect."; return draw(); }
      try { localStorage.removeItem(TRY); } catch (e) { }
      wr({ auth: true, on: true, h: c.hash.slice(0, 12), o: {} }); ST.msg = ""; pill(); FX.toast("🛠 Mode admin activé"); draw();
    },
    admtoggle: () => { const s = rd(); s.on = !s.on; wr(s); pill(); FX.toast(s.on ? "🛠 Mode admin activé" : "Mode admin désactivé"); draw(); },
    admopt: k => { const s = rd(); s.o = s.o || {}; s.o[k] = opt(k) ? 0 : 1; wr(s); draw(); },
    admlock: () => { if (!confirm("Verrouiller le mode admin sur cet appareil ? Il faudra retaper le code.")) return; wr({}); pill(); location.hash = "#/"; draw(); },
    admfilt: () => { const el = document.getElementById("admFilt"); ST.f = el ? el.value : ""; draw(); },
    admsave: async id => {
      const el = document.getElementById("admGame"); if (!el || !on()) return; let p;
      try { p = JSON.parse(el.value); } catch (e) { return alert("JSON invalide : " + e.message); }
      const err = checkGame(p, id); if (err) return alert(err);
      const old = Core._lp().find(x => x.id === id); if (!old) return alert("Cette partie n'est pas dans tes données.");
      if (!logPush({ kind: "game", id, label: old.jeu, before: old })) return alert("Pas assez de place pour garder l'ancienne version : rien n'a été modifié.");
      await Core.save(p); FX.toast("✅ Partie modifiée (↩️ annulable)"); location.hash = "#/admin/parties"; draw();
    },
    admkeysave: k => {
      const el = [...document.querySelectorAll("textarea[data-kv]")].find(x => x.dataset.kv === k); if (!el || !on()) return; let v;
      try { v = JSON.parse(el.value); } catch (e) { return alert("JSON invalide : " + e.message); }
      keyEdit(k, v);
    },
    admkeynew: () => {
      const k = (document.getElementById("admNk") || {}).value, raw = (document.getElementById("admNv") || {}).value; if (!on() || !k || !k.trim()) return alert("Donne un nom.");
      let v; try { v = JSON.parse(raw); } catch (e) { return alert("Valeur JSON invalide : " + e.message); }
      keyEdit(k.trim(), v);
    },
    admundo: async () => {
      const l = rdLog(), e = l.pop(); if (!e || !on()) return;
      try { localStorage.setItem(LOG, JSON.stringify(l)); } catch (er) { }
      if (e.kind === "game" && e.before) await Core.save(e.before); else if (e.kind === "key") Core.set(e.key, e.had ? e.before : null);
      FX.toast("↩️ Annulé : " + (e.label || e.key || "")); draw();
    }
  });

  wrapPages(); pill();
  window.addEventListener("load", () => { wrapPages(); pill(); });
  window.addEventListener("storage", e => { if (e.key === KEY) { pill(); draw(); } });
})();
