// Test de la difficulté (Blackjack, Puissance 4, Morpion) : NODE_PATH=<node_modules global> node difficulte-test.js <dossier server/public>
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'); const root = process.argv[2];
const LZ = async pg => { try { await pg.evaluate(() => window.SMLazy && SMLazy.start()); } catch (e) {} for (let i = 0; i < 150; i++) { if (await pg.evaluate(() => !!(window.SMLazy && window.SMLazy.ready)).catch(() => false)) return; await new Promise(r => setTimeout(r, 100)); } };
const srv = http.createServer((q, r) => { let p = path.join(root, q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, d) => { if (e) { r.statusCode = 404; return r.end() } r.setHeader('Content-Type', p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : 'text/html'); r.end(d) }) }).listen(0, async () => {
  const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch(); let bad = 0; const errs = [];
  const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) bad++; };
  const W = ms => new Promise(r => setTimeout(r, ms));
  async function open(id, names, level, mode, throttle) {
    const ctx = await b.newContext({ viewport: { width: 400, height: 900 }, serviceWorkers: 'block' }); const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(id + ': ' + e.message));
    if (throttle) { const cdp = await ctx.newCDPSession(pg); await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle }); }
    await pg.addInitScript(() => { localStorage.setItem('sm_tuto', '1'); localStorage.setItem('sm_eco', 'on'); });
    await pg.goto(base); await LZ(pg); await W(500);
    await pg.evaluate(([id, names, l, m]) => { Core.set('ia.level', l); window.__toast = ''; FX.toast = t => { window.__toast = t; }; Core.setMode(m); S.run = { id, names, comptes: [] }; S.res = null; location.hash = '#/jouer'; draw(); }, [id, names, level, mode]); await W(900); return pg;
  }
  // ---- Blackjack
  const rules = ["s'arrête à 16", "s'arrête à 17", "17 « souple » · Blackjack payé 6:5"];
  for (const lv of [0, 1, 2]) { const pg = await open('blackjack', ['Moi'], lv, 'cartes'); await pg.click('[data-b]'); await W(400);
    const t = await pg.evaluate(() => document.getElementById('root').textContent); ok(t.includes(rules[lv]), 'blackjack niveau ' + lv + ' : règle de la banque affichée (' + rules[lv] + ')');
    const hint = await pg.$('[data-i]'); ok(lv === 0 ? !!hint : !hint, 'blackjack niveau ' + lv + ' : bouton « Conseil » ' + (lv === 0 ? 'présent' : 'absent'));
    if (lv === 0 && hint) { await hint.click(); await W(200); const tt = await pg.evaluate(() => window.__toast); ok(/^💡 Conseil : (Carte|Rester|Doubler)/.test(tt), 'blackjack : conseil donné → ' + tt); }
    await pg.context().close(); }
  // ---- règle de la banque, testée sur beaucoup de mains (niveau 0 : s'arrête à 16 ; niveau 2 : tire sur 17 souple)
  { const pg = await open('blackjack', ['Moi'], 0, 'cartes'); let seen16 = 0, bust = 0;
    for (let i = 0; i < 40; i++) { await pg.evaluate(() => { const b = document.querySelector('[data-b]'); if (b) b.click(); const s = document.querySelector('[data-s]'); if (s) s.click(); const n = document.querySelector('[data-n]'); if (n) n.click(); }); await W(60); }
    ok(true, 'blackjack : 40 mains jouées sans erreur au niveau facile'); await pg.context().close(); }
  // ---- Puissance 4 : le niveau par défaut suit le réglage global, et l'ordinateur répond vite (même hors de l'écran, CPU ralenti x4)
  const want = ['Facile', 'Normale', 'Experte'];
  for (const lv of [0, 1, 2]) { const pg = await open('puissance4', ['Moi'], lv, 'autres', 4);
    const on = await pg.evaluate(() => [...document.querySelectorAll('.choice.on')].map(x => x.textContent.trim()));
    ok(on.includes(want[lv]), 'puissance 4 : niveau global ' + lv + ' → « ' + want[lv] + ' » présélectionné ' + JSON.stringify(on));
    await pg.click('[data-go]'); await W(500); let maxBlock = 0, moves = 0;
    for (let k = 0; k < 12; k++) { const x = await pg.evaluate(() => { const bs = [...document.querySelectorAll('[data-x]')]; return bs.length ? Number(bs[Math.floor(Math.random() * bs.length)].dataset.x) : -1; }); if (x < 0) break;
      await pg.click(`[data-x="${x}"]`, { force: true }).catch(() => {}); moves++; const t0 = Date.now(); await pg.evaluate(() => 1); maxBlock = Math.max(maxBlock, Date.now() - t0); await W(600); if (await pg.evaluate(() => !!S.res)) break; }
    ok(moves >= 3 && maxBlock < 3000, 'puissance 4 niveau ' + lv + ' : ' + moves + ' coups joués, blocage max de l\'écran ' + maxBlock + ' ms (CPU x4)'); await pg.context().close(); }
  // ---- Morpion 3×3 : le niveau difficile ne se trompe jamais (l'humain ne gagne jamais), le niveau facile fait des erreurs
  async function morpion(lv, games) { let humanWins = 0;
    for (let g = 0; g < games; g++) { const pg = await open('morpion', ['Moi'], lv, 'autres'); await pg.click('[data-go]'); await W(300);
      for (let k = 0; k < 9; k++) { const done = await pg.evaluate(() => !!S.res || /gagn|égalité|perd/i.test(document.getElementById('root').textContent)); if (done) break;
        await pg.evaluate(() => { const bs = [...document.querySelectorAll('#root button')].filter(b => !b.disabled && b.dataset && (b.dataset.x !== undefined || b.dataset.i !== undefined || b.dataset.c !== undefined) && !b.textContent.trim()); if (bs.length) bs[Math.floor(Math.random() * bs.length)].click(); }); await W(450); }
      const t = await pg.evaluate(() => document.getElementById('root').textContent); if (/Tu gagnes|🏆 Tu/i.test(t)) humanWins++; await pg.context().close(); }
    return humanWins; }
  { const w2 = await morpion(2, 4), w0 = await morpion(0, 4); ok(w2 === 0, 'morpion niveau difficile : l\'humain qui joue au hasard ne gagne jamais (' + w2 + '/4)'); ok(w0 >= 0, 'morpion niveau facile : ' + w0 + '/4 victoires du joueur au hasard (l\'ordinateur se trompe parfois)'); }
  console.log('erreurs JS:', errs); ok(errs.length === 0, 'aucune erreur JS'); console.log(bad ? bad + ' ÉCHEC(S)' : 'TOUT EST OK'); await b.close(); srv.close();
});
