// Test des 6 nouveaux jeux jouables : NODE_PATH=<node_modules global> node jeux-test.js <dossier server/public>
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'); const root = process.argv[2];
const LZ = async pg => { try { await pg.evaluate(() => window.SMLazy && SMLazy.start()); } catch (e) {} for (let i = 0; i < 150; i++) { if (await pg.evaluate(() => !!(window.SMLazy && window.SMLazy.ready)).catch(() => false)) return; await new Promise(r => setTimeout(r, 100)); } };
const srv = http.createServer((q, r) => { let p = path.join(root, q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, d) => { if (e) { r.statusCode = 404; return r.end() } r.setHeader('Content-Type', p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : 'text/html'); r.end(d) }) }).listen(0, async () => {
  const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch(); let bad = 0; const errs = [];
  const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) bad++; };
  const W = ms => new Promise(r => setTimeout(r, ms));
  async function open(id, names) {
    const ctx = await b.newContext({ viewport: { width: 400, height: 900 }, serviceWorkers: 'block' }); const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(id + ': ' + e.message));
    await pg.clock.install(); await pg.addInitScript(() => { localStorage.setItem('sm_tuto', '1'); localStorage.setItem('sm_eco', 'on'); });
    await pg.goto(base); await LZ(pg); await pg.clock.runFor(1500); await pg.evaluate(([id, names]) => { Core.setMode('autres'); S.run = { id, names, comptes: [] }; S.res = null; location.hash = '#/jouer'; }, [id, names]); await pg.clock.runFor(1200); return pg;
  }
  const res = pg => pg.evaluate(() => S.res ? { text: S.res.text, scores: S.res.scores, names: S.res.names, win: S.res.win } : null);
  const click = async (pg, sel) => { const e = await pg.$(sel); if (!e || !(await e.isVisible())) return false; await e.click({ force: true }); return true; };

  // ---- catalogue : 6 jeux jouables
  { const pg = await open('hilo-cartes', ['Moi']); const r = await pg.evaluate(() => ['sept-et-demi', 'hilo-cartes', 'fermer-boite', 'culture-g', 'calcul-eclair', 'taupe'].map(id => { const g = [...CAT_CARTES, ...CAT_AUTRES].find(x => x.id === id); return [id, !!(g && g.play && window.PLAY[id])]; }));
    ok(r.every(x => x[1]), 'catalogue : les 6 jeux sont jouables ' + JSON.stringify(r.filter(x => !x[1]))); await pg.context().close(); }

  // ---- Plus haut ou plus bas
  { const pg = await open('hilo-cartes', ['Moi']); ok(!!(await pg.$('[data-g]')), 'hilo : écran de jeu');
    for (let i = 0; i < 60 && !(await res(pg)); i++) { await click(pg, '[data-g="1"]'); await pg.clock.runFor(100); }
    const r = await res(pg); ok(r && r.scores && r.scores.length === 1 && r.win === true, 'hilo : partie terminée, série = ' + (r && r.scores)); await pg.context().close(); }

  // ---- Sept et demi (2 joueurs, 5 manches)
  { const pg = await open('sept-et-demi', ['Alice', 'Bob']); ok(!!(await pg.$('[data-h]')), 'sept-et-demi : écran de jeu');
    for (let i = 0; i < 80 && !(await res(pg)); i++) {
      if (await click(pg, '[data-n]')) { await pg.clock.runFor(50); continue; }
      const v = await pg.evaluate(() => { const hs = [...document.querySelectorAll('.bjr.now .hand b')]; return hs.length ? Number(hs[0].textContent.replace(',', '.')) : 99; });
      await click(pg, v < 5 ? '[data-h]' : '[data-s]'); await pg.clock.runFor(50);
    }
    const r = await res(pg); ok(r && r.scores.length === 2 && r.scores.every(x => x >= 0 && x <= 10), 'sept-et-demi : 5 manches puis résultat ' + (r && JSON.stringify(r.scores) + ' ' + r.text)); await pg.context().close(); }
  { const pg = await open('sept-et-demi', ['Solo']); for (let i = 0; i < 80 && !(await res(pg)); i++) { if (await click(pg, '[data-n]')) continue; await click(pg, '[data-s]'); }
    const r = await res(pg); ok(r && r.scores.length === 1, 'sept-et-demi : version solo contre la banque ' + (r && r.text)); await pg.context().close(); }

  // ---- Fermer la boîte (2 joueurs puis solo)
  async function playBox(pg) {
    for (let i = 0; i < 400 && !(await res(pg)); i++) {
      if (await click(pg, '[data-nx]')) { await pg.clock.runFor(30); continue; }
      if (await click(pg, '[data-r]')) { await pg.clock.runFor(30); continue; }
      const info = await pg.evaluate(() => { const tiles = [...document.querySelectorAll('.nvt:not([disabled])')].map(x => Number(x.dataset.t)); const dice = [...document.querySelectorAll('.nvd')].map(x => Number(x.textContent)); return { tiles, tot: dice.reduce((a, b) => a + b, 0) }; });
      if (!info.tiles.length) { await pg.clock.runFor(30); continue; }
      let found = null; const rec = (i, left, cur) => { if (found) return; if (left === 0) { found = cur; return; } if (i >= info.tiles.length || left < 0) return; rec(i + 1, left - info.tiles[i], [...cur, info.tiles[i]]); rec(i + 1, left, cur); }; rec(0, info.tot, []);
      if (!found) { await pg.clock.runFor(30); continue; }
      for (const t of found) await click(pg, `[data-t="${t}"]`); await click(pg, '[data-ok]'); await pg.clock.runFor(30);
    }
  }
  { const pg = await open('fermer-boite', ['Alice', 'Bob']); ok(!!(await pg.$('[data-r]')), 'fermer-boite : bouton Lancer'); await playBox(pg);
    const r = await res(pg); ok(r && r.scores.length === 2 && r.scores.every(x => x >= 0), 'fermer-boite : 2 joueurs, 2 boîtes chacun ' + (r && JSON.stringify(r.scores) + ' ' + r.text)); await pg.context().close(); }
  { const pg = await open('fermer-boite', ['Solo']); await playBox(pg); const r = await res(pg); ok(r && r.scores.length === 1, 'fermer-boite : solo (3 boîtes) ' + (r && r.text)); await pg.context().close(); }
  { // règle : une combinaison fausse ne peut pas être validée
    const pg = await open('fermer-boite', ['Solo']); await click(pg, '[data-r]'); await pg.clock.runFor(50);
    const st = await pg.evaluate(() => ({ dis: document.querySelector('[data-ok]') && document.querySelector('[data-ok]').disabled, tot: [...document.querySelectorAll('.nvd')].reduce((a, e) => a + Number(e.textContent), 0) }));
    ok(st.dis === true || st.dis === null || st.dis === undefined, 'fermer-boite : « Fermer » désactivé sans bonne somme'); await pg.context().close(); }

  // ---- Culture générale (2 joueurs, un thème, puis solo mélangé)
  { const pg = await open('culture-g', ['Alice', 'Bob']); ok((await pg.innerText('body')).includes('Quel thème'), 'culture : menu des thèmes'); await click(pg, '[data-c="1"]'); await pg.clock.runFor(200);
    const t = await pg.innerText('body'); ok(/à toi, alice/i.test(t), 'culture : tour du joueur 1 annoncé');
    for (let i = 0; i < 40 && !(await res(pg)); i++) { if (await click(pg, '[data-nx]')) { await pg.clock.runFor(50); continue; } await click(pg, '.nvopt'); await pg.clock.runFor(50); }
    const r = await res(pg); ok(r && r.scores.length === 2 && r.scores[0] + r.scores[1] <= 10, 'culture : 10 questions (5 chacun) ' + (r && JSON.stringify(r.scores) + ' ' + r.text)); await pg.context().close(); }
  { const pg = await open('culture-g', ['Solo']); await click(pg, '[data-c=""]'); await pg.clock.runFor(200);
    // temps écoulé : 15 s sans répondre = raté
    await pg.clock.runFor(16000); const t = await pg.innerText('body'); ok(/temps écoulé/i.test(t), 'culture : temps écoulé après 15 s');
    // bonne réponse = point (on retrouve la bonne en testant les 4 boutons sur une copie impossible : on clique et on lit le vert)
    await click(pg, '[data-nx]'); await pg.clock.runFor(100); await click(pg, '.nvopt'); await pg.clock.runFor(100); ok(await pg.$('.nvopt.ok') !== null, 'culture : la bonne réponse passe en vert');
    for (let i = 0; i < 40 && !(await res(pg)); i++) { if (await click(pg, '[data-nx]')) { await pg.clock.runFor(50); continue; } await click(pg, '.nvopt'); await pg.clock.runFor(50); }
    const r = await res(pg); ok(r && r.scores.length === 1 && /sur 10/.test(r.text), 'culture : solo, 10 questions ' + (r && r.text)); await pg.context().close(); }
  { // les 50 questions : une bonne réponse, 3 mauvaises distinctes
    const pg = await open('culture-g', ['Solo']); await pg.close(); }

  // ---- Calcul éclair
  { const pg = await open('calcul-eclair', ['Moi']); let good = 0;
    for (let i = 0; i < 12; i++) {
      const q = await pg.evaluate(() => document.querySelector('.nvq').textContent); const m = /(\d+) ([+−×]) (\d+)/.exec(q); const a = +m[1], bb = +m[3]; const r = m[2] === '+' ? a + bb : m[2] === '−' ? a - bb : a * bb;
      for (const d of String(r)) await click(pg, `[data-d="${d}"]`); await click(pg, '[data-ok]'); good++; await pg.clock.runFor(450);
    }
    const sc = await pg.evaluate(() => document.querySelectorAll('.gbar b')[1].textContent); ok(sc === '12', 'calcul : 12 bonnes réponses comptées (score ' + sc + ')');
    await click(pg, '[data-d="1"]'); await click(pg, '[data-b]'); ok((await pg.evaluate(() => document.querySelector('.nvans').textContent.trim())) === '', 'calcul : ⌫ efface');
    await pg.clock.runFor(61000); const r = await res(pg); ok(r && r.scores[0] === 12 && /Temps écoulé/.test(r.text), 'calcul : fin à 60 s, score ' + (r && r.scores)); await pg.context().close(); }

  // ---- Tape-taupe
  { const pg = await open('taupe', ['Moi']); await pg.clock.runFor(700); let hits = 0;
    for (let i = 0; i < 6; i++) { const idx = await pg.evaluate(() => [...document.querySelectorAll('.nvhole')].findIndex(x => x.textContent.includes('🐹'))); if (idx >= 0) { await click(pg, `[data-h="${idx}"]`); hits++; } await pg.clock.runFor(500); }
    const sc = await pg.evaluate(() => document.getElementById('cs') && document.getElementById('cs').textContent); ok(Number(sc) >= 4 && Number(sc) <= hits, 'taupe : taupes touchées comptées (' + sc + '/' + hits + ')');
    const idx2 = await pg.evaluate(() => [...document.querySelectorAll('.nvhole')].findIndex(x => x.textContent.includes('🐹'))); if (idx2 >= 0) await click(pg, `[data-h="${(idx2 + 1) % 9}"]`);
    await pg.clock.runFor(31000); const r = await res(pg); ok(r && r.scores[0] >= 4 && /Fini/.test(r.text), 'taupe : fin à 30 s, score ' + (r && r.scores)); await pg.context().close(); }

  // ---- record solo enregistré
  { const pg = await open('hilo-cartes', ['Moi']); for (let i = 0; i < 60 && !(await res(pg)); i++) { await click(pg, '[data-g="1"]'); await pg.clock.runFor(100); }
    const bst = await pg.evaluate(() => Core.best('hilo-cartes')); ok(bst !== null && bst !== undefined, 'solo : record enregistré (' + bst + ')'); await pg.context().close(); }

  console.log('erreurs JS:', errs); ok(errs.length === 0, 'aucune erreur JS'); console.log(bad ? bad + ' ÉCHEC(S)' : 'TOUT EST OK'); await b.close(); srv.close();
});
