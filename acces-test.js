// NODE_PATH=<node_modules global> node outils-tests/acces-test.js <server/public>
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const root=process.argv[2];
const srv=http.createServer((q,r)=>{let p=path.join(root,q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.end(d)})}).listen(0,async()=>{
 const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:400,height:900},serviceWorkers:'block'}),pg=await ctx.newPage(),errs=[];pg.on('pageerror',e=>errs.push(e.message));
 await ctx.route('**/config.js',r=>r.fulfill({body:'window.SM_CLOUD={};',contentType:'text/javascript'}));
 const u=`http://localhost:${srv.address().port}/`;await pg.goto(u);await pg.waitForTimeout(1200);await pg.evaluate(()=>{location.hash='#/acces'});await pg.waitForTimeout(800);
 console.log('page:',(await pg.innerText('body')).toLowerCase().includes('taille du texte'));
 await pg.click('[data-v="t|2"]');await pg.click('[data-v="c|1"]');await pg.click('[data-v="a|1"]');await pg.waitForTimeout(300);
 const f=()=>pg.evaluate(()=>({z:document.getElementById('root').style.zoom,c:document.documentElement.className.includes('a-hc'),a:document.documentElement.className.includes('a-rm'),w:document.documentElement.scrollWidth}));
 console.log('réglé:',JSON.stringify(await f()));await pg.screenshot({path:'acces.png'});
 await pg.reload();await pg.waitForTimeout(1200);await pg.evaluate(()=>{location.hash='#/plus'});await pg.waitForTimeout(500);await pg.evaluate(()=>{location.hash='#/acces'});await pg.waitForTimeout(600);console.log('après rechargement:',JSON.stringify(await f()));
 await pg.click('[data-a=accreset]');await pg.waitForTimeout(300);console.log('reset:',JSON.stringify(await f()));
 await pg.evaluate(()=>{location.hash='#/hub/appli'});await pg.waitForTimeout(800);console.log('hub:',(await pg.innerText('body')).includes('Accessibilité'));
 console.log('erreurs JS:',errs);await b.close();srv.close();});
