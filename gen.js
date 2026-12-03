// usage: node gen.js <strings.json> <out.txt files comma> <outfile> <version> <title>
const fs=require("fs");const [,, sj, files, out, ver, title]=process.argv;
const a=JSON.parse(fs.readFileSync(sj));const m={};
for(const f of files.split(",")) for(const l of fs.readFileSync(f,"utf8").split("\n")){const i=l.indexOf("|"); if(i<0)continue; m[+l.slice(0,i)]=l.slice(i+1);}
const miss=[];a.forEach((s,i)=>{if(m[i]===undefined)miss.push(i)});console.log("missing",miss.length,miss.slice(0,10));
const pairs=[];a.forEach((s,i)=>{if(m[i]&&m[i]!==s)pairs.push(s,m[i])});let body="";pairs.forEach((x,i)=>body+="  "+JSON.stringify(x)+(i%2?",\n":","));
fs.writeFileSync(out,`// ScoreMaster v${ver} : anglais, phase 3h : ${title}\n// N'ecrase jamais une traduction existante.\n(function () {\n  "use strict";\n  const E = window.SM_EN || (window.SM_EN = {});\n  const P = a => { for (let i = 0; i < a.length; i += 2) if (!Object.prototype.hasOwnProperty.call(E, a[i])) E[a[i]] = a[i + 1]; };\n  P([\n${body}  ]);\n})();\n`);console.log(pairs.length/2,"pairs");
