// Test messagerie v2.59 (contacts, groupes) : NODE_PATH=$(npm root -g) node outils-tests/msg2-test.js server/public
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'); const root = process.argv[2];
const srv = http.createServer((q, r) => { let p = path.join(root, q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.end(d); }); }).listen(0, async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 400, height: 900 }, serviceWorkers: 'block' }), pg = await ctx.newPage(), errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  await ctx.route('**/config.js', r => r.fulfill({ body: 'window.SM_CLOUD={};', contentType: 'text/javascript' }));
  const LANGEN = process.env.SMLANG === 'en'; await ctx.addInitScript(LANGEN => { try { localStorage.setItem('sm_tuto', '1'); if (LANGEN) localStorage.setItem('sm_lang', 'en'); } catch (e) {} }, LANGEN);
  await pg.goto(`http://localhost:${srv.address().port}/`); await pg.waitForTimeout(1200);
  await pg.evaluate(() => {
    const now = Date.now(), iso = d => new Date(now - d).toISOString();
    window.__db = { messages: [{ id: 1, de: 'u2', a: 'u1', de_pseudo: 'Anto', a_pseudo: 'Moi', type: 'msg', texte: 'Salut !', lu: false, created_at: iso(3e5) }],
      groupes: [], groupe_membres: [], groupe_messages: [], reactions: [] }; window.__id = 10; window.__c = [];
    Cloud.active = () => true; Cloud.session = () => ({ uid: 'u1', exp: Date.now() + 1e7 }); Cloud.pseudo = () => 'Moi';
    Cloud.board = [{ user_id: 'u1', pseudo: 'Moi', avatar: '🎲' }, { user_id: 'u2', pseudo: 'Anto', avatar: '🦊' }, { user_id: 'u3', pseudo: 'Did', avatar: '🐻' }, { user_id: 'u4', pseudo: 'Zoé', avatar: '🐼' }];
    Cloud.loadBoard = async () => {};
    Cloud.rest = async (m, p, body) => {
      __c.push(m + ' ' + p); const t = p.split('?')[0], q = p.split('?')[1] || '';
      if (t === 'rpc/creer_groupe') { const id = ++__id; __db.groupes.push({ id, nom: body.p_nom, emoji: body.p_emoji, createur: 'u1', created_at: new Date().toISOString() });
        ['u1', ...body.p_membres].forEach((u, i) => __db.groupe_membres.push({ groupe_id: id, user_id: u, pseudo: u, role: i ? 'membre' : 'admin', dernier_lu: new Date().toISOString() })); return id; }
      if (t === 'rpc/quitter_groupe') { __db.groupe_membres = __db.groupe_membres.filter(x => !(x.groupe_id === body.p_groupe && x.user_id === 'u1')); __db.groupes = __db.groupes.filter(g => __db.groupe_membres.some(x => x.groupe_id === g.id)); return null; }
      if (t === 'rpc/ajouter_membres') { body.p_membres.forEach(u => __db.groupe_membres.push({ groupe_id: body.p_groupe, user_id: u, pseudo: u, role: 'membre', dernier_lu: new Date().toISOString() })); return null; }
      if (!__db[t]) return null;
      if (m === 'GET') { const a = JSON.parse(JSON.stringify(__db[t])); if (t === 'messages' || t === 'groupe_messages') a.sort((x, y) => y.created_at.localeCompare(x.created_at)); return a; }
      if (m === 'POST') { __db[t].push({ id: ++__id, de_pseudo: 'Moi', lu: false, created_at: new Date().toISOString(), ...body }); return null; }
      if (m === 'PATCH') { if (t === 'messages') __db.messages.forEach(x => { if (x.a === 'u1' && x.de === 'u2') x.lu = true; }); return null; }
      if (m === 'DELETE' && t === 'reactions') { __db.reactions = __db.reactions.filter(x => !(String(x.msg_id) === (q.match(/msg_id=eq\.(\d+)/) || [])[1] && x.kind === (q.match(/kind=eq\.(\w)/) || [])[1])); return null; }
      if (m === 'POST' && t === 'reactions') { __db.reactions = __db.reactions.filter(x => !(x.msg_id === body.msg_id && x.kind === body.kind && x.user_id === body.user_id)); __db.reactions.push(body); return null; }
      if (m === 'DELETE') { const id = (q.match(/id=eq\.(\d+)/) || [])[1]; if (id) __db[t] = __db[t].filter(x => String(x.id) !== id); return null; }
    };
    FX.toast = t => { window.__t = t; }; window.alert = t => { window.__al = t; }; window.confirm = () => true;
  });
  const go = async h => { await pg.evaluate(h => { location.hash = h; }, h); await pg.waitForTimeout(900); }, txt = async n => (await pg.innerText('body')).replace(/\s+/g, ' ').slice(0, n);
  await go('#/messages'); await pg.waitForTimeout(700); console.log('liste:', await txt(220)); await pg.screenshot({ path: 'msg-liste.png' });
  await go('#/messages/contacts'); console.log('contacts:', await txt(260), '| lignes:', await pg.$$eval('#convList .crow', e => e.length));
  await pg.fill('#cq', 'zo'); console.log('recherche "zo" visibles:', await pg.$$eval('#convList .crow', e => e.filter(x => !x.hidden).length));
  await go('#/messages/u2'); await pg.waitForTimeout(500); console.log('fil 1-1:', await txt(200), '| barre onglets cachée:', await pg.evaluate(() => getComputedStyle(document.querySelector('.tabs')).display));
  await pg.fill('#msgTxt', 'Partie ce soir ?'); await pg.press('#msgTxt', 'Enter'); await pg.waitForTimeout(900);
  console.log('envoyé via Entrée:', await pg.evaluate(() => __db.messages.at(-1).texte), '| bulles:', await pg.$$eval('#msgBox .msg', e => e.length), '| texte vidé:', await pg.inputValue('#msgTxt') === '');
  await go('#/messages/groupe-new'); await pg.fill('#gnom', 'Soirée tarot'); await pg.click('[data-a=gemo][data-v="🃏"]');
  await pg.check('.gsel[value=u2]'); await pg.check('.gsel[value=u3]'); console.log('compteur:', await pg.innerText('#gcount')); await pg.click('[data-a=gcreate]'); await pg.waitForTimeout(1200);
  console.log('groupe créé, url:', await pg.evaluate(() => location.hash), '| en-tête:', (await txt(120)));
  await pg.fill('#gTxt', 'Qui est chaud ?'); await pg.press('#gTxt', 'Enter'); await pg.waitForTimeout(1200);
  console.log('msg groupe:', await pg.evaluate(() => JSON.stringify(__db.groupe_messages.at(-1))).then(s => s.slice(0, 120)), '| bulles:', await pg.$$eval('#msgBox .msg', e => e.length));
  await pg.evaluate(() => { __db.groupe_messages.push({ id: 99, groupe_id: __db.groupes[0].id, de: 'u2', de_pseudo: 'Anto', texte: 'Moi !', created_at: new Date().toISOString() }); });
  await pg.waitForTimeout(4600); await pg.screenshot({ path: 'msg-groupe.png' }); console.log('message reçu en direct:', await pg.$$eval('#msgBox .msg', e => e.length), '(attendu 2)');
  await pg.click('a.ibtn'); await pg.waitForTimeout(900); console.log('infos:', await txt(300));
  await pg.check('.gsel[value=u4]'); await pg.click('[data-a=gadd]'); await pg.waitForTimeout(1200); console.log('membres après ajout:', await pg.evaluate(() => __db.groupe_membres.length), '(attendu 4)');

  // --- citations et réactions (v2.60) ---
  await go('#/messages/g/' + await pg.evaluate(() => __db.groupes[0].id)); await pg.waitForTimeout(600);
  await pg.click('#msgBox .msg:last-child'); await pg.waitForTimeout(300); console.log('feuille ouverte:', await pg.$$eval('#msheet button', e => e.length), 'boutons');
  await pg.click('#msheet [data-a=mreact][data-v$="🔥"]'); await pg.waitForTimeout(800); console.log('réaction en base:', await pg.evaluate(() => JSON.stringify(__db.reactions)), '| puce:', await pg.$$eval('.rxc', e => e.map(x => x.textContent)));
  await pg.click('.rxc'); await pg.waitForTimeout(800); console.log('réaction retirée:', await pg.evaluate(() => __db.reactions.length), '(attendu 0)');
  await pg.click('#msgBox .msg:first-child'); await pg.click('#msheet [data-a=mreply]'); await pg.waitForTimeout(300); console.log('barre réponse:', await pg.innerText('#replyBar'));
  await pg.fill('#gTxt', 'Moi aussi'); await pg.press('#gTxt', 'Enter'); await pg.waitForTimeout(1200);
  console.log('citation envoyée:', await pg.evaluate(() => __db.groupe_messages.at(-1).reponse), '| citation affichée:', await pg.$$eval('.quote', e => e.length), '| barre retirée:', await pg.$$eval('#replyBar', e => e.length) === 0);
  await go('#/messages/u2'); await pg.click('#msgBox .msg >> nth=0'); await pg.click('#msheet [data-a=mreply]'); await pg.fill('#msgTxt', 'Ok pour moi'); await pg.press('#msgTxt', 'Enter'); await pg.waitForTimeout(1000);
  console.log('citation 1 a 1:', await pg.evaluate(() => __db.messages.at(-1).reponse));
  await pg.click('#msgBox .msg >> nth=-1'); await pg.click('#msheet [data-a=mdel]'); await pg.waitForTimeout(600); console.log('message supprimé via feuille, restants:', await pg.evaluate(() => __db.messages.length));
  await go('#/messages'); console.log('liste finale:', await txt(260));
  await go('#/messages/g/' + await pg.evaluate(() => __db.groupes[0].id) + '/infos'); await pg.click('[data-a=gleave]'); await pg.waitForTimeout(1200); console.log('après quitter:', await pg.evaluate(() => location.hash), '| groupes restants:', await pg.evaluate(() => __db.groupes.length));
  await go('#/joueur/u:u2'); console.log('bouton fiche:', await pg.$$eval('a[href="#/messages/u2"]', e => e.length));
  await pg.screenshot({ path: 'msg2.png' }); console.log('badge Plus:', await pg.$$eval('.tbadge', e => e.map(x => x.textContent))); console.log('erreurs JS:', errs); await b.close(); srv.close();
});
