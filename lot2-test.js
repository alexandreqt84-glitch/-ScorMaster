// Test lot 2 (v2.26.0) : ban temporaire, pseudos interdits, gestion des comptes — faux Supabase par interception réseau.
const { chromium } = require("playwright"), { spawn } = require("child_process"), fs = require("fs"), path = require("path"), os = require("os");
const root = process.argv[2]; let bad = 0; const ok = (n, c, x) => { if (!c) bad++; console.log((c ? "OK   " : "FAIL ") + n + (c ? "" : " -> " + x)); };
(async () => {
  const dd = fs.mkdtempSync(path.join(os.tmpdir(), "sm-"));
  const c = spawn("node", [path.join(root, "server/server.js")], { env: { ...process.env, PORT: 3132, DATA_DIR: dd } });
  await new Promise(r => c.stdout.on("data", d => /prêt/.test(d) && r()));
  const SB = "https://fake.supabase.co", UID = "11111111-1111-1111-1111-111111111111", BOB = "22222222-2222-2222-2222-222222222222", EVE = "33333333-3333-3333-3333-333333333333";
  const db = { bans: [{ user_id: EVE, pseudo: "Eve", reason: "vieux ban", banned_at: new Date().toISOString(), until: new Date(Date.now() - 36e5).toISOString() }], noirs: [{ mot: "zut", added_at: new Date().toISOString() }], rpc: [], noirReq: [],
    profiles: [{ user_id: UID, pseudo: "Admin", stats: {}, updated_at: new Date().toISOString() }, { user_id: BOB, pseudo: "Bob", stats: {}, updated_at: new Date().toISOString() }, { user_id: EVE, pseudo: "Eve", stats: {}, updated_at: new Date().toISOString() }] };
  const br = await chromium.launch(), ctx = await br.newContext({ viewport: { width: 400, height: 800 }, serviceWorkers: "block" }), pg = await ctx.newPage(); const errs = [];
  pg.on("requestfailed", r => console.log("REQFAIL", r.url().slice(0,90), r.failure() && r.failure().errorText)); pg.on("pageerror", e => errs.push(String(e))); let prompts = []; pg.on("dialog", d => { if (d.type() === "prompt") { const v = prompts.length ? prompts.shift() : d.defaultValue(); d.accept(v); } else d.accept(); });
  await ctx.route("**/config.js", r => r.fulfill({ contentType: "application/javascript", body: 'window.SM_CLOUD={url:"' + SB + '",key:"anon-key"};' }));   // jamais la vraie base
  await ctx.route(SB + "/**", async route => {
    const rq = route.request(), u = new URL(rq.url()), p = u.pathname, m = rq.method(), h = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };
    const J = (b, s = 200) => route.fulfill({ status: s, headers: { ...h, "Content-Type": "application/json" }, body: JSON.stringify(b) });
    if (m === "OPTIONS") return route.fulfill({ status: 204, headers: h });
    if (p.endsWith("/rpc/ping_visit")) return J({ ok: true, banned: false, reason: "" });
    if (p.endsWith("/rpc/pseudo_ok")) { const b = JSON.parse(rq.postData()); db.noirReq.push(b.p); return J(!db.noirs.some(n => String(b.p).toLowerCase().includes(n.mot))); }
    if (/\/rpc\/admin_/.test(p)) { const b = JSON.parse(rq.postData()); db.rpc.push([p.split("/").pop(), b]); if (/delete/.test(p)) db.profiles = db.profiles.filter(x => x.user_id !== b.p_uid); if (/rename/.test(p)) db.profiles.find(x => x.user_id === b.p_uid).pseudo = b.p_pseudo; return J({ ok: true }); }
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
  await pg.goto("http://127.0.0.1:3132/");
  await pg.evaluate(([hh, uid, sb]) => { localStorage.setItem("sm_admin_v1", JSON.stringify({ auth: true, on: true, h: hh.slice(0, 12), o: {}, seen: Date.now() })); localStorage.setItem("sm_cloud_cfg", JSON.stringify({ url: sb, key: "anon-key" })); localStorage.setItem("sm_session", JSON.stringify({ access: "tok", refresh: "r", exp: Date.now() + 36e5, uid, pseudo: "Admin" })); localStorage.setItem("sm_uid", uid); }, [cfg.hash, UID, SB]);

  // 1) ban temporaire
  await pg.goto("http://127.0.0.1:3132/#/admin/bans"); await pg.reload(); await pg.waitForTimeout(3000);
  let t = await pg.textContent("#root");
  ok("page Bannis : le ban échu (Eve) n'est plus listé comme actif", /Bannis\s*\(0\)/.test(t) && /Personne n'est banni/.test(t), t.slice(0, 300));
  ok("menu de durée présent", await pg.locator("#admBanDur").count() === 1);
  await pg.selectOption("#admBanDur", "24");
  await pg.fill("#admReason", "spam");
  const bobBtn = pg.locator('button[data-a="admban"][data-v="' + BOB + '"]'); ok("bouton Bannir Bob visible", await bobBtn.count() === 1);
  await bobBtn.click(); await pg.waitForTimeout(1500);
  const bb = db.bans.find(b => b.user_id === BOB);
  ok("ban temporaire enregistré avec until ≈ +24 h", bb && bb.until && Math.abs(new Date(bb.until).getTime() - (Date.now() + 864e5)) < 120000 && bb.reason === "spam", JSON.stringify(bb));
  t = await pg.textContent("#root");
  ok("liste affiche « jusqu'au » pour Bob", /Bob/.test(t) && /jusqu'au/.test(t), t.slice(0, 400));
  await pg.selectOption("#admBanDur", "0").catch(() => { });
  // Eve : ban définitif
  await pg.locator('button[data-a="admban"][data-v="' + EVE + '"]').click(); await pg.waitForTimeout(1500);
  const eb = db.bans.find(b => b.user_id === EVE); ok("ban définitif (until null) remplace l'ancien ban échu", eb && eb.until === null, JSON.stringify(eb));
  t = await pg.textContent("#root"); ok("Eve listée « définitif »", /définitif/.test(t), t.slice(0, 400));
  // un ban temporaire échu côté client ne s'applique pas
  const exp = await pg.evaluate(() => { Cloud.bans = []; return 1; }); await pg.evaluate(async () => { await Cloud.loadBans(); });
  const act = await pg.evaluate(() => Cloud.bans.map(b => b.user_id));
  ok("loadBans garde les bans actifs", act.length === 2, JSON.stringify(act));
  // bandeau du banni (se connecter comme Bob)
  await pg.evaluate(([bob]) => { const s = JSON.parse(localStorage.getItem("sm_session")); s.uid = bob; s.pseudo = "Bob"; localStorage.setItem("sm_session", JSON.stringify(s)); }, [BOB]);
  await pg.evaluate(async () => { await Cloud.loadBans(); }); await pg.waitForTimeout(300);
  const bar = await pg.evaluate(() => (document.getElementById("banBar") || {}).textContent || "");
  ok("bandeau du banni avec date de fin et motif", /Fin de la suspension/.test(bar) && /spam/.test(bar), bar);
  await pg.evaluate(([uid]) => { const s = JSON.parse(localStorage.getItem("sm_session")); s.uid = uid; s.pseudo = "Admin"; localStorage.setItem("sm_session", JSON.stringify(s)); }, [UID]);
  await pg.evaluate(async () => { await Cloud.loadBans(); });

  // 2) liste noire
  await pg.goto("http://127.0.0.1:3132/#/admin/noirs"); await pg.waitForTimeout(1500);
  t = await pg.textContent("#root"); ok("page Pseudos interdits : mot « zut » listé", /zut/.test(t) && /Pseudos interdits/.test(t), t.slice(0, 300));
  await pg.fill("#admNoir", "  Caca "); await pg.click('button[data-a="admnoiradd"]'); await pg.waitForTimeout(1200);
  ok("mot ajouté en minuscules, sans espaces", db.noirs.some(n => n.mot === "caca"), JSON.stringify(db.noirs));
  await pg.fill("#admNoir", "<b>"); await pg.click('button[data-a="admnoiradd"]'); await pg.waitForTimeout(500);
  t = await pg.textContent("#root"); ok("mot invalide refusé", /Mot invalide/.test(t) && !db.noirs.some(n => n.mot === "<b>"), t.slice(0, 300));
  await pg.locator('button[data-a="admnoirdel"][data-v="zut"]').click(); await pg.waitForTimeout(1000);
  ok("mot retiré", !db.noirs.some(n => n.mot === "zut"), JSON.stringify(db.noirs));
  // contrôle à l'inscription
  const r1 = await pg.evaluate(async () => { try { await Cloud.signup("SuperCaca", "secret1"); return "passé"; } catch (e) { return e.message; } });
  ok("inscription refusée si le pseudo contient un mot interdit", /pas autorisé/.test(r1) && db.noirReq.includes("SuperCaca"), r1);
  const r2 = await pg.evaluate(async () => Cloud.pseudoOk("Gentil"));
  ok("pseudo normal accepté", r2 === true, String(r2));

  // 3) gestion des comptes
  await pg.goto("http://127.0.0.1:3132/#/admin/comptes"); await pg.waitForTimeout(1500);
  ok("pas de boutons de gestion sur MON compte", await pg.locator('button[data-a="admcptdel"][data-v="' + UID + '"]').count() === 0);
  ok("boutons ✏️ ♻️ 🗑️ pour Bob", await pg.locator('button[data-v="' + BOB + '"]').count() >= 3);
  prompts = ["Robert"]; await pg.locator('button[data-a="admcptren"][data-v="' + BOB + '"]').click(); await pg.waitForTimeout(1500);
  const rn = db.rpc.find(x => x[0] === "admin_rename_account");
  ok("renommage : RPC avec pseudo + e-mail interne normalisé", rn && rn[1].p_pseudo === "Robert" && rn[1].p_email === "robert@scoremaster.app" && rn[1].p_uid === BOB, JSON.stringify(rn));
  await pg.locator('button[data-a="admcptrst"][data-v="' + BOB + '"]').click(); await pg.waitForTimeout(1200);
  ok("remise à zéro : RPC appelée", db.rpc.some(x => x[0] === "admin_reset_account" && x[1].p_uid === BOB), JSON.stringify(db.rpc));
  prompts = ["mauvais"]; await pg.locator('button[data-a="admcptdel"][data-v="' + BOB + '"]').click(); await pg.waitForTimeout(800);
  ok("suppression annulée si le pseudo tapé est faux", !db.rpc.some(x => x[0] === "admin_delete_account"), JSON.stringify(db.rpc));
  prompts = ["Robert"]; await pg.locator('button[data-a="admcptdel"][data-v="' + BOB + '"]').click(); await pg.waitForTimeout(1500);
  ok("suppression avec le bon pseudo : RPC appelée", db.rpc.some(x => x[0] === "admin_delete_account" && x[1].p_uid === BOB), JSON.stringify(db.rpc));
  t = await pg.textContent("#root"); ok("Robert n'apparaît plus dans la liste", !/Robert/.test(t), t.slice(0, 300));
  // menu admin
  await pg.goto("http://127.0.0.1:3132/#/admin"); await pg.waitForTimeout(800);
  t = await pg.textContent("#root"); ok("menu admin : entrée Pseudos interdits", /Pseudos interdits/.test(t), t.slice(0, 300));
  ok("aucune erreur JS", errs.length === 0, errs.join(" | "));
  await br.close(); c.kill(); console.log(bad ? "ÉCHECS : " + bad : "TOUT OK"); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
