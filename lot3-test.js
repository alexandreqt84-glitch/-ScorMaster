// Test lot 3 (v2.27.0) : signalements, scores suspects, stats du site — faux Supabase par interception réseau.
const { chromium } = require("playwright"), { spawn } = require("child_process"), fs = require("fs"), path = require("path"), os = require("os");
const root = process.argv[2]; let bad = 0; const ok = (n, c, x) => { if (!c) bad++; console.log((c ? "OK   " : "FAIL ") + n + (c ? "" : " -> " + x)); };
(async () => {
  const dd = fs.mkdtempSync(path.join(os.tmpdir(), "sm-"));
  const c = spawn("node", [path.join(root, "server/server.js")], { env: { ...process.env, PORT: 3133, DATA_DIR: dd } });
  await new Promise(r => c.stdout.on("data", d => /prêt/.test(d) && r()));
  const SB = "https://fake.supabase.co", UID = "11111111-1111-1111-1111-111111111111", BOB = "22222222-2222-2222-2222-222222222222", EVE = "33333333-3333-3333-3333-333333333333";
  const now = new Date().toISOString(), db = { sig: [{ id: 1, cible: BOB, cible_pseudo: "Bob", reporter: EVE, reporter_pseudo: "Eve", motif: "Spam ou faux compte", created_at: now, traite: false }], sigPost: [], parties: [{ owner: BOB, id: "p1", updated_at: now, data: { id: "p1", gid: "belote", date: now, joueurs: ["A", "B"], manches: [[10, 20], [999999, 5]], fini: true } }, { owner: EVE, id: "p2", updated_at: now, data: { id: "p2", gid: "skyjo", date: now, joueurs: ["A", "B"], manches: [[1, 2]], fini: true } }], vis: [{ vid: "v1", user_id: BOB, first: now, last: now, n: 2 }, { vid: "v2", user_id: null, first: now, last: now, n: 1 }], bans: [{ user_id: EVE, pseudo: "Eve", reason: "vieux ban", banned_at: new Date().toISOString(), until: new Date(Date.now() - 36e5).toISOString() }], noirs: [{ mot: "zut", added_at: new Date().toISOString() }], rpc: [], noirReq: [],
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
  await pg.goto("http://127.0.0.1:3133/");
  await pg.evaluate(([hh, uid, sb]) => { localStorage.setItem("sm_admin_v1", JSON.stringify({ auth: true, on: true, h: hh.slice(0, 12), o: {}, seen: Date.now() })); localStorage.setItem("sm_cloud_cfg", JSON.stringify({ url: sb, key: "anon-key" })); localStorage.setItem("sm_session", JSON.stringify({ access: "tok", refresh: "r", exp: Date.now() + 36e5, uid, pseudo: "Admin" })); localStorage.setItem("sm_uid", uid); }, [cfg.hash, UID, SB]);

  // 1) signaler
  await pg.goto("http://127.0.0.1:3133/#/joueur/u:" + BOB); await pg.reload(); await pg.waitForTimeout(3500);
  let t = await pg.textContent("#root");
  ok("fiche d'un joueur : carte Signaler présente", /Signaler ce joueur/.test(t) && await pg.locator("#sigMotif").count() === 1, t.slice(0, 200));
  await pg.selectOption("#sigMotif", "Triche / score truqué"); await pg.click('button[data-a="sigsend"]'); await pg.waitForTimeout(1200);
  ok("signalement envoyé (cible, motif, pseudo)", db.sigPost.length === 1 && db.sigPost[0].cible === BOB && db.sigPost[0].motif === "Triche / score truqué" && db.sigPost[0].cible_pseudo === "Bob", JSON.stringify(db.sigPost));
  t = await pg.textContent("#root"); ok("confirmation affichée", /Signalement envoyé/.test(t), t.slice(-200));
  await pg.goto("http://127.0.0.1:3133/#/profil"); await pg.waitForTimeout(800); t = await pg.textContent("#root"); ok("pas de carte Signaler sur mon propre profil", !/Signaler ce joueur/.test(t));
  // 2) admin signalements
  await pg.goto("http://127.0.0.1:3133/#/admin"); await pg.waitForTimeout(800); t = await pg.textContent("#root");
  ok("menu admin : 3 nouvelles entrées", /Signalements/.test(t) && /Scores suspects/.test(t) && /Stats du site/.test(t), t.slice(0, 300));
  await pg.goto("http://127.0.0.1:3133/#/admin/signalements"); await pg.waitForTimeout(1500); t = await pg.textContent("#root");
  ok("liste : signalement de Bob par Eve", /Bob/.test(t) && /Eve/.test(t) && /Spam ou faux compte/.test(t) && /1 à traiter/.test(t), t.slice(0, 300));
  await pg.click('button[data-a="sigdone"]'); await pg.waitForTimeout(1500);
  ok("marqué traité", db.sig[0].traite === true); t = await pg.textContent("#root"); ok("compteur à 0", /0 à traiter/.test(t), t.slice(0, 200));
  await pg.click('button[data-a="sigdel"]'); await pg.waitForTimeout(1200); ok("supprimé", db.sig.length === 0);
  // 3) suspects
  await pg.goto("http://127.0.0.1:3133/#/admin/suspects"); await pg.waitForTimeout(1800); t = await pg.textContent("#root");
  ok("suspects : la partie à 999999 est signalée, pas l'autre", /score énorme/.test(t) && /belote/.test(t) && !/skyjo/.test(t) && /Scores suspects\s*\(1\)/.test(t), t.slice(0, 400));
  // 4) stats
  await pg.goto("http://127.0.0.1:3133/#/admin/stats"); await pg.waitForTimeout(2500); t = await pg.textContent("#root");
  ok("stats : sections et chiffres", /Stats du site/.test(t) && /Visiteurs par jour/.test(t) && /Jeux les plus joués/.test(t) && /belote/.test(t) && /skyjo/.test(t), t.slice(0, 500));
  ok("stats : 2 appareils, 2 parties", /Appareils connus\s*2/.test(t) && /Parties lues \(récentes\)\s*2/.test(t), t.slice(0, 300));
  // 5) non-admin : pas d'accès aux pages
  await pg.evaluate(() => { const k = "sm_admin_v1", a = JSON.parse(localStorage.getItem(k)); a.auth = false; localStorage.setItem(k, JSON.stringify(a)); });
  await pg.goto("http://127.0.0.1:3133/#/admin/stats"); await pg.reload(); await pg.waitForTimeout(1500); t = await pg.textContent("#root");
  ok("sans autorisation admin : pas de stats", !/Visiteurs par jour/.test(t), t.slice(0, 200));
  ok("aucune erreur JS", errs.length === 0, errs.join(" | "));
  await br.close(); c.kill(); console.log(bad ? "ÉCHECS : " + bad : "TOUT OK"); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
