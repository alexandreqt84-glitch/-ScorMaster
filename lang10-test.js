// NODE_PATH=<node_modules global> node outils-tests/lang10-test.js <server/public> : regles des jeux « Autres » restantes en francais (par jeu)
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const root=process.argv[2];
const srv=http.createServer((q,r)=>{let p=path.join(root,q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.end(d)})}).listen(0,async()=>{
 const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:400,height:900},serviceWorkers:'block'}),pg=await ctx.newPage(),errs=[];
 pg.on('pageerror',e=>errs.push(e.message));
 await ctx.route('**/config.js',r=>r.fulfill({body:'window.SM_CLOUD={};',contentType:'text/javascript'}));
 await pg.addInitScript(()=>{localStorage.setItem('sm_tuto','1');localStorage.setItem('sm_saison_vu','x');localStorage.setItem('sm_lang','en')});
 await pg.goto(`http://localhost:${srv.address().port}/`);await pg.waitForTimeout(1500);
 const r=await pg.evaluate(()=>{let n=0,bad=0,by={};[...(window.CAT_CARTES||[]),...(window.CAT_AUTRES||[])].forEach(g=>[...(g.rules||[]),...(g.scoring||[]),...(g.winner||[])].forEach(t=>{n++;if(window.SMLang.tr(t)==null&&/[a-zà-ÿ]{3} [a-zà-ÿ]{3}/i.test(t)){bad++;by[g.id]=(by[g.id]||0)+1}}));return{n,bad,jeux:Object.keys(by).length}});
 console.log('textes de regles:',r.n,'| encore en francais:',r.bad,'dans',r.jeux,'jeux');console.log('erreurs JS:',errs);await b.close();srv.close();});
