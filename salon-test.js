// Test du salon : NODE_PATH=<node_modules global> node salon-test.js <dossier server/public>
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'); const root = process.argv[2];
// ---- faux Supabase : port JS des fonctions salon_* de supabase-salon.sql
const DB = {}; const now = () => Math.floor(Date.now() / 1000);
const view = r => ({ data: r.data, pend: r.pend, joined: r.joined, ver: r.ver, now: now() });
const F = {
  salon_open: a => { if (!/^[A-Z2-9]{6}$/.test(a.p_code) || !a.p_key || a.p_key.length < 16) throw 'invalid'; if (DB[a.p_code]) throw 'taken'; DB[a.p_code] = { hostkey: a.p_key, data: a.p_data, pend: {}, joined: {}, ver: 1 }; return { ok: true, ver: 1 }; },
  salon_get: a => { const r = DB[(a.p_code || '').toUpperCase()]; if (!r) return null; if (a.p_seat != null && a.p_seat >= 0 && a.p_seat < r.data.joueurs.length) r.joined[a.p_seat] = now(); return view(r); },
  salon_host: a => { const r = DB[a.p_code]; if (!r || r.hostkey !== a.p_key) return { error: 'nokey' }; if (r.ver !== a.p_base) return { ...view(r), conflict: true };
    if (a.p_data.manches.length !== r.data.manches.length) r.pend = {}; r.data = a.p_data; r.ver++; return view(r); },
  salon_score: a => { const r = DB[(a.p_code || '').toUpperCase()]; if (!r) return { error: 'none' }; const n = r.data.joueurs.length, len = r.data.manches.length; if (r.data.fini) return { error: 'fini' };
    if (a.p_seat < 0 || a.p_seat >= n || Math.abs(a.p_val) > 100000) throw 'invalid'; if (a.p_round !== len) return { ...view(r), stale: true };
    r.pend[a.p_seat] = a.p_val; if (Object.keys(r.pend).length >= n) { r.data.manches.push(Array.from({ length: n }, (_, i) => r.pend[i] ?? 0)); r.pend = {}; r.ver++; } return view(r); },
  salon_unscore: a => { const r = DB[(a.p_code || '').toUpperCase()]; if (!r) return { error: 'none' }; if (a.p_round !== r.data.manches.length) return { ...view(r), stale: true }; delete r.pend[a.p_seat]; return view(r); },
  salon_close: a => { const r = DB[a.p_code]; if (r && r.hostkey === a.p_key) delete DB[a.p_code]; return { ok: true }; }
};
const srv = http.createServer((q, r) => { let p = path.join(root, q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, d) => { if (e) { r.statusCode = 404; return r.end() } r.setHeader('Content-Type', p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : 'text/html'); r.end(d) }) }).listen(0, async () => {
  const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch(), errs = [], log = []; let bad = 0;
  const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) bad++; };
  const FAIL = { on: false }; const mk = async name => { const ctx = await b.newContext({ viewport: { width: 400, height: 900 }, serviceWorkers: 'block', permissions: [] }); const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(name + ': ' + e.message));
    await ctx.route(/supabase\.co\//, async rt => { const u = rt.request().url(), m = /rpc\/(\w+)/.exec(u);
      if (FAIL.on && m) return rt.abort(); if (!m) return rt.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
      const a = JSON.parse(rt.request().postData() || '{}'); log.push(name + ' ' + m[1]);
      try { rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(F[m[1]](a)) }) } catch (e) { rt.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ message: String(e) }) }) } });
    await pg.addInitScript(() => { try { localStorage.setItem('sm_tuto', '1'); localStorage.setItem('sm_eco', 'on'); } catch (e) {} }); return pg; };
  const W = ms => new Promise(r => setTimeout(r, ms)), txt = async pg => (await pg.innerText('body')).replace(/\s+/g, ' ').toLowerCase();
  // ---------- hôte
  const H = await mk('hote'); await H.goto(base); await W(1500);
  await H.evaluate(() => { FX.toast = t => { window.__t = t }; window.alert = t => { window.__al = t };
    S.cur = Core.create({ name: 'Uno', emoji: '🃏', low: true, mode: 'cartes' }, ['alice', 'Bob', 'chloé'], 0, 0, 0); Core.setCurrent(S.cur, Core.mode()); location.hash = '#/partie'; });
  await H.evaluate(() => document.getElementById('salonH').scrollIntoView()); await W(600); ok((await txt(H)).includes('créer un salon'), 'hôte : bouton « Créer un salon » sur la page Partie');
  await H.screenshot({ path: '/home/claude/out/shot-hote-avant.png' });
  await H.click('[data-a=salonmake]'); await W(1500);
  const h = await H.evaluate(() => JSON.parse(localStorage.getItem('sm_salon_h'))); ok(h && /^[A-Z2-9]{6}$/.test(h.code), 'salon créé, code ' + (h && h.code));
  ok(await H.$('#salonH svg') !== null, 'QR code affiché'); await H.evaluate(() => scrollTo(0, 99999)); await W(300); await H.screenshot({ path: '/home/claude/out/shot-hote-salon.png' });
  // ---------- joueurs
  const link = base + '#/salon/' + h.code;
  const G1 = await mk('bob'); await G1.goto(link); await W(1800);
  let t = await txt(G1); ok(t.includes('qui es-tu') && t.includes('alice') && t.includes('chloé'), 'joueur : choix de la place'); await G1.screenshot({ path: '/home/claude/out/shot-joueur-place.png' });
  await G1.click('[data-a=salonseat][data-v="1"]'); await W(900);
  t = await txt(G1); ok(t.includes('tu es bob') && t.includes('manche 1'), 'joueur Bob : page de saisie');
  await G1.fill('#sv', '12'); await G1.click('[data-a=salonsend]'); await W(900);
  ok(DB[h.code].pend[1] === 12, 'score de Bob reçu par le serveur');
  const G2 = await mk('chloe'); await G2.goto(link); await W(1500); await G2.click('[data-a=salonseat][data-v="2"]'); await W(700);
  await G2.fill('#sv', '-7'); await G2.click('[data-a=salonsend]'); await W(900); ok(DB[h.code].pend[2] === -7, 'score négatif de Chloé reçu');
  await G2.fill('#sv', '7,5'); await G2.click('[data-a=salonsign]'); ok((await G2.inputValue('#sv')) === '-7.5' || (await G2.inputValue('#sv')) === '-7,5', 'bouton ± ajoute le signe');
  await G2.click('[data-a=salonundo]'); await W(700); ok(DB[h.code].pend[2] === undefined, 'Chloé retire son score');
  await G2.fill('#sv', '7'); await G2.click('[data-a=salonsend]'); await W(700);
  await G1.screenshot({ path: '/home/claude/out/shot-joueur-saisie.png' });
  // l'hôte voit 2/3
  await W(3000); t = await txt(H); ok(/manche 1 : 2\/3/.test(t), 'hôte : « Manche 1 : 2/3 scores reçus »');
  await H.evaluate(() => ACTIONS.salonfill()); const vals = await H.$$eval('.sc', e => e.map(x => x.value)); ok(vals[1] === '12' && vals[2] === '7', 'hôte : « Reprendre les scores » remplit le formulaire ' + JSON.stringify(vals));
  await H.fill('.sc[data-i="0"]', '5'); await H.evaluate(() => ACTIONS.add()); await W(3300);
  ok(DB[h.code].data.manches.length === 1 && sig(DB[h.code].data.manches[0]) === '[5,12,7]', 'manche de l\'hôte envoyée au serveur : ' + JSON.stringify(DB[h.code].data.manches)); function sig(x) { return JSON.stringify(x) }
  ok(Object.keys(DB[h.code].pend).length === 0, 'scores en attente remis à zéro');
  await W(2800); t = await txt(G1); ok(t.includes('manche 2') && /5\s*12\s*7/.test(t), 'joueur Bob : voit la manche 1 validée et la manche 2');
  // ---------- manche 2 : validée automatiquement par les 3 joueurs (hôte = Alice via 3e téléphone)
  const G0 = await mk('alice'); await G0.goto(link); await W(1500); await G0.click('[data-a=salonseat][data-v="0"]'); await W(600);
  await G0.fill('#sv', '3'); await G0.click('[data-a=salonsend]'); await W(500);
  await G1.fill('#sv', '4'); await G1.click('[data-a=salonsend]'); await W(500);
  await G2.fill('#sv', '9'); await G2.click('[data-a=salonsend]'); await W(700);
  ok(DB[h.code].data.manches.length === 2 && sig(DB[h.code].data.manches[1]) === '[3,4,9]', 'manche 2 validée toute seule : ' + sig(DB[h.code].data.manches[1]));
  await W(3500); const hm = await H.evaluate(() => JSON.stringify(S.cur.manches)); ok(hm === '[[5,12,7],[3,4,9]]', 'hôte : manche 2 récupérée dans S.cur ' + hm);
  // ---------- conflit : un joueur valide pendant que l'hôte ajoute
  await H.evaluate(() => { const h = JSON.parse(localStorage.getItem('sm_salon_h')); h.ver = 1; localStorage.setItem('sm_salon_h', JSON.stringify(h)); S.cur.manches.push([1, 1, 1]); Core.setCurrent(S.cur, Core.mode()); });
  await W(1800); const cm = await H.evaluate(() => JSON.stringify(S.cur.manches)), sm = sig(DB[h.code].data.manches);
  ok(cm === sm && JSON.parse(cm).length === 3, 'conflit fusionné sans perte : ' + cm);
  // ---------- valider maintenant (absents = 0) + options repliées
  await W(3000); await H.evaluate(() => { window.confirm = () => true; }); await G1.fill('#sv', '2'); await G1.click('[data-a=salonsend]'); await W(2800);
  ok(/manche 4 : 1\/3/.test(await txt(H)), 'hôte : 1/3 reçu pour la manche 4'); ok(await H.$('[data-a=salonforce]') !== null, 'bouton « Valider la manche maintenant » visible');
  ok(!(await H.isVisible('[data-a=salonstop]')), 'options (Fermer le salon) repliées par défaut');
  await H.evaluate(() => ACTIONS.salonforce()); await W(3500);
  ok(sig(DB[h.code].data.manches[3]) === '[0,2,0]', 'validation forcée, absents à 0 : ' + sig(DB[h.code].data.manches[3]));
  // ---------- réseau coupé : le score est renvoyé tout seul
  await W(3000); FAIL.on = true; await G2.fill('#sv', '8'); await G2.click('[data-a=salonsend]'); await W(1200);
  ok(DB[h.code].pend[2] === undefined && /pas de réseau/.test(await txt(G2)), 'réseau coupé : message « renvoyé tout seul »'); FAIL.on = false; await W(3500);
  ok(DB[h.code].pend[2] === 8, 'réseau revenu : score renvoyé automatiquement');
  // ---------- écran partagé (TV / PC) : lecture seule, en direct
  const TV = await mk('tv'); await TV.setViewportSize({ width: 1280, height: 720 }); await TV.goto(base + '#/tv/' + h.code); await W(2500); t = await txt(TV);
  ok(t.includes('rejoins la partie avec ton téléphone') && t.includes(h.code.toLowerCase()) && t.includes('alice') && t.includes('bob'), 'écran partagé : classement + code pour rejoindre');
  ok(await TV.$('.tvj svg') !== null, 'écran partagé : QR code affiché'); await TV.screenshot({ path: '/home/claude/out/shot-tv.png' });
  ok(await H.evaluate(() => typeof ACTIONS.salontv === 'function'), 'hôte : bouton « Écran partagé » disponible');
  await H.evaluate(() => { window.__p = null; Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); navigator.clipboard.writeText = async x => { window.__p = x; }; window.alert = () => {}; });
  await H.evaluate(() => ACTIONS.salontv()); await W(300); ok(/#\/tv\/[A-Z2-9]{6}$/.test(await H.evaluate(() => window.__p || '')), 'hôte : lien de l\'écran partagé copié');
  await H.evaluate(() => window.dispatchEvent(new Event('offline'))); ok(await H.isVisible('#offB'), 'bandeau « Hors-ligne » affiché'); await H.evaluate(() => window.dispatchEvent(new Event('online'))); ok(!(await H.isVisible('#offB')), 'bandeau masqué au retour du réseau');
  // ---------- fin de partie
  await H.evaluate(() => { window.confirm = () => true; }); await H.evaluate(() => ACTIONS.end()); await W(2500);
  ok(DB[h.code] && DB[h.code].data.fini === true, 'fin : le serveur marque la partie terminée'); ok(!(await H.evaluate(() => localStorage.getItem('sm_salon_h'))), 'fin : salon de l\'hôte nettoyé');
  await W(3000); t = await txt(G1); ok(t.includes('partie terminée') && !(await G1.$('#sv')), 'joueur : « Partie terminée », plus de saisie'); ok(/🏆|gagne/.test(t) && /avec -?\d+ points/.test(t), 'joueur : gagnant annoncé'); await W(1500); const tt = await txt(TV); ok(tt.includes('partie terminée') && /gagne/.test(tt), 'écran partagé : « Partie terminée » + gagnant'); await G1.screenshot({ path: '/home/claude/out/shot-joueur-fin.png' });
  // ---------- page « rejoindre » + code inconnu + accueil
  const J = await mk('join'); await J.goto(base + '#/salon'); await W(1500); t = await txt(J); ok(t.includes('rejoindre un salon') && !!(await J.$('#salcode')), 'page « Rejoindre un salon »');
  await J.fill('#salcode', 'zzzzzz'); await J.click('[data-a=saljoin]'); await W(2500); t = await txt(J); ok(t.includes('fermé ou n\'existe pas'), 'code inconnu : message clair');
  await J.evaluate(() => { location.hash = '#/' }); await W(800); t = await txt(J); ok(t.includes('entre amis') && !!(await J.$('#root .shortg a[href="#/salon"]')), 'accueil : raccourci « Salon » dans la carte Entre amis'); await J.screenshot({ path: '/home/claude/out/shot-accueil.png' });
  // ---------- ouverture directe du lien sans tutoriel, hôte fermant le salon
  console.log('appels serveur:', log.length, ' erreurs JS:', errs); ok(errs.length === 0, 'aucune erreur JS'); console.log(bad ? bad + ' ÉCHEC(S)' : 'TOUT EST OK'); await b.close(); srv.close();
});
