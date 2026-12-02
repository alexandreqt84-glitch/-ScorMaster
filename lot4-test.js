// Test lot 4 (v2.28.0) : e-mail facultatif, mot de passe oublié — faux Supabase par interception réseau.
const { chromium } = require("playwright"), { spawn } = require("child_process"), fs = require("fs"), path = require("path"), os = require("os");
const root = process.argv[2]; let bad = 0; const ok = (n, c, x) => { if (!c) bad++; console.log((c ? "OK   " : "FAIL ") + n + (c ? "" : " -> " + x)); };
(async () => {
  const dd = fs.mkdtempSync(path.join(os.tmpdir(), "sm-"));
  const c = spawn("node", [path.join(root, "server/server.js")], { env: { ...process.env, PORT: 3134, DATA_DIR: dd } });
  await new Promise(r => c.stdout.on("data", d => /prêt/.test(d) && r()));
  const SB = "https://fake.supabase.co", UID = "11111111-1111-1111-1111-111111111111", BOB = "22222222-2222-2222-2222-222222222222", EVE = "33333333-3333-3333-3333-333333333333";
  const now = new Date().toISOString(), db = { auth: [], dispo: [], sig: [{ id: 1, cible: BOB, cible_pseudo: "Bob", reporter: EVE, reporter_pseudo: "Eve", motif: "Spam ou faux compte", created_at: now, traite: false }], sigPost: [], parties: [{ owner: BOB, id: "p1", updated_at: now, data: { id: "p1", gid: "belote", date: now, joueurs: ["A", "B"], manches: [[10, 20], [999999, 5]], fini: true } }, { owner: EVE, id: "p2", updated_at: now, data: { id: "p2", gid: "skyjo", date: now, joueurs: ["A", "B"], manches: [[1, 2]], fini: true } }], vis: [{ vid: "v1", user_id: BOB, first: now, last: now, n: 2 }, { vid: "v2", user_id: null, first: now, last: now, n: 1 }], bans: [{ user_id: EVE, pseudo: "Eve", reason: "vieux ban", banned_at: new Date().toISOString(), until: new Date(Date.now() - 36e5).toISOString() }], noirs: [{ mot: "zut", added_at: new Date().toISOString() }], rpc: [], noirReq: [],
    profiles: [{ user_id: UID, pseudo: "Admin", stats: {}, updated_at: new Date().toISOString() }, { user_id: BOB, pseudo: "Bob", stats: {}, updated_at: new Date().toISOString() }, { user_id: EVE, pseudo: "Eve", stats: {}, updated_at: new Date().toISOString() }] };
  const br = await chromium.launch(), ctx = await br.newContext({ viewport: { width: 400, height: 800 }, serviceWorkers: "block" }), pg = await ctx.newPage(); const errs = [];
  pg.on("requestfailed", r => console.log("REQFAIL", r.url().slice(0,90), r.failure() && r.failure().errorText)); pg.on("pageerror", e => errs.push(String(e))); let prompts = []; pg.on("dialog", d => { if (d.type() === "prompt") { const v = prompts.length ? prompts.shift() : d.defaultValue(); d.accept(v); } else d.accept(); });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "application/javascript", body: 'window.SM_CLOUD={url:"' + SB + '",key:"anon-key"};' }));   // jamais la vraie base
  await ctx.route(SB + "/**", async route => {
    const rq = route.request(), u = new URL(rq.url()), p = u.pathname, m = rq.method(), h = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };
    const J = (b, s = 200) => route.fulfill({ status: s, headers: { ...h, "Content-Type": "application/json" }, body: JSON.stringify(b) });
    if (m === "OPTIONS") return route.fulfill({ status: 204, headers: h });
    if (p.includes("/auth/v1/")) {
      const b = rq.postData() ? JSON.parse(rq.postData()) : {}; db.auth.push([m, p.split("/auth/v1/")[1] + u.search, b]);
      if (p.endsWith("/signup") || p.endsWith("/token")) return J({ access_token: "tok", refresh_token: "r", expires_in: 3600, user: { id: UID, user_metadata: { pseudo: (b.data && b.data.pseudo) || "Alice" } } });
      return J({});
    }
    if (p.endsWith("/rpc/pseudo_dispo")) { db.dispo.push(JSON.parse(rq.postData()).p); return J(true); }
    if (p.endsWith("/rpc/ping_visit")) return J({ ok: true, banned: false, reason: "" });
    if (p.endsWith("/rpc/pseudo_ok")) { const b = JSON.parse(rq.postData()); db.noirReq.push(b.p); return J(!db.noirs.some(n => String(b.p).toLowerCase().includes(n.mot))); }
    if (/\/rpc\/admin_/.test(p)) { const b = JSON.parse(rq.postData()); db.rpc.push([p.split("/").pop(), b]); if (/delete/.test(p)) db.profiles = db.profiles.filter(x => x.user_id !== b.p_uid); if (/rename/.test(p)) db.profiles.find(x => x.user_id === b.p_uid).pseudo = b.p_pseudo; return J({ ok: true }); }
    if (p.endsWith("/rest/v1/signalements")) {
      if (m === "GET") return J(db.sig);
      if (m === "POST") { const b = JSON.parse(rq.postData()); db.sigPost.push(b); return route.fulfill({ status: 201, headers: h }); }
      if (m === "PATCH") { const id = Number((u.search.match(/id=eq\.(\d+)/) || [])[1]); Object.assign(db.sig.find(x => x.id === id), JSON.parse(rq.postData())); return route.fulfill({ status: 204, headers: h }); }
      if (m === "DELETE") { const id = Number((u.search.match(/id=eq\.(\d+)/) || [])[1]); db.sig = db.sig.filter(x => x.id !== id); return route.fulfill({ status: 204, headers: h }); }
    }
    if (p.endsWith("/rest/v1/parties")) return J(db.parties);
    if (p.endsWith("/rest/v1/visiteurs")) return J(db.vis);
    if (p.endsWith("/rest/v1/admins")) return J([{ user_id: UID }]);
    if (p.endsWith("/rest/v1/profiles")) return J(db.profiles);
    if (p.endsWith("/rest/v1/pseudo_noirs")) {
      if (m === "GET") return J(db.noirs);
      if (m === "POST") { const b = JSON.parse(rq.postData()); if (!db.noirs.some(n => n.mot === b.mot)) db.noirs.push({ mot: b.mot, added_at: new Date().toISOString() }); return route.fulfill({ status: 201, headers: h }); }
      if (m === "DELETE") { const id = decodeURIComponent((u.search.match(/mot=eq\.([^&]+)/) || [])[1]); db.noirs = db.noirs.filter(n => n.mot !== id); return route.fulfill({ status: 204, headers: h }); }
    }
    if (p.endsWith("/rest/v1/bans")) {
      if (m === "GET") return J(db.bans);
      if (m === "POST") { const b = JSON.parse(rq.postData()); db.bans = db.bans.filter(x => x.user_id !== b.user_id); db.bans.push({ ...b, banned_at: new Date().toISOString() }); return route.fulfill({ status: 201, headers: h }); }
      if (m === "DELETE") { const id = decodeURIComponent((u.search.match(/user_id=eq\.([^&]+)/) || [])[1]); db.bans = db.bans.filter(b => b.user_id !== id); return route.fulfill({ status: 204, headers: h }); }
    }
    if (p.includes("/rest/v1/")) return J([]);
    return J({});
  });
  const cfg = JSON.parse(fs.readFileSync(path.join(root, "server/public/admin-config.js"), "utf8").match(/\{.*\}/)[0]);
  await pg.goto("http://127.0.0.1:3134/");
  await pg.evaluate(([hh, uid, sb]) => { localStorage.setItem("sm_admin_v1", JSON.stringify({ auth: true, on: true, h: hh.slice(0, 12), o: {}, seen: Date.now() })); localStorage.setItem("sm_cloud_cfg", JSON.stringify({ url: sb, key: "anon-key" })); localStorage.setItem("sm_session", JSON.stringify({ access: "tok", refresh: "r", exp: Date.now() + 36e5, uid, pseudo: "Admin" })); localStorage.setItem("sm_uid", uid); }, [cfg.hash, UID, SB]);

  const lastAuth = f => db.auth.filter(x => f(x)).pop();
  const jwt = "h." + Buffer.from(JSON.stringify({ sub: UID, user_metadata: { pseudo: "Alice" } })).toString("base64url") + ".s";
  // pas de session admin ici : on part déconnecté
  await pg.goto("http://127.0.0.1:3134/#/compte"); await pg.waitForTimeout(1200);
  await pg.evaluate(() => { localStorage.clear(); });
  await pg.reload(); await pg.waitForTimeout(1500);
  let t = await pg.textContent("#root");
  ok("page compte : e-mail facultatif + mot de passe oublié", /facultatif/.test(t) && /Mot de passe oublié/.test(t) && await pg.locator("#cMail").count() === 1, t.slice(0, 300));
  // inscription avec e-mail
  await pg.fill("#cPseudo", "Alice"); await pg.fill("#cPass", "secret12"); await pg.fill("#cMail", "Alice@Mail.com"); await pg.click('button[data-a="signup"]'); await pg.waitForTimeout(2500);
  const su = lastAuth(x => /^signup/.test(x[1]));
  ok("inscription : e-mail réel (minuscules) utilisé + pseudo en métadonnées", su && su[2].email === "alice@mail.com" && su[2].data.pseudo === "Alice", JSON.stringify(su));
  ok("pseudo_dispo appelé", db.dispo.includes("Alice"), JSON.stringify(db.dispo));
  t = await pg.textContent("#root"); ok("connecté après inscription", /Mon compte/.test(t) && /Alice/.test(t) && /E-mail de récupération/.test(t), t.slice(0, 300));
  // ajout d'un e-mail
  await pg.fill("#cAddMail", "nouveau@mail.com"); await pg.click('button[data-a="caddmail"]'); await pg.waitForTimeout(1200);
  const ae = lastAuth(x => x[0] === "PUT" && x[1] === "user" && x[2].email); ok("ajout d'e-mail : PUT /user {email}", ae && ae[2].email === "nouveau@mail.com", JSON.stringify(db.auth.slice(-3)));
  t = await pg.textContent("#root"); ok("message d'ajout affiché", /E-mail enregistré/.test(t), t.slice(-300));
  // déconnexion puis connexion par e-mail et par pseudo
  await pg.click('button[data-a="logout"]'); await pg.waitForTimeout(800);
  await pg.fill("#cPseudo", "Bob@Mail.com"); await pg.fill("#cPass", "secret12"); await pg.click('button[data-a="login"]'); await pg.waitForTimeout(2000);
  let lg = lastAuth(x => /^token/.test(x[1])); ok("connexion par e-mail : e-mail envoyé tel quel (minuscules)", lg && lg[2].email === "bob@mail.com", JSON.stringify(lg));
  await pg.click('button[data-a="logout"]'); await pg.waitForTimeout(800);
  await pg.fill("#cPseudo", "Éloïse"); await pg.fill("#cPass", "secret12"); await pg.click('button[data-a="login"]'); await pg.waitForTimeout(2000);
  lg = lastAuth(x => /^token/.test(x[1])); ok("connexion par pseudo : e-mail interne", lg && lg[2].email === "eloise@scoremaster.app", JSON.stringify(lg));
  await pg.click('button[data-a="logout"]'); await pg.waitForTimeout(800);
  // mot de passe oublié
  await pg.click('button[data-a="cforgot"]'); await pg.waitForTimeout(500); t = await pg.textContent("#root"); ok("oublié sans e-mail : message d'aide", /Écris ton e-mail/.test(t), t.slice(-200));
  await pg.fill("#cMail", "alice@mail.com"); await pg.click('button[data-a="cforgot"]'); await pg.waitForTimeout(1200);
  const rc = lastAuth(x => /^recover/.test(x[1])); ok("recover appelé avec l'e-mail + redirection vers l'appli", rc && rc[2].email === "alice@mail.com" && /^http:\/\/127\.0\.0\.1:3134\//.test(rc[2].redirect_to), JSON.stringify(rc));
  t = await pg.textContent("#root"); ok("message neutre affiché", /Si un compte existe/.test(t), t.slice(-250));
  // retour du lien
  await pg.goto("http://127.0.0.1:3134/#access_token=" + jwt + "&refresh_token=r2&expires_in=3600&type=recovery"); await pg.reload(); await pg.waitForTimeout(3000);
  t = await pg.textContent("#root"); const hh = await pg.evaluate(() => location.hash);
  ok("lien de récupération : formulaire nouveau mot de passe, jeton retiré de l'adresse", /Nouveau mot de passe/.test(t) && !/access_token/.test(hh), hh + " | " + t.slice(0, 200));
  await pg.fill("#cNew", "123"); await pg.click('button[data-a="cnewpw"]'); await pg.waitForTimeout(600); t = await pg.textContent("#root"); ok("mot de passe trop court refusé", /au moins 6/.test(t), t.slice(-200));
  await pg.fill("#cNew", "nouveau-mdp"); await pg.click('button[data-a="cnewpw"]'); await pg.waitForTimeout(1500);
  const pw = lastAuth(x => x[0] === "PUT" && x[2].password); ok("PUT /user {password}", pw && pw[2].password === "nouveau-mdp", JSON.stringify(db.auth.slice(-3)));
  t = await pg.textContent("#root"); ok("retour sur Mon compte, connecté", /Mon compte/.test(t) && !/Nouveau mot de passe/.test(t), t.slice(0, 200));
  ok("aucune erreur JS", errs.length === 0, errs.join(" | "));
  await br.close(); c.kill(); console.log(bad ? "ÉCHECS : " + bad : "TOUT OK"); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
