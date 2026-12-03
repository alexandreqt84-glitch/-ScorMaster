// NODE_PATH=<node_modules global> node outils-tests/tuto-test.js <server/public>
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const root=process.argv[2];
const srv=http.createServer((q,r)=>{let p=path.join(root,q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.end(d)})}).listen(0,async()=>{
 const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:400,height:900},serviceWorkers:'block'}),pg=await ctx.newPage(),errs=[];pg.on('pageerror',e=>errs.push(e.message));
 await ctx.route('**/config.js',r=>r.fulfill({body:'window.SM_CLOUD={};',contentType:'text/javascript'}));
 const u=`http://localhost:${srv.address().port}/`;await pg.goto(u);await pg.waitForTimeout(1600);
 console.log('1er lancement:',await pg.$$eval('#tuto',e=>e.length));await pg.screenshot({path:'tuto.png'});
 for(let i=0;i<3;i++){await pg.click('#tuto [data-t=next]');}console.log('dernière étape:',(await pg.innerText('#tuto h2')));
 await pg.click('#tuto [data-t=end]');console.log('fermé:',await pg.$$eval('#tuto',e=>e.length),'mémorisé:',await pg.evaluate(()=>localStorage.getItem('sm_tuto')));
 await pg.reload();await pg.waitForTimeout(1600);console.log('2e lancement:',await pg.$$eval('#tuto',e=>e.length));
 await pg.evaluate(()=>{location.hash='#/aide'});await pg.waitForTimeout(600);await pg.click('[data-a=tuto]');console.log('revoir:',await pg.$$eval('#tuto',e=>e.length));await pg.click('#tuto [data-t=skip]');
 await pg.evaluate(()=>{localStorage.removeItem('sm_tuto')});await pg.goto(u+'#/live/abcd2345');await pg.waitForTimeout(1600);console.log('lien spectateur sans tuto:',await pg.$$eval('#tuto',e=>e.length));
 console.log('erreurs JS:',errs);await b.close();srv.close();});
