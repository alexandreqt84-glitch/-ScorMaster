#!/usr/bin/env node
// ScoreMaster — outil du mode admin : définir ou vérifier TON code secret.
// Le fichier server/public/admin-config.js ne contient que l'EMPREINTE du code (jamais le code lui-même).
//
//   node outils/code-admin.js "mon nouveau code"        -> définit ton code (au moins 8 caractères)
//   node outils/code-admin.js --aleatoire               -> génère un code solide et l'affiche (une seule fois)
//   node outils/code-admin.js --verifier "mon code"     -> dit si le code correspond
//   node outils/code-admin.js --pseudo moncompte        -> en plus, lie le mode admin à CE compte (cloud) ; plusieurs : --pseudo a,b
//   node outils/code-admin.js --pseudo ""               -> retire la liaison au compte
//
// Changer le code (ou la liaison) déconnecte automatiquement le mode admin de tous les appareils où il était activé.
// L'empreinte est calculée comme dans admin.js : SHA-256 répété (20 000 tours) avec un sel.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const FILE = path.join(__dirname, "..", "server", "public", "admin-config.js");
const sha = s => crypto.createHash("sha256").update(s, "utf8").digest("hex");
const smHash = (code, salt, iter) => { let h = sha(salt + ":" + code.normalize("NFC").trim()); for (let i = 0; i < iter; i++) h = sha(h + ":" + salt); return h; };

const read = () => { try { const t = fs.readFileSync(FILE, "utf8"), m = t.match(/window\.SM_ADMIN\s*=\s*(\{[\s\S]*?\});/); return JSON.parse(m[1]); } catch (e) { return null; } };
const write = c => fs.writeFileSync(FILE,
  "// ScoreMaster — mode admin (réservé au propriétaire). Ce fichier contient seulement l'EMPREINTE du code, jamais le code.\n" +
  "// Pour changer le code : node outils/code-admin.js \"nouveau code\"  (voir LISEZ-MOI-ADMIN.txt)\n" +
  "window.SM_ADMIN = " + JSON.stringify(c) + ";\n");

const args = process.argv.slice(2);
const cur = read() || { v: 1, iter: 20000, salt: "", hash: "", pseudos: [] };

if (args[0] === "--verifier") {
  if (!cur.hash) { console.log("Aucun code défini."); process.exit(1); }
  const ok = smHash(String(args[1] || ""), cur.salt, cur.iter) === cur.hash;
  console.log(ok ? "✅ Code correct." : "❌ Code incorrect."); process.exit(ok ? 0 : 1);
}
if (args[0] === "--pseudo") {
  cur.pseudos = String(args[1] || "").split(",").map(s => s.trim()).filter(Boolean);
  write(cur); console.log(cur.pseudos.length ? "✅ Mode admin lié au(x) compte(s) : " + cur.pseudos.join(", ") : "✅ Liaison au compte retirée (le code seul suffit)."); process.exit(0);
}
let code = args[0];
if (code === "--aleatoire") {
  const A = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789", b = crypto.randomBytes(14);
  code = Array.from(b, x => A[x % A.length]).join("").replace(/(.{4})(?=.)/g, "$1-");
  console.log("Ton code (note-le, il ne sera plus affiché) : " + code);
}
if (!code || code.trim().length < 8) { console.log("Donne un code d'au moins 8 caractères :  node outils/code-admin.js \"mon nouveau code\""); process.exit(1); }
cur.v = 1; cur.iter = 20000; cur.salt = crypto.randomBytes(16).toString("hex"); cur.hash = smHash(code, cur.salt, cur.iter);
if (!Array.isArray(cur.pseudos)) cur.pseudos = [];
write(cur); console.log("✅ Code enregistré dans server/public/admin-config.js. Renvoie ce fichier (et admin.js) sur GitHub / le NAS, puis rouvre l'appli 2 fois.");
