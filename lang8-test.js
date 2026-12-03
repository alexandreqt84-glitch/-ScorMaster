// NODE_PATH=<node_modules global> node outils-tests/lang8-test.js <server/public> <strs.json> : règles des jeux de cartes traduites en EN (lang-en8.js)
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const root=process.argv[2];
const FR=new Set(JSON.parse(fs.readFileSync(process.argv[3],'utf8')));
const srv=http.createServer((q,r)=>{let p=path.join(root,q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.end(d)})}).listen(0,async()=>{
 const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:400,height:900},serviceWorkers:'block'}),pg=await ctx.newPage(),errs=[];
 pg.on('pageerror',e=>errs.push(e.message));
 await ctx.route('**/config.js',r=>r.fulfill({body:'window.SM_CLOUD={};',contentType:'text/javascript'}));
 await pg.addInitScript(()=>{localStorage.setItem('sm_tuto','1');localStorage.setItem('sm_saison_vu','x');localStorage.setItem('sm_lang',window.__L||'en')});
 await pg.goto(`http://localhost:${srv.address().port}/`);await pg.waitForTimeout(1500);
 const cats=await pg.evaluate(()=>{const s=new Set();(window.CAT_CARTES||[]).forEach(g=>s.add(g.cat));return[...s]});
 let total=0,left=[],seen=new Set();
 for(const c of cats){await pg.evaluate(c=>{location.hash='#/jeux/'+encodeURIComponent(c)},c);await pg.waitForTimeout(500);
  const ps=await pg.evaluate(()=>[...document.querySelectorAll('details p')].map(p=>p.textContent.trim()));
  for(const t of ps){total++;if(FR.has(t)){left.push(t.slice(0,70))}}}
 console.log('categories:',cats.length,'| paragraphes lus:',total,'| encore en français (parmi les textes de ce lot):',left.length);left.slice(0,10).forEach(x=>console.log('  -',x));
 const sample=await pg.evaluate(()=>[...document.querySelectorAll('details p')].slice(0,2).map(p=>p.textContent.trim().slice(0,110)));console.log('exemple:',sample.join(' // '));
 console.log('erreurs JS:',errs);await b.close();srv.close();});
