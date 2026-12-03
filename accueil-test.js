// NODE_PATH=<node_modules global> node outils-tests/accueil-test.js <server/public>
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const root=process.argv[2];
const srv=http.createServer((q,r)=>{let p=path.join(root,q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.end(d)})}).listen(0,async()=>{
 const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:400,height:900},serviceWorkers:'block'}),pg=await ctx.newPage(),errs=[];pg.on('pageerror',e=>errs.push(e.message));
 await ctx.route('**/config.js',r=>r.fulfill({body:'window.SM_CLOUD={};',contentType:'text/javascript'}));
 await pg.addInitScript(()=>{localStorage.setItem('sm_tuto','1');localStorage.setItem('sm_saison_vu','x')});
 await pg.goto(`http://localhost:${srv.address().port}/`);await pg.waitForTimeout(1500);
 const names=()=>pg.$$eval('#root > section',e=>e.map(x=>x.className.replace('card ','')));
 console.log('nouveau joueur:',await names(),'pas de carte vide:',!(await pg.innerText('#root')).includes('Aucune partie'));
 await pg.evaluate(()=>{const P=[];for(let i=0;i<5;i++)P.push({id:'p'+i,fini:true,date:new Date().toISOString(),joueurs:['Moi','Anto'],mode:'cartes',jeu:'Uno',emoji:'🃏',gid:'x',manches:[[20,5]],low:false});
  Core.hist=P;S.hist=P;Core.me=()=>({nom:'Moi'});draw()});await pg.waitForTimeout(800);
 console.log('avec profil:',await names());const t=await pg.innerText('#root');
 console.log('quêtes masquées:',!t.includes('Quêtes du jour'),'| dernières parties:',t.includes('DERNIÈRES PARTIES')||t.includes('Dernières parties'),'| lien aventure:',await pg.$$eval('a[href="#/aventure"]',e=>e.length));
 console.log('raccourcis:',await pg.$$eval('.shortg a',e=>e.map(x=>x.innerText.trim())),'| débordement:',await pg.evaluate(()=>document.documentElement.scrollWidth>400));
 await pg.click('[data-a=play]').catch(()=>{});await pg.waitForTimeout(500);console.log('jeu du jour -> hash:',await pg.evaluate(()=>location.hash));
 await pg.screenshot({path:'accueil2.png'});console.log('erreurs JS:',errs);await b.close();srv.close();});
