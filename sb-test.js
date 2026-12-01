const { chromium } = require("playwright"), { spawn } = require("child_process"), fs = require("fs"), path = require("path"), os = require("os");
const root = process.argv[2]; let bad = 0; const ok = (n, c, x) => { if (!c) bad++; console.log((c ? "OK   " : "FAIL ") + n + (c ? "" : " -> " + x)); };
(async () => {
  const dd = fs.mkdtempSync(path.join(os.tmpdir(), "sm-"));
  const c = spawn("node", [path.join(root, "server/server.js")], { env: { ...process.env, PORT: 3131, DATA_DIR: dd } });
  await new Promise(r => c.stdout.on("data", d => /prêt/.test(d) && r()));
  const SB = "https://fake.supabase.co", UID = "11111111-1111-1111-1111-111111111111", BOB = "22222222-2222-2222-2222-222222222222";
  const db = { visiteurs: [
    { vid: "vadmin000001", user_id: UID, pseudo: "Admin", dev: "Linux · Chrome", ip: "1.1.1.1", first: new Date().toISOString(), last: new Date().toISOString(), n: 3, banned: false, reason: null },
    { vid: "vbob00000001", user_id: BOB, pseudo: "Bob<img src=x onerror=window.__x=1>", dev: "iOS · Safari", ip: "2.2.2.2", first: new Date(Date.now() - 864e5 * 3).toISOString(), last: new Date(Date.now() - 36e5).toISOString(), n: 5, banned: false, reason: null },
    { vid: "vanon0000001", user_id: null, pseudo: null, dev: "Android · Chrome", ip: "3.3.3.3", first: new Date().toISOString(), last: new Date(Date.now() - 36e5 * 30).toISOString(), n: 1, banned: false, reason: null } ], bans: [], pings: [] };
  const br = await chromium.launch(), ctx = await br.newContext({ viewport: { width: 400, height: 800 } }), pg = await ctx.newPage(); const errs = [];
  pg.on("pageerror", e => errs.push(String(e))); pg.on("dialog", d => d.accept());
  await ctx.route(SB + "/**", async route => {
    const rq = route.request(), u = new URL(rq.url()), p = u.pathname, m = rq.method(), h = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };
    const J = (b, s = 200) => route.fulfill({ status: s, headers: { ...h, "Content-Type": "application/json" }, body: JSON.stringify(b) });
    if (m === "OPTIONS") return route.fulfill({ status: 204, headers: h });
    if (p.endsWith("/rpc/ping_visit")) { db.pings.push(JSON.parse(rq.postData())); return J({ ok: true, banned: false, reason: "" }); }
    if (p.endsWith("/rest/v1/admins")) return J([{ user_id: UID }]);
    if (p.endsWith("/rest/v1/visiteurs")) {
      const id = (u.search.match(/vid=eq\.([^&]+)/) || [])[1];
      if (m === "GET") return J(db.visiteurs);
      if (m === "PATCH") { const v = db.visiteurs.find(x => x.vid === decodeURIComponent(id)); Object.assign(v, JSON.parse(rq.postData())); return route.fulfill({ status: 204, headers: h }); }
      if (m === "DELETE") { db.visiteurs = db.visiteurs.filter(x => x.vid !== decodeURIComponent(id)); return route.fulfill({ status: 204, headers: h }); }
    }
    if (p.endsWith("/rest/v1/bans")) {
      if (m === "GET") return J(db.bans);
      if (m === "POST") { db.bans.push({ ...JSON.parse(rq.postData()), banned_at: new Date().toISOString() }); return route.fulfill({ status: 201, headers: h }); }
      if (m === "DELETE") { const id = decodeURIComponent((u.search.match(/user_id=eq\.([^&]+)/) || [])[1]); db.bans = db.bans.filter(b => b.user_id !== id); return route.fulfill({ status: 204, headers: h }); }
    }
    if (p.includes("/rest/v1/")) return J([]);
    return J({});
  });
  const cfg = JSON.parse(fs.readFileSync(path.join(root, "server/public/admin-config.js"), "utf8").match(/\{.*\}/)[0]);
  await pg.goto("http://127.0.0.1:3131/");
  await pg.evaluate(([hh, uid, sb]) => { localStorage.setItem("sm_admin_v1", JSON.stringify({ auth: true, on: true, h: hh.slice(0, 12), o: {}, seen: Date.now() })); localStorage.setItem("sm_cloud_cfg", JSON.stringify({ url: sb, key: "anon-key" })); localStorage.setItem("sm_session", JSON.stringify({ access: "tok", refresh: "r", exp: Date.now() + 36e5, uid, pseudo: "Admin" })); localStorage.setItem("sm_uid", uid); }, [cfg.hash, UID, SB]);
  await pg.goto("http://127.0.0.1:3131/#/admin/visiteurs"); await pg.reload(); await pg.waitForTimeout(3500);
  ok("ping_visit appelé une fois avec identifiant + appareil", db.pings.length === 1 && /^v/.test(db.pings[0].p_vid) && /·/.test(db.pings[0].p_dev), JSON.stringify(db.pings));
  let t = await pg.textContent("#root");
  ok("liste : admin, Bob, sans compte", /Admin/.test(t) && /Bob/.test(t) && /Sans compte/.test(t) && /iOS · Safari/.test(t), t.slice(0, 500));
  ok("HTML du pseudo non exécuté", (await pg.evaluate(() => window.__x)) === undefined && (await pg.$$("#root img[src='x']")).length === 0);
  await pg.fill("#admSr", "insultes"); await pg.locator('[data-a="admsvban"][data-v="vbob00000001"]').click(); await pg.waitForTimeout(1200);
  t = await pg.textContent("#root");
  ok("un visiteur banni (marqué + motif)", db.visiteurs.some(v => v.banned && v.reason === "insultes"), "x"); console.log("DBGB", JSON.stringify(db.visiteurs.map(v => [v.vid, v.banned])), JSON.stringify(db.bans));
  ok("compte lié -> ligne ajoutée dans bans", db.bans.length === 1 && db.bans[0].user_id === BOB, JSON.stringify(db.bans));
  await pg.locator('[data-a="admsvunban"]').first().click(); await pg.waitForTimeout(1200);
  ok("débanni : visiteur et bans remis à zéro", db.visiteurs.every(v => !v.banned) && db.bans.length === 0, JSON.stringify(db.bans));
  const own = await pg.locator('[data-v="vadmin000001"]').count(); ok("aucun bouton sur ta propre ligne (même compte)", own === 0, own);
  await pg.locator('[data-a="admsvforget"]').last().click(); await pg.waitForTimeout(1000); ok("oublier efface la ligne", db.visiteurs.length === 2, db.visiteurs.length);
  await pg.goto("http://127.0.0.1:3131/#/admin/connexion"); await pg.waitForTimeout(2500); t = await pg.textContent("#root");
  ok("page Connexion : 7 contrôles tous ✅", (t.match(/✅/g) || []).length >= 7 && !/❌/.test(t), t.slice(0, 500));
  await pg.goto("http://127.0.0.1:3131/#/"); await pg.waitForTimeout(600);
  ok("aucune erreur JS", errs.length === 0, errs.join(" | "));
  await br.close(); c.kill(); console.log(bad ? bad + " échec(s)" : "tous OK"); process.exit(bad ? 1 : 0);
})();
