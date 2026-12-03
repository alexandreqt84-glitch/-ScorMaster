const fs=require('fs');global.window={CAT_CARTES:[],CAT_AUTRES:[],CAT_PLUS:[],LIM:{}};
for(const f of fs.readdirSync('.').filter(f=>/^lang-en\d?\.js$/.test(f)).sort()){try{(0,eval)(fs.readFileSync(f,'utf8'))}catch(e){}}
const D=window.SM_EN||{};const base=new Set();
const pre=Object.keys(window);
for(const f of process.argv.slice(2)){try{(0,eval)(fs.readFileSync(f,'utf8'))}catch(e){console.error(f,e.message)}}
const out=new Set();
function walk(x){ if(typeof x==='string'){ if(/[a-zà-ÿ]{3}/i.test(x)&&!Object.prototype.hasOwnProperty.call(D,x)) out.add(x);} else if(Array.isArray(x)) x.forEach(walk); else if(x&&typeof x==='object') Object.entries(x).forEach(([k,v])=>{ if(!['id','emoji'].includes(k)) walk(v)}); }
walk(window.CAT_AUTRES);walk(window.CAT_CARTES);walk(window.CAT_PLUS);
console.log(JSON.stringify([...out]));
