// NODE_PATH=<node_modules global> node outils-tests/lang5-test.js <server/public>
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const root=process.argv[2];
const srv=http.createServer((q,r)=>{let p=path.join(root,q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.end(d)})}).listen(0,async()=>{
 const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:400,height:900},serviceWorkers:'block'}),pg=await ctx.newPage(),errs=[],dlg=[];
 pg.on('pageerror',e=>errs.push(e.message));pg.on('dialog',d=>{dlg.push(d.message());d.dismiss()});
 await ctx.route('**/config.js',r=>r.fulfill({body:'window.SM_CLOUD={};',contentType:'text/javascript'}));
 await pg.addInitScript(()=>{localStorage.setItem('sm_tuto','1');localStorage.setItem('sm_saison_vu','x')});
 await pg.goto(`http://localhost:${srv.address().port}/`);await pg.waitForTimeout(1500);
 const body=()=>pg.innerText('body').then(t=>t.replace(/\s+/g,' '));
 await pg.click('#langbtn');await pg.waitForTimeout(400);
 for(const h of ['messages','cesoir','hub/outils','compte']){await pg.evaluate(h=>{location.hash='#/'+h},h);await pg.waitForTimeout(600);console.log('EN',h,':',(await body()).slice(0,260));}
 const r=await pg.evaluate(()=>{window.alert('Écris un message.');return window.SMLang.tr('Tournoi')});
 console.log('alert EN ->',dlg,'| tr(Tournoi)=',r);
 await pg.click('#langbtn');await pg.waitForTimeout(300);await pg.evaluate(()=>window.alert('Écris un message.'));console.log('alert FR ->',dlg[1]);
 console.log('erreurs JS:',errs);await b.close();srv.close();});
