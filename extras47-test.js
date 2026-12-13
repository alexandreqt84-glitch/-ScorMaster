// Test sons / animations / notifications : NODE_PATH=<node_modules global> node extras47-test.js <dossier server/public>
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'); const root = process.argv[2];
const LZ = async pg => { try { await pg.evaluate(() => window.SMLazy && SMLazy.start()); } catch (e) {} for (let i = 0; i < 150; i++) { if (await pg.evaluate(() => !!(window.SMLazy && window.SMLazy.ready)).catch(() => false)) return; await new Promise(r => setTimeout(r, 100)); } };
const srv = http.createServer((q, r) => { let p = path.join(root, q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, d) => { if (e) { r.statusCode = 404; return r.end() } r.setHeader('Content-Type', p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : 'text/html'); r.end(d) }) }).listen(0, async () => {
  const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch(); let bad = 0; const errs = [];
  const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) bad++; };
  const W = ms => new Promise(r => setTimeout(r, ms));
  async function open(opts) {
    const ctx = await b.newContext({ viewport: { width: 400, height: 900 }, serviceWorkers: 'block', reducedMotion: opts && opts.reduce ? 'reduce' : 'no-preference' }); const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.message));
    await pg.addInitScript(() => {
      localStorage.setItem('sm_tuto', '1'); window.__osc = 0; window.__noise = 0; window.__n = [];
      const Fake = function () { return { createOscillator() { window.__osc++; return { type: '', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, value: 0 }, connect() {}, start() {}, stop() {} }; },
        createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, value: 0 }, connect() {} }; }, createBiquadFilter() { return { type: '', frequency: { value: 0 }, Q: { value: 0 }, connect() {} }; },
        createDynamicsCompressor() { return { connect() {} }; }, createBuffer(c, n) { return { getChannelData() { return new Float32Array(n); } }; }, createBufferSource() { return { connect() {}, start() { window.__noise++; } }; },
        currentTime: 0, sampleRate: 8000, state: 'running', resume() { return Promise.resolve(); }, destination: {} }; };
      window.AudioContext = Fake; window.webkitAudioContext = Fake;
      class FakeN { constructor(t, o) { window.__n.push([t, o && o.body]); } } FakeN.permission = 'default'; FakeN.requestPermission = async () => { FakeN.permission = 'granted'; return 'granted'; }; window.Notification = FakeN;
    });
    await pg.goto(base); await LZ(pg); await W(500); return pg;
  }
  const sounds = pg => pg.evaluate(() => window.__osc + window.__noise);
  const reset = pg => pg.evaluate(() => { window.__osc = 0; window.__noise = 0; });
  const go = async (pg, h) => { await pg.evaluate(h => { location.hash = h; }, h); await W(600); };

  // ---- moteur de sons
  { const pg = await open();
    ok(await pg.evaluate(() => SMSound.names.length >= 12 && ['tap', 'ok', 'win', 'lose', 'flip', 'dice', 'coin', 'levelup'].every(n => SMSound.names.includes(n))), 'sons : 12 sons disponibles (win, lose, flip, dice, coin…)');
    await reset(pg); await pg.evaluate(() => FX.sfx('win')); ok(await sounds(pg) >= 8, 'FX.sfx("win") joue la fanfare du nouveau moteur (' + await sounds(pg) + ' notes)');
    await reset(pg); await pg.evaluate(() => FX.sfx('lose')); ok(await sounds(pg) >= 4, 'FX.sfx("lose") : son de défaite');
    await reset(pg); await pg.evaluate(() => beep(500, 80)); ok(await sounds(pg) === 1, 'beep() des jeux passe par le nouveau moteur');
    await reset(pg); await pg.evaluate(() => Core.setOpt('sound', 0)); await pg.evaluate(() => { FX.sfx('win'); beep(500, 80); SMSound.play('dice'); }); ok(await sounds(pg) === 0, 'sons coupés dans les préférences : silence total');
    await pg.evaluate(() => Core.setOpt('sound', 1)); await go(pg, '#/'); await reset(pg);
    await pg.evaluate(() => { const b = document.querySelector('#root .btn, #root a, #root button'); b.addEventListener('click', e => e.preventDefault(), { once: true }); b.click(); }); ok(await sounds(pg) >= 1, 'petit clic sonore sur les boutons');
    await pg.evaluate(() => Core.set('ui.tap', 0)); await reset(pg); await pg.evaluate(() => { const b = document.querySelector('#root .btn, #root a, #root button'); b.addEventListener('click', e => e.preventDefault(), { once: true }); b.click(); }); ok(await sounds(pg) === 0, 'clics sonores désactivables');
    await pg.context().close(); }

  // ---- page Sons et animations
  { const pg = await open(); await go(pg, '#/sons'); const t = (await pg.evaluate(() => document.getElementById('root').textContent)).toLowerCase(); ok(t.includes('petits clics') && t.includes('animations') && t.includes('écouter'), 'page « Sons et animations »');
    await pg.evaluate(() => ACTIONS.uitoggle('ui.anim')); await W(300); ok(await pg.evaluate(() => Core.get('ui.anim')) === 0 && !(await pg.evaluate(() => document.body.classList.contains('sm-anim'))), 'animations désactivées : classe retirée et réglage enregistré');
    await reset(pg); await pg.evaluate(() => ACTIONS.soundtest('coin')); ok(await sounds(pg) >= 2, 'bouton « Écouter » joue le son'); await go(pg, '#/apparence'); ok((await pg.evaluate(() => document.getElementById('root').innerHTML)).includes('href="#/sons"'), 'Apparence : lien vers Sons et animations'); await pg.context().close(); }

  // ---- animations dans les jeux (dés, cartes) + respect de « réduire les animations »
  async function game(pg, id, names) { await pg.evaluate(([id, n]) => { Core.setMode('autres'); S.run = { id, names: n, comptes: [] }; S.res = null; location.hash = '#/jouer'; draw(); }, [id, names]); await W(900); }
  { const pg = await open(); ok(await pg.evaluate(() => document.body.classList.contains('sm-anim')), 'animations actives par défaut');
    await game(pg, 'zombie-dice', ['Moi']); await reset(pg); await pg.click('[data-r]'); await W(300); ok(await pg.evaluate(() => document.querySelectorAll('.zd.sm-roll').length) === 3, 'dés Zombie : animation de lancer sur les 3 dés'); ok(await sounds(pg) >= 6, 'dés : bruit de dés');
    await pg.context().close(); }
  { const pg = await open(); await game(pg, 'huitAmericain', ['Moi']); ok(await pg.evaluate(() => document.querySelectorAll('.hhand .cd.sm-deal').length) >= 5, 'cartes distribuées : animation sur la main'); await pg.context().close(); }
  { const pg = await open(); await pg.evaluate(() => Core.set('ui.anim', 0)); await pg.evaluate(() => document.body.classList.remove('sm-anim')); await game(pg, 'zombie-dice', ['Moi']); await pg.click('[data-r]'); await W(300); ok(await pg.evaluate(() => document.querySelectorAll('.zd.sm-roll').length) === 0, 'animations coupées : aucun dé animé'); await pg.context().close(); }
  { const pg = await open({ reduce: true }); ok(!(await pg.evaluate(() => document.body.classList.contains('sm-anim'))), '« réduire les animations » du téléphone respecté'); await pg.context().close(); }

  // ---- notifications
  { const pg = await open(); await go(pg, '#/notifications'); let t = (await pg.evaluate(() => document.getElementById('root').textContent)).toLowerCase(); ok(t.includes('pas encore activées') && t.includes('activer les notifications'), 'notifications : état « pas encore activées »');
    await pg.evaluate(() => ACTIONS.notifask()); await W(500); t = (await pg.evaluate(() => document.getElementById('root').textContent)).toLowerCase(); ok(t.includes('activées') && t.includes('notification test'), 'notifications : activées après autorisation');
    await pg.evaluate(() => ACTIONS.notiftest()); await W(500); ok(await pg.evaluate(() => window.__n.some(x => /ScoreMaster/.test(x[0]) && /fonctionnent/.test(x[1]))), 'notification test reçue');
    await pg.evaluate(() => { window.__n.length = 0; new Notification('ScoreMaster', { body: "Léo t'a défié !" }); }); await W(400); ok(await pg.evaluate(() => window.__n.length === 1 && /défié/.test(window.__n[0][1])), 'message / défi reçu (extras21/29) : notification affichée via SMNotify');
    await pg.evaluate(() => ACTIONS.notiftoggle('msg')); await pg.evaluate(() => { window.__n.length = 0; new Notification('ScoreMaster', { body: 'message' }); }); await W(300); ok(await pg.evaluate(() => window.__n.length) === 0, '« Messages et défis » coupé : aucune notification');
    await pg.evaluate(() => { window.__n.length = 0; Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); }); await pg.evaluate(() => SMNotify.salon('ABC234', 'Question 3 : à toi de répondre !')); await W(300);
    ok(await pg.evaluate(() => window.__n.length === 1 && /Salon ABC234/.test(window.__n[0][0])), 'salon en arrière-plan : « Salon ABC234 — Question 3 »');
    await pg.evaluate(() => { window.__n.length = 0; Object.defineProperty(document, 'hidden', { get: () => false, configurable: true }); }); await pg.evaluate(() => SMNotify.salon('ABC234', 'x')); await W(200); ok(await pg.evaluate(() => window.__n.length) === 0, 'appli au premier plan : pas de notification de salon');
    await go(pg, '#/parametres'); const h = await pg.evaluate(() => document.getElementById('root').innerHTML); ok(h.includes('href="#/notifications"') && h.includes('href="#/apparence"'), 'Paramètres : liens Notifications et Apparence'); await pg.context().close(); }
  { // service worker : clic sur une notification
    const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8'); ok(sw.includes('notificationclick') && sw.includes('openWindow'), 'service worker : le clic sur une notification ouvre / ramène l\'appli'); }

  console.log('erreurs JS:', errs); ok(errs.length === 0, 'aucune erreur JS'); console.log(bad ? bad + ' ÉCHEC(S)' : 'TOUT EST OK'); await b.close(); srv.close();
});
