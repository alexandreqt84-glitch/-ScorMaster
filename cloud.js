// Comptes joueurs (Supabase) : connexion par pseudo + mot de passe, sauvegarde en ligne par compte, classement général.
// Sans configuration (config.js vide) : l'appli reste 100 % locale.
const Cloud = {
  SK: "sm_session", UK: "sm_uid", board: null, boardT: 0, boardErr: "", pc: {}, gc: {}, _pp: null, _last: "", msg: "",
  cfg() { const c = window.SM_CLOUD || {}; return c.url && c.key ? { url: c.url.replace(/\/+$/, ""), key: c.key } : null; },
  enabled() { return !!Cloud.cfg(); },
  session() { try { return JSON.parse(localStorage.getItem(Cloud.SK)); } catch (e) { return null; } },
  active() { return Cloud.enabled() && !!Cloud.session(); },
  pseudo() { const s = Cloud.session(); return s && s.pseudo || ""; },
  email: p => Core.norm(p).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") + "@scoremaster.app",
  _store(d, pseudo) {
    const prev = Cloud.session() || {};
    const s = { access: d.access_token, refresh: d.refresh_token, exp: Date.now() + (d.expires_in || 3600) * 1000 - 60000, uid: (d.user && d.user.id) || prev.uid,
      pseudo: pseudo || (d.user && d.user.user_metadata && d.user.user_metadata.pseudo) || prev.pseudo || "" };
    try { localStorage.setItem(Cloud.SK, JSON.stringify(s)); } catch (e) {} return s;
  },
  async _auth(path, body) {
    const c = Cloud.cfg(), r = await fetch(c.url + "/auth/v1/" + path, { method: "POST", headers: { "Content-Type": "application/json", apikey: c.key }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.msg || d.error_description || d.message || d.error || ("Erreur " + r.status));
    return d;
  },
  // Renouvellement de session : UN SEUL à la fois (sinon Supabase répond « Invalid Refresh Token: Already Used »,
  // car chaque jeton de renouvellement ne sert qu'une fois). Si un autre onglet l'a déjà renouvelé, on reprend sa session.
  _rp: null,
  async token() {
    let s = Cloud.session(); if (!s) throw new Error("non connecté");
    if (Date.now() < s.exp) return s.access;
    if (!Cloud._rp) Cloud._rp = (async () => {
      const used = s.refresh;
      try { const d = await Cloud._auth("token?grant_type=refresh_token", { refresh_token: used }); return Cloud._store(d).access; }
      catch (e) {
        await new Promise(r => setTimeout(r, 400));
        const n = Cloud.session();                                   // un autre onglet a peut-être déjà renouvelé
        if (n && (n.refresh !== used || Date.now() < n.exp)) return n.access;
        if (/already used|invalid refresh|refresh_token_not_found|not found/i.test(e.message)) { Cloud.expired = true; throw new Error("Session expirée : reconnecte-toi (Plus > Mon compte)."); }
        throw e;
      }
    })().finally(() => { Cloud._rp = null; });
    return Cloud._rp;
  },
  async rest(method, path, body, extra) {
    const c = Cloud.cfg(), t = await Cloud.token(), ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 8000);
    try {
      const r = await fetch(c.url + "/rest/v1/" + path, { method, signal: ctl.signal, headers: { "Content-Type": "application/json", apikey: c.key, Authorization: "Bearer " + t, ...(extra || {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
      if (!r.ok) throw new Error((await r.text().catch(() => "")) || r.status);
      const tx = await r.text(), data = tx ? JSON.parse(tx) : null;
      // Lecture : ce qui vient d'AUTRES comptes est nettoyé (aucun HTML injecté par un joueur malveillant ne peut s'afficher). Mes propres lignes restent telles quelles.
      if (method === "GET" && data !== null) { const me = (Cloud.session() || {}).uid || "", mine = me && (path.indexOf("owner=eq." + me) >= 0 || path.indexOf("user_id=eq." + me) >= 0); if (!mine) return Core.clean(data); }
      return data;
    } finally { clearTimeout(to); }
  },
  // ----- compte -----
  _wipeLocal() {
    ["sm_parties", "sm_parties_pending", Core.SK, Core.SK + "_d", "sm_current_cartes", "sm_current_autres", Core.KEY, Core.SH, Core.SHH].forEach(k => { try { localStorage.removeItem(k); } catch (e) {} });
    Core.store = null; Core.dirty = {}; Core.hist = null; Core.histT = 0;
  },
  async _after(d, pseudo) {
    const s = Cloud._store(d, pseudo), last = localStorage.getItem(Cloud.UK);
    if (last && last !== s.uid) Cloud._wipeLocal();            // autre compte sur ce téléphone : on repart propre
    else { Core._load(); Object.keys(Core.store).forEach(k => Core.dirty[k] = 1); Core._save(); Core._spq(Core._lp().map(p => p.id)); }   // données locales rattachées au compte
    try { localStorage.setItem(Cloud.UK, s.uid); } catch (e) {}
    if (!Core.me().nom) Core.setMe({ ...Core.me(), nom: s.pseudo });
    await Core.sync(); await Core.list(); Cloud.pushProfile(true); return s;
  },
  // liste noire de pseudos (fonction SQL pseudo_ok, appelable sans compte). En cas de problème (SQL pas relancé, hors ligne) : on laisse passer, la base refuse de toute façon un pseudo interdit.
  async pseudoOk(pseudo) {
    try {
      const c = Cloud.cfg(), ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 6000);
      try {
        const r = await fetch(c.url + "/rest/v1/rpc/pseudo_ok", { method: "POST", signal: ctl.signal, headers: { "Content-Type": "application/json", apikey: c.key, Authorization: "Bearer " + c.key }, body: JSON.stringify({ p: pseudo }) });
        if (!r.ok) return true; return (await r.json()) !== false;
      } finally { clearTimeout(to); }
    } catch (e) { return true; }
  },
  // mot interdit (liste gérée par l'administration, fonction SQL mot_interdit) ; en cas de problème on laisse passer
  async motInterdit(txt) {
    try { const c = Cloud.cfg(), ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 5000);
      try { const r = await fetch(c.url + "/rest/v1/rpc/mot_interdit", { method: "POST", signal: ctl.signal, headers: { "Content-Type": "application/json", apikey: c.key, Authorization: "Bearer " + c.key }, body: JSON.stringify({ p_texte: String(txt || "") }) }); if (!r.ok) return false; return (await r.json()) === true; } finally { clearTimeout(to); }
    } catch (e) { return false; } },
  isMail: x => /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(String(x || "").trim()),
  // pseudo libre ? (fonction SQL pseudo_dispo, sans compte). En cas de problème : on laisse passer, la base garde son index d'unicité.
  async pseudoLibre(pseudo) {
    try {
      const c = Cloud.cfg(), ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 6000);
      try {
        const r = await fetch(c.url + "/rest/v1/rpc/pseudo_dispo", { method: "POST", signal: ctl.signal, headers: { "Content-Type": "application/json", apikey: c.key, Authorization: "Bearer " + c.key }, body: JSON.stringify({ p: pseudo }) });
        if (!r.ok) return true; return (await r.json()) !== false;
      } finally { clearTimeout(to); }
    } catch (e) { return true; }
  },
  async signup(pseudo, pw, mail) {
    pseudo = (pseudo || "").trim(); mail = (mail || "").trim().toLowerCase();
    if (pseudo.length < 2 || pseudo.length > 20) throw new Error("Le pseudo doit faire 2 à 20 caractères.");
    if (!/[a-z0-9]/i.test(Core.norm(pseudo))) throw new Error("Le pseudo doit contenir des lettres ou des chiffres.");
    if ((pw || "").length < 6) throw new Error("Le mot de passe doit faire au moins 6 caractères.");
    if (mail && !Cloud.isMail(mail)) throw new Error("Cet e-mail n'a pas l'air valide.");
    if (!(await Cloud.pseudoOk(pseudo))) throw new Error("Ce pseudo n'est pas autorisé. Choisis-en un autre.");
    if (await Cloud.motInterdit(pseudo)) throw new Error("Ce pseudo n'est pas autorisé. Choisis-en un autre.");
    if (mail && !(await Cloud.pseudoLibre(pseudo))) throw new Error("Ce pseudo est déjà pris.");
    let d; try { d = await Cloud._auth("signup", { email: mail || Cloud.email(pseudo), password: pw, data: { pseudo } }); }
    catch (e) { throw new Error(/already|registered|exists/i.test(e.message) ? (mail ? "Cet e-mail est déjà utilisé (ou ce pseudo est pris)." : "Ce pseudo est déjà pris.") : e.message); }
    if (!d.access_token) { try { d = await Cloud._auth("token?grant_type=password", { email: mail || Cloud.email(pseudo), password: pw }); } catch (e2) { } }
    if (!d.access_token) { const adm = (() => { try { return !!(window.SM_ADM && window.SM_ADM.on()); } catch (e) { return false; } })(); throw new Error(adm ? "Compte créé mais la confirmation par e-mail est activée dans Supabase : va dans Mode admin › Dépannage des comptes." : "Ton compte est créé, mais il n’est pas encore activé sur le serveur. Prévient l’administrateur, puis réessaie avec « Se connecter » dans quelques minutes."); }
    return Cloud._after(d, pseudo);
  },
  async login(pseudo, pw) {
    pseudo = (pseudo || "").trim(); if (!pseudo || !pw) throw new Error("Pseudo (ou e-mail) et mot de passe requis.");
    const mail = Cloud.isMail(pseudo), RL = (() => { try { return JSON.parse(localStorage.getItem("sm_rl_login")) || {}; } catch (e) { return {}; } })(), enCours = RL.n >= 5 && Date.now() - RL.t < 300000;
    if (enCours) throw new Error("Trop de tentatives. Réessaie dans " + Math.max(1, Math.ceil((300000 - (Date.now() - RL.t)) / 60000)) + " min.");
    let d; try { d = await Cloud._auth("token?grant_type=password", { email: mail ? pseudo.toLowerCase() : Cloud.email(pseudo), password: pw }); try { localStorage.removeItem("sm_rl_login"); } catch (e4) { } }
    catch (e) { if (/invalid|credentials/i.test(e.message)) { try { localStorage.setItem("sm_rl_login", JSON.stringify({ n: (Date.now() - (RL.t || 0) < 300000 ? (RL.n || 0) : 0) + 1, t: Date.now() })); } catch (e5) { } } throw new Error(/not confirmed|email_not_confirmed/i.test(e.message) ? "Ton compte n’est pas encore activé sur le serveur. Prévient l’administrateur, puis réessaie." : /invalid|credentials/i.test(e.message) ? "Pseudo (ou e-mail) ou mot de passe incorrect. Si tu as ajouté un e-mail à ton compte, connecte-toi avec cet e-mail." : e.message); }
    return Cloud._after(d, null);
  },
  // ----- e-mail facultatif : mot de passe oublié, ajout d'un e-mail, nouveau mot de passe -----
  async _authUser(body) {
    const c = Cloud.cfg(), t = await Cloud.token(), r = await fetch(c.url + "/auth/v1/user", { method: "PUT", headers: { "Content-Type": "application/json", apikey: c.key, Authorization: "Bearer " + t }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.msg || d.error_description || d.message || d.error || ("Erreur " + r.status)); return d;
  },
  async recover(mail) {
    mail = (mail || "").trim().toLowerCase(); if (!Cloud.isMail(mail)) throw new Error("Écris l'e-mail de ton compte.");
    await Cloud._auth("recover", { email: mail, redirect_to: location.origin + location.pathname }); return true;   // réponse identique que le compte existe ou non
  },
  async addEmail(mail) {
    mail = (mail || "").trim().toLowerCase(); if (!Cloud.isMail(mail)) throw new Error("Cet e-mail n'a pas l'air valide.");
    try { return await Cloud._authUser({ email: mail }); }
    catch (e) {
      // Supabase envoie une confirmation à l'ANCIEN e-mail (l'adresse interne pseudo@scoremaster.app, qui n'existe pas) et la refuse : « Email address … is invalid ».
      // Repli : fonction SQL sécurisée (supabase.sql, lot 5) qui change l'e-mail du compte connecté, sans message de confirmation.
      if (!/invalid|secure|confirm|sending|smtp|rate limit/i.test(String(e.message))) throw e;
      try { await Cloud.rest("POST", "rpc/set_recovery_email", { p_email: mail }); Cloud._mailDirect = true; return { direct: true }; }
      catch (e2) {
        const m = String((e2 && e2.message) || e2);
        if (/set_recovery_email|PGRST202|42883|does not exist|404/i.test(m)) throw new Error("Supabase refuse d'envoyer la confirmation à ton adresse interne. Solution : relancer supabase.sql (lot 5) dans Supabase › SQL Editor, puis réessayer. (Ou désactiver « Secure email change » dans Authentication › Providers › Email.)");
        try { const j = JSON.parse(m); throw new Error(String(j.message || j.hint || m).slice(0, 200)); } catch (x) { if (x instanceof SyntaxError) throw new Error(m.slice(0, 200)); throw x; }
      }
    }
  },
  async setPassword(pw) { if ((pw || "").length < 6) throw new Error("Le mot de passe doit faire au moins 6 caractères."); await Cloud._authUser({ password: pw }); Cloud.resetMode = false; return true; },
  resetMode: false,
  logout() { try { localStorage.removeItem(Cloud.SK); } catch (e) {} Cloud._wipeLocal(); try { localStorage.removeItem(Cloud.UK); } catch (e) {} },
  // ----- passerelle utilisée par Core (mêmes chemins que l'ancien serveur) -----
  async call(url, method, bodyText) {
    const uid = Cloud.session().uid, body = bodyText ? JSON.parse(bodyText) : null;
    if (url === "api/parties") {
      if (method === "GET") { const rows = await Cloud.rest("GET", "parties?select=data&owner=eq." + uid + "&order=updated_at.desc&limit=5000"); return rows.map(r => r.data); }
      if (method === "POST") { await Cloud.rest("POST", "parties?on_conflict=owner,id", { owner: uid, id: body.id, data: body, updated_at: new Date().toISOString() }, { Prefer: "resolution=merge-duplicates,return=minimal" }); return { ok: true }; }
      if (method === "DELETE") { await Cloud.rest("DELETE", "parties?owner=eq." + uid, undefined, { Prefer: "return=minimal" }); return { ok: true }; }
    }
    const m = url.match(/^api\/parties\/(.+)$/);
    if (m && method === "DELETE") { await Cloud.rest("DELETE", "parties?owner=eq." + uid + "&id=eq." + encodeURIComponent(decodeURIComponent(m[1])), undefined, { Prefer: "return=minimal" }); return { ok: true }; }
    if (url === "api/settings") {
      const rows = await Cloud.rest("GET", "reglages?select=entries&user_id=eq." + uid), cur = (rows && rows[0] && rows[0].entries) || {};
      if (method === "GET") return { entries: cur };
      const inc = (body && body.entries) || {}; let ch = false;
      Object.keys(inc).forEach(k => { const e = inc[k]; if (e && typeof e.t === "number" && (!cur[k] || e.t > cur[k].t)) { cur[k] = { v: e.v, t: e.t }; ch = true; } });
      if (ch) await Cloud.rest("POST", "reglages?on_conflict=user_id", { user_id: uid, entries: cur, updated_at: new Date().toISOString() }, { Prefer: "resolution=merge-duplicates,return=minimal" });
      return { entries: cur };
    }
    throw new Error("route inconnue");
  },
  // ----- classement général -----
  _mine() {
    const me = Core.me(), nom = me.nom || Cloud.pseudo(), k = Core.norm(nom), out = { nom };
    ["cartes", "autres"].forEach(m => { const r = Core.stats(Core.hist || [], m).find(x => Core.norm(x.nom) === k); if (r) out[m] = { pg: r.pg, jouees: r.jouees, victoires: r.victoires, defaites: r.defaites, egalites: r.egalites, taux: r.taux, serie: r.serie, niveau: r.niveau }; });
    try { const p = window.Aventure && Aventure.profile(Core.hist || [], nom); if (p) out.lvl = p.level.n; } catch (e) { }
    try { const v = window.Vitrine && Vitrine.pub(); if (v) out.vit = v; } catch (e) { }   // vitrine : succès épinglés VRAIMENT débloqués + jeu favori
    try { const t = window.Titres && Titres.pub(); if (t) out.titre = t; } catch (e) { }
    try { const cd = window.Cadres && Cadres.pub(); if (cd) out.cadre = cd; } catch (e) { }   // cadre équipé, seulement s'il est vraiment gagné   // titre équipé, seulement s'il est vraiment gagné
    try { const d0 = new Date(), t = [["w", new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() - ((d0.getDay() + 6) % 7)).getTime()], ["m", new Date(d0.getFullYear(), d0.getMonth(), 1).getTime()]], per = { ws: t[0][1], ms: t[1][1] };   // classement de la semaine / du mois
      t.forEach(([c, t0]) => { const h = (Core.hist || []).filter(p => (+new Date(p.date) || 0) >= t0); let j = 0, v = 0; ["cartes", "autres"].forEach(m => { const r = Core.stats(h, m).find(x => Core.norm(x.nom) === k); if (r) { j += r.jouees || 0; v += r.victoires || 0; } }); per[c] = { j, v }; }); out.per = per; } catch (e) { }
    try { const x = window.EvPub && window.EvPub(); if (x) { if (x.bio) out.bio = String(x.bio).slice(0, 80); if (x.pres) out.pres = Math.max(0, Math.min(10, Number(x.pres) || 0)); if (x.ban) out.ban = String(x.ban).slice(0, 12); if (/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(String(x.ver || ""))) out.ver = String(x.ver); if (x.pf) out.pf = Math.max(0, Math.min(60000, Math.round(Number(x.pf) || 0))); if (x.dj && /^\d{4}-\d{2}-\d{2}$/.test(String(x.dj.d || "")) && Number.isFinite(Number(x.dj.s))) out.dj = { d: x.dj.d, s: Math.max(0, Math.min(1e7, Math.round(Number(x.dj.s)))) }; if (x.err) out.err = Math.max(0, Math.min(99, Math.round(Number(x.err) || 0))); if (x.lig !== undefined) out.lig = Math.max(0, Math.min(4, Number(x.lig) || 0)); if (x.vitr && x.vitr.length) out.vitr = x.vitr.slice(0, 3).map(o => ({ e: String(o.e).slice(0, 8), n: String(o.n).slice(0, 30) })); } } catch (e) { }
    try { const ov = Core.get("adm.ov"); if (ov && typeof ov === "object" && ov.pub) {   // réglage posé par un administrateur (ou mode test publié)
      ["cartes", "autres"].forEach(m => { const o = ov[m]; if (!o || typeof o !== "object") return; const r = out[m] || (out[m] = { pg: 0, jouees: 0, victoires: 0, defaites: 0, egalites: 0, taux: 0, serie: 0 }); ["pg", "jouees", "victoires"].forEach(k => { if (Number.isFinite(o[k])) r[k] = Math.max(0, Math.min(99999, o[k])); }); if (Number.isFinite(o.pg)) r.niveau = Core.level(o.pg); if (r.jouees > 0 && Number.isFinite(o.victoires)) r.taux = Math.round(100 * r.victoires / r.jouees); });
      if (Number.isFinite(ov.lvl)) out.lvl = Math.max(0, Math.min(999, ov.lvl)); } } catch (e) { }
    return out;
  },
  // vignette 72x72 de la photo de profil (quelques Ko) publiée avec le profil pour que tout le monde la voie
  _tc: { k: "", v: null },
  thumb(src) {
    const k = src.length + ":" + src.slice(-40); if (Cloud._tc.k === k) return Promise.resolve(Cloud._tc.v);
    return new Promise(res => {
      const img = new Image(); img.onerror = () => res(null);
      img.onload = () => { try { let out = null; for (const [n, q] of [[72, 0.72], [56, 0.55], [40, 0.5]]) { const c = document.createElement("canvas"); c.width = c.height = n; const x = c.getContext("2d"), m = Math.min(img.width, img.height); x.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, n, n); const u = c.toDataURL("image/jpeg", q); if (u.length < 12000) { out = u; break; } } Cloud._tc = { k, v: out }; res(out); } catch (e) { res(null); } };
      img.src = src;
    });
  },
  pushProfile(now) {
    if (!Cloud.active() || !Core.hist) return; clearTimeout(Cloud._pp);
    const go = async () => {
      try {
        const s = Cloud.session(), me = Core.me(), stats = Cloud._mine(); if (typeof me.photo === "string" && /^data:image\//.test(me.photo)) { const th = await Cloud.thumb(me.photo); if (th) stats.photo = th; } const sig = JSON.stringify([stats, me.emoji, s.pseudo, new Date().toISOString().slice(0, 10)]);   // la date : au moins une mise à jour par jour (= « vu pour la dernière fois »)
        if (sig === Cloud._last) { Cloud._pe = ""; return; }
        await Cloud.rest("POST", "profiles?on_conflict=user_id", { user_id: s.uid, pseudo: s.pseudo, avatar: me.emoji || "🎲", stats, updated_at: new Date().toISOString() }, { Prefer: "resolution=merge-duplicates,return=minimal" });
        Cloud._last = sig; Cloud._pe = "";
      } catch (e) { Cloud._pe = String((e && e.message) || e).slice(0, 160); /* hors ligne : réessayé plus tard */ }
    };
    if (now) return go(); Cloud._pp = setTimeout(go, 1500);
  },
  // profil d'un autre joueur : ses parties (celles de son compte + celles des autres comptes où son nom apparaît), lisibles par tous les joueurs connectés
  async loadPlayer(uid, nom) {
    const c = Cloud.pc[uid] || (Cloud.pc[uid] = { t: 0, parties: [], err: "", busy: false });
    if (c.busy) return; c.busy = true; c.t = Date.now();
    const sel = "parties?select=data&order=updated_at.desc&limit=2000";
    try {
      const own = await Cloud.rest("GET", sel + "&owner=eq." + uid);
      let other = []; try { other = await Cloud.rest("GET", sel + "&owner=neq." + uid + "&" + encodeURIComponent("data->joueurs") + "=cs." + encodeURIComponent(JSON.stringify([nom]))) || []; } catch (e) {}
      const seen = new Set(); c.parties = [...(own || []), ...other].map(r => r.data).filter(p => p && p.id && Array.isArray(p.joueurs) && Array.isArray(p.manches) && !seen.has(p.id) && seen.add(p.id));
      c.err = "";
    } catch (e) { c.err = "Impossible de charger ses parties (hors ligne ?)."; }
    c.busy = false;
  },
  // toutes les parties d'un jeu (tous les comptes) pour son classement
  async loadGame(jeu) {
    const c = Cloud.gc[jeu] || (Cloud.gc[jeu] = { t: 0, parties: [], err: "", busy: false });
    if (c.busy) return; c.busy = true; c.t = Date.now();
    try {
      const rows = await Cloud.rest("GET", "parties?select=data&limit=3000&" + encodeURIComponent("data->>jeu") + "=eq." + encodeURIComponent(jeu)), seen = new Set();
      c.parties = (rows || []).map(r => r.data).filter(p => p && p.id && Array.isArray(p.joueurs) && Array.isArray(p.manches) && !seen.has(p.id) && seen.add(p.id)); c.err = "";
    } catch (e) { c.err = "Parties des autres comptes indisponibles (hors ligne ?)."; }
    c.busy = false;
  },
  // export complet (lecture seule) : tous les profils + toutes les parties de tous les comptes (lisibles par les joueurs connectés), lues par pages de 1000
  async exportAll() {
    const page = async q => { let out = [], off = 0; for (;;) { const rows = (await Cloud.rest("GET", q + "&limit=1000&offset=" + off)) || []; out = out.concat(rows); if (rows.length < 1000) return out; off += 1000; } };
    const profils = await page("profiles?select=user_id,pseudo,avatar,stats,updated_at&order=user_id");
    const parties = await page("parties?select=owner,id,data,updated_at&order=owner,id");
    return { profils, parties };
  },
  // toutes les parties de tous les comptes (lisibles par les joueurs connectés) : sert au « Classement » commun à tous
  sh: { t: 0, parties: [], busy: false, changed: false },
  async loadShared() {
    if (Cloud.sh.busy) return; Cloud.sh.busy = true; Cloud.sh.t = Date.now();
    try {
      let out = [], off = 0;
      for (;;) { const rows = (await Cloud.rest("GET", "parties?select=data&order=updated_at.desc&limit=1000&offset=" + off)) || []; out = out.concat(rows); if (rows.length < 1000 || off >= 2000) break; off += 1000; }
      const seen = new Set(), np = out.map(r => r.data).filter(p => p && p.id && Array.isArray(p.joueurs) && Array.isArray(p.manches) && !seen.has(p.id) && seen.add(p.id));
      Cloud.sh.changed = np.length !== Cloud.sh.parties.length || (np[0] && Cloud.sh.parties[0] && np[0].id !== Cloud.sh.parties[0].id); Cloud.sh.parties = np;
    } catch (e) { }
    Cloud.sh.busy = false;
  },
  async loadBoard() {
    Cloud.boardT = Date.now();
    try { Cloud.board = await Cloud.rest("GET", "profiles?select=user_id,pseudo,avatar,stats,updated_at&limit=500"); Cloud.boardErr = ""; }
    catch (e) { Cloud.boardErr = Cloud.expired ? "Ta session a expiré : déconnecte-toi puis reconnecte-toi (Plus > Mon compte) pour voir les autres joueurs." : "Impossible de charger le classement : " + String(e.message || e).slice(0, 140); }
    await Cloud.loadBans();
  },
  // ----- bannissements (table « bans » : lisible par les joueurs connectés, écrite seulement par l'admin ; voir supabase.sql) -----
  bans: [], banned: null,
  async loadBans() {
    try {
      const q = "bans?select=user_id,pseudo,reason,banned_at&order=banned_at.desc&limit=500";
      let rows; try { rows = await Cloud.rest("GET", q.replace("banned_at&", "banned_at,until&")); } catch (e) { rows = await Cloud.rest("GET", q); }   // colonne « until » absente = SQL pas encore relancé
      Cloud.bans = (Array.isArray(rows) ? rows : []).filter(b => !b.until || new Date(b.until).getTime() > Date.now());   // un ban temporaire échu ne compte plus
      const s = Cloud.session(), me = s && Cloud.bans.find(b => b.user_id === s.uid); Cloud.banned = me ? { reason: me.reason || "", until: me.until || null } : null;
      if (Array.isArray(Cloud.board) && Cloud.bans.length) { const ids = new Set(Cloud.bans.map(b => b.user_id)); Cloud.board = Cloud.board.filter(p => !ids.has(p.user_id)); }   // les bannis disparaissent du classement
    } catch (e) { /* table absente (SQL pas relancé) ou hors ligne : on ne bloque rien */ }
    Cloud.banBanner();
  },
  // annonce de l'admin : un bandeau en haut de l'appli, que le joueur peut fermer (il ne revient que si une NOUVELLE annonce est publiée)
  async loadAnnonce() {
    try {
      const k = Cloud.cfg(); if (!k) return; const t = Cloud.session() ? await Cloud.token().catch(() => k.key) : k.key;
      const r = await fetch(k.url + "/rest/v1/annonces?select=id,texte&order=created_at.desc&limit=1", { headers: { apikey: k.key, Authorization: "Bearer " + t } });
      if (!r.ok) return; const l = await r.json(); Cloud.ann = (l && l[0]) || null; Cloud.annBar();
    } catch (e) { }
  },
  annBar() {
    try {
      const old = document.getElementById("annBar"); if (old) old.remove();
      const a = Cloud.ann; if (!a || !a.id) return; let seen = ""; try { seen = localStorage.getItem("sm_ann_seen") || ""; } catch (e) { }
      if (String(seen) === String(a.id)) return; const r = document.getElementById("root"); if (!r) return;
      const d = document.createElement("div"); d.id = "annBar"; d.setAttribute("role", "status");
      const s = document.createElement("span"); s.textContent = "📣 " + String(a.texte).slice(0, 400);
      const b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", "Fermer l'annonce"); b.textContent = "✖";
      b.onclick = () => { try { localStorage.setItem("sm_ann_seen", String(a.id)); } catch (e) { } d.remove(); };
      d.append(s, b); r.parentNode.insertBefore(d, r);
    } catch (e) { }
  },
  banBanner() {
    try {
      const old = document.getElementById("banBar"); if (old) old.remove();
      if (!Cloud.banned || !Cloud.active()) return; const r = document.getElementById("root"); if (!r) return;
      const d = document.createElement("div"); d.id = "banBar"; d.setAttribute("role", "alert");
      d.textContent = "🚫 Ton compte est suspendu : tes parties ne sont plus enregistrées en ligne et tu n'apparais plus dans le classement." + (Cloud.banned.until ? " Fin de la suspension : " + new Date(Cloud.banned.until).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) + "." : "") + (Cloud.banned.reason ? " Motif : " + String(Cloud.banned.reason).slice(0, 120) : "");
      r.parentNode.insertBefore(d, r);
    } catch (e) { }
  }
};
try { window.addEventListener("load", () => { setTimeout(() => { try { Cloud.loadAnnonce(); } catch (e) { } }, 1800); setInterval(() => { try { if (!document.hidden) Cloud.loadAnnonce(); } catch (e) { } }, 600000); }); } catch (e) { }
try { window.addEventListener("load", () => setTimeout(() => { try { Cloud.pushProfile(); } catch (e) { } }, 6000)); } catch (e) { }

// retour du lien « mot de passe oublié » : Supabase renvoie vers l'appli avec #access_token=…&type=recovery → on connecte la personne puis on lui propose un nouveau mot de passe
(function () {
  try {
    const h = location.hash || ""; if (!/access_token=/.test(h) || !/type=recovery/.test(h)) return;
    const q = new URLSearchParams(h.replace(/^#\/?/, "")), tok = q.get("access_token"); if (!tok) return;
    let pl = {}; try { pl = JSON.parse(atob(tok.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))); } catch (e) { }
    history.replaceState(null, "", location.pathname + location.search + "#/compte");
    const d = { access_token: tok, refresh_token: q.get("refresh_token") || "", expires_in: Number(q.get("expires_in")) || 3600, user: { id: pl.sub, user_metadata: pl.user_metadata || {} } };
    Cloud.resetMode = true;
    window.addEventListener("load", () => setTimeout(async () => { try { await Cloud._after(d, (pl.user_metadata || {}).pseudo || null); } catch (e) { Cloud.msg = "Lien invalide ou expiré : refais « Mot de passe oublié »."; Cloud.resetMode = false; } try { draw(); } catch (e) { } }, 400));
  } catch (e) { }
})();
