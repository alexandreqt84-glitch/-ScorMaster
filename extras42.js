// ScoreMaster v2.79.0 : JOUER À PLUSIEURS avec un code ou un QR code (« salon »).
// L'hôte crée un salon depuis la page Partie ; les autres rejoignent par QR ou code (#/salon/<code>), choisissent leur place
// et saisissent LEUR score ; la manche est validée toute seule quand tout le monde a envoyé. Aucun compte nécessaire.
// Serveur : supabase-salon.sql (fonctions salon_*). Utilise le générateur de QR de extras20.js (window.SMQR).
(function () {
  "use strict";
  if (typeof PAGES === "undefined" || typeof ACTIONS === "undefined") return;
  const E = Core.esc, KH = "sm_salon_h", KG = "sm_salon_g";
  const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";           // 32 signes, sans 0/O/1/I
  const mkCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), x => ALPHA[x % 32]).join("");
  const mkKey = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), x => "abcdefghijklmnopqrstuvwxyz0123456789"[x % 36]).join("");
  const jget = k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
  const jset = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const link = c => location.origin + location.pathname + "#/salon/" + c;
  const buzz = () => { try { navigator.vibrate && navigator.vibrate([80, 40, 80]); } catch (e) {} };
  let wl = null;                                                   // garde l'écran allumé (sinon le téléphone se met en veille et la synchro s'arrête)
  const keepAwake = async () => { try { if (!wl && navigator.wakeLock && !document.hidden) { wl = await navigator.wakeLock.request("screen"); wl.addEventListener("release", () => { wl = null; }); } } catch (e) {} };
  const freeAwake = () => { try { wl && wl.release(); } catch (e) {} wl = null; };
  const typ = () => { try { return typeof typing === "function" && typing(); } catch (e) { return false; } };
  const toast = t => { try { FX.toast(t); } catch (e) {} };
  const sig = x => JSON.stringify(x == null ? null : x);
  const snap = (p, fini, quiz) => ({ jeu: p.jeu, emoji: p.emoji, joueurs: p.joueurs, manches: p.manches, target: p.target || 0, low: !!p.low, ...(fini ? { fini: true } : {}), ...(quiz ? { quiz } : {}) });
  const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const totals = d => d.joueurs.map((_, i) => d.manches.reduce((s, m) => s + (Number(m[i]) || 0), 0));
  const errText = e => /Could not find|42883|PGRST202|schema cache/i.test(String(e && e.message)) ? "Le salon n'est pas encore installé : colle supabase-salon.sql dans Supabase (SQL Editor > Run)."
    : /busy/.test(String(e && e.message)) ? "Trop de salons créés en ce moment, réessaie dans une minute." : "Connexion impossible pour le moment.";

  async function rpc(name, args) {
    const k = Cloud.cfg(); if (!k) throw new Error("nocloud");
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 8000);
    try {
      const r = await fetch(k.url + "/rest/v1/rpc/" + name, { method: "POST", headers: { "Content-Type": "application/json", apikey: k.key, Authorization: "Bearer " + k.key }, body: JSON.stringify(args), signal: ctl.signal });
      if (!r.ok) { let m = ""; try { m = (await r.json()).message || ""; } catch (e) {} const er = new Error(m || String(r.status)); er.status = r.status; throw er; }
      return await r.json();
    } finally { clearTimeout(to); }
  }

  // ---------- styles (injectés ici pour ne toucher à aucun autre fichier)
  const st = document.createElement("style");
  st.textContent = `.salcode{font-size:42px;font-weight:900;letter-spacing:.22em;text-align:center;padding:10px 0 10px .22em;border-radius:14px;background:rgba(255,255,255,.07);margin:8px 0;user-select:all}
  input.salcode{width:100%;color:inherit;border:2px solid rgba(255,255,255,.15);text-transform:uppercase;font-family:inherit}
  .salq{text-align:center;margin:8px 0}
  .salr{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.07)}
  .salr b{flex:1}.salr span{font-size:18px}.salr em{font-style:normal;font-weight:800}
  .salin{display:flex;gap:8px;margin:10px 0}.salin input{flex:1;min-width:0;font-size:28px;font-weight:800;text-align:center;border-radius:12px;border:2px solid rgba(255,255,255,.18);background:rgba(255,255,255,.07);color:inherit;padding:10px}
  .salin .btn{width:auto;margin:0;padding:0 18px}
  .salbtns{display:grid;gap:8px}.salbtns .btn{margin:0}
  #salScan{position:fixed;inset:0;z-index:99999;background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;color:#fff}
  #salScan video{width:100%;max-height:70vh;object-fit:cover}`;
  document.head.appendChild(st);

  // =====================================================================
  //  HÔTE : crée le salon, pousse les manches, récupère celles validées par les joueurs
  // =====================================================================
  let hv = null, hbusy = false, hagain = false, herr = "", hdraw = false, htimer = 0, hlast = 0, hopt = false;
  const getH = () => jget(KH);
  const cur = () => { try { return S.cur || null; } catch (e) { return null; } };
  const onlineSet = (v, hasMe) => { const now = v && v.now || 0, j = v && v.joined || {}; return Object.keys(j).filter(i => now - j[i] < 15).map(Number); };

  function hostGone(msg) { jset(KH, null); hv = null; herr = msg || ""; }

  async function hostFinish(h) {
    const p = S.last, d = snap(p, true, h.quiz);
    let r = await rpc("salon_host", { p_code: h.code, p_key: h.key, p_data: d, p_base: h.ver });
    if (r && r.conflict) r = await rpc("salon_host", { p_code: h.code, p_key: h.key, p_data: d, p_base: r.ver });
    jset(KH, null); hv = null; toast("👥 Salon terminé : les joueurs voient le classement final");
  }

  async function hostTick() {
    if (!getH()) return;
    if (hbusy) { hagain = true; return; }
    hbusy = true; hlast = Date.now(); keepAwake();
    try {
      do {
        hagain = false;
        const h = getH(); if (!h) break;
        const c = cur();
        if (!c || c.id !== h.pid) {                                   // partie terminée (ou autre partie en cours)
          if (!c && S.last && S.last.id === h.pid) { await hostFinish(h); break; }
          hv = await rpc("salon_get", { p_code: h.code });
          if (!hv) hostGone("Le salon a expiré.");
          break;
        }
        hv = await rpc("salon_get", { p_code: h.code });
        if (!hv) { hostGone("Le salon a expiré (12 h). Crée-en un nouveau."); break; }
        const local = sig(c.manches), base = sig(h.base);
        if (local !== base || h.dirty) {                              // l'hôte a changé quelque chose (ou lancé / arrêté un quiz) : on envoie
          const r = await rpc("salon_host", { p_code: h.code, p_key: h.key, p_data: snap(c, false, h.quiz), p_base: h.ver });
          if (r && r.error) { hostGone("Le salon n'existe plus."); break; }
          if (r && r.conflict) {                                      // un joueur a validé une manche entre-temps : on fusionne
            const sm = r.data.manches, B = h.base || [], L = c.manches;
            const ext = L.length > B.length && sig(L.slice(0, B.length)) === sig(B) ? L.slice(B.length) : [];
            c.manches = sm.concat(ext); Core.setCurrent(c, Core.mode());
            h.ver = r.ver; h.base = sm; jset(KH, h); hv = r; hdraw = true; hagain = true;
          } else { h.ver = r.ver; h.base = c.manches; delete h.dirty; jset(KH, h); hv = r; }
        } else if (hv.ver !== h.ver) {                                // les joueurs ont validé une manche : on la récupère
          const n0 = c.manches.length;
          c.manches = hv.data.manches; Core.setCurrent(c, Core.mode());
          h.ver = hv.ver; h.base = c.manches; jset(KH, h); hdraw = true;
          if (c.manches.length > n0) { toast("✅ Manche " + c.manches.length + " validée par les joueurs"); buzz(); try { FX.sfx("ok"); } catch (e) {} }
        }
      } while (hagain);
      herr = "";
    } catch (e) { herr = errText(e); }
    finally { hbusy = false; }
    paintHost();
  }

  function paintHost() {
    if (hdraw && S.page === "partie" && !typ()) { hdraw = false; draw(); return; }
    const el = document.getElementById("salonH");
    if (el) { const h = hostInner(); if (el.__h !== h) { el.innerHTML = h; el.__h = h; } }
  }

  // ----- quiz en direct : l'hôte lance, chaque joueur répond sur son téléphone (la manche = la question, 1 point par bonne réponse)
  let hquizMenu = false;
  function quizHost(h, rn) {
    const bank = window.SMQuizBank; if (!Array.isArray(bank) || !bank.length) return "";
    if (h.quiz) { const n = h.quiz.list.length, k = rn - h.quiz.start; return `<div class="salq" style="text-align:left"><h3 style="margin:12px 0 4px">🎓 Quiz en direct</h3><p><small>${k > n ? "🏁 Quiz terminé ! Termine la partie pour enregistrer le classement." : "Question " + k + "/" + n + " · chrono " + h.quiz.t + " s"}</small></p><div class="salbtns"><a class="btn" href="#/salon/${E(h.code)}">🙋 Répondre depuis ce téléphone</a><button class="btn" data-a="salonquizstop">⏹️ Arrêter le quiz</button></div></div>`; }
    if (hquizMenu) { const cats = [...new Set(bank.map(q => q[0]))]; return `<div class="salq" style="text-align:left"><h3 style="margin:12px 0 4px">🎓 Choisis un thème (10 questions)</h3><div class="salbtns"><button class="btn main" data-a="salonquizgo" data-v="">🎲 Tout mélangé</button>${cats.map((x, i) => `<button class="btn" data-a="salonquizgo" data-v="${i + 1}">${E(x)}</button>`).join("")}</div></div>`; }
    return `<div class="salbtns" style="margin-top:8px"><button class="btn" data-a="salonquiz">🎓 Lancer un quiz en direct</button></div>`;
  }
  ACTIONS.salonquiz = () => { hquizMenu = true; paintHost(); };
  ACTIONS.salonquizgo = async v => {
    const h = getH(), c = cur(), bank = window.SMQuizBank; if (!h || !c || !bank) return;
    const cats = [...new Set(bank.map(q => q[0]))], cat = v ? cats[Number(v) - 1] : null, pool = shuf(bank.filter(q => !cat || q[0] === cat)).slice(0, 10);
    h.quiz = { start: c.manches.length, t: 15, list: pool.map(q => { const a = shuf([q[2], q[3], q[4], q[5]]); return { q: q[1], t: q[0], a, ok: a.indexOf(q[2]) }; }) }; h.dirty = true; jset(KH, h); hquizMenu = false; paintHost(); hostTick();
    toast("🎓 Quiz lancé : les joueurs voient la première question");
  };
  ACTIONS.salonquizstop = () => { const h = getH(); if (!h) return; delete h.quiz; h.dirty = true; jset(KH, h); hquizMenu = false; paintHost(); hostTick(); };

  function hostInner() {
    const h = getH(), c = cur();
    const err = herr ? `<p class="alert">${E(herr)}</p>` : "";
    if (!h) return `<h2>👥 Jouer à plusieurs</h2><p><small>Chacun saisit son score sur son téléphone. Crée un salon : les autres scannent le QR code ou tapent le code, sans compte.</small></p>${err}
      <button class="btn main" data-a="salonmake">👥 Créer un salon</button>`;
    const d = (hv && hv.data) || snap(c || { joueurs: [], manches: [] }), on = onlineSet(hv), pend = (hv && hv.pend) || {};
    const rn = (c ? c.manches.length : d.manches.length) + 1, got = Object.keys(pend).length;
    const rows = d.joueurs.map((nm, i) => `<div class="salr"><span>${on.includes(i) ? "🟢" : "⚪"}</span><b>${E(nm)}</b><em>${pend[i] !== undefined ? "✅ " + E(String(pend[i])) : "⏳"}</em></div>`).join("");
    const q = window.SMQR ? window.SMQR.svg(link(h.code)) : "";
    return `<h2>👥 Salon en cours</h2><p><small>Les joueurs scannent le QR code ou tapent ce code dans « Rejoindre un salon » :</small></p>
      <div class="salcode">${E(h.code)}</div>${q ? `<div class="salq">${q}</div>` : ""}<p><small>${E(link(h.code))}</small></p>
      <div class="salbtns"><button class="btn main" data-a="salonshare">🔗 Envoyer le code / le lien</button></div>
      ${quizHost(h, rn)}
      <h3 style="margin:14px 0 4px">${h.quiz ? "Question" : "Manche"} ${rn - (h.quiz ? h.quiz.start : 0)} : ${got}/${d.joueurs.length} score${got > 1 ? "s" : ""} reçu${got > 1 ? "s" : ""}</h3>${rows}
      <p><small>🟢 = connecté. Quand tout le monde a envoyé, la manche est ajoutée toute seule.</small></p>
      ${got ? `<button class="btn main" data-a="salonforce">✅ Valider la manche maintenant</button>` : ""}${err}
      <details id="salHopt" ${hopt ? "open" : ""}><summary><small>⚙️ Plus d'options</small></summary><div class="salbtns" style="margin-top:8px"><button class="btn" data-a="salontv">📺 Écran partagé (TV / PC)</button>${got ? `<button class="btn" data-a="salonfill">📥 Reprendre les scores dans le formulaire</button>` : ""}<button class="btn danger" data-a="salonstop">⏹️ Fermer le salon</button></div></details>`;
  }

  ACTIONS.salonmake = async () => {
    const c = cur(); if (!c) return alert("Lance d'abord une partie.");
    if (!Cloud.cfg()) return alert("Le jeu à plusieurs a besoin de la connexion en ligne (config.js).");
    const old = getH(); if (old) { try { await rpc("salon_close", { p_code: old.code, p_key: old.key }); } catch (e) {} jset(KH, null); }
    herr = ""; hv = null;
    for (let i = 0; i < 5; i++) {
      const code = mkCode(), key = mkKey();
      try {
        const r = await rpc("salon_open", { p_code: code, p_key: key, p_data: snap(c) });
        jset(KH, { code, key, pid: c.id, ver: (r && r.ver) || 1, base: c.manches });
        startHostTimer(); hostTick(); draw(); return;
      } catch (e) { if (/taken/.test(String(e.message))) continue; herr = errText(e); draw(); return; }
    }
    herr = "Impossible de créer un code libre, réessaie."; draw();
  };
  ACTIONS.salonstop = async () => {
    if (!confirm("Fermer le salon ? Les autres téléphones ne pourront plus envoyer de scores. Ta partie continue normalement.")) return;
    const h = getH(); jset(KH, null); hv = null;
    try { if (h) await rpc("salon_close", { p_code: h.code, p_key: h.key }); } catch (e) {}
    draw();
  };
  ACTIONS.salonshare = async () => {
    const h = getH(); if (!h) return;
    const txt = "Rejoins ma partie de " + ((cur() || {}).jeu || "jeu") + " sur ScoreMaster. Code du salon : " + h.code;
    try { if (navigator.share) await navigator.share({ title: "Rejoins ma partie", text: txt, url: link(h.code) }); else { await navigator.clipboard.writeText(txt + "\n" + link(h.code)); alert("Code et lien copiés."); } } catch (e) {}
  };
  ACTIONS.salonforce = () => {                                     // valide la manche avec les scores reçus (les absents = 0)
    const p = (hv && hv.pend) || {}, c = cur(), inputs = document.querySelectorAll(".sc");
    if (!c || !Object.keys(p).length) return;
    if (!inputs.length) return alert("Ouvre la page Partie pour valider la manche.");
    const miss = c.joueurs.filter((_, i) => p[i] === undefined);
    if (miss.length && !confirm("Valider sans " + miss.join(", ") + " ? Leur score sera 0.")) return;
    inputs.forEach(inp => { const i = inp.dataset.i; inp.value = p[i] !== undefined ? p[i] : "0"; inp.dispatchEvent(new Event("input", { bubbles: true })); });
    ACTIONS.add();
  };
  ACTIONS.salontv = async () => {                                   // lien de l'écran partagé : à ouvrir sur la TV ou le PC
    const h = getH(); if (!h) return;
    const u = location.origin + location.pathname + "#/tv/" + h.code;
    try { if (navigator.share) await navigator.share({ title: "Écran du salon", text: "Ouvre ce lien sur la TV ou le PC pour suivre le score en direct :", url: u }); else { await navigator.clipboard.writeText(u); alert("Lien copié. Ouvre-le sur la TV ou le PC : le classement s'affiche en grand, en direct."); } }
    catch (e) { try { prompt("Ouvre ce lien sur la TV ou le PC :", u); } catch (x) {} }
  };
  ACTIONS.salonfill = () => {
    const p = (hv && hv.pend) || {};
    document.querySelectorAll(".sc").forEach(inp => { const i = inp.dataset.i; if (p[i] !== undefined) { inp.value = p[i]; inp.dispatchEvent(new Event("input", { bubbles: true })); } });
    toast("📥 Scores reçus ajoutés : complète et valide la manche");
  };

  function startHostTimer() {
    if (!htimer) htimer = setInterval(() => {
      if (!getH()) { clearInterval(htimer); htimer = 0; freeAwake(); return; }
      const fast = hv && hv.pend && Object.keys(hv.pend).length;     // des scores arrivent : on regarde plus souvent
      if (Date.now() - hlast >= (fast ? 1200 : 2500)) hostTick();
    }, 600);
  }
  if (getH()) { startHostTimer(); setTimeout(hostTick, 800); }

  // quand l'hôte modifie sa partie, on envoie tout de suite
  const sc0 = Core.setCurrent;
  Core.setCurrent = function () { const r = sc0.apply(this, arguments); if (getH()) setTimeout(hostTick, 350); return r; };
  // avant de terminer la partie : on récupère d'abord les dernières manches des joueurs
  const end0 = ACTIONS.end;
  if (typeof end0 === "function") ACTIONS.end = async function () { if (getH()) { try { await hostTick(); } catch (e) {} } return end0.apply(this, arguments); };

  // carte sur la page Partie
  const pb = PAGES.partie;
  if (typeof pb === "function") PAGES.partie = function () {
    const h = pb.apply(this, arguments);
    const add = x => (typeof x === "string" && cur()) ? x + `<section class="card" id="salonH">${hostInner()}</section>` : x;
    return h && h.then ? h.then(add) : add(h);
  };

  // =====================================================================
  //  JOUEUR : rejoint par code / QR, choisit sa place, envoie son score
  // =====================================================================
  const V = { code: "", seat: null, d: null, pend: {}, joined: {}, now: 0, state: "load", sig: "", val: "", timer: 0, busy: false, dirty: false, last: 0, fast: 0, out: null, opt: false, qs: {}, qSent: {} };
  const mySeatOnline = () => onlineSet({ now: V.now, joined: V.joined });

  function applyView(x) {
    if (!x || x.error) { V.state = "none"; V.d = null; V.sig = ""; if (S.page === "salon") draw(); return; }
    V.state = "ok";
    const prev = V.d ? V.d.manches.length : null;
    V.d = x.data; V.pend = x.pend || {}; V.joined = x.joined || {}; V.now = x.now || 0;
    const s = sig([x.data, x.pend, mySeatOnline()]);
    if (s === V.sig) return;
    V.sig = s;
    if (prev !== null && x.data.manches.length > prev) { V.val = ""; toast("✅ Manche " + x.data.manches.length + " validée"); buzz(); try { FX.sfx("ok"); } catch (e) {}
      try { window.SMNotify && SMNotify.salon(V.code, x.data.quiz && !x.data.fini ? "Question " + (x.data.manches.length - x.data.quiz.start + 1) + " : à toi de répondre !" : x.data.fini ? "La partie est terminée !" : "Manche " + x.data.manches.length + " validée : à toi !"); } catch (e) {} }
    else if (prev !== null && x.data.quiz && !(V.d0 && V.d0.quiz)) { try { window.SMNotify && SMNotify.salon(V.code, "🎓 Le quiz commence : première question !"); } catch (e) {} }
    V.d0 = x.data;
    if (S.page === "salon") { if (typ()) V.dirty = true; else draw(); }
  }
  async function flushOut() {                                      // renvoie un score resté en attente (réseau coupé)
    const o = V.out; if (!o) return;
    try {
      const r = await rpc("salon_score", { p_code: V.code, p_seat: o.seat, p_val: o.v, p_round: o.round });
      V.out = null; V.fast = Date.now() + 15000;
      toast(r && r.stale ? "⚠️ La manche avait changé, renvoie ton score" : "✅ Score envoyé"); V.sig = ""; applyView(r);
    } catch (e) {}
  }
  function quizTick() {                                              // chrono de 15 s : sans réponse, la question compte 0
    const d = V.d, qz = d && d.quiz; if (!qz || d.fini || V.seat === null || V.seat < 0) return;
    const qi = d.manches.length - qz.start; if (qi < 0 || qi >= qz.list.length) return; if (V.qs[qi] === undefined) V.qs[qi] = Date.now();
    const left = Math.max(0, qz.t - Math.floor((Date.now() - V.qs[qi]) / 1000)), el = document.getElementById("qtimer"); if (el) el.textContent = "⏳ " + left;
    if (left <= 0 && !V.qSent[qi] && V.pend[V.seat] === undefined && !V.out) { V.qSent[qi] = true; toast("⏰ Temps écoulé !"); sendScore(V.seat, 0); }
  }
  async function gpoll(force) {
    if (!/^#\/salon\/[A-Za-z0-9]{6}/.test(location.hash)) { clearInterval(V.timer); V.timer = 0; freeAwake(); return; }
    try { quizTick(); } catch (e) {}
    if (V.busy || document.hidden) return;
    if (force !== true && Date.now() - V.last < (Date.now() < V.fast ? 900 : 2500)) return;
    V.busy = true; V.last = Date.now();
    try { if (V.out) await flushOut(); applyView(await rpc("salon_get", { p_code: V.code, p_seat: V.seat != null && V.seat >= 0 ? V.seat : null })); }
    catch (e) { if (V.state === "load") { V.state = "err"; draw(); } }
    finally { V.busy = false; }
  }
  document.addEventListener("focusout", () => setTimeout(() => { if (V.dirty && !typ() && S.page === "salon") { V.dirty = false; draw(); } }, 80));
  document.addEventListener("visibilitychange", () => { if (!document.hidden && /^#\/salon\//.test(location.hash)) { keepAwake(); gpoll(true); } });
  document.addEventListener("toggle", e => { const id = e.target && e.target.id; if (id === "salOpt") V.opt = e.target.open; if (id === "salHopt") hopt = e.target.open; }, true);

  const joinPage = head => `${head}<section class="card"><h1>👥 Rejoindre un salon</h1><p>Tape le code à 6 caractères donné par l'hôte, ou scanne son QR code.</p>
    <input id="salcode" class="salcode" maxlength="6" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="ABC234" inputmode="text">
    <button class="btn main" data-a="saljoin">Rejoindre</button>
    ${"BarcodeDetector" in window ? `<button class="btn" data-a="salonscan">📷 Scanner le QR code</button>` : `<p><small>Astuce : scanne le QR code avec l'appareil photo du téléphone, il ouvre directement le salon.</small></p>`}</section>`;

  PAGES.salon = function () {
    const head = `<a class="back" href="#/">← Accueil</a>`;
    const code = (location.hash.split("/")[2] || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    if (code.length !== 6) { return joinPage(head); }
    if (code !== V.code) { V.code = code; V.d = null; V.sig = ""; V.state = "load"; V.val = ""; V.pend = {}; V.joined = {}; V.out = null; V.qs = {}; V.qSent = {}; const g = jget(KG); V.seat = g && g.code === code ? g.seat : null; }
    keepAwake();
    if (!V.timer) { V.timer = setInterval(gpoll, 600); gpoll(true); }
    const d = V.d;
    if (!d) return `${head}<section class="card empty"><p>${V.state === "none" ? "Ce salon est fermé ou n'existe pas. Vérifie le code." : V.state === "err" ? "Connexion impossible. Réessaie dans un instant." : "Connexion au salon…"}</p>
      ${V.state === "none" || V.state === "err" ? `<a class="btn" href="#/salon">Entrer un autre code</a>` : ""}</section>`;
    const on = mySeatOnline();
    if (V.seat === null) return `${head}<section class="card"><h1>${E(d.emoji || "🎲")} ${E(d.jeu)}</h1><p><small>Salon ${E(code)} · ${d.manches.length} manche(s) jouée(s)</small></p><h2>Qui es-tu ?</h2>
      <div class="salbtns">${d.joueurs.map((n, i) => `<button class="btn" data-a="salonseat" data-v="${i}">${E(n)}${on.includes(i) ? " 🟢 (déjà connecté ?)" : ""}</button>`).join("")}
      <button class="btn" data-a="salonseat" data-v="-1">👀 Je regarde seulement</button></div></section>`;
    const t = totals(d), o = t.map((_, i) => i).sort((a, b) => d.low ? t[a] - t[b] : t[b] - t[a]), rn = d.manches.length + 1, me = V.seat >= 0 ? d.joueurs[V.seat] : null;
    const mine = V.seat >= 0 ? V.pend[V.seat] : undefined;
    const rank = `<section class="card"><h1>${E(d.emoji || "🎲")} ${E(d.jeu)}</h1><p><small>👥 Salon ${E(code)} · ${d.fini ? "partie terminée" : (d.quiz ? "question " + (rn - d.quiz.start) : "manche " + rn)}${d.target ? " · objectif " + d.target : ""} · ${me ? "tu es <b>" + E(me) + "</b>" : "spectateur"}</small></p>
      ${o.map((i, k) => `<div class="salr"><span>${["🥇", "🥈", "🥉"][k] || k + 1}</span><b>${E(d.joueurs[i])}${on.includes(i) ? " 🟢" : ""}</b><em>${t[i]}</em></div>`).join("")}</section>`;
    const qz = d.quiz && !d.fini ? d.quiz : null, qi = qz ? d.manches.length - qz.start : -1;
    const quizCard = !qz ? "" : qi >= qz.list.length ? `<section class="card"><h2>🏁 Quiz terminé !</h2><p>Bravo à tous ! Le classement est affiché ci-dessus. L'hôte peut maintenant terminer la partie.</p></section>` : (() => {
      const Q = qz.list[qi], ans = V.seat >= 0 && mine !== undefined, prev = qi > 0 ? qz.list[qi - 1] : null, pp = prev && V.seat >= 0 ? Number(d.manches[d.manches.length - 1][V.seat]) : null;
      return (prev ? `<section class="card"><p><small>Question précédente : bonne réponse <b>${E(prev.a[prev.ok])}</b>${pp === null ? "" : pp > 0 ? " · ✅ +1 pour toi" : " · ❌ 0 pour toi"}</small></p></section>` : "") +
        `<section class="card"><h2>🎓 Question ${qi + 1}/${qz.list.length}</h2><p class="muted">${E(Q.t)} · <b id="qtimer">⏳ ${qz.t}</b></p><p class="big">${E(Q.q)}</p>
        ${Q.a.map((a, i) => `<button class="nvopt" data-a="salonqans" data-v="${i}" ${ans || V.seat < 0 ? "disabled" : ""}>${"ABCD"[i]}. ${E(a)}</button>`).join("")}
        ${V.seat < 0 ? `<p><small>👀 Tu regardes seulement.</small></p>` : ans ? `<p class="big">✅ Réponse envoyée</p><p><small>En attente de : ${d.joueurs.filter((_, i) => V.pend[i] === undefined).map(E).join(", ") || "personne"}.</small></p>` : V.out ? `<p><small>📶 Pas de réseau : ta réponse sera renvoyée toute seule.</small></p>` : ""}</section>`;
    })();
    const entry = qz && V.seat !== null ? quizCard : d.fini ? `<section class="card"><h2>🏁 Partie terminée</h2><p>${(() => { const b = o.filter(i => t[i] === t[o[0]]); return "🏆 <b>" + b.map(i => E(d.joueurs[i])).join(" et ") + "</b> " + (b.length > 1 ? "gagnent" : "gagne") + " avec " + t[o[0]] + " points."; })()} Merci d'avoir joué !</p></section>`
      : V.seat < 0 ? "" : `<section class="card"><h2>✍️ Manche ${rn}</h2>
        ${d.joueurs.map((n, i) => `<div class="salr"><span>${V.pend[i] !== undefined ? "✅" : "⏳"}</span><b>${E(n)}</b><em>${V.pend[i] !== undefined ? E(String(V.pend[i])) : ""}</em></div>`).join("")}
        <p><small>${V.out ? "📶 Pas de réseau : ton score sera renvoyé tout seul." : mine !== undefined ? "Ton score est envoyé. En attente de : " + (d.joueurs.filter((_, i) => V.pend[i] === undefined).map(E).join(", ") || "personne") + "." : "Entre ton score pour cette manche."}</small></p>
        <div class="salin"><button class="btn" data-a="salonsign" aria-label="Changer le signe">±</button><input id="sv" type="text" inputmode="decimal" autocomplete="off" placeholder="Score" value="${E(V.val)}"><button class="btn main" data-a="salonsend">Envoyer</button></div>
        <details><summary><small>Saisir pour un autre joueur</small></summary><select id="sw" style="width:100%;margin-top:8px"><option value="${V.seat}">${E(me)} (moi)</option>${d.joueurs.map((n, i) => i === V.seat ? "" : `<option value="${i}">${E(n)}</option>`).join("")}</select></details>
        ${mine !== undefined ? `<button class="btn" data-a="salonundo">↩️ Retirer mon score</button>` : ""}</section>`;
    const tbl = d.manches.length ? `<section class="card"><h2>📋 Manches</h2><div class="scroll"><table class="tbl"><thead><tr><th>#</th>${d.joueurs.map(n => `<th>${E(n)}</th>`).join("")}</tr></thead>
      <tbody>${d.manches.map((m, r) => `<tr><th>${r + 1}</th>${m.map(x => `<td>${E(String(x))}</td>`).join("")}</tr>`).join("")}</tbody></table></div></section>` : "";
    return `${head}${qz && V.seat !== null ? entry + rank : rank + entry}${tbl}<section class="card"><details id="salOpt" ${V.opt ? "open" : ""}><summary><small>⚙️ Options</small></summary><div class="salbtns" style="margin-top:8px"><button class="btn" data-a="salonchange">🔄 Changer de joueur</button><button class="btn danger" data-a="salonleave">🚪 Quitter le salon</button></div></details></section>`;
  };

  ACTIONS.salonseat = v => { const s = Number(v); jset(KG, { code: V.code, seat: s }); V.seat = s; V.sig = ""; gpoll(true); draw(); };
  ACTIONS.salonchange = () => { V.seat = null; jset(KG, null); V.sig = ""; draw(); };
  ACTIONS.salonleave = () => { freeAwake(); V.out = null; jset(KG, null); V.seat = null; V.code = ""; V.d = null; location.hash = "#/"; };
  ACTIONS.salonsign = () => { const i = document.getElementById("sv"); if (!i) return; const x = i.value.trim(); i.value = x.startsWith("-") ? x.slice(1) : "-" + x; V.val = i.value; i.focus(); };
  ACTIONS.salonsend = async () => {
    const i = document.getElementById("sv"), raw = (i ? i.value : "").trim().replace(",", "."), v = Number(raw);
    if (raw === "" || raw === "-" || !isFinite(v) || Math.abs(v) > 100000) return toast("Entre un nombre");
    const sel = document.getElementById("sw"), seat = sel && sel.value !== "" ? Number(sel.value) : V.seat;
    return sendScore(seat, v);
  };
  async function sendScore(seat, v) {
    if (!V.d || V.d.fini) return;
    try {
      const r = await rpc("salon_score", { p_code: V.code, p_seat: seat, p_val: v, p_round: V.d.manches.length });
      if (r && r.error) return applyView(null);
      V.val = ""; V.out = null; V.fast = Date.now() + 15000; applyView(r); V.sig = ""; draw();
      toast(r && r.stale ? "⚠️ La manche vient de changer, renvoie ton score" : "✅ Score envoyé");
    } catch (e) { V.out = { seat, v, round: V.d.manches.length }; V.val = ""; V.sig = ""; draw(); toast("📶 Pas de réseau : ton score sera renvoyé tout seul"); }
  }
  ACTIONS.salonqans = v => {                                         // réponse au quiz : 1 point si c'est la bonne (calculé sur ton téléphone)
    const d = V.d, qz = d && d.quiz; if (!qz || d.fini || V.seat < 0) return; const qi = d.manches.length - qz.start, Q = qz.list[qi]; if (!Q || V.pend[V.seat] !== undefined) return;
    V.qSent[qi] = true; sendScore(V.seat, Number(v) === Q.ok ? 1 : 0);
  };
  ACTIONS.salonundo = async () => {
    if (!V.d || V.seat < 0) return;
    try { const r = await rpc("salon_unscore", { p_code: V.code, p_seat: V.seat, p_round: V.d.manches.length }); V.sig = ""; applyView(r); draw(); } catch (e) { toast("❌ Impossible pour le moment"); }
  };
  ACTIONS.saljoin = () => {
    const i = document.getElementById("salcode"), c = (i ? i.value : "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (c.length !== 6) return toast("Le code a 6 caractères");
    location.hash = "#/salon/" + c;
  };
  document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target && e.target.id === "salcode") ACTIONS.saljoin(); if (e.key === "Enter" && e.target && e.target.id === "sv") ACTIONS.salonsend(); });
  document.addEventListener("input", e => { if (e.target && e.target.id === "sv") V.val = e.target.value; });

  // scanner de QR code (Chrome / Android : BarcodeDetector)
  ACTIONS.salonscan = async () => {
    if (!("BarcodeDetector" in window) || !navigator.mediaDevices) return alert("Scanne le QR code avec l'appareil photo du téléphone.");
    let stream, timer, ov;
    const stop = () => { clearInterval(timer); try { stream && stream.getTracks().forEach(t => t.stop()); } catch (e) {} if (ov) ov.remove(); };
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      ov = document.createElement("div"); ov.id = "salScan"; ov.innerHTML = `<video autoplay playsinline muted></video><p>Vise le QR code de l'hôte</p><button class="btn" type="button">Annuler</button>`;
      document.body.appendChild(ov); const vid = ov.querySelector("video"); vid.srcObject = stream; vid.play().catch(() => {});
      ov.querySelector("button").onclick = stop;
      const det = new BarcodeDetector({ formats: ["qr_code"] });
      timer = setInterval(async () => {
        try { for (const b of await det.detect(vid)) { const m = /#\/salon\/([A-Za-z0-9]{6})/.exec(b.rawValue || "") || /^([A-Za-z0-9]{6})$/.exec(b.rawValue || ""); if (m) { stop(); location.hash = "#/salon/" + m[1].toUpperCase(); return; } } } catch (e) {}
      }, 300);
    } catch (e) { stop(); alert("Impossible d'ouvrir la caméra. Scanne le QR code avec l'appareil photo du téléphone, ou tape le code."); }
  };

  // accueil : carte d'entrée
  const h0 = PAGES[""];
  if (typeof h0 === "function") PAGES[""] = function () {
    const h = h0.apply(this, arguments);
    try {
      const hh = getH(), g = jget(KG);
      const sub = hh ? "Salon " + hh.code + " en cours (tu es l'hôte)" : g ? "Tu es dans le salon " + g.code : "Joue à plusieurs avec un code ou un QR code";
      const href = hh ? "#/partie" : g ? "#/salon/" + g.code : "#/salon";
      return h + `<section class="card nav"><a href="${href}"><i>👥</i><span>${hh || g ? "Mon salon" : "Rejoindre un salon"}<small>${E(sub)}</small></span><u>›</u></a></section>`;
    } catch (e) { return h; }
  };
  window.SMSalon = { rpc, link, errText, keepAwake, freeAwake };
})();
