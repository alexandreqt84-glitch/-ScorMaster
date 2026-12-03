// NODE_PATH=<node_modules global> node outils-tests/lang6-test.js <server/public>  : Aide (tous les sujets) + Sauvegardes en EN ; signale le francais restant
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const root=process.argv[2];
const srv=http.createServer((q,r)=>{let p=path.join(root,q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.end(d)})}).listen(0,async()=>{
 const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:400,height:900},serviceWorkers:'block'}),pg=await ctx.newPage(),errs=[];
 pg.on('pageerror',e=>errs.push(e.message));
 await ctx.route('**/config.js',r=>r.fulfill({body:'window.SM_CLOUD={};',contentType:'text/javascript'}));
 await pg.addInitScript(()=>{localStorage.setItem('sm_tuto','1');localStorage.setItem('sm_saison_vu','x');localStorage.setItem('sm_lang','en')});
 await pg.goto(`http://localhost:${srv.address().port}/`);await pg.waitForTimeout(1500);
 const FR=/[àâçéèêëîïôùûœ]|\b(le|la|les|des|une|ton|tes|pour|dans|avec|chaque|jeu|jeux|partie|parties)\b/i;
 let bad=0;
 for(const h of ['aide','aide/gloire','aide/niveaux','aide/grades','aide/limites','aide/succes','aide/aventure','aide/joueurs','aide/regles','aide/soiree','aide/astuces','aide/nouveautes','sauvegardes','messig','compte']){
  await pg.evaluate(h=>{location.hash='#/'+h},h);await pg.waitForTimeout(900);
  const lines=await pg.evaluate(()=>{const o=[],w=document.createTreeWalker(document.querySelector('#root')||document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){const t=n.nodeValue.trim();if(t)o.push(t)}return o});
  const fr=lines.filter(t=>FR.test(t));
  console.log(h.padEnd(16),lines.length,'textes ; francais restant:',fr.length);fr.slice(0,40).forEach(t=>console.log('    ',t.slice(0,110)));bad+=fr.length;
 }
 console.log('TOTAL francais restant:',bad,'| erreurs JS:',errs);await b.close();srv.close();});
