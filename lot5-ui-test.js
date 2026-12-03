const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const root=process.argv[2];
const srv=http.createServer((q,r)=>{let p=path.join(root,q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.end(d)})}).listen(0,async()=>{
 const port=srv.address().port;const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:400,height:900},deviceScaleFactor:1});const pg=await ctx.newPage();
 const errs=[];pg.on('pageerror',e=>errs.push('PAGE '+e.message));
 await pg.addInitScript(()=>{localStorage.setItem('sm_admin_v1',JSON.stringify({auth:1,on:1,h:'46746b56f44c'}));});
 await pg.goto(`http://localhost:${port}/`);await pg.waitForTimeout(1200);
 await pg.evaluate(()=>{
  window.__calls=[];window.__lot5=true;
  window.__db={signalements:[{id:1,cible:'u2',cible_pseudo:'Anto',reporter:'u3',reporter_pseudo:'Did',motif:'Triche / score truqué',detail:'99999 en belote',created_at:new Date().toISOString(),traite:false,statut:'ouvert'},
   {id:2,cible:'u2',cible_pseudo:'Anto',reporter:'u4',reporter_pseudo:'Lea',motif:'Spam',created_at:new Date().toISOString(),traite:false,statut:'ouvert'},
   {id:3,cible:'u5',cible_pseudo:'Zed',reporter:'u1',reporter_pseudo:'Moi',motif:'Autre',created_at:new Date().toISOString(),traite:true,statut:'traite',note_admin:'Vérifié, rien à signaler'}],
   retours:[{id:1,auteur:'u3',pseudo:'Did',type:'bug',texte:'Le bouton Terminer ne répond pas',created_at:new Date().toISOString(),traite:false},{id:2,auteur:'u1',pseudo:'Moi',type:'idee',texte:'Ajouter le Uno Flip',created_at:new Date().toISOString(),traite:true,reponse:'Bonne idée, c\'est noté !'}],
   parties:[{owner:'u2',id:'p1',updated_at:new Date().toISOString(),data:{gid:'belote',joueurs:['A','B'],manches:[[250000,10],[20,30]],limite:200,fini:true}},
            {owner:'u3',id:'p2',updated_at:new Date().toISOString(),data:{gid:'rami',joueurs:['A','B'],manches:Array(12).fill([0,0]),fini:true}},
            {owner:'u3',id:'p3',updated_at:new Date().toISOString(),data:{gid:'uno',joueurs:['A','B'],manches:[[10,20],[5,5]],fini:true}}]};
  Cloud.active=()=>true;Cloud.enabled=()=>true;Cloud.session=()=>({uid:'u1',exp:Date.now()+1e7});Cloud.pseudo=()=>'Moi';
  Cloud.board=[{user_id:'u2',pseudo:'Anto',gloire:10},{user_id:'u3',pseudo:'Did',gloire:20},{user_id:'u5',pseudo:'Zed',gloire:5}];Cloud.bans=[{user_id:'u9'}];
  const qp=(p,k)=>{const m=p.match(new RegExp('[?&]'+k+'=eq\\.([^&]+)'));return m?decodeURIComponent(m[1]):null};
  Cloud.rest=async(m,p,body)=>{const t=p.split('?')[0];__calls.push(m+' '+p);if(t==='rpc/set_recovery_email')return{ok:true};
   const T=__db[t];if(!T)throw new Error('42P01 '+t+' does not exist');
   if(m==='GET'){let r=T.slice();for(const k of ['reporter','auteur','cible']){const v=qp(p,k);if(v)r=r.filter(x=>x[k]===v)}return JSON.parse(JSON.stringify(r))}
   if(m==='POST'){if(!__lot5&&(body.type||body.detail))throw new Error('{"code":"PGRST204","message":"Could not find the \'detail\' column of \'signalements\' in the schema cache"}');const id=T.length+10;T.push({id,reporter:'u1',auteur:'u1',created_at:new Date().toISOString(),traite:false,statut:'ouvert',...body});return null}
   if(m==='PATCH'){const id=qp(p,'id'),c=qp(p,'cible');T.forEach(x=>{if((id&&String(x.id)===id)||(c&&x.cible===c&&x.statut==='ouvert'))Object.assign(x,body)});return null}
   if(m==='DELETE'){const id=qp(p,'id');__db[t]=T.filter(x=>String(x.id)!==id);return null}};
  window.confirm=()=>true;window.prompt=()=>'Merci, vérifié';
 });
 const go=async h=>{await pg.evaluate(h=>{location.hash=h},h);await pg.waitForTimeout(700)};
 const txt=async(n=200)=>(await pg.innerText('main, #app, body')).replace(/\s+/g,' ').slice(0,n);
 // --- lisibilité
 const css=await pg.evaluate(()=>{const d=document.createElement('div');d.innerHTML='<div class="card"><div class="h2h"><div class="h2ht"><b>Shadow_Monarch_Le_Très_Long</b><small>1 🏆 · 0 💔</small></div></div></div>';document.body.appendChild(d);const b=d.querySelector('b'),m=document.querySelector('.modes'),t=document.querySelector('.tabs');const a=c=>{const x=getComputedStyle(c).backgroundColor.match(/[\d.]+/g);return x[3]===undefined?1:+x[3]};const r={nameSize:getComputedStyle(b).fontSize,nameWrap:getComputedStyle(b).overflowWrap,modesAlpha:a(m),tabsBg:getComputedStyle(t).backgroundColor};d.remove();return r});
 console.log('lisibilité',JSON.stringify(css));
 // --- joueur : signaler (avec lot 5)
 await go('#/joueur/u:u3');console.log('fiche a form:',await pg.$$eval('#sigDetail',e=>e.length));
 await pg.selectOption('#sigMotif','Insultes ou harcèlement');await pg.fill('#sigDetail','Message insultant en partie');await pg.click('[data-a=sigsend]');await pg.waitForTimeout(500);
 console.log('signalement créé:',await pg.evaluate(()=>JSON.stringify(__db.signalements.at(-1))).then(s=>s.slice(0,230)));
 // --- joueur : signaler SANS lot 5 (colonne manquante) => repli
 await pg.evaluate(()=>{__lot5=false});await go('#/joueur/u:u5');await pg.fill('#sigDetail','Faux compte probable');await pg.click('[data-a=sigsend]');await pg.waitForTimeout(500);
 console.log('repli sans lot5:',await pg.evaluate(()=>JSON.stringify(__db.signalements.at(-1).motif)));await pg.evaluate(()=>{__lot5=true});
 // --- mes signalements / retours
 await go('#/messig');await pg.waitForTimeout(500);console.log('messig:',await txt(420));
 await pg.fill('#rtText','Super appli, merci !');await pg.selectOption('#rtType','idee');await pg.click('[data-a=rtsend]');await pg.waitForTimeout(500);
 console.log('retour créé:',await pg.evaluate(()=>JSON.stringify(__db.retours.at(-1))).then(s=>s.slice(0,140)));await pg.screenshot({path:'messig.png'});
 // --- admin
 await go('#/admin');await pg.waitForTimeout(900);await pg.screenshot({path:"adminhome.png"});console.log("admin à faire:",(await pg.innerText("body")).includes("À FAIRE")||(await pg.innerText("body")).includes("À faire"));
 await go('#/admin/tableau');await pg.waitForTimeout(900);console.log('tableau:',await txt(330));await pg.screenshot({path:'tableau.png'});
 await go('#/admin/signalements');await pg.waitForTimeout(700);console.log('sig admin:',await txt(520));await pg.screenshot({path:'sigadmin.png'});
 await pg.fill('#sgq','anto');console.log('recherche anto ->',await pg.$$eval('#sglist .sg',e=>e.length),'lignes');await pg.fill('#sgq','');
 await pg.click('[data-a=sgall]');await pg.waitForTimeout(700);console.log('après "tout traiter":',await pg.evaluate(()=>__db.signalements.filter(x=>x.statut==='ouvert').map(x=>x.id)));
 await pg.click('[data-a=sgfilter][data-v=traite]');await pg.waitForTimeout(400);console.log('traités affichés:',await pg.$$eval('#sglist .sg',e=>e.length));
 await go('#/admin/retours');await pg.waitForTimeout(700);console.log('retours admin:',await txt(300));await pg.click('[data-a=rtreply]');await pg.waitForTimeout(600);console.log('réponse:',await pg.evaluate(()=>JSON.stringify(__db.retours.find(x=>x.id===1))).then(s=>s.slice(0,220)));
 await go('#/admin/suspects');await pg.waitForTimeout(1200);console.log('suspects:',await txt(600));await pg.screenshot({path:'suspects.png'});
 await pg.click('[data-a=suspign]');await pg.waitForTimeout(400);console.log('après ignorer:',await pg.$$eval('#app .sg, main .sg',e=>e.length));
 // --- aide + compte
 await go('#/aide');console.log('aide guide:',await pg.$$eval('details.how',e=>e.length),'blocs');
 await go('#/compte');console.log('compte how:',await pg.$$eval('details.how',e=>e.length),'lien messig:',await pg.$$eval('a[href="#/messig"]',e=>e.length));
 // --- e-mail : erreur Supabase -> repli SQL
 const em=await pg.evaluate(async()=>{Cloud._authUser=async()=>{throw new Error('Email address "shadow-monarch@scoremaster.app" is invalid')};const r=await Cloud.addEmail('alex@gmail.com');return JSON.stringify(r)+' / appel rpc:'+__calls.some(c=>c.includes('set_recovery_email'))});console.log('email repli:',em);
 const em2=await pg.evaluate(async()=>{Cloud.rest=async()=>{throw new Error('{"code":"PGRST202","message":"Could not find the function public.set_recovery_email"}')};try{await Cloud.addEmail('alex@gmail.com')}catch(e){return e.message.slice(0,140)}});console.log('email sans SQL:',em2);
 // --- hub
 await go('#/hub/appli');console.log('hub entrée:',(await pg.innerText('body')).includes('Mes signalements et retours'));
 console.log('errors',JSON.stringify(errs));await b.close();srv.close();});
