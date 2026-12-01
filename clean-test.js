
const fs=require("fs"), vm=require("vm");
const src=fs.readFileSync(process.argv[2]+"/server/public/core.js","utf8");
const ctx={window:{},localStorage:{getItem(){return null},setItem(){},removeItem(){}},document:{},navigator:{},console};
vm.createContext(ctx); vm.runInContext(src+";this.Core=Core;",ctx);
const C=ctx.Core; let bad=0; const ok=(n,c)=>{if(!c)bad++;console.log((c?"OK   ":"FAIL ")+n)};
const dirty={pseudo:'<img src=x onerror=alert(1)>',stats:{lvl:'"><script>x</script>',cartes:{pg:"1<b>",niveau:{nom:"<svg onload=1>",emoji:"😀"}}},"__proto__":{a:1},arr:[1,"</p>",null,true],n:NaN};
const c=C.clean(JSON.parse(JSON.stringify(dirty).replace('"arr"','"arr"')));
const flat=JSON.stringify(c).replace(/"[^"]*":/g,"");
ok("aucun < > \" dans les chaînes",!/[<>]/.test(JSON.stringify(c)));
ok("emoji et nombres conservés",c.stats.cartes.niveau.emoji==="😀"&&c.arr[0]===1&&c.arr[3]===true);
ok("NaN -> 0",C.clean({n:NaN}).n===0);
const v=C.vid(); ok("vid valide", /^[\w-]{8,40}$/.test(v));
process.exit(bad)