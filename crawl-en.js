// NODE_PATH=<node_modules global> node outils-tests/crawl-en.js <server/public> : parcourt les ecrans en EN et liste les textes encore en francais
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const root=process.argv[2];
const routes=['#/','#/nouvelle','#/jeux','#/jeux/Plis','#/jeux/Cartes','#/joueurs','#/historique','#/classement','#/succes','#/plus','#/parametres','#/parametres/prefs','#/parametres/donnees','#/parametres/apropos','#/parametres/sauvegarde','#/outils','#/aide','#/aventure','#/gages','#/defis','#/duels','#/records','#/recap','#/stats','#/graphiques','#/forces','#/envies','#/saisons','#/soirees','#/regles','#/profil','#/profil/modifier','#/profil/stats','#/compte','#/messages','#/hub/amis','#/hub/resultats','#/hub/appli','#/parjeu','#/jouer','#/tv','#/jeu/belote','#/jeu/uno','#/joueur/n/Anto','#/hub/resultats','#/succes','#/historique','#/classement','#/aventure','#/profil','#/profil/stats','#/partie','#/fin','#/jeu/tarot','#/jeu/cribbage','#/jeu/2048','#/jeu/loup-garou'];
const FR=/\b(le|la|les|des|une|du|et|ou|pour|avec|dans|sur|pas|est|sont|tes|ton|ta|joueurs?|partie|parties|gagn\w+|tour|manche|règles?|aucun\w*|ajouter|supprimer|modifier|enregistrer|annuler|retour|fermer|mes|mon|ma|ce|cette|ici|encore|déjà|jouer?)\b/i;
const srv=http.createServer((q,r)=>{let p=path.join(root,q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.end(d)})}).listen(0,async()=>{
 const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:400,height:900},serviceWorkers:'block'}),pg=await ctx.newPage(),errs=[];
 pg.on('pageerror',e=>errs.push(e.message));
 await ctx.route('**/config.js',r=>r.fulfill({body:'window.SM_CLOUD={};',contentType:'text/javascript'}));
 await pg.addInitScript(()=>{localStorage.setItem('sm_tuto','1');localStorage.setItem('sm_saison_vu','x');localStorage.setItem('sm_lang','en')});
 await pg.goto(`http://localhost:${srv.address().port}/`);await pg.waitForTimeout(1200);
 if(process.argv[3]==='seed'){await pg.evaluate(()=>{const P=[];const J=[['Belote','🃏','cartes'],['Uno','🃏','cartes'],['Tarot','🃏','cartes'],['Yams','🎲','autres'],['Skyjo','🃏','cartes']];for(let i=0;i<24;i++){const j=J[i%5];P.push({fini:true,date:new Date(2026,11-(i%4),3-(i%3)+i%20,20).toISOString(),joueurs:i%3?['Moi','Anto','Léa']:['Moi','Anto'],mode:j[2],jeu:j[0],emoji:j[1],gid:'x'+i,manches:[[i%3?5:20,i%3?20:5,10],[12,3,8]].map(m=>i%3?m:m.slice(0,2)),low:false})}Core.hist=P;S.hist=P;Core.me=()=>({nom:'Moi'});draw()});await pg.waitForTimeout(600)}
 const seen=new Map();
 for(const h of routes){await pg.evaluate(h=>{location.hash=h},h);await pg.waitForTimeout(450);
  const t=await pg.evaluate(()=>{const o=[];const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){const s=n.textContent.trim();if(s.length>2&&!/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName))o.push(s)}
   document.querySelectorAll('[placeholder],[title],[aria-label]').forEach(e=>{['placeholder','title','aria-label'].forEach(a=>{const v=e.getAttribute(a);if(v&&v.length>2)o.push(v)})});return o});
  for(const s of t){if(FR.test(s)||/[àâçéèêëîïôùûœ]/i.test(s)){if(!seen.has(s))seen.set(s,h)}}}
 console.log('textes suspects (francais) :',seen.size);for(const [s,h] of seen)console.log(' ',h,'|',s.replace(/\n/g,' '));
 console.log('erreurs JS:',errs.slice(0,5));await b.close();srv.close();});
