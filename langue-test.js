// NODE_PATH=<node_modules global> node outils-tests/langue-test.js <server/public>
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const root=process.argv[2];
const srv=http.createServer((q,r)=>{let p=path.join(root,q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.end(d)})}).listen(0,async()=>{
 const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:400,height:900},serviceWorkers:'block'}),pg=await ctx.newPage(),errs=[];pg.on('pageerror',e=>errs.push(e.message));
 await ctx.route('**/config.js',r=>r.fulfill({body:'window.SM_CLOUD={};',contentType:'text/javascript'}));
 await pg.addInitScript(()=>{localStorage.setItem('sm_tuto','1');localStorage.setItem('sm_saison_vu','x')});
 const u=`http://localhost:${srv.address().port}/`;await pg.goto(u);await pg.waitForTimeout(1500);
 const body=()=>pg.innerText('body').then(t=>t.replace(/\s+/g,' '));
 console.log('FR:',(await body()).slice(0,160));
 await pg.click('#langbtn');await pg.waitForTimeout(400);console.log('EN accueil:',(await body()).slice(0,330));
 for(const h of ['nouvelle','classement','plus','hub/appli','parametres','cesoir']){await pg.evaluate(h=>{location.hash='#/'+h},h);await pg.waitForTimeout(500);console.log('EN',h,':',(await body()).slice(0,260));}
 await pg.reload();await pg.waitForTimeout(1500);console.log('après rechargement lang:',await pg.evaluate(()=>[localStorage.getItem('sm_lang'),document.documentElement.lang]),(await body()).slice(0,60));
 await pg.click('#langbtn');await pg.waitForTimeout(400);console.log('retour FR:',(await body()).slice(0,200));
 console.log('erreurs JS:',errs);await b.close();srv.close();});
