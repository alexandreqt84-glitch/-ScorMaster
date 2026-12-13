// Test apparence / niveau des ordinateurs / classement des amis : NODE_PATH=<node_modules global> node extras46-test.js <dossier server/public>
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'); const root = process.argv[2];
const LZ = async pg => { try { await pg.evaluate(() => window.SMLazy && SMLazy.start()); } catch (e) {} for (let i = 0; i < 150; i++) { if (await pg.evaluate(() => !!(window.SMLazy && window.SMLazy.ready)).catch(() => false)) return; await new Promise(r => setTimeout(r, 100)); } };
const srv = http.createServer((q, r) => { let p = path.join(root, q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, d) => { if (e) { r.statusCode = 404; return r.end() } r.setHeader('Content-Type', p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : 'text/html'); r.end(d) }) }).listen(0, async () => {
  const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch(); let bad = 0; const errs = [];
  const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) bad++; };
  const ctx = await b.newContext({ viewport: { width: 400, height: 900 }, serviceWorkers: 'block' }); const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.clock.install(); await pg.addInitScript(() => { localStorage.setItem('sm_tuto', '1'); localStorage.setItem('sm_eco', 'on'); });
  await pg.goto(base); await LZ(pg); await pg.clock.runFor(1500);
  const go = async h => { await pg.evaluate(h => { location.hash = h; }, h); await pg.clock.runFor(700); };
  const txt = async () => (await pg.evaluate(() => document.getElementById('root').textContent)).replace(/\s+/g, ' ').toLowerCase();

  // ---- apparence : niveau des ordinateurs
  await go('#/apparence'); let t = await txt(); ok(t.includes('niveau des ordinateurs') && t.includes('facile') && t.includes('difficile') && t.includes('couleurs'), 'apparence : niveau des ordinateurs + couleurs');
  ok(await pg.evaluate(() => SMIA.level()) === 1, 'niveau : normal par défaut');
  await pg.evaluate(() => ACTIONS.ialevel('2')); await pg.clock.runFor(300); ok(await pg.evaluate(() => [Core.get('ia.level'), SMIA.level()].join()) === '2,2', 'niveau : Difficile enregistré (Core ia.level) et lu par les jeux'); ok(await pg.evaluate(() => document.querySelector('.lvt.on').textContent.includes('Difficile')), 'niveau : tuile Difficile sélectionnée');
  await pg.evaluate(() => ACTIONS.ialevel('0')); await pg.clock.runFor(200); ok(await pg.evaluate(() => SMIA.level()) === 0, 'niveau : Facile');
  // ---- palettes
  await pg.evaluate(() => ACTIONS.palette('ocean')); await pg.clock.runFor(300); ok(await pg.evaluate(() => [document.body.style.getPropertyValue('--a1'), Core.get('ui.palette')].join()) === '#2563eb,ocean', 'palette Océan appliquée et enregistrée');
  ok(await pg.evaluate(() => { const st = document.getElementById('palH'); return !!st && st.textContent.includes('.modes::before') && st.textContent.includes('var(--a1)'); }), 'palette : les couleurs de marque en dur (onglets, halo, barres) sont recolorées');
  await go('#/'); ok(await pg.evaluate(() => getComputedStyle(document.body).getPropertyValue('--a1').trim()) === '#2563eb', 'palette gardée sur les autres pages');
  await pg.evaluate(() => { document.body.dataset.look = 'sombre'; }); await pg.clock.runFor(100); ok(await pg.evaluate(() => document.body.style.getPropertyValue('--soft')) === '', 'mode sombre : fond clair de la palette non forcé');
  await pg.evaluate(() => { document.body.dataset.look = 'clair'; ACTIONS.palette('auto'); }); await pg.clock.runFor(200); ok(await pg.evaluate(() => document.body.style.getPropertyValue('--a1')) === '', 'palette Auto : couleurs d\'origine rétablies');
  ok(await pg.evaluate(() => (document.getElementById('palH') || {}).textContent === ''), 'palette Auto : surcharges retirées');
  // ---- avatars et liens
  ok(await pg.evaluate(() => AVATARS.length) === 36, 'avatars : 36 disponibles'); await go('#/parametres'); ok((await pg.evaluate(() => document.getElementById('root').innerHTML)).includes('href="#/apparence"'), 'Paramètres : lien « Apparence et ordinateurs »');
  await go('#/hub/amis'); const hh = await pg.evaluate(() => document.getElementById('root').innerHTML); ok(hh.includes('href="#/amistats"') && hh.includes('href="#/records"'), 'Plus > Entre amis : liens Classement des amis et Records');

  // ---- classement des amis
  await go('#/amistats'); ok((await txt()).includes('pas encore de parties'), 'amis : message vide sans parties');
  await pg.evaluate(() => { const g = (id, J, M) => ({ id, jeu: 'Uno', emoji: '🃏', joueurs: J, manches: [M], low: false, fini: true, mode: 'cartes' });
    localStorage.setItem('sm_parties', JSON.stringify([g('a', ['Alice', 'Bob'], [10, 5]), g('b', ['Alice', 'Bob'], [3, 8]), g('c', ['Alice', 'Bob'], [7, 7]), g('d', ['Alice', 'Bob', 'Chloé'], [9, 2, 4])]));
    Core.hist = null; Core.set('rec.hilo-cartes', [{ n: 'Alice', s: 12, d: 1 }, { n: 'Bob', s: 9, d: 2 }]); });
  await pg.evaluate(() => draw()); await pg.clock.runFor(500); t = await txt(); ok(t.includes('victoires') && t.includes('alice') && t.includes('bob') && t.includes('chloé'), 'amis : classement des victoires');
  ok(t.includes('médailles aux records') && t.includes('🥇1'), 'amis : tableau des médailles');
  ok(/alice\s*2 – 1\s*bob/.test(t) && t.includes('4 parties ensemble') && t.includes('1 égalité'), 'face-à-face Alice / Bob : 2 – 1, 4 parties, 1 égalité');
  await pg.evaluate(() => ACTIONS.amisb('chloe')); await pg.clock.runFor(300); t = await txt(); ok(/alice\s*1 – 0\s*chloé/.test(t), 'face-à-face : changer de joueur 2 (Chloé)');
  await go('#/records'); ok((await pg.evaluate(() => document.getElementById('root').innerHTML)).includes('href="#/amistats"'), 'records : lien vers le classement des amis');
  console.log('erreurs JS:', errs); ok(errs.length === 0, 'aucune erreur JS'); console.log(bad ? bad + ' ÉCHEC(S)' : 'TOUT EST OK'); await b.close(); srv.close();
});
