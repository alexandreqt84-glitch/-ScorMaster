// NODE_PATH=<node_modules global> node outils-tests/lang7-test.js <server/public> : noms de jeux traduits en EN (liste #/jeux)
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const root=process.argv[2];
const srv=http.createServer((q,r)=>{let p=path.join(root,q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.end(d)})}).listen(0,async()=>{
 const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:400,height:900},serviceWorkers:'block'}),pg=await ctx.newPage(),errs=[];
 pg.on('pageerror',e=>errs.push(e.message));
 await ctx.route('**/config.js',r=>r.fulfill({body:'window.SM_CLOUD={};',contentType:'text/javascript'}));
 await pg.addInitScript(()=>{localStorage.setItem('sm_tuto','1');localStorage.setItem('sm_saison_vu','x');localStorage.setItem('sm_lang','en')});
 await pg.goto(`http://localhost:${srv.address().port}/`);await pg.waitForTimeout(1500);
 for(const h of ['jeux','nouvelle','cesoir']){await pg.evaluate(h=>{location.hash='#/'+h},h);await pg.waitForTimeout(800);
  const t=(await pg.innerText('body')).replace(/\s+/g,' ');console.log(h,':',t.slice(0,300));}
 await pg.evaluate(()=>{location.hash='#/jeux/Plis'});await pg.waitForTimeout(600);
 const names=await pg.evaluate(()=>[...document.querySelectorAll('#root a,#root b')].map(e=>e.textContent.trim()).filter(Boolean).slice(0,25));
 console.log('liste:',names.join(' | '));console.log('erreurs JS:',errs);await b.close();srv.close();});
