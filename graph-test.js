// NODE_PATH=<node_modules global> node outils-tests/graph-test.js <server/public>
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const root=process.argv[2];
const srv=http.createServer((q,r)=>{let p=path.join(root,q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.end(d)})}).listen(0,async()=>{
 const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:400,height:900},serviceWorkers:'block'}),pg=await ctx.newPage(),errs=[];pg.on('pageerror',e=>errs.push(e.message));
 await ctx.route('**/config.js',r=>r.fulfill({body:'window.SM_CLOUD={};',contentType:'text/javascript'}));
 await pg.goto(`http://localhost:${srv.address().port}/`);await pg.waitForTimeout(1500);
 await pg.evaluate(()=>{localStorage.setItem('sm_tuto','1');document.getElementById('tuto')&&document.getElementById('tuto').remove();location.hash='#/graphiques'});await pg.waitForTimeout(600);
 console.log('sans profil:',(await pg.innerText('body')).replace(/\s+/g,' ').slice(0,140));
 await pg.evaluate(()=>{const P=[];for(let i=0;i<14;i++)P.push({fini:true,date:new Date(2026,11-(i%4),3+i,20).toISOString(),joueurs:['Moi','Anto'],mode:'cartes',jeu:i%2?'Uno':'Belote',emoji:'🃏',gid:'x',manches:[[i%3?5:20,i%3?20:5]],low:false});
  Core.hist=P;S.hist=P;Core.me=()=>({nom:'Moi'});draw()});await pg.waitForTimeout(800);
 console.log('page:',(await pg.innerText('body')).replace(/\s+/g,' ').slice(0,420));console.log('barres:',await pg.$$eval('svg rect',e=>e.length),'svg width ok:',await pg.evaluate(()=>document.documentElement.scrollWidth<=400));
 await pg.screenshot({path:'graph.png',fullPage:true});await pg.evaluate(()=>{location.hash='#/hub/resultats'});await pg.waitForTimeout(500);console.log('hub:',(await pg.innerText('body')).includes('Mes graphiques'));
 console.log('erreurs JS:',errs);await b.close();srv.close();});
