// Test des records entre amis + accueil : NODE_PATH=<node_modules global> node records-test.js <dossier server/public>
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'); const root = process.argv[2];
const srv = http.createServer((q, r) => { let p = path.join(root, q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, d) => { if (e) { r.statusCode = 404; return r.end() } r.setHeader('Content-Type', p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : 'text/html'); r.end(d) }) }).listen(0, async () => {
  const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch(); let bad = 0; const errs = [];
  const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) bad++; };
  const ctx = await b.newContext({ viewport: { width: 400, height: 900 }, serviceWorkers: 'block' }); const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.clock.install(); await pg.addInitScript(() => { localStorage.setItem('sm_tuto', '1'); localStorage.setItem('sm_eco', 'on'); });
  await pg.goto(base); await pg.clock.runFor(1500);
  const go = async h => { await pg.evaluate(h => { location.hash = h; }, h); await pg.clock.runFor(600); };
  const play = async (id, names) => { await pg.evaluate(([id, names]) => { Core.setMode('autres'); S.run = { id, names, comptes: [] }; S.res = null; location.hash = '#/jouer'; draw(); }, [id, names]); await pg.clock.runFor(800); };
  const res = () => pg.evaluate(() => S.res ? { scores: S.res.scores, win: S.res.win } : null);
  const click = async sel => { const e = await pg.$(sel); if (!e || !(await e.isVisible()) || !(await e.isEnabled())) return false; await e.click({ force: true }); return true; };
  const rec = id => pg.evaluate(id => Core.get('rec.' + id), id);

  await go('#/records'); ok((await pg.innerText('body')).toLowerCase().includes('aucun record'), 'records : message vide au départ');
  // solo
  await play('hilo-cartes', ['Zoé']); for (let i = 0; i < 80 && !(await res()); i++) { await click('[data-g="1"]'); await pg.clock.runFor(100); }
  let r = await rec('hilo-cartes'); ok(Array.isArray(r) && r.length === 1 && r[0].n === 'Zoé' && typeof r[0].s === 'number', 'solo : score enregistré ' + JSON.stringify(r && r.map(x => [x.n, x.s])));
  // 2 humains
  await play('bataille', ['Alice', 'Bob']); for (let i = 0; i < 100 && !(await res()); i++) { await click('[data-p="10"]'); }
  r = await rec('bataille'); ok(r && r.length === 2 && r.map(x => x.n).sort().join() === 'Alice,Bob', 'multi : un score par joueur ' + JSON.stringify(r && r.map(x => [x.n, x.s])));
  // contre l'ordinateur : seul l'humain est noté
  await play('bataille', ['Moi']); for (let i = 0; i < 100 && !(await res()); i++) { await click('[data-p="10"]'); }
  r = await rec('bataille'); ok(r && r.some(x => x.n === 'Moi') && !r.some(x => /ordinateur/i.test(x.n)), 'ordinateur : jamais dans les records ' + JSON.stringify(r && r.map(x => x.n)));
  // classement trié : plus haut en premier (bataille = plus de cartes)
  ok(r && r.every((x, i) => i === 0 || r[i - 1].s >= x.s), 'records triés du meilleur au moins bon');
  // page
  await go('#/records'); const t = (await pg.evaluate(() => document.getElementById('root').textContent)).toLowerCase(); ok(t.includes('plus haut ou plus bas') && t.includes('zoé') && t.includes('bataille') && t.includes('alice'), 'page records : jeux et joueurs listés');
  ok(await pg.evaluate(() => typeof ACTIONS.recshare === 'function'), 'bouton « Défier un ami » disponible');
  await pg.evaluate(() => { window.__t = ''; Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); navigator.clipboard.writeText = async x => { window.__t = x; }; window.alert = () => {}; });
  await pg.evaluate(() => ACTIONS.recshare('hilo-cartes')); await pg.clock.runFor(200); const sh = await pg.evaluate(() => window.__t); ok(/Zoé a fait \d+ à Plus haut ou plus bas/.test(sh), 'défi : texte de partage ' + JSON.stringify(sh.split('\n')[0]));
  // accueil simplifié
  await go('#/'); const home = await pg.evaluate(() => ({ txt: document.getElementById('root').innerText.replace(/\s+/g, ' '), nav: [...document.querySelectorAll('#root>.card.nav')].length, links: [...document.querySelectorAll('#root .shortg a')].map(a => a.getAttribute('href')) }));
  ok(/entre amis/i.test(home.txt) && !/défis entre amis lance un duel/i.test(home.txt), 'accueil : une seule carte « Entre amis »');
  ok(['#/defis', '#/salon', '#/records'].every(h => home.links.includes(h)), 'accueil : raccourcis Défis, Salon, Records ' + JSON.stringify(home.links.filter(x => /defis|salon|records/.test(x))));
  // menu Plus
  await go('#/hub/amis'); ok((await pg.evaluate(() => document.getElementById('root').innerHTML)).includes('href="#/records"'), 'menu Plus > Entre amis : lien « Records entre amis »');
  // salon actif : le raccourci mène au salon de l'hôte
  await pg.evaluate(() => localStorage.setItem('sm_salon_g', JSON.stringify({ code: 'ABC234', seat: 0 }))); await go('#/'); ok((await pg.evaluate(() => [...document.querySelectorAll('#root .shortg a')].map(a => a.getAttribute('href')))).includes('#/salon/ABC234'), 'accueil : raccourci vers le salon en cours'); await pg.evaluate(() => localStorage.removeItem('sm_salon_g'));
  // effacer
  await go('#/records'); await pg.evaluate(() => { window.confirm = () => true; ACTIONS.recreset(); }); await pg.clock.runFor(400); ok((await pg.innerText('body')).toLowerCase().includes('aucun record'), 'effacer : la page redevient vide');
  console.log('erreurs JS:', errs); ok(errs.length === 0, 'aucune erreur JS'); console.log(bad ? bad + ' ÉCHEC(S)' : 'TOUT EST OK'); await b.close(); srv.close();
});
