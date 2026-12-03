// NODE_PATH=<node_modules global> node outils-tests/aide-test.js <server/public>
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const root=process.argv[2];
const srv=http.createServer((q,r)=>{let p=path.join(root,q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.end(d)})}).listen(0,async()=>{
 const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:400,height:900},serviceWorkers:'block'}),pg=await ctx.newPage(),errs=[];pg.on('pageerror',e=>errs.push(e.message));
 await ctx.route('**/config.js',r=>r.fulfill({body:'window.SM_CLOUD={};',contentType:'text/javascript'}));
 await pg.goto(`http://localhost:${srv.address().port}/`);await pg.waitForTimeout(1200);await pg.evaluate(()=>{location.hash='#/aide'});await pg.waitForTimeout(700);
 const vis=()=>pg.$$eval('#alist a',e=>e.filter(a=>!a.hidden).length);console.log('sujets:',await vis());
 await pg.fill('#qa','gloire');console.log('"gloire" ->',await vis());await pg.fill('#qa','GLOIRE série');console.log('"GLOIRE série" ->',await vis());
 await pg.fill('#qa','zzzz');console.log('"zzzz" ->',await vis(),'message:',await pg.$eval('#anone',e=>!e.hidden));
 await pg.fill('#qa','');console.log('vidé ->',await vis(),'message caché:',await pg.$eval('#anone',e=>e.hidden));await pg.screenshot({path:'aide.png'});
 console.log('erreurs JS:',errs);await b.close();srv.close();});
