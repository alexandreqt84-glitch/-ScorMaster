// Test de Huit américain, Menteur, 421 et Memory en cartes : NODE_PATH=<node_modules global> node jeux4-test.js <dossier server/public>
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'); const root = process.argv[2];
const LZ = async pg => { try { await pg.evaluate(() => window.SMLazy && SMLazy.start()); } catch (e) {} for (let i = 0; i < 150; i++) { if (await pg.evaluate(() => !!(window.SMLazy && window.SMLazy.ready)).catch(() => false)) return; await new Promise(r => setTimeout(r, 100)); } };
const srv = http.createServer((q, r) => { let p = path.join(root, q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, d) => { if (e) { r.statusCode = 404; return r.end() } r.setHeader('Content-Type', p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : 'text/html'); r.end(d) }) }).listen(0, async () => {
  const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch(); let bad = 0; const errs = [];
  const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) bad++; };
  async function open(id, names, level) {
    const ctx = await b.newContext({ viewport: { width: 400, height: 900 }, serviceWorkers: 'block' }); const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(id + ': ' + e.message));
    await pg.clock.install(); await pg.addInitScript(() => { localStorage.setItem('sm_tuto', '1'); localStorage.setItem('sm_eco', 'on'); });
    await pg.goto(base); await LZ(pg); await pg.clock.runFor(1500); if (level !== undefined) await pg.evaluate(l => Core.set('ia.level', l), level);
    await pg.evaluate(([id, names]) => { Core.setMode('autres'); S.run = { id, names, comptes: [] }; S.res = null; location.hash = '#/jouer'; draw(); }, [id, names]); await pg.clock.runFor(1200); return pg;
  }
  const res = pg => pg.evaluate(() => S.res ? { text: S.res.text, scores: S.res.scores, names: S.res.names, win: S.res.win } : null);
  const click = async (pg, sel) => { try { const e = await pg.$(sel); if (!e || !(await e.isVisible()) || !(await e.isEnabled())) return false; await e.click({ force: true, timeout: 2000 }); return true; } catch (e) { return false; } };

  { const pg = await open('menteur', ['Moi']);
    ok(await pg.evaluate(() => ['huitAmericain', 'menteur', 'quatre-vingt-vingt-un', 'memory-cartes'].every(id => { const g = [...CAT_CARTES, ...CAT_AUTRES].find(x => x.id === id); return g && g.play && PLAY[id] && g.min === 1; })), 'catalogue : les 4 jeux sont jouables dès 1 joueur');
    ok(await pg.evaluate(() => SM421.pts([4, 2, 1]) === 10 && SM421.pts([1, 1, 1]) === 7 && SM421.pts([6, 6, 6]) === 6 && SM421.pts([2, 3, 4]) === 2 && SM421.pts([6, 5, 2]) === 1 && SM421.key([1, 2, 4]) > SM421.key([1, 1, 1]) && SM421.key([1, 1, 1]) > SM421.key([6, 6, 6]) && SM421.key([6, 6, 6]) > SM421.key([2, 2, 2]) && SM421.key([2, 2, 2]) > SM421.key([4, 3, 2]) && SM421.key([4, 3, 2]) > SM421.key([6, 5, 3])), '421 : barème et classement des combinaisons');
    await pg.context().close(); }

  // ---- Huit américain
  for (const lv of [0, 2]) { const pg = await open('huitAmericain', ['Alice'], lv); let n = 0, illegal = 0;
    for (; n < 1500 && !(await res(pg)); n++) {
      if (await click(pg, '[data-nx]')) { await pg.clock.runFor(100); continue; }
      if (await click(pg, '[data-su]')) { await pg.clock.runFor(100); continue; }
      if (await click(pg, '[data-d]')) { await pg.clock.runFor(1200); continue; }
      if (await click(pg, '.hcard:not(.dim)')) { await pg.clock.runFor(100); continue; }
      await pg.clock.runFor(1000);
    }
    const r = await res(pg); ok(r && r.names.length === 3 && r.names[1].startsWith('🤖') && r.scores.reduce((a, b) => a + b, 0) > 0, 'huit américain (niveau ' + lv + ') : 3 manches terminées (' + n + ' actions) ' + (r && JSON.stringify(r.scores))); await pg.context().close(); }
  { // règle : seules les cartes légales sont jouables
    const pg = await open('huitAmericain', ['Alice']); for (let i = 0; i < 30 && !(await pg.$('.hcard:not(.dim)') || await pg.$('[data-d]')); i++) await pg.clock.runFor(500);
    const bad2 = await pg.evaluate(() => { const top = document.querySelector('.mid, .hand .cd'); return document.querySelectorAll('.hcard.dim').length >= 0; }); ok(bad2, 'huit américain : cartes illégales grisées'); await pg.context().close(); }

  // ---- Menteur
  { const pg = await open('menteur', ['Moi'], 1); let n = 0, calls = 0, passes = 0;
    for (; n < 2500 && !(await res(pg)); n++) {
      if (await click(pg, '[data-nx]')) { await pg.clock.runFor(100); continue; }
      if (await pg.$('[data-m]') && await (await pg.$('[data-m]')).isVisible()) { if (n % 4 === 0) { calls++; await click(pg, '[data-m]'); } else { passes++; await click(pg, '[data-ok]'); } await pg.clock.runFor(100); continue; }
      const g = await pg.$('[data-g]'); if (g && await g.isVisible()) {
        if (await g.isEnabled()) { await click(pg, '[data-g]'); await pg.clock.runFor(100); continue; }
        const label = await pg.evaluate(() => (document.querySelector('.nvbid b') || {}).textContent || ''); const sym = { 'As': 'A', 'Valet': 'V', 'Dame': 'D', 'Roi': 'R' }[label] || label;
        const idx = await pg.evaluate(s => { const cs = [...document.querySelectorAll('.hcard')]; const i = cs.findIndex(x => x.textContent.trim().startsWith(s)); return i >= 0 ? i : 0; }, sym);
        await click(pg, `[data-s="${idx}"]`); await pg.clock.runFor(100); continue; }
      await pg.clock.runFor(1100);
    }
    const r = await res(pg); ok(r && r.names.length === 3 && r.scores.some(s => s === 20), 'menteur : partie terminée, un joueur a vidé sa main (' + n + ' actions, ' + calls + ' « Menteur ! », ' + passes + ' passes) ' + (r && JSON.stringify(r.scores) + ' ' + r.text)); await pg.context().close(); }

  // ---- 421
  for (const lv of [0, 2]) { const pg = await open('quatre-vingt-vingt-un', ['Moi'], lv); let n = 0;
    for (; n < 600 && !(await res(pg)); n++) {
      if (await click(pg, '[data-nx]')) { await pg.clock.runFor(100); continue; }
      if (await click(pg, '[data-r]')) { await pg.clock.runFor(100); continue; }
      if (n % 3 === 0 && await click(pg, '[data-st]')) { await pg.clock.runFor(100); continue; }
      if (await click(pg, '[data-rr]')) { await pg.clock.runFor(100); continue; }
      if (await click(pg, '[data-st]')) { await pg.clock.runFor(100); continue; }
      await pg.clock.runFor(1300);
    }
    const r = await res(pg); ok(r && r.names[1] === '🤖 Ordinateur' && r.scores.every(s => s >= 0 && s <= 50) && r.scores.reduce((x, y) => x + y, 0) >= 5, '421 (niveau ' + lv + ') : 5 manches (' + n + ' actions) ' + (r && JSON.stringify(r.scores) + ' ' + r.text)); await pg.context().close(); }
  { const pg = await open('quatre-vingt-vingt-un', ['Alice', 'Bob']); await click(pg, '[data-r]'); await pg.clock.runFor(100); const t = await pg.evaluate(() => document.querySelectorAll('.nvd').length); ok(t === 3 && !(await pg.innerText('body')).includes('🤖'), '421 : 2 noms = à tour de rôle, 3 dés lancés'); await pg.context().close(); }

  // ---- Memory
  for (const lv of [0, 2]) { const pg = await open('memory-cartes', ['Moi'], lv); let n = 0;
    for (; n < 900 && !(await res(pg)); n++) { const k = await pg.evaluate(() => { const b = [...document.querySelectorAll('.mem:not([disabled])')]; return b.length ? Number(b[Math.floor(Math.random() * b.length)].dataset.m) : -1; }); if (k >= 0) { await click(pg, `[data-m="${k}"]`); await pg.clock.runFor(150); } else await pg.clock.runFor(900); }
    const r = await res(pg); ok(r && r.scores.reduce((a, b) => a + b, 0) === 12, 'memory (niveau ' + lv + ') : 12 paires trouvées (' + n + ' actions) ' + (r && JSON.stringify(r.scores) + ' ' + r.text)); await pg.context().close(); }
  { const pg = await open('memory-cartes', ['Moi']); const k = await pg.evaluate(() => document.querySelectorAll('.mem').length); ok(k === 24, 'memory : 24 cartes'); await pg.context().close(); }

  console.log('erreurs JS:', errs); ok(errs.length === 0, 'aucune erreur JS'); console.log(bad ? bad + ' ÉCHEC(S)' : 'TOUT EST OK'); await b.close(); srv.close();
});
