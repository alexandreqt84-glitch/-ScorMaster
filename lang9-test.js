// NODE_PATH=<node_modules global> node outils-tests/lang9-test.js <server/public> : variantes des jeux traduites (lang-en9.js)
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const root=process.argv[2];
const srv=http.createServer((q,r)=>{let p=path.join(root,q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.end(d)})}).listen(0,async()=>{
 const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:400,height:900},serviceWorkers:'block'}),pg=await ctx.newPage(),errs=[];
 pg.on('pageerror',e=>errs.push(e.message));
 await ctx.route('**/config.js',r=>r.fulfill({body:'window.SM_CLOUD={};',contentType:'text/javascript'}));
 await pg.addInitScript(()=>{localStorage.setItem('sm_tuto','1');localStorage.setItem('sm_saison_vu','x');localStorage.setItem('sm_lang','en')});
 await pg.goto(`http://localhost:${srv.address().port}/`);await pg.waitForTimeout(1500);
 const r=await pg.evaluate(()=>{let n=0,miss=[];[...(window.CAT_CARTES||[]),...(window.CAT_AUTRES||[])].forEach(g=>(g.variants||[]).forEach(v=>{[v[0],v[1]].forEach(t=>{n++;if(window.SMLang.tr(t)==null)miss.push(g.id+': '+t.slice(0,60))})}));return{n,miss}});
 console.log('textes de variantes:',r.n,'| non traduits:',r.miss.length);r.miss.slice(0,40).forEach(x=>console.log('  -',x));
 await pg.evaluate(()=>{location.hash='#/jeux/Plis'});await pg.waitForTimeout(500);
 console.log('erreurs JS:',errs);await b.close();srv.close();});
