// Test de Trente et un, Zombie Dice, du niveau des ordinateurs et de la banque de quiz : NODE_PATH=<node_modules global> node jeux3-test.js <dossier server/public>
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'); const root = process.argv[2];
const LZ = async pg => { try { await pg.evaluate(() => window.SMLazy && SMLazy.start()); } catch (e) {} for (let i = 0; i < 150; i++) { if (await pg.evaluate(() => !!(window.SMLazy && window.SMLazy.ready)).catch(() => false)) return; await new Promise(r => setTimeout(r, 100)); } };
const srv = http.createServer((q, r) => { let p = path.join(root, q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, d) => { if (e) { r.statusCode = 404; return r.end() } r.setHeader('Content-Type', p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : 'text/html'); r.end(d) }) }).listen(0, async () => {
  const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch(); let bad = 0; const errs = [];
  const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) bad++; };
  async function open(id, names, level) {
    const ctx = await b.newContext({ viewport: { width: 400, height: 900 }, serviceWorkers: 'block' }); const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(id + ': ' + e.message));
    await pg.clock.install(); await pg.addInitScript(l => { localStorage.setItem('sm_tuto', '1'); localStorage.setItem('sm_eco', 'on'); }, level);
    await pg.goto(base); await LZ(pg); await pg.clock.runFor(1500); if (level !== undefined) await pg.evaluate(l => Core.set('ia.level', l), level);
    await pg.evaluate(([id, names]) => { Core.setMode('autres'); S.run = { id, names, comptes: [] }; S.res = null; location.hash = '#/jouer'; draw(); }, [id, names]); await pg.clock.runFor(1200); return pg;
  }
  const res = pg => pg.evaluate(() => S.res ? { text: S.res.text, scores: S.res.scores, names: S.res.names, win: S.res.win } : null);
  const click = async (pg, sel) => { const e = await pg.$(sel); if (!e || !(await e.isVisible()) || !(await e.isEnabled())) return false; await e.click({ force: true }); return true; };

  { const pg = await open('trente-et-un', ['Moi']);
    ok(await pg.evaluate(() => [...CAT_CARTES, ...CAT_AUTRES].filter(x => ['trente-et-un', 'zombie-dice'].includes(x.id)).every(x => x.play && PLAY[x.id] && x.min === 1)), 'catalogue : Trente et un et Zombie Dice jouables dès 1 joueur');
    ok(await pg.evaluate(() => SMQuizBank.length === 160 && new Set(SMQuizBank.map(q => q[0])).size === 16 && SMQuizBank.every(q => new Set(q.slice(2)).size === 4)), 'quiz : 160 questions, 16 thèmes, 4 réponses distinctes partout');
    ok(await pg.evaluate(() => SMIA.level() === 1 && SMIA.names.length === 3), 'niveau des ordinateurs : normal par défaut'); await pg.context().close(); }
  for (const lv of [0, 1, 2]) { const pg = await open('culture-g', ['Solo'], lv); ok(await pg.evaluate(() => SMIA.level()) === lv, 'niveau ' + lv + ' lu depuis Core.get("ia.level")'); await pg.context().close(); }
  { const pg = await open('culture-g', ['Solo']); const t = (await pg.evaluate(() => document.getElementById('root').textContent)).toLowerCase(); ok(['cinéma', 'musique', 'cuisine', 'animaux', 'technologie', 'littérature', 'espace', 'monde et drapeaux', 'corps humain', 'records', 'histoire de france'].every(x => t.includes(x)), 'quiz : les 16 thèmes sont proposés'); await pg.context().close(); }

  // ---- Trente et un
  for (const lv of [0, 2]) { const pg = await open('trente-et-un', ['Alice'], lv); let n = 0;
    for (; n < 900 && !(await res(pg)); n++) {
      if (await click(pg, '[data-nx]')) { await pg.clock.runFor(100); continue; }
      if (await click(pg, '[data-t="deck"]')) { await pg.clock.runFor(100); continue; }
      if (await click(pg, '[data-x]:not(.dis)')) { await pg.clock.runFor(100); continue; }
      await pg.clock.runFor(1100);
    }
    const r = await res(pg); const sum = r && r.scores.reduce((a, b) => a + b, 0);
    ok(r && r.names.length === 3 && r.names[1].startsWith('🤖') && sum >= 5 && sum <= 15, 'trente-et-un (niveau ' + lv + ') : 5 manches terminées (' + n + ' actions) ' + (r && JSON.stringify(r.scores) + ' ' + r.text)); await pg.context().close(); }
  { // règle : on ne peut pas défausser la carte qu'on vient de prendre dans la défausse
    const pg = await open('trente-et-un', ['Alice']); for (let i = 0; i < 20 && !(await pg.$('[data-t="disc"]')); i++) await pg.clock.runFor(500);
    await click(pg, '[data-t="disc"]'); await pg.clock.runFor(100); const dis = await pg.evaluate(() => document.querySelectorAll('.tcard.dis').length), tot = await pg.evaluate(() => document.querySelectorAll('.tcard').length);
    ok(dis === 1 && tot === 4, 'trente-et-un : la carte prise dans la défausse est grisée (' + dis + ' sur ' + tot + ')'); await pg.context().close(); }

  // ---- Zombie Dice
  for (const lv of [0, 2]) { const pg = await open('zombie-dice', ['Moi'], lv); let n = 0;
    for (; n < 900 && !(await res(pg)); n++) {
      const st = await pg.evaluate(() => { const b = document.querySelector('.big'); return b ? b.textContent : ''; }); const br = Number((/🧠 (\d+)/.exec(st) || [0, 0])[1]);
      if (br >= 3 && await click(pg, '[data-k]')) { await pg.clock.runFor(200); continue; }
      if (await click(pg, '[data-r]')) { await pg.clock.runFor(200); continue; }
      await pg.clock.runFor(1000);
    }
    const r = await res(pg); ok(r && r.names[1] === '🤖 Ordinateur' && Math.max(...r.scores) >= 13, 'zombie-dice (niveau ' + lv + ') : partie jusqu\'à 13 cerveaux (' + n + ' actions) ' + (r && JSON.stringify(r.scores) + ' ' + r.text)); await pg.context().close(); }
  { const pg = await open('zombie-dice', ['Alice', 'Bob']); ok(!!(await pg.$('[data-r]')) && !(await pg.innerText('body')).includes('🤖'), 'zombie-dice : deux noms = on se passe le téléphone'); await click(pg, '[data-r]'); await pg.clock.runFor(200);
    const dice = await pg.evaluate(() => document.querySelectorAll('.zd').length); ok(dice === 3, 'zombie-dice : premier lancer = 3 dés'); await pg.context().close(); }

  console.log('erreurs JS:', errs); ok(errs.length === 0, 'aucune erreur JS'); console.log(bad ? bad + ' ÉCHEC(S)' : 'TOUT EST OK'); await b.close(); srv.close();
});
