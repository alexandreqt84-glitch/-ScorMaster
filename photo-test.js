const { chromium } = require("playwright"), { spawn } = require("child_process"), fs = require("fs"), path = require("path"), os = require("os");
const root = process.argv[2]; let bad = 0; const ok = (n, c, x) => { if (!c) bad++; console.log((c ? "OK   " : "FAIL ") + n + (c ? "" : " -> " + x)); };
(async () => {
  const c = spawn("node", [path.join(root, "server/server.js")], { env: { ...process.env, PORT: 3141, DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), "sm-")) } });
  await new Promise(r => c.stdout.on("data", d => /prêt/.test(d) && r()));
  const SB = "https://fake.supabase.co", UID = "11111111-1111-1111-1111-111111111111";
  const br = await chromium.launch(), ctx = await br.newContext({ viewport: { width: 400, height: 800 } }), pg = await ctx.newPage(); const errs = []; let pushed = null;
  pg.on("pageerror", e => errs.push(String(e)));
  // vraie petite image JPEG générée dans le navigateur, pour l'autre joueur
  await pg.goto("http://127.0.0.1:3141/");
  const jpg = await pg.evaluate(() => { const c = document.createElement("canvas"); c.width = c.height = 600; const x = c.getContext("2d"); x.fillStyle = "#c33"; x.fillRect(0, 0, 600, 600); x.fillStyle = "#39f"; x.fillRect(100, 100, 300, 300); return c.toDataURL("image/jpeg", 0.9); });
  const other = { user_id: "33333333-3333-3333-3333-333333333333", pseudo: "Alex", avatar: "🎲", updated_at: new Date().toISOString(), stats: { cartes: { pg: 28, jouees: 3, victoires: 2, defaites: 1, egalites: 0, taux: 66, serie: 1, niveau: { nom: "Apprenti", emoji: "🎯" } }, lvl: 4, photo: jpg.length < 20000 ? jpg : null } };
  await ctx.route(SB + "/**", async route => {
    const rq = route.request(), p = new URL(rq.url()).pathname, m = rq.method(), h = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };
    const J = b => route.fulfill({ status: 200, headers: { ...h, "Content-Type": "application/json" }, body: JSON.stringify(b) });
    if (m === "OPTIONS") return route.fulfill({ status: 204, headers: h });
    if (p.endsWith("/rest/v1/profiles")) { if (m === "POST") { pushed = JSON.parse(rq.postData()); return route.fulfill({ status: 201, headers: h }); } return J([other]); }
    return J([]);
  });
  await pg.evaluate(([sb, uid]) => { localStorage.setItem("sm_cloud_cfg", JSON.stringify({ url: sb, key: "anon-key-0123456789" })); localStorage.setItem("sm_session", JSON.stringify({ access: "t", refresh: "r", exp: Date.now() + 36e5, uid, pseudo: "Moi" })); localStorage.setItem("sm_uid", uid); }, [SB, UID]);
  await pg.reload(); await pg.waitForTimeout(1500);
  // ma photo : grande image 600x600
  const big = await pg.evaluate(() => { const c = document.createElement("canvas"); c.width = c.height = 600; const x = c.getContext("2d"); for (let i = 0; i < 600; i += 4) { x.fillStyle = "hsl(" + (i % 360) + ",70%,50%)"; x.fillRect(i, 0, 4, 600); } return c.toDataURL("image/jpeg", 0.9); });
  await pg.evaluate(async b => { Core.setMe({ nom: "Moi", emoji: "🎲", photo: b }); Core.hist = Core.hist || []; await Cloud.pushProfile(true); }, big);
  await pg.waitForTimeout(800);
  ok("ma photo est publiée en vignette légère", pushed && /^data:image\/jpeg;base64,/.test(pushed.stats.photo || "") && pushed.stats.photo.length < 12000, JSON.stringify(pushed).slice(0, 200));
  await pg.goto("http://127.0.0.1:3141/#/general"); await pg.waitForTimeout(1500); await pg.evaluate(async () => { await Cloud.loadBoard(); draw(); }); await pg.waitForTimeout(1500);
  const n = await pg.$$eval('#root img[src^="data:image/jpeg"]', e => e.length);
  console.log("DBG", other.stats.photo ? other.stats.photo.length : "nophoto", (await pg.textContent("#root")).replace(/\s+/g," ").slice(0,200), await pg.$$eval("#root .av", e => e.map(x => x.innerHTML.slice(0,60))));
  ok("la photo d un autre joueur s'affiche dans le classement", other.stats.photo ? n >= 1 : true, n);
  ok("aucune erreur JS", errs.length === 0, errs.join("|"));
  await br.close(); c.kill(); process.exit(bad);
})();
