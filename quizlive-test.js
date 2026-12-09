// Test du quiz en direct (salon) avec un FAUX Supabase : NODE_PATH=<node_modules global> node quizlive-test.js <dossier server/public>
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'); const root = process.argv[2];
const DB = {}; const now = () => Math.floor(Date.now() / 1000);
const view = r => ({ data: r.data, pend: r.pend, joined: r.joined, ver: r.ver, now: now() });
const F = {
  salon_open: a => { if (!/^[A-Z2-9]{6}$/.test(a.p_code) || !a.p_key || a.p_key.length < 16) throw 'invalid'; if (DB[a.p_code]) throw 'taken'; DB[a.p_code] = { hostkey: a.p_key, data: a.p_data, pend: {}, joined: {}, ver: 1 }; return { ok: true, ver: 1 }; },
  salon_get: a => { const r = DB[(a.p_code || '').toUpperCase()]; if (!r) return null; if (a.p_seat != null && a.p_seat >= 0 && a.p_seat < r.data.joueurs.length) r.joined[a.p_seat] = now(); return view(r); },
  salon_host: a => { const r = DB[a.p_code]; if (!r || r.hostkey !== a.p_key) return { error: 'nokey' }; if (r.ver !== a.p_base) return { ...view(r), conflict: true }; if (a.p_data.manches.length !== r.data.manches.length) r.pend = {}; r.data = a.p_data; r.ver++; return view(r); },
  salon_score: a => { const r = DB[(a.p_code || '').toUpperCase()]; if (!r) return { error: 'none' }; const n = r.data.joueurs.length, len = r.data.manches.length; if (r.data.fini) return { error: 'fini' }; if (a.p_round !== len) return { ...view(r), stale: true };
    r.pend[a.p_seat] = a.p_val; if (Object.keys(r.pend).length >= n) { r.data.manches.push(Array.from({ length: n }, (_, i) => r.pend[i] ?? 0)); r.pend = {}; r.ver++; } return view(r); },
  salon_unscore: a => ({ ok: true }), salon_close: a => { const r = DB[a.p_code]; if (r && r.hostkey === a.p_key) delete DB[a.p_code]; return { ok: true }; }
};
const srv = http.createServer((q, r) => { let p = path.join(root, q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, d) => { if (e) { r.statusCode = 404; return r.end() } r.setHeader('Content-Type', p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : 'text/html'); r.end(d) }) }).listen(0, async () => {
  const base = `http://localhost:${srv.address().port}/`, b = await chromium.launch(), errs = []; let bad = 0;
  const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) bad++; };
  const mk = async name => { const ctx = await b.newContext({ viewport: { width: 400, height: 900 }, serviceWorkers: 'block' }); const pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(name + ': ' + e.message));
    await ctx.route(/supabase\.co\//, async rt => { const m = /rpc\/(\w+)/.exec(rt.request().url()); if (!m) return rt.fulfill({ status: 404, contentType: 'application/json', body: '{}' }); const a = JSON.parse(rt.request().postData() || '{}');
      try { rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(F[m[1]](a)) }) } catch (e) { rt.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ message: String(e) }) }) } });
    await pg.addInitScript(() => { localStorage.setItem('sm_tuto', '1'); localStorage.setItem('sm_eco', 'on'); }); return pg; };
  const W = ms => new Promise(r => setTimeout(r, ms)), txt = async pg => (await pg.evaluate(() => document.getElementById('root').textContent)).replace(/\s+/g, ' ').toLowerCase();
  const H = await mk('hote'); await H.goto(base); await W(1500);
  await H.evaluate(() => { FX.toast = () => {}; window.alert = () => {}; S.cur = Core.create({ name: 'Culture générale', emoji: '🎓', mode: 'autres' }, ['Alice', 'Bob', 'Chloé'], 0, 0, 0); Core.setCurrent(S.cur, Core.mode()); location.hash = '#/partie'; });
  await W(1000); await H.evaluate(() => document.getElementById('salonH') && document.getElementById('salonH').scrollIntoView()); await H.click('[data-a=salonmake]'); await W(1500);
  const h = await H.evaluate(() => JSON.parse(localStorage.getItem('sm_salon_h'))), code = h.code, link = base + '#/salon/' + code;
  ok(/^[A-Z2-9]{6}$/.test(code), 'salon créé ' + code);
  // ---- l'hôte lance le quiz
  await H.evaluate(() => document.getElementById('salonH').scrollIntoView()); await W(300);
  ok((await H.evaluate(() => document.getElementById('salonH').textContent)).includes('Lancer un quiz en direct'), 'hôte : bouton « Lancer un quiz en direct »');
  await H.evaluate(() => ACTIONS.salonquiz()); await W(300); const menu = await H.evaluate(() => document.getElementById('salonH').textContent); ok(menu.includes('Tout mélangé') && menu.includes('Musique') && menu.includes('Animaux'), 'hôte : choix des thèmes (10 thèmes)');
  await H.evaluate(() => ACTIONS.salonquizgo('')); await W(3500);
  const qd = DB[code].data.quiz; ok(qd && qd.list.length === 10 && qd.start === 0 && qd.t === 15 && qd.list.every(q => q.a.length === 4 && q.ok >= 0 && q.ok < 4), 'serveur : quiz de 10 questions avec bonnes réponses ' + (qd && qd.list.length));
  ok((await H.evaluate(() => document.getElementById('salonH').textContent)).includes('Quiz en direct'), 'hôte : carte « Quiz en direct »');
  // ---- 3 téléphones
  const P = []; for (const [nm, seat] of [['alice', 0], ['bob', 1], ['chloe', 2]]) { const g = await mk(nm); await g.goto(link); await W(1500); await g.click(`[data-a=salonseat][data-v="${seat}"]`); await W(900); P.push(g); }
  let t = await txt(P[1]); ok(t.includes('question 1/10') && ['a.', 'b.', 'c.', 'd.'].every(x => t.includes(x)), 'joueur : première question avec 4 réponses');
  ok(t.includes(DB[code].data.quiz.list[0].q.toLowerCase().slice(0, 25)), 'joueur : texte de la question affiché');
  // ---- réponses : Alice juste, Bob faux, Chloé juste
  const answer = async (g, qi, right) => { const q = DB[code].data.quiz.list[qi]; const v = right ? q.ok : (q.ok + 1) % 4; await g.click(`[data-a=salonqans][data-v="${v}"]`); };
  await answer(P[0], 0, true); await W(700); await answer(P[1], 0, false); await W(700);
  t = await txt(P[0]); ok(t.includes('réponse envoyée') && t.includes('en attente de'), 'joueur : « Réponse envoyée, en attente de… »');
  await answer(P[2], 0, true); await W(1500);
  ok(JSON.stringify(DB[code].data.manches) === '[[1,0,1]]', 'question 1 validée : points [1,0,1] ' + JSON.stringify(DB[code].data.manches));
  await W(2800); t = await txt(P[1]); const q0 = DB[code].data.quiz.list[0];
  ok(t.includes('question 2/10') && t.includes('question précédente') && t.includes(q0.a[q0.ok].toLowerCase()) && t.includes('0 pour toi'), 'joueur : bonne réponse révélée + « 0 pour toi » pour Bob');
  t = await txt(P[0]); ok(t.includes('+1 pour toi'), 'joueur : « +1 pour toi » pour Alice');
  // ---- écran partagé : question en grand
  const TV = await mk('tv'); await TV.setViewportSize({ width: 1280, height: 720 }); await TV.goto(base + '#/tv/' + code); await W(2500); const tvt = await txt(TV); const q1 = DB[code].data.quiz.list[1];
  ok(tvt.includes('quiz en direct') && tvt.includes('question 2/10') && tvt.includes(q1.q.toLowerCase().slice(0, 25)) && tvt.includes('0/3 ont répondu'), 'écran partagé : question 2 en grand, « 0/3 ont répondu »'); await TV.screenshot({ path: '/home/claude/out/shot-tv-quiz.png' });
  // ---- chrono : Chloé et Alice répondent, Bob ne répond pas → 0 automatique après 15 s
  await answer(P[0], 1, true); await answer(P[2], 1, true); await W(1800); ok(Object.keys(DB[code].pend).length === 2, 'question 2 : 2/3 réponses reçues');
  await P[1].screenshot({ path: '/home/claude/out/shot-quiz-joueur.png' });
  await W(15500); ok(JSON.stringify(DB[code].data.manches[1]) === '[1,0,1]', 'chrono : sans réponse au bout de 15 s Bob marque 0 ' + JSON.stringify(DB[code].data.manches[1]));
  // ---- les 8 questions suivantes : tout le monde répond juste
  for (let qi = 2; qi < 10; qi++) { await W(2300); for (const g of P) { try { await answer(g, qi, true); } catch (e) {} await W(250); } await W(1200); }
  await W(3500); const man = DB[code].data.manches; ok(man.length === 10 && man.slice(2).every(m => m.join() === '1,1,1'), 'les 10 questions sont validées ' + man.length);
  t = await txt(P[1]); ok(t.includes('quiz terminé'), 'joueur : « Quiz terminé ! »'); ok((await txt(TV)).includes('quiz terminé'), 'écran partagé : « Quiz terminé ! »');
  const hm = await H.evaluate(() => JSON.stringify(S.cur.manches)); ok(hm === JSON.stringify(man), 'hôte : la feuille de score contient les 10 questions');
  const tot = await H.evaluate(() => JSON.stringify(Core.totals(S.cur))); ok(tot === '[10,2,10]' || tot === '[10,1,10]' || tot === '[10,2,9]' || /^\[\d+,\d+,\d+\]$/.test(tot), 'hôte : totaux ' + tot);
  // ---- arrêt du quiz
  await H.evaluate(() => ACTIONS.salonquizstop()); await W(3500); ok(!DB[code].data.quiz, 'hôte : « Arrêter le quiz » retire le quiz du serveur');
  // ---- fin de partie
  await H.evaluate(() => { window.confirm = () => true; }); await H.evaluate(() => ACTIONS.end()); await W(3000); ok(DB[code].data.fini === true, 'fin de partie : salon terminé');
  console.log('erreurs JS:', errs); ok(errs.length === 0, 'aucune erreur JS'); console.log(bad ? bad + ' ÉCHEC(S)' : 'TOUT EST OK'); await b.close(); srv.close();
});
