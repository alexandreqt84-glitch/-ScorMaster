// Test messagerie : NODE_PATH=<node_modules global> node outils-tests/msg-test.js <dossier server/public>
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const root=process.argv[2];
const srv=http.createServer((q,r)=>{let p=path.join(root,q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.end(d)})}).listen(0,async()=>{
 const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:400,height:900},serviceWorkers:'block'});const pg=await ctx.newPage(),errs=[];pg.on('pageerror',e=>errs.push(e.message));
 await ctx.route('**/config.js',r=>r.fulfill({body:'window.SM_CLOUD={};',contentType:'text/javascript'}));
 await pg.goto(`http://localhost:${srv.address().port}/`);await pg.waitForTimeout(1200);
 await pg.evaluate(()=>{window.__m=[{id:1,de:'u2',a:'u1',de_pseudo:'Anto',a_pseudo:'Moi',type:'msg',texte:'Salut !',lu:false,created_at:new Date().toISOString()},{id:2,de:'u3',a:'u1',de_pseudo:'Did',type:'defi',jeu:'Uno',texte:'',lu:false,created_at:new Date().toISOString()}];window.__c=[];
  Cloud.active=()=>true;Cloud.session=()=>({uid:'u1',exp:Date.now()+1e7});Cloud.pseudo=()=>'Moi';Cloud.board=[{user_id:'u2',pseudo:'Anto'},{user_id:'u3',pseudo:'Did'}];
  Cloud.rest=async(m,p,body)=>{__c.push(m+' '+p);if(!p.startsWith('messages'))return null;if(m==='GET')return JSON.parse(JSON.stringify(__m));
   if(m==='POST'){__m.push({id:__m.length+5,de_pseudo:'Moi',lu:false,created_at:new Date().toISOString(),...body});return null}
   if(m==='PATCH'){__m.forEach(x=>{if(x.a==='u1'&&x.de==='u2')x.lu=true});return null}};FX.toast=t=>{window.__t=t};window.alert=t=>{window.__al=t};});
 const go=async h=>{await pg.evaluate(h=>{location.hash=h},h);await pg.waitForTimeout(800)},txt=async n=>(await pg.innerText('body')).replace(/\s+/g,' ').slice(0,n);
 await go('#/messages');await pg.waitForTimeout(600);console.log('liste:',await txt(260));
 await go('#/messages/u2');console.log('fil:',await txt(200));await pg.waitForTimeout(500);console.log('lu après ouverture:',await pg.evaluate(()=>__m.find(x=>x.id===1).lu));
 await pg.fill('#msgTxt','Partie ce soir ?');await pg.click('[data-a=msgsend]');await pg.waitForTimeout(700);console.log('envoyé:',await pg.evaluate(()=>JSON.stringify(__m.at(-1))).then(s=>s.slice(0,170)));
 await pg.fill('#msgJeu','Uno');await pg.click('[data-a=msgsend][data-v$="|defi"]');await pg.waitForTimeout(700);console.log('défi:',await pg.evaluate(()=>JSON.stringify(__m.at(-1))).then(s=>s.slice(0,170)));
 await pg.click('[data-a=msgsend][data-v$="|defi"]');console.log('défi sans jeu:',await pg.evaluate(()=>__al));
 await go('#/joueur/u:u2');console.log('bouton fiche:',await pg.$$eval('a[href="#/messages/u2"]',e=>e.length));
 await go('#/hub/amis');console.log('hub:',(await txt(500)).includes('Messages'));await pg.screenshot({path:'msg.png'});
 console.log('erreurs JS:',errs);await b.close();srv.close();});
