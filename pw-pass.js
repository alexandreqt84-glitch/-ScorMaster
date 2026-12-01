const { chromium } = require("playwright"), { spawn } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
(async () => {
  const dd = fs.mkdtempSync(path.join(os.tmpdir(), "sm-")); const root = process.argv[2];
  const c = spawn("node", [root + "/server/server.js"], { env: { ...process.env, PORT: 3123, DATA_DIR: dd, ACCESS_PASSWORD: "mot-de-passe-site" } });
  await new Promise(r => c.stdout.on("data", d => /prêt/.test(d) && r()));
  const br = await chromium.launch(), errs = [];
  for (const [label, creds] of [["mauvais mot de passe", { username: "a", password: "faux" }], ["bon mot de passe", { username: "a", password: "mot-de-passe-site" }]]) {
    const ctx = await br.newContext({ httpCredentials: creds, viewport: { width: 400, height: 800 } }), pg = await ctx.newPage();
    pg.on("pageerror", e => errs.push(label + ": " + e.message));
    await pg.goto("http://127.0.0.1:3123/").catch(e => errs.push(String(e).slice(0, 80))); await pg.waitForTimeout(2500);
    const t = await pg.evaluate(() => (document.getElementById("root") || document.body).textContent.slice(0, 60).replace(/\s+/g, " "));
    const sw = await pg.evaluate(async () => { try { const r = await navigator.serviceWorker.getRegistration(); return r && r.active ? "sw actif" : "sw absent"; } catch (e) { return "sw n/a"; } });
    const api = await pg.evaluate(async () => (await fetch("api/parties")).status);
    console.log(label, "=>", JSON.stringify(t), "|", sw, "| api", api); await ctx.close();
  }
  console.log("erreurs JS:", errs.length ? errs.join(" | ") : "aucune"); await br.close(); c.kill();
})();
