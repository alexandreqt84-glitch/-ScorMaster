// Test confidentialite + suppression de compte : NODE_PATH=$(npm root -g) node outils-tests/rgpd-test.js server/public
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const root=process.argv[2];
const srv=http.createServer((q,r)=>{let p=path.join(root,q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.end(d)})}).listen(0,async()=>{
 const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:400,height:900},serviceWorkers:'block'});const pg=await ctx.newPage(),errs=[];pg.on('pageerror',e=>errs.push(e.message));
 await ctx.route('**/config.js',r=>r.fulfill({body:'window.SM_CLOUD={};',contentType:'text/javascript'}));
 await pg.addInitScript(()=>{localStorage.setItem('sm_tuto','1');localStorage.setItem('sm_saison_vu','x')});
 await pg.goto(`http://localhost:${srv.address().port}/`);await pg.waitForTimeout(1200);
 const go=async h=>{await pg.evaluate(h=>{location.hash=h},h);await pg.waitForTimeout(900)},txt=async n=>(await pg.innerText('body')).replace(/\s+/g,' ').slice(0,n);
 // 1) sans compte : lien confidentialite, pas de bouton supprimer
 await go('#/compte');console.log('sans compte -> bouton supprimer:',await pg.$$eval('[data-a=deleteaccount]',e=>e.length),'| lien confidentialite:',await pg.$$eval('a[href="#/confidentialite"]',e=>e.length));
 await go('#/confidentialite');console.log('page FR:',(await txt(220)));
 // 2) avec compte
 await pg.evaluate(()=>{window.__c=[];window.__r='ok';Cloud.enabled=()=>true;Cloud.active=()=>true;Cloud.session=()=>({uid:'u1',exp:Date.now()+1e7});Cloud.pseudo=()=>'Moi';window.__lo=0;Cloud.logout=()=>{__lo++};
  Cloud.rest=async(m,p,body)=>{__c.push(m+' '+p);if(p==='rpc/delete_my_account'){if(__r==='absent')throw new Error('PGRST202 not found');return null}return []};FX.toast=t=>{window.__t=t};window.confirm=()=>true;window.__pr='Autre';window.prompt=()=>__pr});
 await go('#/compte');console.log('avec compte -> bouton supprimer:',await pg.$$eval('[data-a=deleteaccount]',e=>e.length));
 await pg.click('[data-a=deleteaccount]');await pg.waitForTimeout(500);console.log('mauvais pseudo ->',await pg.evaluate(()=>__t),'| appels:',await pg.evaluate(()=>JSON.stringify(__c.filter(x=>/delete/.test(x)))),'| logout:',await pg.evaluate(()=>__lo));
 await pg.evaluate(()=>{__pr='moi';__r='absent'});await pg.click('[data-a=deleteaccount]');await pg.waitForTimeout(500);console.log('fonction absente ->',await pg.evaluate(()=>__t),'| logout:',await pg.evaluate(()=>__lo));
 await pg.evaluate(()=>{__r='ok'});await pg.click('[data-a=deleteaccount]');await pg.waitForTimeout(700);console.log('suppression ok ->',await pg.evaluate(()=>__t),'| appels:',await pg.evaluate(()=>JSON.stringify(__c.filter(x=>/delete/.test(x)))),'| logout:',await pg.evaluate(()=>__lo));
 // 3) anglais
 await pg.evaluate(()=>{localStorage.setItem('sm_lang','en')});await pg.reload();await pg.waitForTimeout(1500);
 await go('#/confidentialite');const t=await txt(400);console.log('page EN:',t);
 const fr=await pg.evaluate(()=>{const o=[];const w=document.createTreeWalker(document.querySelector('#root')||document.body,NodeFilter.SHOW_TEXT);for(let n=w.nextNode();n;n=w.nextNode()){const s=n.nodeValue.trim();if(s.length>12&&/ (le|la|les|ton|tes|sur|que|pour|dans) /.test(' '+s+' '))o.push(s.slice(0,60))}return o});console.log('francais restant (page EN):',fr);
 console.log('erreurs JS:',errs);await b.close();srv.close();});
