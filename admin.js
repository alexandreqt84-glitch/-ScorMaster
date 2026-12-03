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
  const E = Core.esc, K = Core.norm, KEY = "sm_admin_v1", LOG = "sm_admin_log", TRY = "sm_admin_try", JR = "sm_admin_journal", AL = "sm_admin_al";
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
  const val = k => (rd().v || {})[k];                        // valeur CHOISIE (niveau, rang de Gloire, cadres) ; undefined = automatique (maximum)
  // journal des actions (séparé de l'annulation, survit au verrouillage ; 100 lignes max ; jamais envoyé nulle part)
  const rdJr = () => { try { return JSON.parse(localStorage.getItem(JR)) || []; } catch (e) { return []; } };
  const jr = txt => { try { const l = rdJr(); l.push({ t: Date.now(), x: String(txt).slice(0, 140) }); while (l.length > 100) l.shift(); localStorage.setItem(JR, JSON.stringify(l)); } catch (e) { } };
  const alMin = () => { try { return Math.max(0, Math.min(1440, +localStorage.getItem(AL) || 0)); } catch (e) { return 0; } };
  const tries = () => { try { return JSON.parse(localStorage.getItem(TRY)) || { n: 0, until: 0 }; } catch (e) { return { n: 0, until: 0 }; } };
  const ADM = window.SM_ADM = { authorized, on, opt, val, smHash, _fake: new Set() };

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
    const g = val("gl"), pts = Number.isInteger(g) && Core.LEVELS[g] ? Core.LEVELS[g][0] : 1e12;   // rang choisi, sinon le maximum
    return out.map(r => mine(r.nom) ? { ...r, niveau: Core.level(pts) } : r);   // seul le TITRE change : points, classement et courbes restent vrais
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
  const navi = (href, e, t, d) => `<a href="${href}"><i>${e}</i><span>${t}<small>${d}</small></span><u>›</u></a>`;
  function homePage() {
    const log = rdLog(), last = log[log.length - 1], lock = CFG().pseudos && CFG().pseudos.length && !pseudoOk(), m = alMin();
    return `${back("#/", "Accueil")}<section class="card"><h1>🛠 Mode admin</h1>
      <button class="sw ${rd().on ? "on" : ""}" data-a="admtoggle" role="switch" aria-checked="${!!rd().on}"><span>Mode admin ${rd().on ? "activé" : "désactivé"}</span><i></i></button>
      ${lock ? `<p class="hint">🔒 Lié à un compte : connecte-toi avec le bon compte pour qu'il s'active.</p>` : ""}
      <p class="hint">Visible et actif <b>uniquement sur cet appareil</b>. Rien de ce qui suit n'est envoyé aux autres : leur profil, leurs parties et le classement ne changent pas.${m ? ` Verrouillage auto après ${m} min d'inactivité.` : ""}</p></section>
      ${dashCard()}
      <section class="card nav"><h2>Que veux-tu faire ?</h2>
      ${navi("#/admin/tableau", "📊", "Tableau de bord", "Ce qu'il y a à faire : signalements, retours, scores suspects")}
      ${navi("#/admin/bonus", "🎛️", "Bonus d'affichage", "Niveau, rang de Gloire, cadres, succès, titres…")}
      ${navi("#/admin/parties", "🎲", "Mes parties", "Chercher, modifier, supprimer")}
      ${navi("#/admin/joueurs", "👥", "Joueurs", "Renommer, fusionner, supprimer les parties d'un joueur")}
      ${navi("#/admin/donnees", "🗄️", "Réglages et records", "Profil, records, favoris, préférences")}
      ${navi("#/admin/annonce", "📣", "Annonce à tous", "Un message en haut de l'appli chez tous les joueurs")}
      ${navi("#/admin/comptes", "👥", "Comptes en ligne", "Liste des joueurs : gloire, niveau, cadre, titre")}
      ${navi("#/admin/depannage", "🔧", "Dépannage des comptes", "Mot de passe oublié, e-mail faux, me rendre admin : SQL prêt à copier")}
      ${navi("#/cadres", "🖼️", "Cadres et ambiances", "Tous débloqués (si l'option est activée), équiper / retirer")}
      ${navi("#/titres", "🎖️", "Titres", "Équiper n'importe quel titre (option « Tous les titres »)")}
      ${navi("#/admin/connexion", "🔌", "Connexion", "État de Supabase, test de chaque brique, adresse et clé")}
      ${navi("#/admin/visiteurs", "🌐", "Visiteurs", "Qui a ouvert le site (avec ou sans compte), bannir / débannir")}
      ${navi("#/admin/bans", "🚫", "Bannis", "Bannir (définitif ou temporaire) / débannir un joueur")}
      ${navi("#/admin/noirs", "⛔", "Pseudos interdits", "Liste noire : mots refusés à l'inscription")}
      ${navi("#/admin/signalements", "🚩", "Signalements", "Joueurs signalés par les autres")}
      ${navi("#/admin/retours", "💬", "Retours des joueurs", "Bugs, idées et questions envoyés par les joueurs")}
      ${navi("#/admin/suspects", "🔍", "Scores suspects", "Parties qui sortent de l'ordinaire")}
      ${navi("#/admin/stats", "📈", "Stats du site", "Visiteurs, comptes, jeux les plus joués")}
      ${navi("#/admin/export", "📤", "Exporter", "Parties en JSON ou CSV, réglages")}
      ${navi("#/admin/securite", "🛡️", "Sécurité et journal", "Verrouillage auto, historique des actions")}
      ${navi("#/admin/danger", "⚠️", "Zone dangereuse", "Export de tous les comptes, import, suppression totale")}
      ${log.length ? `<button class="btn" data-a="admundo">↩️ Annuler la dernière modification (${E(last.label || last.key || "")})</button>` : ""}</section>
      <section class="card"><button class="btn danger" data-a="admlock">🔒 Verrouiller sur cet appareil</button><p class="hint">Oublie le code ici : il faudra le retaper pour revenir.</p></section>`;
  }
  const TN = { bronze: "Bronze", argent: "Argent", or: "Or", platine: "Platine", emeraude: "Émeraude", diamant: "Diamant", maitre: "Maître", apex: "Apex", divin: "Divin", ultime: "Ultime" };
  function bonusPage() {
    const AF = window.AvFrame || { TIERS: [], LT: [] }, sel = (id, cur, opts) => `<select id="${id}">${opts.map(([v, t]) => `<option value="${E(v)}" ${String(cur ?? "") === String(v) ? "selected" : ""}>${E(t)}</option>`).join("")}</select>`;
    return `${back("#/admin", "Mode admin")}<section class="card"><h1>🎛️ Bonus d'affichage</h1><h2>👁️ Ce que je vois en plus</h2>
      ${sw("succes", "🏆", "Tous les succès", "débloqués à l'affichage (marqués 🛠)")}${sw("lvl", "🧬", "Niveau Aventure", "maximum, ou le niveau que tu choisis ci-dessous")}${sw("gloire", "⭐", "Rang de Gloire", "maximum, ou le rang choisi ; seul le titre change")}${sw("quetes", "📜", "Quêtes accomplies", "du jour et de la semaine")}${sw("titres", "🎖️", "Tous les titres", "équipables ; jamais montrés aux autres")}${sw("cadres", "🖼️", "Tous les cadres et ambiances", "équipables ; jamais montrés aux autres")}
      <p class="hint">Ce sont des habillages : tes vraies stats, ton vrai classement et tes sauvegardes restent exacts.</p></section>
      <section class="card"><h2>🎚️ Mes choix (au lieu du maximum)</h2>
      <label class="admlab">🧬 Niveau Aventure (1 à ${window.AV_MAXL || 150})<input type="number" id="admLvl" min="1" max="${window.AV_MAXL || 150}" inputmode="numeric" placeholder="Auto = maximum" value="${val("lvl") >= 1 ? val("lvl") : ""}"></label>
      <label class="admlab">⭐ Rang de Gloire${sel("admGl", Number.isInteger(val("gl")) ? val("gl") : "", [["", "Auto = maximum"], ...Core.LEVELS.map((l, i) => [i, l[2] + " " + l[1] + " · " + l[0] + " pts"])])}</label>
      <label class="admlab">🔵 Cadre de ligue (anneau proche)${sel("admFrl", val("frl"), [["", "Auto"], ["none", "Aucun"], ...AF.TIERS.map(t => [t[1], TN[t[1]] || t[1]])])}</label>
      <label class="admlab">🟣 Cadre de niveau (anneau extérieur)${sel("admFrn", val("frn"), [["", "Auto"], ["0", "Aucun"], ...AF.LT.map((t, i) => [String(i + 1), "Palier " + (i + 1) + " · Niv. " + t[0] + "+"])])}</label>
      <button class="btn main" data-a="admsetv">✅ Appliquer mes choix</button> <button class="btn" data-a="admresetv">↺ Tout en automatique</button>
      <p class="hint">Le niveau et le rang ne comptent que si leur interrupteur ci-dessus est activé. Les cadres s'appliquent même sans. Regarde le résultat sur l'accueil et ton profil.</p></section>`;
  }
  function partiesPage() {
    ST.draft = null;
    const q = K(ST.q || ""), mineIds = new Set(Core._lp().map(p => p.id)), all = (Core.hist || []).slice().sort((a, b) => new Date(b.date) - new Date(a.date)),
      f = q ? all.filter(p => K([p.jeu, (p.joueurs || []).join(" "), dFr(p.date)].join(" ")).includes(q)) : all, l = f.slice(0, 80);
    return `${back("#/admin", "Mode admin")}<section class="card"><h1>🎲 Mes parties</h1><p class="hint">Touche une partie pour la modifier ou la supprimer. Les parties qui viennent d'un autre compte (🔒) ne sont jamais modifiées.</p>
      <input id="admQ" placeholder="Chercher (jeu, joueur, date)" value="${E(ST.q || "")}" autocapitalize="off"><button class="btn" data-a="admsearch">🔎 Chercher</button>
      <p class="hint">${f.length} partie${f.length > 1 ? "s" : ""}${f.length > 80 ? " (80 affichées : précise la recherche)" : ""}</p></section>
      <section class="card nav">${l.map(p => mineIds.has(p.id) ? `<a href="#/admin/partie/${encodeURIComponent(p.id)}"><i>${p.emoji || "🎲"}</i><span>${E(p.jeu)}<small>${dFr(p.date)} · ${E((p.joueurs || []).join(", "))}${p.fini ? "" : " · en cours"}</small></span><u>›</u></a>` : `<div class="row"><span>🔒 ${p.emoji || ""} ${E(p.jeu)}<small style="display:block;opacity:.7">${dFr(p.date)} · autre compte</small></span></div>`).join("") || "<p class='empty'><small>Aucune partie.</small></p>"}</section>`;
  }
  // ----- joueurs -----
  const myGames = () => Core._lp();
  const hasP = (p, nom) => (p.joueurs || []).some(j => K(j) === K(nom));
  function playersPage() {
    const m = new Map(); myGames().forEach(p => (p.joueurs || []).forEach(j => { const k = K(j); if (!k) return; const e = m.get(k) || { nom: j, n: 0 }; e.n++; m.set(k, e); }));
    const l = [...m.values()].sort((a, b) => b.n - a.n || a.nom.localeCompare(b.nom, "fr")), q = K(ST.pq || ""), f = q ? l.filter(x => K(x.nom).includes(q)) : l;
    return `${back("#/admin", "Mode admin")}<section class="card"><h1>👥 Joueurs</h1><p class="hint">Les joueurs de tes parties. Touche-en un pour le renommer, le fusionner avec un autre ou supprimer ses parties.</p>
      <input id="admPq" placeholder="Chercher un joueur" value="${E(ST.pq || "")}" autocapitalize="off"><button class="btn" data-a="admpsearch">🔎 Chercher</button></section>
      <section class="card nav">${f.slice(0, 80).map(x => navi("#/admin/joueur/" + encodeURIComponent(x.nom), "👤", E(x.nom), x.n + " partie" + (x.n > 1 ? "s" : ""))).join("") || "<p class='empty'><small>Aucun joueur.</small></p>"}</section>`;
  }
  function playerPage(nom) {
    const g = myGames().filter(p => hasP(p, nom)), names = [...new Set(myGames().flatMap(p => p.joueurs || []))].filter(n => K(n) !== K(nom)).sort((a, b) => a.localeCompare(b, "fr"));
    if (!g.length) return `${back("#/admin/joueurs", "Joueurs")}<section class="card"><h1>👤 ${E(nom)}</h1><p>Aucune partie de ce joueur dans tes données.</p></section>`;
    return `${back("#/admin/joueurs", "Joueurs")}<section class="card"><h1>👤 ${E(nom)}</h1>${noteNas()}<p class="hint">${g.length} partie${g.length > 1 ? "s" : ""} dans tes données.${mine(nom) ? " ⚠️ C'est ton nom de profil : change-le aussi dans ton profil si tu le renommes." : ""}</p>
      <label class="admlab">Nouveau nom<input id="admRen" list="admNames" value="${E(nom)}" autocapitalize="off"></label><datalist id="admNames">${names.map(n => `<option value="${E(n)}">`).join("")}</datalist>
      <p class="hint">Si le nom existe déjà, les deux joueurs sont <b>fusionnés</b>. Une partie où les deux jouent ensemble est laissée telle quelle. Les records « best.… » et les favoris ne sont pas renommés.</p>
      <button class="btn main" data-a="admren" data-v="${E(nom)}">✏️ Renommer / fusionner</button></section>
      <section class="card"><h2>🗑️ Supprimer</h2><p class="hint">Supprime ses ${g.length} partie${g.length > 1 ? "s" : ""} entières (les autres joueurs de ces parties perdent aussi ces parties). Annulable juste après avec ↩️.</p>
      <button class="btn danger" data-a="admdelp" data-v="${E(nom)}">🗑️ Supprimer ses parties</button></section>`;
  }
  // ----- bannissements (comptes en ligne Supabase) -----
  const cloudOn = () => { try { return typeof Cloud !== "undefined" && Cloud.active(); } catch (e) { return false; } };
  const myUid = () => { try { return (Cloud.session() || {}).uid || ""; } catch (e) { return ""; } };
  function bansPage() {
    const back1 = back("#/admin", "Mode admin");
    if (!cloudOn()) return `${back1}<section class="card"><h1>🚫 Bannis</h1><p>Le bannissement agit sur les <b>comptes en ligne</b> (Supabase). Connecte-toi à ton compte (Plus › Mon compte) pour l'utiliser.</p></section>`;
    if (ST.isAdmin === undefined && !ST.adLoading) { ST.adLoading = true; (async () => { try { const r = await Cloud.rest("GET", "admins?select=user_id"); ST.isAdmin = !!(r && r.length); ST.adErr = ""; await Cloud.loadBans(); } catch (e) { ST.isAdmin = false; ST.adErr = String(e.message || e).slice(0, 160); } ST.adLoading = false; if (/^#\/admin\/bans/.test(location.hash)) draw(); })(); }
    if (ST.isAdmin === undefined) return `${back1}<section class="card"><h1>🚫 Bannis</h1><p>⏳ Vérification…</p></section>`;
    if (!ST.isAdmin) return `${back1}<section class="card"><h1>🚫 Bannis</h1><p>Ton compte n'est pas encore déclaré <b>administrateur</b> dans Supabase${ST.adErr ? " (ou le SQL à jour n'a pas été lancé : " + E(ST.adErr) + ")" : ""}.</p>
      <p class="hint">1. Renvoie les fichiers sur GitHub, puis colle le nouveau <b>supabase.sql</b> dans Supabase › SQL Editor › Run.<br>2. Lance ensuite cette ligne (une seule fois) :</p>
      <textarea class="admta" rows="3" readonly onclick="this.select()">insert into public.admins (user_id) values ('${E(myUid())}') on conflict do nothing;</textarea>
      <button class="btn" data-a="admbanrecheck">🔄 Revérifier</button></section>`;
    const bans = Cloud.bans || [], q = K(ST.bq || ""), me = myUid(), ids = new Set(bans.map(b => b.user_id));
    const pl = (Cloud.board || []).filter(p => p.user_id !== me && !ids.has(p.user_id) && (!q || K(p.pseudo || "").includes(q))).sort((a, b) => String(a.pseudo).localeCompare(String(b.pseudo), "fr"));
    return `${back1}<section class="card"><h1>🚫 Bannis <small>(${bans.length})</small></h1>${bans.map(b => `<div class="row"><span>🚫 <b>${E(b.pseudo || "?")}</b><small style="display:block;opacity:.7">${b.banned_at ? dFr(b.banned_at) : ""}${b.until ? " · jusqu'au " + dFr(b.until) : " · définitif"}${b.reason ? " · " + E(b.reason) : ""}</small></span><button class="btn" data-a="admunban" data-v="${E(b.user_id)}">Débannir</button></div>`).join("") || "<p class='empty'><small>Personne n'est banni.</small></p>"}
      <button class="btn" data-a="admbanrecheck">🔄 Actualiser</button></section>
      <section class="card"><h2>➕ Bannir un joueur</h2>
      <p class="hint">Un joueur banni ne peut plus <b>écrire</b> (parties, profil, réglages), disparaît du classement et ses parties ne sont plus lisibles par les autres. Il voit un message. Il peut être débanni à tout moment.</p>
      <input id="admReason" placeholder="Motif (facultatif, visible par lui)" maxlength="120" autocapitalize="off">
      <label class="admlab">Durée<select id="admBanDur"><option value="0">Définitif</option><option value="1">1 heure</option><option value="24">24 heures</option><option value="168">7 jours</option><option value="720">30 jours</option></select></label>
      <input id="admBq" placeholder="Chercher un pseudo" value="${E(ST.bq || "")}" autocapitalize="off"><button class="btn" data-a="admbansearch">🔎 Chercher</button>
      ${pl.slice(0, 40).map(p => `<div class="row"><span>${E(p.avatar && p.avatar.length < 5 ? p.avatar : "👤")} <b>${E(p.pseudo || "?")}</b></span><button class="btn danger" data-a="admban" data-v="${E(p.user_id)}">🚫 Bannir</button></div>`).join("") || "<p class='empty'><small>Aucun joueur.</small></p>"}
      ${pl.length > 40 ? `<p class="hint">${pl.length - 40} autres : précise la recherche.</p>` : ""}</section>`;
  }
  // ----- visiteurs du site : qui a ouvert l'appli (serveur NAS, jeton) + comptes en ligne (Supabase) ; ban / déban -----
  const VS = { tok: "", list: null, bans: [], err: "", busy: false, off: 0, q: "" };
  const nasApi = async (p, method, body) => {
    const r = await fetch(p, { method, headers: { "Content-Type": "application/json", "X-Admin-Token": VS.tok, "X-Visitor": Core.vid() }, body: body ? JSON.stringify(body) : undefined });
    const d = await r.json().catch(() => ({})); if (!r.ok) { if (r.status === 403 || r.status === 429) VS.tok = ""; throw new Error(d.error || ("Erreur " + r.status)); } return d;
  };
  const loadVisitors = async () => {
    VS.busy = true; VS.err = "";
    try { const d = await nasApi("api/admin/visitors", "GET"); VS.list = d.visitors || []; VS.bans = d.bans || []; VS.off = (d.now || Date.now()) - Date.now(); }
    catch (e) { VS.err = String(e.message || e).slice(0, 160); VS.list = null; }
    VS.busy = false; if (/^#\/admin\/visiteurs/.test(location.hash)) draw();
  };
  const ago = t => { const m = Math.max(0, Math.round((Date.now() + VS.off - t) / 60000)); return m < 1 ? "à l'instant" : m < 60 ? m + " min" : m < 1440 ? Math.round(m / 60) + " h" : Math.round(m / 1440) + " j"; };
  // --- Supabase : visiteurs (comptes et sans compte) enregistrés par la fonction ping_visit() ---
  const SV = { list: null, err: "", busy: false, q: "" };
  const agoI = t => { const m = Math.max(0, Math.round((Date.now() - Date.parse(t)) / 60000)); return m < 1 ? "à l'instant" : m < 60 ? m + " min" : m < 1440 ? Math.round(m / 60) + " h" : Math.round(m / 1440) + " j"; };
  const loadSV = async () => {
    SV.busy = true; SV.err = "";
    try { SV.list = (await Cloud.rest("GET", "visiteurs?select=vid,user_id,pseudo,dev,ip,first,last,n,banned,reason&order=last.desc&limit=500")) || []; await Cloud.loadBans(); }
    catch (e) { SV.list = null; SV.err = /relation|visiteurs|42P01|404/i.test(String(e.message)) ? "La table « visiteurs » n'existe pas encore : colle le nouveau supabase.sql dans Supabase › SQL Editor › Run." : String(e.message || e).slice(0, 160); }
    SV.busy = false; if (/^#\/admin\/visiteurs/.test(location.hash)) draw();
  };
  function visitorsPage() {
    const back1 = back("#/admin", "Mode admin");
    if (cloudOn() && ST.isAdmin === undefined && !ST.adLoading) { ST.adLoading = true; (async () => { try { const r = await Cloud.rest("GET", "admins?select=user_id"); ST.isAdmin = !!(r && r.length); ST.adErr = ""; await Cloud.loadBans(); } catch (e) { ST.isAdmin = false; ST.adErr = String(e.message || e).slice(0, 160); } ST.adLoading = false; if (/^#\/admin\/visiteurs/.test(location.hash)) { if (ST.isAdmin) loadSV(); draw(); } })(); }
    if (cloudOn() && ST.isAdmin && SV.list === null && !SV.busy && !SV.err) loadSV();
    // --- A. Supabase
    let sb;
    if (!cloudOn()) sb = `<p class="hint">Connecte-toi à ton compte administrateur (Plus › Mon compte) : la liste des visiteurs est stockée dans Supabase.</p>`;
    else if (ST.isAdmin === undefined) sb = `<p>⏳ Vérification…</p>`;
    else if (!ST.isAdmin) sb = `<p class="hint">Ton compte n'est pas encore déclaré <b>administrateur</b> dans Supabase. Voir <a href="#/admin/bans">🚫 Bannis</a> : la ligne SQL à lancer s'y trouve.</p>`;
    else if (!SV.list) sb = `<p>${SV.busy ? "⏳ Chargement…" : "⚠️ " + E(SV.err || "—")}</p><button class="btn" data-a="admsvrefresh">🔄 Réessayer</button>`;
    else {
      const q = K(SV.q || ""), t0 = Date.now() - 86400000, all = SV.list, rows = all.filter(v => !q || K((v.pseudo || "") + " " + (v.dev || "") + " " + (v.ip || "")).includes(q)), mine = Core.vid();
      const today = all.filter(v => Date.parse(v.last) > t0).length, acc = all.filter(v => v.user_id).length;
      sb = `<p class="hint">${all.length} appareil${all.length > 1 ? "s" : ""} · ${acc} avec compte · ${today} vu${today > 1 ? "s" : ""} dans les dernières 24 h · ${all.filter(v => v.banned).length} banni${all.filter(v => v.banned).length > 1 ? "s" : ""}. Le suivi commence quand chaque appareil ouvre l'appli à jour. Un visiteur sans compte qui efface les données de son navigateur change d'identifiant.</p>
        <input id="admSr" placeholder="Motif du ban (facultatif, visible par lui)" maxlength="120" autocapitalize="off">
        <input id="admSq" placeholder="Chercher (pseudo, appareil, IP)" value="${E(SV.q || "")}" autocapitalize="off"><button class="btn" data-a="admsvsearch">🔎</button> <button class="btn" data-a="admsvrefresh">🔄 Actualiser</button>
        ${rows.slice(0, 80).map(v => { const me = v.vid === mine || (v.user_id && v.user_id === myUid()), onl = Date.now() - Date.parse(v.last) < 300000; return `<div class="row"><span>${onl ? "🟢" : "⚪"} <b>${E(v.pseudo || "Sans compte")}</b>${me ? " (toi)" : ""}${v.banned ? " 🚫" : ""}<small style="display:block;opacity:.7">${E(v.dev || "?")} · vu il y a ${agoI(v.last)} · ${v.n || 1} visite${(v.n || 1) > 1 ? "s" : ""} · 1re : ${dFr(v.first)}${v.ip ? "<br>IP " + E(v.ip) : ""}${v.banned && v.reason ? "<br>Motif : " + E(v.reason) : ""}</small></span>
          <span style="display:flex;gap:6px;flex-wrap:wrap">${me ? "" : v.banned ? `<button class="btn" data-a="admsvunban" data-v="${E(v.vid)}">Débannir</button>` : `<button class="btn danger" data-a="admsvban" data-v="${E(v.vid)}">🚫 Bannir</button>`}${me ? "" : `<button class="btn" data-a="admsvforget" data-v="${E(v.vid)}" title="Oublier (efface la ligne)">🗑️</button>`}</span></div>`; }).join("") || "<p class='empty'><small>Aucun visiteur.</small></p>"}
        ${rows.length > 80 ? `<p class="hint">${rows.length - 80} autres : précise la recherche.</p>` : ""}
        <p class="hint">Bannir un visiteur AVEC compte bloque son compte : il ne peut plus écrire, disparaît du classement et voit ton motif (la base de données refuse, pas seulement l'appli). Un visiteur SANS compte ne peut déjà rien écrire : le ban affiche seulement le bandeau et le marque ici.</p>`;
    }
    // --- B. serveur NAS (seulement si tu utilises un NAS)
    let nas;
    if (!VS.tok) nas = `<p class="hint">Liste de tous les appareils qui ont ouvert le site sur ton serveur NAS (identifiant anonyme, appareil, dernière visite, adresse IP). Il faut le jeton <b>ADMIN_TOKEN</b> du serveur (il n'est jamais enregistré).</p>
      ${VS.err ? `<p class="hint">⚠️ ${E(VS.err)}</p>` : ""}<input id="admVtok" type="password" autocomplete="off" autocapitalize="off" placeholder="Jeton ADMIN_TOKEN du serveur"><button class="btn main" data-a="admvok">🔓 Afficher les visiteurs</button>`;
    else if (!VS.list) nas = `<p>${VS.busy ? "⏳ Chargement…" : "—"}</p>`;
    else {
      const q = K(VS.q || ""), t0 = Date.now() + VS.off - 86400000, bset = new Set(VS.bans.map(b => b.key));
      const all = VS.list, rows = all.filter(v => !q || K((v.pseudo || "") + " " + (v.dev || "") + " " + (v.ip || "")).includes(q));
      nas = `<p class="hint">${all.length} visiteur${all.length > 1 ? "s" : ""} · ${all.filter(v => v.last > t0).length} vu${all.filter(v => v.last > t0).length > 1 ? "s" : ""} aujourd'hui · ${VS.bans.length} ban${VS.bans.length > 1 ? "s" : ""}. Un appareil = un identifiant anonyme : si la personne efface les données de son navigateur, elle change d'identifiant (bannis alors aussi son adresse IP).</p>
        <input id="admVr" placeholder="Motif du ban (facultatif, visible par lui)" maxlength="120" autocapitalize="off">
        <input id="admVq" placeholder="Chercher (pseudo, appareil, IP)" value="${E(VS.q || "")}" autocapitalize="off"><button class="btn" data-a="admvsearch">🔎</button> <button class="btn" data-a="admvrefresh">🔄 Actualiser</button> <button class="btn" data-a="admvlock">🔒 Oublier le jeton</button>
        ${rows.slice(0, 60).map(v => { const ban = v.banned || bset.has(v.vid); return `<div class="row"><span>${Date.now() + VS.off - v.last < 300000 ? "🟢" : "⚪"} <b>${E(v.pseudo || "Anonyme")}</b>${v.me ? " (toi)" : ""}${ban ? " 🚫" : ""}<small style="display:block;opacity:.7">${E(v.dev || "?")} · vu il y a ${ago(v.last)} · ${v.n || 1} visite${(v.n || 1) > 1 ? "s" : ""} · 1re : ${dFr(v.first)}<br>IP ${E(v.ip || "?")}</small></span>
          <span style="display:flex;gap:6px;flex-wrap:wrap">${v.me ? "" : ban ? `<button class="btn" data-a="admvunban" data-v="${E(v.vid)}">Débannir</button>` : `<button class="btn danger" data-a="admvban" data-v="${E(v.vid)}">🚫 Bannir</button><button class="btn danger" data-a="admvbanip" data-v="${E(v.vid)}">🚫+IP</button>`}<button class="btn" data-a="admvforget" data-v="${E(v.vid)}" title="Oublier">🗑️</button></span></div>`; }).join("") || "<p class='empty'><small>Aucun visiteur.</small></p>"}
        ${rows.length > 60 ? `<p class="hint">${rows.length - 60} autres : précise la recherche.</p>` : ""}
        ${VS.bans.length ? `<h3>🚫 Bannis (${VS.bans.length})</h3>${VS.bans.map(b => `<div class="row"><span>${b.type === "ip" ? "🌐 IP " : "📱 "}<b>${E(b.label || "")}</b><small style="display:block;opacity:.7">${E(b.type === "ip" ? b.key : "appareil")}${b.reason ? " · " + E(b.reason) : ""} · ${dFr(b.t)}</small></span><button class="btn" data-a="admvunbankey" data-v="${E(b.key)}">Débannir</button></div>`).join("")}` : ""}
        <input id="admVip" placeholder="Bannir une adresse IP précise" autocapitalize="off"><button class="btn danger" data-a="admvbanraw">🚫 Bannir cette IP</button>`;
    }
    // --- C. comptes en ligne (liste complète, même sans visite récente)
    let cl;
    if (!cloudOn()) cl = `<p class="hint">Connecte-toi à ton compte (Plus › Mon compte) pour voir et gérer les comptes en ligne.</p>`;
    else if (ST.isAdmin === undefined) cl = `<p>⏳ Vérification…</p>`;
    else if (!ST.isAdmin) cl = `<p class="hint">Ton compte n'est pas encore déclaré administrateur dans Supabase : voir <a href="#/admin/bans">🚫 Bannis</a>.</p>`;
    else {
      const me = myUid(), ids = new Set((Cloud.bans || []).map(b => b.user_id)), pl = (Cloud.board || []).filter(p => p.user_id !== me).sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
      cl = `<p class="hint">${(Cloud.board || []).length + (Cloud.bans || []).length} compte${(Cloud.board || []).length + (Cloud.bans || []).length > 1 ? "s" : ""} · « vu » = dernière ouverture de l'appli par ce joueur (au plus 1 mise à jour par jour).</p>
        <input id="admReason" placeholder="Motif du ban (facultatif, visible par lui)" maxlength="120" autocapitalize="off">
        ${(Cloud.bans || []).map(b => `<div class="row"><span>🚫 <b>${E(b.pseudo || "?")}</b><small style="display:block;opacity:.7">banni ${b.banned_at ? dFr(b.banned_at) : ""}${b.reason ? " · " + E(b.reason) : ""}</small></span><button class="btn" data-a="admunban" data-v="${E(b.user_id)}">Débannir</button></div>`).join("")}
        ${pl.filter(p => !ids.has(p.user_id)).slice(0, 80).map(p => `<div class="row"><span>${E(p.avatar && p.avatar.length < 5 ? p.avatar : "👤")} <b>${E(p.pseudo || "?")}</b><small style="display:block;opacity:.7">vu ${p.updated_at ? dFr(p.updated_at) : "?"}${p.stats && p.stats.lvl ? " · Niv. " + E(String(p.stats.lvl)) : ""}</small></span><button class="btn danger" data-a="admban" data-v="${E(p.user_id)}">🚫 Bannir</button></div>`).join("") || "<p class='empty'><small>Aucun autre compte.</small></p>"}`;
    }
    return `${back1}<section class="card"><h1>🌐 Visiteurs</h1><p class="hint">Qui a ouvert le site, et qui est banni. Réservé à ton compte administrateur Supabase.</p></section>
      <section class="card"><h2>☁️ Visiteurs (Supabase)</h2>${sb}</section>
      ${Core.server === true && !cloudOn() ? `<section class="card"><h2>🖥️ Serveur NAS</h2>${nas}</section>` : ""}
      <details class="card"><summary><b>👥 Tous les comptes</b></summary>${cl}</details>`;
  }
  // ----- connexion Supabase : état, test de chaque brique, réglage de l'adresse et de la clé -----
  const CX = { res: null, busy: false };
  const CXK = "sm_cloud_cfg";
  const runChecks = async () => {
    CX.busy = true; const out = []; const add = (ok, t, hint) => out.push({ ok, t, hint });
    const c = (typeof Cloud !== "undefined" && Cloud.cfg && Cloud.cfg()) || null;
    add(!!c, "Adresse et clé Supabase", c ? c.url.replace(/^https?:\/\//, "") : "Remplis le formulaire ci-dessous (ou config.js sur GitHub).");
    if (c) {
      add(!!Cloud.session(), "Connecté à ton compte", Cloud.session() ? Cloud.pseudo() : "Plus › Mon compte : connecte-toi avec ton compte administrateur.");
      const t = async (label, fn, hint) => { try { const r = await fn(); add(true, label, typeof r === "string" ? r : ""); return r; } catch (e) { add(false, label, hint + " (" + String(e.message || e).slice(0, 100) + ")"); return null; } };
      if (Cloud.session()) {
        await t("Base joignable (profils)", () => Cloud.rest("GET", "profiles?select=user_id&limit=1").then(() => ""), "Vérifie l'adresse / la clé, et que supabase.sql a été lancé.");
        const ad = await t("Compte administrateur", async () => { const r = await Cloud.rest("GET", "admins?select=user_id"); if (!(r && r.length)) throw new Error("pas admin"); return "oui"; }, "Lance dans le SQL Editor : insert into public.admins (user_id) values ('" + myUid() + "') on conflict do nothing;");
        await t("Classement commun (parties lisibles)", async () => { const r = await Cloud.rest("GET", "parties?select=id&limit=1000"); return (r ? r.length : 0) + " partie(s) visibles par tous"; }, "Relance supabase.sql (règle de lecture des parties).");
        await t("Profils publics (cadres, titres)", async () => { const r = await Cloud.rest("GET", "profiles?select=stats&limit=200"); const n = (r || []).filter(x => x.stats && x.stats.cadre).length; return (r || []).length + " profil(s), " + n + " avec un cadre"; }, "Relance supabase.sql.");
        await t("Table des bannis", () => Cloud.rest("GET", "bans?select=user_id&limit=1").then(() => ""), "Relance supabase.sql.");
        if (ad) await t("Table des visiteurs", () => Cloud.rest("GET", "visiteurs?select=vid&limit=1").then(() => ""), "Relance le nouveau supabase.sql (v2.20.0).");
      }
      await t("Fonction de visite (ping_visit)", async () => { const tok = Cloud.session() ? await Cloud.token() : c.key; const r = await fetch(c.url + "/rest/v1/rpc/ping_visit", { method: "POST", headers: { "Content-Type": "application/json", apikey: c.key, Authorization: "Bearer " + tok }, body: JSON.stringify({ p_vid: Core.vid(), p_dev: devName() }) }); if (!r.ok) throw new Error(r.status); return ""; }, "Relance le nouveau supabase.sql (v2.20.0).");
    }
    CX.res = out; CX.busy = false; if (/^#\/admin\/connexion/.test(location.hash)) draw();
  };
  function connexionPage() {
    if (!CX.res && !CX.busy) runChecks();
    const cur = (() => { try { return JSON.parse(localStorage.getItem(CXK)) || {}; } catch (e) { return {}; } })(), fixed = (() => { try { return (window.SM_CLOUD && window.SM_CLOUD.url) || ""; } catch (e) { return ""; } })();
    return `${back("#/admin", "Mode admin")}<section class="card"><h1>🔌 Connexion</h1><p class="hint">Test de chaque brique du lien avec Supabase (hébergé sur GitHub Pages, pas de serveur).</p>
      ${CX.res ? CX.res.map(r => `<div class="row"><span>${r.ok ? "✅" : "❌"} <b>${E(r.t)}</b>${r.hint ? `<small style="display:block;opacity:.75">${E(r.hint)}</small>` : ""}</span></div>`).join("") : "<p>⏳ Test en cours…</p>"}
      <button class="btn" data-a="admcxrun">🔄 Retester</button> <a class="btn" href="#/admin/depannage">🔧 Dépannage comptes</a></section>
      <section class="card"><h2>🔄 Synchronisation</h2>${(() => { let p = 0, k = 0; try { p = (Core._pq() || []).length; k = Object.keys(Core.dirty || {}).length; } catch (e) { } const s = Cloud.session(); return `<div class="row"><span>⏳ En attente d'envoi</span><b>${p} partie(s) · ${k} réglage(s)</b></div><div class="row"><span>🔑 Session</span><b>${s ? (Date.now() < s.exp ? "valide" : "à renouveler (automatique)") : "aucune"}</b></div>`; })()}
      <button class="btn main" data-a="admsyncnow">🔄 Forcer la synchronisation maintenant</button></section>
      <section class="card"><h2>⚙️ Adresse et clé Supabase</h2><p class="hint">${fixed ? "Déjà réglées dans config.js (GitHub) : " + E(fixed.replace(/^https?:\/\//, "")) + ". Ce formulaire sert seulement sur cet appareil." : "Réglage gardé sur cet appareil. Pour tous les appareils, mets-les dans server/public/config.js sur GitHub."} Colle la clé « anon / publishable », <b>jamais</b> la clé service_role.</p>
      <input id="admCxUrl" placeholder="https://xxxx.supabase.co" value="${E(cur.url || "")}" autocapitalize="off" spellcheck="false"><input id="admCxKey" placeholder="Clé anon / publishable" value="${E(cur.key || "")}" autocapitalize="off" spellcheck="false">
      <button class="btn main" data-a="admcxsave">💾 Enregistrer</button> <button class="btn" data-a="admcxclear">🗑️ Effacer</button></section>
      <section class="card"><h2>🧰 À renvoyer sur GitHub après chaque mise à jour</h2><p class="hint">Tout le dossier <b>server/public</b> (sauf supabase.sql et LISEZ-MOI-COMPTES.txt, qui ne doivent PAS y être), puis colle <b>supabase.sql</b> (racine) dans Supabase › SQL Editor › Run, et rouvre l'appli 2 fois.</p></section>`;
  }
  Object.assign(ACTIONS, {
    admcxrun: () => { CX.res = null; draw(); },
    admcxsave: () => { const u = num("admCxUrl").trim().replace(/\/+$/, ""), k = num("admCxKey").trim(); if (!/^https:\/\/[\w.-]+\.supabase\.(co|in)$/i.test(u)) return alert("L'adresse doit ressembler à https://xxxx.supabase.co"); if (k.length < 20 || /service_role/i.test(k) || (k.split(".").length === 3 && /"role"\s*:\s*"service_role"/.test((() => { try { return atob(k.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")); } catch (e) { return ""; } })()))) return alert("Clé invalide ou clé service_role (interdit)."); try { localStorage.setItem(CXK, JSON.stringify({ url: u, key: k })); } catch (e) { } jr("🔌 Connexion Supabase réglée sur cet appareil"); FX.toast("✅ Enregistré : l'appli va se recharger"); setTimeout(() => location.reload(), 700); },
    admcxclear: () => { if (!confirm("Effacer le réglage Supabase de cet appareil ?")) return; try { localStorage.removeItem(CXK); } catch (e) { } jr("🔌 Réglage Supabase effacé"); location.reload(); }
  });
  // ----- zone dangereuse : tout ce qui est sensible est ICI (et refusé ailleurs si le mode admin n'est pas actif) -----
  function dangerPage() {
    const nas = Core.server === true;
    return `${back("#/admin", "Mode admin")}<section class="card"><h1>⚠️ Zone dangereuse</h1><p class="hint">Ces actions sont réservées au mode admin : elles n'existent plus dans les pages publiques, et l'appli les refuse si le mode admin n'est pas actif. Chacune est inscrite au journal.</p>${noteNas()}</section>
      ${cloudOn() ? `<section class="card"><h2>🗄️ Exporter TOUT</h2><p class="hint">Un seul fichier : parties et profils de tous les comptes, avec les succès. Données personnelles des autres joueurs : garde le fichier pour toi. Lecture seule.</p><button class="btn" data-a="exportall">🗄️ Exporter tous les comptes</button></section>` : ""}
      <section class="card"><h2>📥 Importer une sauvegarde</h2><p class="hint">Ajoute des parties à ton historique (ça peut fausser tes stats et le classement : c'est pour ça que c'est ici).</p>
      <label for="importFile" class="btn">📥 Choisir un fichier de sauvegarde</label><input id="importFile" type="file" accept=".json,application/json" hidden></section>
      <section class="card danger"><h2>🗑️ Supprimer toutes les parties</h2><p class="hint">Définitif. Une sauvegarde JSON est téléchargée automatiquement juste avant. Tu dois taper SUPPRIMER pour confirmer.${nas ? " Sur le NAS, le jeton ADMIN_TOKEN du serveur est aussi demandé." : ""}</p>
      <button class="btn danger" data-a="wipe">🗑️ Supprimer toutes les parties</button></section>`;
  }
  // ----- export -----
  function exportPage() {
    const n = myGames().length;
    return `${back("#/admin", "Mode admin")}<section class="card"><h1>📤 Exporter</h1><p class="hint">Un fichier est téléchargé sur cet appareil. Rien n'est envoyé ailleurs. ${n} partie${n > 1 ? "s" : ""} dans tes données.</p>
      <button class="btn main" data-a="admexp" data-v="json">🎲 Mes parties (JSON, sauvegarde complète)</button>
      <button class="btn" data-a="admexp" data-v="csv">📊 Mes parties (CSV, pour un tableur)</button>
      <button class="btn" data-a="admexp" data-v="data">🗄️ Réglages et records (JSON)</button></section>`;
  }
  const dl = (name, text, type) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800); };
  // ----- sécurité -----
  const hm = t => new Date(t).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  function securityPage() {
    const m = alMin(), t = tries(), j = rdJr().slice().reverse().slice(0, 40);
    return `${back("#/admin", "Mode admin")}<section class="card"><h1>🛡️ Sécurité</h1>
      <label class="admlab">⏱️ Verrouillage automatique<select id="admAl">${[[0, "Jamais"], [5, "Après 5 min d'inactivité"], [15, "Après 15 min"], [30, "Après 30 min"], [60, "Après 1 h"], [240, "Après 4 h"]].map(([v, tx]) => `<option value="${v}" ${m === v ? "selected" : ""}>${tx}</option>`).join("")}</select></label>
      <button class="btn main" data-a="admsetal">✅ Enregistrer</button> <button class="btn danger" data-a="admlock">🔒 Verrouiller maintenant</button>
      <p class="hint">Le verrouillage oublie le code sur cet appareil. ${t.n ? `Essais ratés en cours : ${t.n}.` : "Aucun essai raté en cours."}</p>
      <p class="hint">Pour changer le code : <code>node outils/code-admin.js "nouveau code"</code> (voir LISEZ-MOI-ADMIN.txt). Cela déconnecte tous les appareils.</p></section>
      <section class="card"><h2>📒 Journal des actions</h2><p class="hint">Gardé sur cet appareil seulement (100 lignes max).</p>
      ${j.map(e => `<div class="row"><span><small style="opacity:.7">${hm(e.t)}</small> ${E(e.x)}</span></div>`).join("") || "<p class='empty'><small>Rien pour l'instant.</small></p>"}
      ${j.length ? `<button class="btn" data-a="admclearjr">🧹 Vider le journal</button>` : ""}</section>`;
  }
  // éditeur visuel : tableau joueurs x manches (le texte JSON reste disponible en « mode avancé »)
  const jclone = o => JSON.parse(JSON.stringify(o));
  const toLocal = iso => { const d = new Date(iso); if (isNaN(d)) return ""; const z = n => String(n).padStart(2, "0"); return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()) + "T" + z(d.getHours()) + ":" + z(d.getMinutes()); };
  function draft(id) { if (!ST.draft || ST.draft.id !== id) { const p = Core._lp().find(x => x.id === id); ST.draft = p ? { id, p: jclone(p) } : null; } return ST.draft; }
  function grab() {   // recopie ce qui est tapé dans le brouillon avant toute action
    const d = ST.draft; if (!d) return; const p = d.p;
    document.querySelectorAll("input[data-adm-n]").forEach(el => { p.joueurs[+el.dataset.admN] = el.value; });
    document.querySelectorAll("input[data-adm-c]").forEach(el => { const r = +el.dataset.admR, c = +el.dataset.admC; if (p.manches[r]) p.manches[r][c] = el.value === "" ? 0 : (Number.isFinite(Number(el.value)) ? Number(el.value) : el.value); });
    const dt = document.getElementById("admDate"); if (dt && dt.value) { const x = new Date(dt.value); if (!isNaN(x)) p.date = x.toISOString(); }
  }
  function gamePage(id) {
    const d = draft(id);
    if (!d) return `${back("#/admin/parties", "Parties")}<section class="card"><h1>🔒 Partie introuvable</h1><p>Cette partie n'est pas dans tes données (elle appartient peut-être à un autre compte) : je ne la modifie pas.</p></section>`;
    const p = d.p; let tot = []; try { tot = Core.totals(p); } catch (e) { }
    return `${back("#/admin/parties", "Parties")}<section class="card"><h1>✏️ ${p.emoji || ""} ${E(p.jeu)}</h1>${noteNas()}
      <p class="hint">Change un nom ou un score, ajoute ou supprime une manche, puis enregistre. Tu pourras annuler (↩️) juste après.</p>
      <div style="overflow-x:auto"><table class="admgrid"><thead><tr><th>#</th>${p.joueurs.map((n, c) => `<th><input data-adm-n="${c}" value="${E(n)}" aria-label="Joueur ${c + 1}"></th>`).join("")}<th></th></tr></thead>
      <tbody>${p.manches.map((m, r) => `<tr><td>${r + 1}</td>${p.joueurs.map((_, c) => `<td><input type="number" inputmode="decimal" step="any" data-adm-r="${r}" data-adm-c="${c}" value="${E(m[c] == null ? 0 : m[c])}" aria-label="Manche ${r + 1}, joueur ${c + 1}"></td>`).join("")}<td><button class="btn" data-a="admdelm" data-v="${r}" aria-label="Supprimer la manche ${r + 1}">🗑️</button></td></tr>`).join("")}
      ${tot.length === p.joueurs.length ? `<tr class="admtot"><td>Σ</td>${tot.map(v => `<td><b>${E(v)}</b></td>`).join("")}<td></td></tr>` : ""}</tbody></table></div>
      <button class="btn" data-a="admaddm">➕ Ajouter une manche</button>
      <label class="admlab">Date et heure<input type="datetime-local" id="admDate" value="${toLocal(p.date)}"></label>
      <button class="sw ${p.fini ? "on" : ""}" data-a="admtogfini" role="switch" aria-checked="${!!p.fini}"><span>Partie terminée</span><i></i></button>
      <button class="btn main" data-a="admsavev">💾 Enregistrer</button> <button class="btn" data-a="admreset">↺ Annuler mes changements</button> <button class="btn danger" data-a="admdelg" data-v="${E(id)}">🗑️ Supprimer la partie</button></section>
      <section class="card"><details><summary>🧪 Mode avancé (texte JSON)</summary>
      <p class="hint">Pour modifier autre chose que les joueurs, les scores, la date et l'état. L'identifiant (id) ne peut pas changer.</p>
      <textarea id="admGame" class="admta" rows="14" spellcheck="false" autocapitalize="off">${E(JSON.stringify(p, null, 2))}</textarea>
      <button class="btn main" data-a="admsave" data-v="${E(id)}">💾 Enregistrer le texte</button></details></section>`;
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

  // ====================== v2.23.1 : tableau de bord + dépannage des comptes ======================
  const copyText = async t => { try { await navigator.clipboard.writeText(t); } catch (e) { const x = document.createElement("textarea"); x.value = t; x.style.position = "fixed"; x.style.opacity = "0"; document.body.appendChild(x); x.select(); try { document.execCommand("copy"); } catch (_) { } x.remove(); } try { FX.toast("📋 Copié : colle-le dans le SQL Editor"); } catch (e) { } };
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const sq = s => String(s).replace(/'/g, "''");
  const sqlAdmin = uid => "insert into public.admins (user_id) values ('" + uid + "') on conflict do nothing;";
  const sqlPw = (uid, pseudo, pw) => "update auth.users set encrypted_password = extensions.crypt('" + sq(pw) + "', extensions.gen_salt('bf')), email = case when email like '%@scoremaster.app' then '" + sq(Cloud.email(pseudo)) + "' else email end, email_confirmed_at = coalesce(email_confirmed_at, now()) where id = '" + uid + "' returning email;";
  const sqlEditor = () => { try { const u = new URL(Cloud.cfg().url); return "https://supabase.com/dashboard/project/" + u.hostname.split(".")[0] + "/sql/new"; } catch (e) { return "https://supabase.com/dashboard"; } };
  const DEP = { q: "", found: null, msg: "", busy: false, sql: {} };

  // tableau de bord : chiffres en direct (se rafraîchit tout seul au plus une fois par minute)
  const DASH = { t: 0, busy: false, res: null };
  async function loadDash() {
    if (DASH.busy) return; DASH.busy = true; DASH.t = Date.now();
    const out = [], add = (ok, t, v) => out.push({ ok, t, v });
    const c = Cloud.enabled();
    add(!!c, "🔌 Supabase", c ? (Cloud.session() ? "connecté · " + Cloud.pseudo() : "pas connecté (Plus › Mon compte)") : "non configuré");
    if (c && Cloud.session()) {
      const q = async (label, fn) => { try { add(true, label, await fn()); } catch (e) { add(false, label, String(e.message || e).slice(0, 70)); } };
      const cnt = (r, max) => (r ? r.length : 0) + (r && r.length >= max ? "+" : "");
      await q("👥 Joueurs inscrits", async () => cnt(await Cloud.rest("GET", "profiles?select=user_id&limit=1000"), 1000));
      await q("🎲 Parties en ligne", async () => cnt(await Cloud.rest("GET", "parties?select=id&limit=1000"), 1000));
      await q("🖼️ Joueurs avec un cadre", async () => { const r = await Cloud.rest("GET", "profiles?select=stats&limit=1000"); return (r || []).filter(x => x.stats && x.stats.cadre).length + " sur " + (r || []).length; });
      await q("🚫 Bannis", async () => cnt(await Cloud.rest("GET", "bans?select=user_id&limit=500"), 500));
      await q("🛡️ Compte administrateur", async () => { const r = await Cloud.rest("GET", "admins?select=user_id"); if (!(r && r.length)) throw new Error("pas admin → 🔧 Dépannage"); return "oui"; });
    }
    let pend = 0, dirty = 0; try { pend = (Core._pq() || []).length; dirty = Object.keys(Core.dirty || {}).length; } catch (e) { }
    add(pend + dirty === 0, "⏳ En attente d'envoi", pend + dirty === 0 ? "rien : tout est synchronisé" : pend + " partie(s) et " + dirty + " réglage(s) pas encore envoyés");
    DASH.res = out; DASH.busy = false; if (/^#\/admin\/?$/.test(location.hash)) { try { draw(); } catch (e) { } }
  }
  function dashCard() {
    if (!DASH.res && !DASH.busy) loadDash(); else if (DASH.res && Date.now() - DASH.t > 60000 && !DASH.busy) loadDash();
    const bad = DASH.res ? DASH.res.filter(r => !r.ok).length : 0;
    return `<section class="card"><h2>📊 État du site ${DASH.res ? (bad ? "· <span style=\"color:#f87171\">" + bad + " problème(s)</span>" : "· <span style=\"color:#4ade80\">tout va bien</span>") : ""}</h2>
      ${DASH.res ? DASH.res.map(r => `<div class="row"><span>${r.ok ? "✅" : "❌"} <b>${r.t}</b></span><b>${E(String(r.v))}</b></div>`).join("") : "<p>⏳ Chargement…</p>"}
      <p class="hint">Version <b>${E(Core.VERSION || "")}</b> · ${Cloud.active() ? "en ligne" : "hors ligne"}.</p>
      <button class="btn" data-a="admdashrefresh">🔄 Actualiser</button> <a class="btn" href="#/admin/depannage">🔧 Dépannage comptes</a></section>`;
  }

  // dépannage : SQL prêt à copier (mot de passe oublié, e-mail faux, passer admin…)
  function depannagePage() {
    const s = Cloud.session(), uid = s && s.uid || "", okUid = UUID.test(uid);
    const blk = (k, label, sql) => { DEP.sql[k] = sql; return `<div class="row" style="display:block"><b>${label}</b><pre style="white-space:pre-wrap;word-break:break-all;font-size:12px;opacity:.9;background:rgba(255,255,255,.06);padding:8px;border-radius:10px;margin:6px 0">${E(sql)}</pre><button class="btn main" data-a="admdepcopy" data-v="${k}">📋 Copier</button></div>`; };
    return `${back("#/admin", "Mode admin")}<section class="card"><h1>🔧 Dépannage des comptes</h1>
      <p class="hint">Les comptes sont gérés par Supabase : certaines réparations se font dans son <b>SQL Editor</b>. Ici, le SQL est déjà écrit pour toi : copie, colle, <b>Run</b>.</p>
      <a class="btn" href="${E(sqlEditor())}" target="_blank" rel="noopener">🔗 Ouvrir le SQL Editor de Supabase</a></section>
      <section class="card"><h2>🛡️ Me rendre administrateur</h2>${okUid ? `<p class="hint">Ton compte : <b>${E(Cloud.pseudo())}</b></p>${blk("admin", "Passer mon compte admin", sqlAdmin(uid))}` : "<p>Connecte-toi d'abord (Plus › Mon compte).</p>"}</section>
      <section class="card"><h2>🔑 Réinitialiser un mot de passe</h2><p class="hint">Cherche le joueur, choisis le nouveau mot de passe (6 caractères minimum), copie le SQL. Il remet aussi l'e-mail interne au bon format.</p>
      <input id="admDepPseudo" placeholder="Pseudo du joueur" autocapitalize="off" spellcheck="false" value="${E(DEP.q)}">
      <input id="admDepPw" placeholder="Nouveau mot de passe" autocapitalize="off" spellcheck="false">
      <button class="btn" data-a="admdepfind">🔎 Trouver</button>
      ${DEP.msg ? `<p class="hint">${E(DEP.msg)}</p>` : ""}
      ${(DEP.found || []).map((u, i) => `<div class="row"><span>👤 <b>${E(u.pseudo)}</b><small style="display:block;opacity:.7">${E(u.user_id)}</small></span><button class="btn main" data-a="admdepgen" data-v="${i}">📋 Copier le SQL</button></div>`).join("")}</section>
      <section class="card"><h2>📋 Voir tous les comptes</h2><p class="hint">Pour retrouver l'identifiant et l'e-mail réel d'un compte.</p>${blk("list", "Liste des comptes", "select id, email, created_at from auth.users order by created_at;")}</section>
      <section class="card"><h2>🧭 Après avoir lancé un SQL</h2><p class="hint">Dans l'appli : déconnecte-toi, reconnecte-toi, puis ouvre Mode admin › Connexion › Retester.</p></section>`;
  }
  Object.assign(ACTIONS, {
    admdashrefresh: () => { DASH.res = null; DASH.t = 0; draw(); },
    admdepcopy: k => { if (DEP.sql[k]) copyText(DEP.sql[k]); },
    admdepfind: async () => {
      const q = ((document.getElementById("admDepPseudo") || {}).value || "").trim(); DEP.q = q; DEP.pw = ((document.getElementById("admDepPw") || {}).value || ""); DEP.found = null;
      if (q.length < 2) { DEP.msg = "Écris au moins 2 lettres du pseudo."; return draw(); }
      DEP.msg = "Recherche…"; draw();
      try { const r = await Cloud.rest("GET", "profiles?select=user_id,pseudo&pseudo=ilike." + encodeURIComponent("*" + q.replace(/[*%,()]/g, "") + "*") + "&limit=8"); DEP.found = r || []; DEP.msg = DEP.found.length ? "" : "Aucun joueur trouvé avec ce nom."; }
      catch (e) { DEP.msg = "Erreur : " + String(e.message || e).slice(0, 100); }
      draw();
    },
    admdepgen: i => {
      const u = (DEP.found || [])[Number(i)], pwEl = document.getElementById("admDepPw"), pw = ((pwEl && pwEl.value) || DEP.pw || "");
      if (!u || !UUID.test(u.user_id)) return;
      if (pw.length < 6) return alert("Choisis un mot de passe d'au moins 6 caractères dans le champ « Nouveau mot de passe ».");
      copyText(sqlPw(u.user_id, u.pseudo, pw)); try { jr("🔑 SQL de réinitialisation généré pour " + u.pseudo); } catch (e) { }
    },
    admsyncnow: async () => {
      try { if (Core.push) await Core.push(); } catch (e) { }
      try { if (window.Cloud && Cloud.active()) { await Cloud.pushProfile(true); await Cloud.loadBoard(); await Cloud.loadShared(); } } catch (e) { }
      try { FX.toast("🔄 Synchronisation lancée"); } catch (e) { } DASH.res = null; CX.res = null; draw();
    }
  });


  // ====================== v2.24.0 : annonce à tous + liste des comptes ======================
  const ANN = { list: null, msg: "", busy: false }, CPT = { list: null, q: "", msg: "", busy: false };
  async function loadAnn() { if (ANN.busy) return; ANN.busy = true; try { ANN.list = (await Cloud.rest("GET", "annonces?select=id,texte,created_at,expires_at&order=created_at.desc&limit=20")) || []; ANN.msg = ""; } catch (e) { ANN.list = []; ANN.msg = /42P01|does not exist|annonces/i.test(String(e.message)) ? "La table « annonces » n'existe pas : relance supabase.sql (v2.24) dans Supabase › SQL Editor." : "Erreur : " + String(e.message || e).slice(0, 120); } ANN.busy = false; if (/^#\/admin\/annonce/.test(location.hash)) draw(); }
  function annoncePage() {
    const b = back("#/admin", "Mode admin");
    if (!cloudOn()) return `${b}<section class="card"><h1>📣 Annonce</h1><p>Connecte-toi à ton compte administrateur (Plus › Mon compte) pour publier une annonce.</p></section>`;
    if (ANN.list === null && !ANN.busy) loadAnn();
    const now = Date.now();
    return `${b}<section class="card"><h1>📣 Annonce à tous les joueurs</h1><p class="hint">Un bandeau s'affiche en haut de l'appli chez tout le monde (même sans compte). Chaque joueur peut le fermer ; il ne revient que pour une nouvelle annonce.</p>
      <textarea id="admAnn" class="admta" rows="3" maxlength="400" placeholder="Ex. Tournoi samedi à 20 h ! 🎉"></textarea>
      <label class="admlab">Durée<select id="admAnnDur"><option value="1">1 heure</option><option value="24" selected>24 heures</option><option value="168">7 jours</option><option value="0">Jusqu'à suppression</option></select></label>
      <button class="btn main" data-a="admannpub">📣 Publier</button>${ANN.msg ? `<p class="hint">${E(ANN.msg)}</p>` : ""}</section>
      <section class="card"><h2>Annonces</h2>${ANN.list === null ? "<p>⏳ Chargement…</p>" : ANN.list.length ? ANN.list.map(a => { const ex = a.expires_at ? new Date(a.expires_at).getTime() : 0, live = !a.expires_at || ex > now; return `<div class="row" style="display:block"><b>${live ? "🟢 En ligne" : "⚪ Expirée"}</b> · <small>${a.created_at ? dFr(a.created_at) : ""}${a.expires_at ? " → " + dFr(a.expires_at) : " · sans fin"}</small><p style="margin:6px 0">${E(a.texte)}</p><button class="btn danger" data-a="admanndel" data-v="${E(String(a.id))}">🗑️ Supprimer</button></div>`; }).join("") : "<p class='empty'><small>Aucune annonce.</small></p>"}<button class="btn" data-a="admannrefresh">🔄 Actualiser</button></section>`;
  }
  async function loadCpt() { if (CPT.busy) return; CPT.busy = true; try { CPT.list = (await Cloud.rest("GET", "profiles?select=user_id,pseudo,stats,updated_at&order=updated_at.desc&limit=300")) || []; CPT.msg = ""; } catch (e) { CPT.list = []; CPT.msg = "Erreur : " + String(e.message || e).slice(0, 120); } CPT.busy = false; if (/^#\/admin\/comptes/.test(location.hash)) draw(); }
  function comptesPage() {
    const b = back("#/admin", "Mode admin");
    if (!cloudOn()) return `${b}<section class="card"><h1>👥 Comptes</h1><p>Connecte-toi (Plus › Mon compte) pour voir les comptes en ligne.</p></section>`;
    if (CPT.list === null && !CPT.busy) loadCpt();
    const q = K(CPT.q || ""), L = (CPT.list || []).filter(u => !q || K(u.pseudo || "").includes(q));
    const g = u => ((u.stats && u.stats.cartes && u.stats.cartes.pg) || 0) + ((u.stats && u.stats.autres && u.stats.autres.pg) || 0);
    return `${b}<section class="card"><h1>👥 Comptes <small>(${CPT.list ? CPT.list.length : "…"})</small></h1>
      <input id="admCptQ" placeholder="Chercher un pseudo" value="${E(CPT.q || "")}" autocapitalize="off" spellcheck="false"><button class="btn" data-a="admcptsearch">🔎 Chercher</button> <button class="btn" data-a="admcptrefresh">🔄 Actualiser</button>${CPT.msg ? `<p class="hint">${E(CPT.msg)}</p>` : ""}</section>
      <section class="card">${CPT.list === null ? "<p>⏳ Chargement…</p>" : L.length ? L.map(u => { const s = u.stats || {}; return `<div class="row admcp"><span><b>${E(u.pseudo || "?")}</b><small>⭐ ${g(u)} · ${s.lvl ? "Niv. " + s.lvl + " · " : ""}${s.cadre ? "🖼️ " + E(String(s.cadre)) + " · " : ""}${s.titre ? "🎖️ " + E(String(s.titre).replace(/^[a-z]:/, "")) + " · " : ""}${u.updated_at ? dFr(u.updated_at) : ""}</small></span><span class="admcpb">${u.user_id === myUid() ? "" : `<button class="btn" data-a="admcptren" data-v="${E(u.user_id)}" title="Renommer">✏️</button><button class="btn" data-a="admcptrst" data-v="${E(u.user_id)}" title="Remettre à zéro">♻️</button><button class="btn danger" data-a="admcptdel" data-v="${E(u.user_id)}" title="Supprimer">🗑️</button><a class="btn" href="#/admin/bans">🚫</a>`}</span></div>`; }).join("") : "<p class='empty'><small>Aucun compte.</small></p>"}</section>
      <section class="card"><p class="hint">✏️ renomme (le joueur se connecte ensuite avec son NOUVEAU pseudo) · ♻️ efface ses parties, réglages et statistiques (le compte reste) · 🗑️ supprime le compte et tout ce qui le concerne · 🚫 mène à la page Bannis. Un compte administrateur est protégé. Mot de passe oublié : Mode admin › 🔧 Dépannage des comptes.</p></section>`;
  }
  Object.assign(ACTIONS, {
    admannrefresh: () => { ANN.list = null; draw(); },
    admannpub: async () => {
      const t = ((document.getElementById("admAnn") || {}).value || "").trim(), h = Number((document.getElementById("admAnnDur") || {}).value || 24);
      if (!t) return alert("Écris ton message."); if (/[<>]/.test(t)) return alert("Les signes < et > ne sont pas autorisés.");
      try { await Cloud.rest("POST", "annonces", { texte: t.slice(0, 400), expires_at: h > 0 ? new Date(Date.now() + h * 3600000).toISOString() : null }, { Prefer: "return=minimal" }); jr("📣 Annonce publiée"); ANN.list = null; ANN.msg = "✅ Publiée : les joueurs la verront dans les minutes qui suivent."; try { Cloud.loadAnnonce(); } catch (e) { } }
      catch (e) { ANN.msg = /42P01|does not exist/i.test(String(e.message)) ? "La table « annonces » n'existe pas : relance supabase.sql (v2.24)." : "Erreur : " + String(e.message || e).slice(0, 120); }
      draw();
    },
    admanndel: async id => { if (!confirm("Supprimer cette annonce ?")) return; try { await Cloud.rest("DELETE", "annonces?id=eq." + encodeURIComponent(id)); jr("📣 Annonce supprimée"); ANN.list = null; ANN.msg = ""; try { Cloud.ann = null; Cloud.annBar(); Cloud.loadAnnonce(); } catch (e) { } } catch (e) { ANN.msg = "Erreur : " + String(e.message || e).slice(0, 120); } draw(); },
    admcptrefresh: () => { CPT.list = null; draw(); },
    admcptsearch: () => { CPT.q = ((document.getElementById("admCptQ") || {}).value || "").trim(); draw(); }
  });

  // ----- liste noire de pseudos : un mot interdit (contenu dans le pseudo) = inscription / changement refusé (SQL : pseudo_noirs, pseudo_ok) -----
  const NOI = { list: null, busy: false, msg: "" };
  const errTxt = e => { const m = String((e && e.message) || e); try { const j = JSON.parse(m); return String(j.message || j.hint || m).slice(0, 160); } catch (x) { return m.slice(0, 160); } };
  async function loadNoirs() { if (NOI.busy) return; NOI.busy = true; try { NOI.list = (await Cloud.rest("GET", "pseudo_noirs?select=mot,added_at&order=mot.asc&limit=500")) || []; NOI.msg = ""; } catch (e) { NOI.list = []; NOI.msg = /42P01|does not exist|pseudo_noirs/i.test(String(e.message)) ? "La table « pseudo_noirs » n'existe pas : relance supabase.sql (lot 2)." : "Erreur : " + errTxt(e); } NOI.busy = false; if (/^#\/admin\/noirs/.test(location.hash)) draw(); }
  function noirsPage() {
    const b = back("#/admin", "Mode admin");
    if (!cloudOn()) return `${b}<section class="card"><h1>⛔ Pseudos interdits</h1><p>Connecte-toi à ton compte administrateur (Plus › Mon compte).</p></section>`;
    if (NOI.list === null && !NOI.busy) loadNoirs();
    return `${b}<section class="card"><h1>⛔ Pseudos interdits <small>(${NOI.list ? NOI.list.length : "…"})</small></h1>
      <p class="hint">Un pseudo qui <b>contient</b> un de ces mots (majuscules ignorées) est refusé à l'inscription, et la base le refuse aussi si quelqu'un contourne l'appli. Les comptes déjà créés ne sont pas touchés : pour eux, utilise ✏️ Renommer dans Comptes.</p>
      <input id="admNoir" placeholder="Mot interdit (2 à 30 caractères)" maxlength="30" autocapitalize="off" spellcheck="false"><button class="btn main" data-a="admnoiradd">➕ Interdire</button>${NOI.msg ? `<p class="hint">${E(NOI.msg)}</p>` : ""}</section>
      <section class="card">${NOI.list === null ? "<p>⏳ Chargement…</p>" : NOI.list.length ? NOI.list.map(n => `<div class="row"><span>⛔ <b>${E(n.mot)}</b></span><button class="btn" data-a="admnoirdel" data-v="${E(n.mot)}">Retirer</button></div>`).join("") : "<p class='empty'><small>Aucun mot interdit.</small></p>"}</section>`;
  }
  Object.assign(ACTIONS, {
    admnoiradd: async () => {
      if (!on()) return; const m = num("admNoir").trim().toLowerCase();
      if (m.length < 2 || m.length > 30 || /[<>"]/.test(m)) { NOI.msg = "Mot invalide (2 à 30 caractères, sans < > \")."; return draw(); }
      try { await Cloud.rest("POST", "pseudo_noirs?on_conflict=mot", { mot: m }, { Prefer: "resolution=merge-duplicates,return=minimal" }); jr("⛔ Pseudo interdit ajouté : " + m); NOI.msg = ""; }
      catch (e) { NOI.msg = /42P01|does not exist/i.test(String(e.message)) ? "Relance supabase.sql (lot 2) : la table n'existe pas." : "Échec : " + errTxt(e); }
      NOI.list = null; draw();
    },
    admnoirdel: async m => {
      if (!on() || !confirm("Retirer « " + m + " » de la liste ?")) return;
      try { await Cloud.rest("DELETE", "pseudo_noirs?mot=eq." + encodeURIComponent(m)); jr("⛔ Pseudo interdit retiré : " + m); NOI.msg = ""; } catch (e) { NOI.msg = "Échec : " + errTxt(e); }
      NOI.list = null; draw();
    },
    // gestion des comptes : fonctions SQL réservées à l'admin (refusent soi-même et les autres admins)
    admcptren: async uid => {
      if (!on()) return; const u = (CPT.list || []).find(x => x.user_id === uid); if (!u || uid === myUid()) return;
      const np = (prompt("Nouveau pseudo pour « " + u.pseudo + " » (2 à 20 caractères).\nIl se connectera ensuite avec ce nouveau pseudo (même mot de passe).", u.pseudo) || "").trim();
      if (!np || np === u.pseudo) return;
      try { await Cloud.rest("POST", "rpc/admin_rename_account", { p_uid: uid, p_pseudo: np.slice(0, 20), p_email: Cloud.email(np) }); }
      catch (e) { return alert("Échec : " + (/42883|does not exist/i.test(String(e.message)) ? "relance supabase.sql (lot 2)." : errTxt(e))); }
      jr("✏️ Compte renommé : " + u.pseudo + " → " + np); FX.toast("✏️ Renommé en " + np); CPT.list = null; try { await Cloud.loadBoard(); } catch (e) { } draw();
    },
    admcptrst: async uid => {
      if (!on()) return; const u = (CPT.list || []).find(x => x.user_id === uid); if (!u || uid === myUid()) return;
      if (!confirm("Remettre « " + u.pseudo + " » à zéro ?\nSes parties en ligne, ses réglages et ses statistiques sont effacés (le compte reste). Impossible à annuler.")) return;
      try { await Cloud.rest("POST", "rpc/admin_reset_account", { p_uid: uid }); }
      catch (e) { return alert("Échec : " + (/42883|does not exist/i.test(String(e.message)) ? "relance supabase.sql (lot 2)." : errTxt(e))); }
      jr("♻️ Compte remis à zéro : " + u.pseudo); FX.toast("♻️ " + u.pseudo + " remis à zéro"); CPT.list = null; try { await Cloud.loadBoard(); } catch (e) { } draw();
    },
    admcptdel: async uid => {
      if (!on()) return; const u = (CPT.list || []).find(x => x.user_id === uid); if (!u || uid === myUid()) return;
      if (!confirm("SUPPRIMER le compte « " + u.pseudo + " » ?\nCompte, profil, parties et réglages en ligne disparaissent définitivement.")) return;
      if ((prompt("Pour confirmer, écris le pseudo exact : " + u.pseudo) || "").trim() !== u.pseudo) return alert("Pseudo différent : suppression annulée.");
      try { await Cloud.rest("POST", "rpc/admin_delete_account", { p_uid: uid }); }
      catch (e) { return alert("Échec : " + (/42883|does not exist/i.test(String(e.message)) ? "relance supabase.sql (lot 2)." : errTxt(e))); }
      jr("🗑️ Compte supprimé : " + u.pseudo); FX.toast("🗑️ " + u.pseudo + " supprimé"); CPT.list = null; try { await Cloud.loadBoard(); } catch (e) { } draw();
    }
  });

  PAGES.admin = function () {
    if (!authorized()) return lockPage();
    const [s, id] = sub();
    return s === "bonus" ? bonusPage() : s === "parties" ? partiesPage() : s === "partie" ? gamePage(id) : s === "joueurs" ? playersPage() : s === "joueur" ? playerPage(id) : s === "donnees" ? dataPage() : s === "bans" ? bansPage() : s === "noirs" ? noirsPage() : s === "visiteurs" ? visitorsPage() : s === "connexion" ? connexionPage() : s === "depannage" ? depannagePage() : s === "annonce" ? annoncePage() : s === "comptes" ? comptesPage() : s === "danger" ? dangerPage() : s === "export" ? exportPage() : s === "securite" ? securityPage() : homePage();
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
    Core.set(k, val); jr("Valeur « " + k + " » modifiée"); FX.toast("✅ « " + k + " » modifié (↩️ annulable)"); draw();
  };

  // ---------- actions ----------
  Object.assign(ACTIONS, {
    admcode: async () => {
      const el = document.getElementById("admCode"), msg = document.getElementById("admMsg"), c = CFG(); if (!el || !c.hash) return;
      const t = tries(); if (t.until > Date.now()) return;
      if (msg) msg.innerHTML = "<small>⏳ Vérification…</small>"; await new Promise(r => setTimeout(r, 40));
      const ok = smHash(el.value, c.salt, c.iter) === c.hash;
      if (!ok) { const n = (t.n || 0) + 1; try { localStorage.setItem(TRY, JSON.stringify({ n, until: n >= 5 ? Date.now() + Math.min(3600, 60 * Math.pow(2, n - 5)) * 1000 : 0 })); } catch (e) { } jr("❌ Code incorrect (essai " + n + ")"); ST.msg = "❌ Code incorrect."; return draw(); }
      try { localStorage.removeItem(TRY); } catch (e) { }
      wr({ auth: true, on: true, h: c.hash.slice(0, 12), o: {}, seen: Date.now() }); jr("🔓 Connexion réussie"); ST.msg = ""; pill(); FX.toast("🛠 Mode admin activé"); draw();
    },
    admtoggle: () => { const s = rd(); s.on = !s.on; wr(s); jr(s.on ? "Mode admin activé" : "Mode admin désactivé"); pill(); FX.toast(s.on ? "🛠 Mode admin activé" : "Mode admin désactivé"); draw(); },
    admopt: k => { const s = rd(); s.o = s.o || {}; s.o[k] = opt(k) ? 0 : 1; wr(s); jr("Bonus « " + k + " » " + (s.o[k] ? "activé" : "désactivé")); draw(); },
    admlock: () => { if (!confirm("Verrouiller le mode admin sur cet appareil ? Il faudra retaper le code.")) return; jr("🔒 Verrouillé"); wr({}); pill(); location.hash = "#/"; draw(); },
    admfilt: () => { const el = document.getElementById("admFilt"); ST.f = el ? el.value : ""; draw(); },
    admsave: async id => {
      const el = document.getElementById("admGame"); if (!el || !on()) return; let p;
      try { p = JSON.parse(el.value); } catch (e) { return alert("JSON invalide : " + e.message); }
      const err = checkGame(p, id); if (err) return alert(err);
      const old = Core._lp().find(x => x.id === id); if (!old) return alert("Cette partie n'est pas dans tes données.");
      if (!logPush({ kind: "game", id, label: old.jeu, before: old })) return alert("Pas assez de place pour garder l'ancienne version : rien n'a été modifié.");
      await Core.save(p); jr("Partie modifiée : " + old.jeu); ST.draft = null; FX.toast("✅ Partie modifiée (↩️ annulable)"); location.hash = "#/admin/parties"; draw();
    },
    admaddm: () => { const d = ST.draft; if (!d) return; grab(); d.p.manches.push(d.p.joueurs.map(() => 0)); draw(); },
    admdelm: r => { const d = ST.draft; if (!d) return; grab(); d.p.manches.splice(+r, 1); draw(); },
    admtogfini: () => { const d = ST.draft; if (!d) return; grab(); d.p.fini = !d.p.fini; draw(); },
    admreset: () => { ST.draft = null; draw(); },
    admsavev: async () => {
      const d = ST.draft; if (!d || !on()) return; grab(); const p = d.p, err = checkGame(p, d.id); if (err) return alert(err);
      const old = Core._lp().find(x => x.id === d.id); if (!old) return alert("Cette partie n'est pas dans tes données.");
      if (!logPush({ kind: "game", id: d.id, label: old.jeu, before: old })) return alert("Pas assez de place pour garder l'ancienne version : rien n'a été modifié.");
      await Core.save(p); jr("Partie modifiée : " + old.jeu); ST.draft = null; FX.toast("✅ Partie modifiée (↩️ annulable)"); location.hash = "#/admin/parties"; draw();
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
      if (e.kind === "games" && Array.isArray(e.before)) { for (const g of e.before) await Core.save(g); } else if (e.kind === "game" && e.before) await Core.save(e.before); else if (e.kind === "key") Core.set(e.key, e.had ? e.before : null);
      jr("↩️ Annulé : " + (e.label || e.key || "")); FX.toast("↩️ Annulé : " + (e.label || e.key || "")); draw();
    }
  });

  // ---------- nouvelles actions (v2.16.0) ----------
  const num = id => { const el = document.getElementById(id); return el ? el.value : ""; };
  Object.assign(ACTIONS, {
    admsearch: () => { ST.q = num("admQ"); draw(); },
    admpsearch: () => { ST.pq = num("admPq"); draw(); },
    admsetv: () => {
      if (!on()) return; const s = rd(); s.v = {};
      const l = parseInt(num("admLvl"), 10), mx = window.AV_MAXL || 150; if (l >= 1) s.v.lvl = Math.min(mx, l);
      const g = parseInt(num("admGl"), 10); if (Number.isInteger(g) && Core.LEVELS[g]) s.v.gl = g;
      const fl = num("admFrl"); if (fl) s.v.frl = fl;
      const fn = num("admFrn"); if (fn) s.v.frn = fn;
      if (!Object.keys(s.v).length) delete s.v; wr(s); jr("Choix d'affichage : " + (s.v ? Object.entries(s.v).map(([k, v]) => k + "=" + v).join(", ") : "tout en automatique")); FX.toast("✅ Choix appliqués"); draw();
    },
    admresetv: () => { const s = rd(); delete s.v; wr(s); jr("Choix d'affichage remis en automatique"); FX.toast("↺ Tout en automatique"); draw(); },
    admdelg: async id => {
      if (!on()) return; const old = Core._lp().find(x => x.id === id); if (!old) return alert("Cette partie n'est pas dans tes données.");
      if (!confirm("Supprimer cette partie (« " + old.jeu + " ») ? Tu pourras annuler juste après avec ↩️.")) return;
      if (!logPush({ kind: "games", label: "suppression « " + old.jeu + " »", before: [old] })) return alert("Pas assez de place pour garder l'ancienne version : rien n'a été supprimé.");
      await Core.remove(id); ST.draft = null; jr("Partie supprimée : " + old.jeu); FX.toast("🗑️ Partie supprimée (↩️ annulable)"); location.hash = "#/admin/parties"; draw();
    },
    admren: async nom => {
      if (!on()) return; const nn = num("admRen").trim(); if (!nn) return alert("Donne un nouveau nom."); if (K(nn) === K(nom) && nn === nom) return;
      const g = Core._lp().filter(p => hasP(p, nom)), todo = g.filter(p => !(p.joueurs || []).some(j => K(j) === K(nn) && K(nn) !== K(nom))), skipped = g.length - todo.length;
      if (!todo.length) return alert("Rien à changer" + (skipped ? " : dans toutes ces parties, « " + nn + " » joue déjà." : "."));
      if (!confirm("Renommer « " + nom + " » en « " + nn + " » dans " + todo.length + " partie(s)" + (skipped ? " (" + skipped + " ignorée(s))" : "") + " ?")) return;
      if (!logPush({ kind: "games", label: nom + " → " + nn, before: todo })) return alert("Pas assez de place pour garder les anciennes versions : rien n'a été modifié.");
      for (const p of todo) { const c = jclone(p); c.joueurs = c.joueurs.map(j => K(j) === K(nom) ? nn : j); await Core.save(c); }
      jr("Joueur renommé : " + nom + " → " + nn + " (" + todo.length + " parties)"); FX.toast("✅ " + todo.length + " partie(s) modifiée(s) (↩️ annulable)"); location.hash = "#/admin/joueur/" + encodeURIComponent(nn); draw();
    },
    admdelp: async nom => {
      if (!on()) return; const g = Core._lp().filter(p => hasP(p, nom)); if (!g.length) return;
      if (!confirm("Supprimer les " + g.length + " partie(s) de « " + nom + " » ? Annulable juste après avec ↩️.")) return;
      if (!logPush({ kind: "games", label: "parties de " + nom, before: g })) return alert("Pas assez de place pour garder les anciennes versions : rien n'a été supprimé.");
      for (const p of g) await Core.remove(p.id);
      jr("Parties supprimées de " + nom + " (" + g.length + ")"); FX.toast("🗑️ " + g.length + " partie(s) supprimée(s) (↩️ annulable)"); location.hash = "#/admin/joueurs"; draw();
    },
    admexp: kind => {
      if (!authorized()) return; const d = new Date(), tag = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
      if (kind === "json") { dl("scoremaster-parties-" + tag + ".json", JSON.stringify(Core._lp(), null, 2), "application/json"); jr("Export JSON des parties"); }
      else if (kind === "data") { const o = {}; const all = Core._load(); Object.keys(all).forEach(k => { o[k] = all[k].v; }); dl("scoremaster-reglages-" + tag + ".json", JSON.stringify(o, null, 2), "application/json"); jr("Export des réglages"); }
      else {
        const q = v => '"' + String(v ?? "").replace(/"/g, '""') + '"', rows = [["date", "jeu", "joueur", "total", "terminee"].map(q).join(";")];
        Core._lp().slice().sort((a, b) => new Date(a.date) - new Date(b.date)).forEach(p => { let t = []; try { t = Core.totals(p); } catch (e) { } (p.joueurs || []).forEach((j, i) => rows.push([q(String(p.date).slice(0, 19).replace("T", " ")), q(p.jeu), q(j), q(t[i] ?? ""), q(p.fini ? "oui" : "non")].join(";"))); });
        dl("scoremaster-parties-" + tag + ".csv", "\ufeff" + rows.join("\r\n"), "text/csv;charset=utf-8"); jr("Export CSV des parties");
      }
      FX.toast("📤 Fichier téléchargé");
    },
    admsetal: () => { const m = Math.max(0, parseInt(num("admAl"), 10) || 0); try { if (m) localStorage.setItem(AL, String(m)); else localStorage.removeItem(AL); } catch (e) { } const s = rd(); if (s.auth) { s.seen = Date.now(); wr(s); } jr("Verrouillage auto : " + (m ? m + " min" : "jamais")); FX.toast(m ? "⏱️ Verrouillage après " + m + " min" : "Verrouillage auto désactivé"); draw(); },
    admclearjr: () => { if (!confirm("Vider le journal des actions ?")) return; try { localStorage.removeItem(JR); } catch (e) { } jr("Journal vidé"); draw(); }
  });

  const reloadBans = async () => { try { await Cloud.loadBoard(); } catch (e) { } draw(); };
  Object.assign(ACTIONS, {
    admbansearch: () => { ST.bq = num("admBq"); draw(); },
    admbanrecheck: () => { ST.isAdmin = undefined; ST.adLoading = false; draw(); },
    admban: async uid => {
      if (!on() || !ST.isAdmin) return; const pl = (Cloud.board || []).find(p => p.user_id === uid); if (!pl || uid === myUid()) return;
      const reason = num("admReason").trim().slice(0, 120), hrs = Math.max(0, Number(num("admBanDur")) || 0), until = hrs ? new Date(Date.now() + hrs * 3600000).toISOString() : null;
      const dtxt = hrs ? (hrs < 24 ? hrs + " h" : Math.round(hrs / 24) + " j") : "définitif";
      if (!confirm("Bannir « " + pl.pseudo + " » (" + dtxt + ") ?" + (reason ? "\nMotif : " + reason : ""))) return;
      const row = { user_id: uid, pseudo: pl.pseudo, reason: reason || null, until };
      try { await Cloud.rest("POST", "bans?on_conflict=user_id", row, { Prefer: "resolution=merge-duplicates,return=minimal" }); }
      catch (e) { if (hrs && /until/i.test(String(e.message || e))) return alert("Ban temporaire impossible : relance supabase.sql dans Supabase (colonne « until » absente)."); return alert("Échec du bannissement : " + String(e.message || e).slice(0, 200)); }
      jr("🚫 Banni (" + dtxt + ") : " + pl.pseudo + (reason ? " (" + reason + ")" : "")); FX.toast("🚫 " + pl.pseudo + " est banni"); await reloadBans();
    },
    admunban: async uid => {
      if (!on() || !ST.isAdmin) return; const b = (Cloud.bans || []).find(x => x.user_id === uid); if (!b) return;
      if (!confirm("Débannir « " + b.pseudo + " » ?")) return;
      try { await Cloud.rest("DELETE", "bans?user_id=eq." + encodeURIComponent(uid)); }
      catch (e) { return alert("Échec : " + String(e.message || e).slice(0, 200)); }
      jr("✅ Débanni : " + b.pseudo); FX.toast("✅ " + b.pseudo + " est débanni"); await reloadBans();
    }
  });



  // actions « visiteurs » (Supabase) : compte administrateur obligatoire (la base refuse sinon), chacune inscrite au journal
  const svById = id => (SV.list || []).find(v => v.vid === id);
  const svdo = async (label, fn) => { try { await fn(); jr(label); } catch (e) { alert("Échec : " + String(e.message || e).slice(0, 220)); } await loadSV(); };
  Object.assign(ACTIONS, {
    admsvrefresh: () => { SV.err = ""; loadSV(); },
    admsvsearch: () => { SV.q = num("admSq"); draw(); },
    admsvban: v => { if (!on() || !ST.isAdmin) return; const x = svById(v); if (!x || x.vid === Core.vid() || (x.user_id && x.user_id === myUid())) return; const reason = num("admSr").trim().slice(0, 120); if (!confirm("Bannir « " + (x.pseudo || x.dev || "ce visiteur") + " » ?" + (x.user_id ? "\n(son compte sera bloqué)" : "") + (reason ? "\nMotif : " + reason : ""))) return;
      svdo("🚫 Visiteur banni : " + (x.pseudo || x.dev || x.vid), async () => { await Cloud.rest("PATCH", "visiteurs?vid=eq." + encodeURIComponent(v), { banned: true, reason: reason || null }, { Prefer: "return=minimal" }); if (x.user_id && x.user_id !== myUid()) await Cloud.rest("POST", "bans?on_conflict=user_id", { user_id: x.user_id, pseudo: x.pseudo || null, reason: reason || null }, { Prefer: "resolution=merge-duplicates,return=minimal" }); }); },
    admsvunban: v => { if (!on() || !ST.isAdmin) return; const x = svById(v); if (!x) return; if (!confirm("Débannir « " + (x.pseudo || x.dev || "ce visiteur") + " » ?")) return;
      svdo("✅ Visiteur débanni : " + (x.pseudo || x.dev || x.vid), async () => { await Cloud.rest("PATCH", "visiteurs?vid=eq." + encodeURIComponent(v), { banned: false, reason: null }, { Prefer: "return=minimal" }); if (x.user_id) await Cloud.rest("DELETE", "bans?user_id=eq." + encodeURIComponent(x.user_id)); }); },
    admsvforget: v => { if (!on() || !ST.isAdmin) return; const x = svById(v); if (!x || x.vid === Core.vid()) return; if (!confirm("Effacer cette ligne de la liste ? (elle réapparaîtra à sa prochaine visite ; un ban éventuel est conservé sur le compte)")) return;
      svdo("🗑️ Visiteur oublié : " + (x.pseudo || x.dev || x.vid), () => Cloud.rest("DELETE", "visiteurs?vid=eq." + encodeURIComponent(v), undefined, { Prefer: "return=minimal" })); }
  });

  // actions « visiteurs » (NAS) : jeton du serveur obligatoire, chacune inscrite au journal
  const vById = id => (VS.list || []).find(v => v.vid === id);
  const vdo = async (label, fn) => { try { await fn(); } catch (e) { alert("Échec : " + String(e.message || e).slice(0, 200)); } await loadVisitors(); jr(label); };
  Object.assign(ACTIONS, {
    admvok: () => { VS.tok = num("admVtok").trim(); if (!VS.tok) return; jr("🌐 Liste des visiteurs consultée"); loadVisitors(); draw(); },
    admvlock: () => { VS.tok = ""; VS.list = null; draw(); },
    admvrefresh: () => { loadVisitors(); },
    admvsearch: () => { VS.q = num("admVq"); draw(); },
    admvban: v => { if (!on() || !VS.tok) return; const x = vById(v); if (!x) return; const reason = num("admVr").trim().slice(0, 120); if (!confirm("Bannir cet appareil (« " + (x.pseudo || x.dev || "visiteur") + " ») ?" + (reason ? "\nMotif : " + reason : ""))) return; vdo("🚫 Visiteur banni : " + (x.pseudo || x.dev), () => nasApi("api/admin/ban", "POST", { vid: v, reason })); },
    admvbanip: v => { if (!on() || !VS.tok) return; const x = vById(v); if (!x) return; const reason = num("admVr").trim().slice(0, 120); if (!confirm("Bannir cet appareil ET son adresse IP (" + x.ip + ") ?\nAttention : toutes les personnes derrière la même connexion seront bloquées." + (reason ? "\nMotif : " + reason : ""))) return; vdo("🚫 Visiteur + IP bannis : " + (x.pseudo || x.dev) + " " + x.ip, () => nasApi("api/admin/ban", "POST", { vid: v, withIp: true, reason })); },
    admvbanraw: () => { if (!on() || !VS.tok) return; const ip = num("admVip").trim(); if (!ip) return; const reason = num("admVr").trim().slice(0, 120); if (!confirm("Bannir l'adresse " + ip + " ?")) return; vdo("🚫 IP bannie : " + ip, () => nasApi("api/admin/ban", "POST", { ip, reason })); },
    admvunban: v => { if (!on() || !VS.tok) return; const x = vById(v); vdo("✅ Visiteur débanni : " + ((x && (x.pseudo || x.dev)) || v), () => nasApi("api/admin/unban", "POST", { key: v, vid: v })); },
    admvunbankey: k => { if (!on() || !VS.tok) return; vdo("✅ Ban levé : " + k, () => nasApi("api/admin/unban", "POST", { key: k })); },
    admvforget: v => { if (!on() || !VS.tok) return; if (!confirm("Oublier ce visiteur (effacé de la liste ; il réapparaîtra à sa prochaine visite) ?")) return; vdo("🗑️ Visiteur oublié", () => nasApi("api/admin/forget", "POST", { vid: v })); }
  });

  // visite enregistrée une fois par session : dans Supabase (fonction ping_visit, même sans compte) ou, sans Supabase, sur le serveur NAS. Si l'appareil est banni, un bandeau s'affiche.
  const showBan = reason => { try { const r0 = document.getElementById("root"); if (r0 && !document.getElementById("banBar")) { const b = document.createElement("div"); b.id = "banBar"; b.setAttribute("role", "alert"); b.textContent = "🚫 Cet appareil est suspendu : tes parties ne sont plus enregistrées en ligne." + (reason ? " Motif : " + String(reason).slice(0, 120) : ""); r0.parentNode.insertBefore(b, r0); } } catch (e) { } };
  const devName = () => { const ua = navigator.userAgent || ""; const os = /Android/i.test(ua) ? "Android" : /iPhone|iPad|iPod/i.test(ua) ? "iOS" : /Windows/i.test(ua) ? "Windows" : /Mac OS|Macintosh/i.test(ua) ? "Mac" : /Linux/i.test(ua) ? "Linux" : "?"; const br = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "?"; return os + " · " + br; };
  const pingVisit = async () => {
    try {
      if (!/^https?:/.test(location.protocol) || sessionStorage.getItem("sm_vping")) return; sessionStorage.setItem("sm_vping", "1");
      const c = typeof Cloud !== "undefined" && Cloud.cfg && Cloud.cfg();
      if (c) {
        let tok = c.key; try { if (Cloud.session()) tok = await Cloud.token(); } catch (e) { }
        const r = await fetch(c.url + "/rest/v1/rpc/ping_visit", { method: "POST", headers: { "Content-Type": "application/json", apikey: c.key, Authorization: "Bearer " + tok }, body: JSON.stringify({ p_vid: Core.vid(), p_dev: devName() }) });
        const d = r.ok ? await r.json() : null; if (d && d.banned) showBan(d.reason); return;
      }
      const nm = (() => { try { return Core.me().nom || ""; } catch (e) { return ""; } })();
      const r = await fetch("api/visit", { method: "POST", headers: { "Content-Type": "application/json", "X-Visitor": Core.vid() }, body: JSON.stringify({ vid: Core.vid(), pseudo: nm }) });
      const d = (r.ok || r.status === 403) ? await r.json() : null; if (d && (d.banned === true || (d.banned && typeof d.banned === "object"))) showBan(d.reason || (d.banned && d.banned.reason));
    } catch (e) { }
  };
  window.addEventListener("load", () => setTimeout(pingVisit, 1800));

  // actions sensibles : réservées au mode admin, avec journal
  const exportall0 = ACTIONS.exportall;
  Object.assign(ACTIONS, {
    exportall: function () { if (!on()) return alert("🔒 Réservé à l'administrateur."); jr("🗄️ Export de TOUS les comptes"); return exportall0 && exportall0.apply(this, arguments); },
    wipe: async () => {
      if (!on()) return alert("🔒 Réservé à l'administrateur.");
      if (!confirm("ATTENTION : supprimer TOUTES les parties ? C'est définitif (une sauvegarde sera téléchargée avant).")) return;
      if ((prompt("Tape SUPPRIMER (en majuscules) pour confirmer :") || "").trim() !== "SUPPRIMER") return FX.toast("Annulé : rien n'a été supprimé");
      let tok = ""; if (Core.server === true) { tok = prompt("Jeton administrateur du serveur (ADMIN_TOKEN) :") || ""; if (!tok) return FX.toast("Annulé : jeton manquant"); }
      try { const d = new Date(); dl("scoremaster-AVANT-suppression-" + d.toISOString().slice(0, 10) + ".json", JSON.stringify(Core._lp(), null, 2), "application/json"); } catch (e) { return alert("Impossible de créer la sauvegarde : rien n'a été supprimé."); }
      await Core.removeAll(tok); jr("🗑️ Suppression de TOUTES les parties"); alert("Toutes les parties ont été supprimées (sauvegarde téléchargée)."); location.hash = "#/admin"; draw();
    }
  });

  // ---------- verrouillage automatique après inactivité ----------
  const touch = (() => { let last = 0; return () => { const n = Date.now(); if (n - last < 15000) return; last = n; if (!authorized() || !alMin()) return; const s = rd(); s.seen = n; wr(s); }; })();
  ["pointerdown", "keydown", "touchstart", "scroll"].forEach(ev => document.addEventListener(ev, touch, { passive: true, capture: true }));
  function autoLock() {
    const m = alMin(); if (!m || !authorized()) return; const seen = rd().seen || 0;
    if (seen && Date.now() - seen > m * 60000) { jr("🔒 Verrouillage automatique (inactif " + m + " min)"); wr({}); pill(); if (/^#\/admin/.test(location.hash)) location.hash = "#/"; try { draw(); } catch (e) { } try { FX.toast("🔒 Mode admin verrouillé (inactivité)"); } catch (e) { } }
  }
  autoLock(); setInterval(autoLock, 30000); document.addEventListener("visibilitychange", () => { if (!document.hidden) autoLock(); });

  wrapPages(); pill();
  window.addEventListener("load", () => { wrapPages(); pill(); if (/^#\/admin/.test(location.hash)) { try { draw(); } catch (e) { } } });   // ouvrir #/admin directement : la page est redessinée une fois admin.js chargé
  window.addEventListener("storage", e => { if (e.key === KEY) { pill(); draw(); } });
})();
