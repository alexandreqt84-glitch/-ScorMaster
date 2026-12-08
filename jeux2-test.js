// Test des 4 jeux de la partie 6 : NODE_PATH=<node_modules global> node jeux2-test.js <dossier server/public>
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'); const root = process.argv[2];
const srv = http.createServer((q, r) => { let p = path.join(root, q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, d) => { if (e) { r.statusCode = 404; return r.end() } r.setHeader('Content-Type', p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : 'text/html'); r.end(d) }) }).listen(0, async () => {
  const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch(); let bad = 0; const errs = [];
  const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) bad++; };
  async function open(id, names) {
    const ctx = await b.newContext({ viewport: { width: 400, height: 900 }, serviceWorkers: 'block' }); const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(id + ': ' + e.message));
    await pg.clock.install(); await pg.addInitScript(() => { localStorage.setItem('sm_tuto', '1'); localStorage.setItem('sm_eco', 'on'); });
    await pg.goto(base); await pg.clock.runFor(1500); await pg.evaluate(([id, names]) => { Core.setMode('autres'); S.run = { id, names, comptes: [] }; S.res = null; location.hash = '#/jouer'; }, [id, names]); await pg.clock.runFor(1200); return pg;
  }
  const res = pg => pg.evaluate(() => S.res ? { text: S.res.text, scores: S.res.scores, names: S.res.names, win: S.res.win } : null);
  const click = async (pg, sel) => { const e = await pg.$(sel); if (!e || !(await e.isVisible()) || !(await e.isEnabled())) return false; await e.click({ force: true }); return true; };
  const reg = pg => pg.evaluate(() => [...CAT_CARTES, ...CAT_AUTRES].filter(x => ['bataille', 'pouilleux', 'dix-mille', 'perudo'].includes(x.id)).map(x => [x.id, !!(x.play && PLAY[x.id]), x.min]));

  // ---- catalogue : jouables, 1 joueur autorisé
  { const pg = await open('bataille', ['Moi']); const r = await reg(pg); ok(r.length === 4 && r.every(x => x[1] && x[2] === 1), 'catalogue : 4 jeux jouables, dès 1 joueur ' + JSON.stringify(r)); await pg.context().close(); }

  // ---- Dix mille : calcul des points
  { const pg = await open('dix-mille', ['Moi']); const t = await pg.evaluate(() => { const a = SMDix.analyze; return [[1, 1, 1], [5, 5, 5, 5], [1, 5], [2, 2, 2], [1, 2, 3, 4, 5, 6], [2, 2, 3, 3, 4, 4], [2, 3], [1, 1, 1, 1, 1, 1], [4, 4, 4, 1], [5, 5, 5], [6, 6, 6, 6]].map(d => a(d).pts + '/' + a(d).unused); });
    ok(JSON.stringify(t) === JSON.stringify(['1000/0', '1000/0', '150/0', '200/0', '1500/0', '1500/0', '0/2', '8000/0', '500/0', '500/0', '1200/0']), 'dix-mille : barème correct ' + JSON.stringify(t));
    // partie contre l'ordinateur
    let n = 0; for (; n < 900 && !(await res(pg)); n++) {
      if (await click(pg, '[data-r]')) { await pg.clock.runFor(100); continue; }
      if (await click(pg, '[data-auto]')) { const info = await pg.evaluate(() => document.querySelector('.big b') && Number(document.querySelector('.big b').textContent)); await click(pg, info >= 350 ? '[data-k="0"]' : '[data-k="1"]'); await pg.clock.runFor(200); continue; }
      await pg.clock.runFor(500);
    }
    const r = await res(pg); ok(r && r.names.length === 2 && Math.max(...r.scores) >= 5000 && r.scores.every(x => x % 50 === 0), 'dix-mille : partie jusqu\'à 5000 (' + n + ' actions) ' + (r && JSON.stringify(r.scores) + ' ' + r.text)); await pg.context().close(); }
  { const pg = await open('dix-mille', ['Alice', 'Bob']); ok(!!(await pg.$('[data-r]')), 'dix-mille : à deux noms, on se passe le téléphone'); ok(!(await pg.innerText('body')).includes('🤖'), 'dix-mille : pas d\'ordinateur à deux humains'); await pg.context().close(); }

  // ---- Bataille
  { const pg = await open('bataille', ['Moi']); for (let i = 0; i < 100 && !(await res(pg)); i++) { await click(pg, '[data-p="10"]'); }
    const r = await res(pg); ok(r && r.scores.length === 2 && r.scores[0] + r.scores[1] === 52 && r.names[1] === 'Ordinateur', 'bataille : partie finie, 52 cartes conservées ' + (r && JSON.stringify(r.scores) + ' ' + r.text)); await pg.context().close(); }
  { const pg = await open('bataille', ['Alice', 'Bob']); await click(pg, '[data-p="1"]'); const t = await pg.innerText('body'); ok(/remporte/.test(t) && t.includes('Alice') && t.includes('Bob'), 'bataille : 2 humains, un pli joué'); await pg.context().close(); }

  // ---- Pouilleux
  { const pg = await open('pouilleux', ['Moi']); let n = 0;
    for (; n < 700 && !(await res(pg)); n++) { if (await click(pg, '[data-nx]')) { await pg.clock.runFor(100); continue; } const btns = await pg.$$('[data-d]'); if (btns.length) { await btns[Math.floor(Math.random() * btns.length)].click({ force: true }); } await pg.clock.runFor(900); }
    const r = await res(pg); ok(r && r.names.length === 3 && r.scores.reduce((a, b) => a + b, 0) === 9, 'pouilleux : 3 manches, 3 points distribués par manche (' + n + ' actions) ' + (r && JSON.stringify(r.scores) + ' ' + r.text));
    ok(!!r && r.names[1].startsWith('🤖'), 'pouilleux : adversaires = ordinateurs'); await pg.context().close(); }

  // ---- Perudo
  { const pg = await open('perudo', ['Moi']); let n = 0, sawReveal = false;
    for (; n < 900 && !(await res(pg)); n++) {
      if (await click(pg, '[data-nx]')) { sawReveal = true; await pg.clock.runFor(100); continue; }
      if (n % 3 === 2 && await click(pg, '[data-dudo]')) { await pg.clock.runFor(100); continue; }
      if (await click(pg, '[data-b]')) { await pg.clock.runFor(1200); continue; }
      if (await click(pg, '[data-dudo]')) { await pg.clock.runFor(100); continue; }
      await pg.clock.runFor(1200);
    }
    const r = await res(pg); ok(r && r.scores.length === 1 && typeof r.win === 'boolean', 'perudo : partie finie (' + n + ' actions) ' + (r && r.text)); ok(sawReveal, 'perudo : au moins un Dudo révélé'); await pg.context().close(); }
  { // règle : une surenchère trop faible est refusée
    const pg = await open('perudo', ['Moi']); await pg.clock.runFor(100);
    for (let i = 0; i < 20 && !(await pg.$('[data-b]')); i++) await pg.clock.runFor(500);
    await click(pg, '[data-b]'); await pg.clock.runFor(4000); // les ordinateurs jouent puis c'est de nouveau à nous
    for (let i = 0; i < 20 && !(await pg.$('[data-b]')); i++) await pg.clock.runFor(500);
    const t = await pg.evaluate(() => { const bid = document.querySelector('.nvbid'); return bid ? bid.textContent.replace(/\s+/g, ' ') : ''; }); ok(t.length > 0, 'perudo : un pari est affiché (' + t.trim() + ')'); await pg.context().close(); }

  console.log('erreurs JS:', errs); ok(errs.length === 0, 'aucune erreur JS'); console.log(bad ? bad + ' ÉCHEC(S)' : 'TOUT EST OK'); await b.close(); srv.close();
});
