// NODE_PATH=<node_modules global> node outils-tests/saison-test.js <server/public>
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const root=process.argv[2];
const srv=http.createServer((q,r)=>{let p=path.join(root,q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.end(d)})}).listen(0,async()=>{
 const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:400,height:900},serviceWorkers:'block'}),pg=await ctx.newPage(),errs=[];pg.on('pageerror',e=>errs.push(e.message));
 await ctx.route('**/config.js',r=>r.fulfill({body:'window.SM_CLOUD={};',contentType:'text/javascript'}));
 await pg.goto(`http://localhost:${srv.address().port}/`);await pg.waitForTimeout(1500);await pg.evaluate(()=>{localStorage.setItem('sm_tuto','1');document.getElementById('tuto')&&document.getElementById('tuto').remove()});
 const run=(n,now)=>pg.evaluate(([n,now])=>{const P=[];for(let i=0;i<n;i++)P.push({fini:true,date:new Date(2026,10,10+i,20).toISOString(),joueurs:['Moi','Anto'],mode:'cartes',jeu:'Uno',gid:'uno',manches:[[i%3?5:20,i%3?20:5]],low:false});
  Core.hist=P;Core.me=()=>({nom:'Moi'});localStorage.removeItem('sm_saison_vu');const r=SMSaison.recap(new Date(2026,11,3));SMSaison.check();return JSON.stringify(r)},[n]);
 console.log('recap 6 parties:',await run(6));console.log('fenêtre affichée:',await pg.$$eval('#tuto',e=>e.length),'—',(await pg.innerText('#tuto')).replace(/\s+/g,' ').slice(0,160));await pg.screenshot({path:'saison.png'});
 await pg.click('#tuto button.main');console.log('fermée:',await pg.$$eval('#tuto',e=>e.length));
 await pg.evaluate(()=>SMSaison.check());console.log('pas deux fois:',await pg.$$eval('#tuto',e=>e.length),'mémo:',await pg.evaluate(()=>localStorage.getItem('sm_saison_vu')));
 console.log('recap 3 parties (trop peu):',await run(3));console.log('erreurs JS:',errs);await b.close();srv.close();});
