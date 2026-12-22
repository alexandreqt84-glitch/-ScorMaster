// ScoreMaster — une appli, deux modes (cartes / autres jeux), pages par hash
const $ = s => document.querySelector(s);
const E = Core.esc;
const MODES = { cartes: { nom: "Cartes", emoji: "🃏" }, autres: { nom: "Autres jeux", emoji: "🎲" } };
const ALL = [
  ...window.CAT_CARTES.map(g => ({ ...g, mode: "cartes" })),
  ...window.CAT_AUTRES.map(g => ({ ...g, mode: "autres" }))
];
const free = mode => ({ id: "libre-" + mode, name: "Jeu libre", emoji: "✏️", cat: "Libre", mode, min: 1, max: 12, dp: 2,
  low: false, rules: [], scoring: [], winner: [], quick: [], targets: [] });
const gamesOf = mode => [...ALL.filter(g => g.mode === mode), free(mode)];
const findGame = id => ALL.find(g => g.id === id) || [free("cartes"), free("autres")].find(g => g.id === id);
const AVATARS = ["🎲", "🃏", "👑", "🦊", "🐼", "🦁", "🐙", "🚀", "⚡", "🔥", "🌈", "🍀"];

const isMe = n => !!Core.me().nom && Core.norm(n) === Core.norm(Core.me().nom);
const okPhoto = p => typeof p === "string" && /^(data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+\/=]+|https?:\/\/[^\s"'<>]+)$/.test(p);
// photo de profil VUE PAR TOUS : une petite vignette (stats.photo) est publiée avec le profil ; seules les images en base64 sont acceptées (jamais d'adresse externe)
const okThumb = p => typeof p === "string" && p.length < 20000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(p);
const avHtml = p => p && p.stats && okThumb(p.stats.photo) ? `<img src="${E(p.stats.photo)}" alt="">` : E((p && p.avatar) || "🎲");
let avatarHtml = me => okPhoto(me.photo) ? `<img src="${E(me.photo)}" alt="">` : E(me.emoji || "🎲");
const avc = n => { try { return window.AvFrame ? AvFrame.cls(n) : ""; } catch (e) { return ""; } };   // cadre d'avatar selon la ligue (vitrine.js)
const mini = n => isMe(n) ? `<span class="av mini ${avc(n)}">${avatarHtml(Core.me())}</span> ` : "";

// Photo choisie : recadrée en carré 256 px, compressée (≈ 20 Ko)
function photoToAvatar(file) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) return reject(new Error("Ce fichier n'est pas une image."));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Lecture impossible."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Image illisible."));
      img.onload = () => {
        const size = 256, side = Math.min(img.width, img.height), c = document.createElement("canvas");
        c.width = c.height = size;
        c.getContext("2d").drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
        resolve(c.toDataURL("image/jpeg", 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// Accepte les parties du nouveau format et celles des anciennes sauvegardes ScoreMaster
function normalizeGame(g) {
  if (g.joueurs && g.manches) return { ...g, id: String(g.id), mode: g.mode || (ALL.find(x => x.name === g.jeu) || {}).mode || "cartes", fini: g.fini !== false };
  if (!g.players || !g.rounds) return null;
  const info = ALL.find(x => x.id === g.gameId) || ALL.find(x => x.name === g.name);
  const m = String(g.date || "").match(/(\d+)\/(\d+)\/(\d+)[ ,]+(\d+):(\d+)/);
  return { id: String(g.id), mode: info ? info.mode : "cartes", jeu: g.name, emoji: info ? info.emoji : "✏️", low: !!g.lowWins, target: g.target || 0,
    joueurs: g.players.map(p => p.name), manches: g.rounds, quick: [], fini: true,
    date: m ? new Date(+m[3], m[2] - 1, +m[1], +m[4], +m[5]).toISOString() : new Date(Number(g.id) || Date.now()).toISOString() };
}

const S = { hist: [], _cur: { cartes: Core.current("cartes"), autres: Core.current("autres") }, get cur() { return this._cur[Core.mode()] || null; }, set cur(v) { this._cur[Core.mode()] = v; }, last: null, pick: null, np: 2, names: [], q: "", filter: "tout", edit: null, focus: 0, pf: "tout", vi: 0, vs: [], vx: "", acc: [], run: null, res: null, stops: [], lim: "auto", limv: "", per: "tout", sort: "pg", goal: null, rh: null, page: null };

const limiteAuto = (g, vv, np) => { const f = window.LIM && window.LIM[g.id]; return f === undefined ? 0 : Math.max(0, typeof f === "function" ? f({ v: vv ? vv[0] : "", np }) : f); };
// variantes CUMULABLES : on additionne les règles cochées (nom « A + B », effets fusionnés) ; comptes liés : un joueur peut être rattaché à un autre compte
const picked = g => (S.vs || []).map(k => g && g.variants && g.variants[k - 1]).filter(Boolean);
const combo = g => { const a = picked(g); return a.length ? [a.map(v => v[0]).join(" + "), a.map(v => v[1]).join(" "), Object.assign({}, ...a.map(v => v[2] || {}))] : null; };
// Objectif AUTOMATIQUE : part de l'objectif de base (ou du dernier objectif imposé par une règle cochée), puis applique les effets cumulés des règles :
// { mult: 2 } = points ×2 (donc objectif ×2), { add: 50 } = objectif +50. Arrondi « propre » seulement quand un effet a été appliqué.
const autoGoal = (g, vl) => {
  let base = g.target || 0, lab = "";
  vl.forEach(v => { const e = v[2] || {}; if (e.target) { base = e.target; lab = v[0]; } });
  let r = base, steps = [];
  vl.forEach(v => { const e = v[2] || {}; if (e.mult) { r *= e.mult; steps.push("×" + String(e.mult).replace(".", ",") + " (" + v[0] + ")"); } if (e.add) { r += e.add; steps.push((e.add > 0 ? "+" : "") + e.add + " (" + v[0] + ")"); } });
  if (steps.length && base) r = r >= 100 ? Math.round(r / 10) * 10 : r >= 25 ? Math.round(r / 5) * 5 : Math.round(r);
  return { goal: base ? Math.max(1, r) : 0, base, steps, lab };
};
// Colonne « total de la manche » : somme des points de tous les joueurs sur une manche (arrondi pour éviter 0.1+0.2)
const rowTot = m => Math.round(m.reduce((a, b) => a + (Number(b) || 0), 0) * 100) / 100;
// succès débloqués d'un joueur, sous forme lisible pour les fichiers de sauvegarde (recalculés depuis ses parties : ils reviennent tout seuls après un import des parties)
const succesList = (parties, nom) => { try { return unlockedOf(parties, nom).map(([emoji, n, desc]) => ({ emoji, nom: n, desc })); } catch (e) { return []; } };
// Un joueur est lié à un compte simplement en écrivant son pseudo (sans tenir compte des majuscules/accents) : la partie compte aussi pour lui.
const accOf = n => { if (typeof Cloud === "undefined" || !Cloud.active() || !n || !n.trim()) return null; const me = Cloud.session().uid; return (Cloud.board || []).find(p => p.user_id !== me && p.pseudo && Core.norm(p.pseudo) === Core.norm(n)) || null; };
const linked = names => { const r = []; names.forEach(n => { const o = accOf(n); if (o && !r.includes(o.user_id)) r.push(o.user_id); }); return r; };
const lkText = n => { const o = accOf(n); return o ? `🔗 ${E(o.avatar || "🎲")} compte de <b>${E(o.pseudo)}</b> : la partie comptera aussi pour lui` : ""; };
const usuelAuto = (g, vv) => { const f = window.USUEL && window.USUEL[g.id]; return f === undefined ? 0 : Math.max(0, typeof f === "function" ? f({ v: vv ? vv[0] : "" }) : f); };
const nbJoueurs = g => g.min === g.max ? g.min + " joueurs" : g.min + "–" + g.max + " joueurs";
const label = g => g.teams ? "équipe" : "joueur";
const dateFr = d => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
const back = `<a class="back" href="#/">← Accueil</a>`, backPlus = `<a class="back" href="#/plus">← Plus</a>`;
const chips = () => `<div class="chips">${["tout", "cartes", "autres"].map(f =>
  `<button data-a="filter" data-v="${f}" class="${S.filter === f ? "on" : ""}">${f === "tout" ? "Tout" : MODES[f].emoji + " " + MODES[f].nom}</button>`).join("")}</div>`;
const inPer = p => S.per === "tout" || Date.now() - new Date(p.date) <= Number(S.per) * 864e5;
const PERS = [["tout", "Depuis toujours"], ["30", "30 jours"], ["7", "Cette semaine"]];
const SORTS = [["pg", "⭐ Gloire"], ["vic", "🏆 Victoires"], ["taux", "📈 Réussite"]];
const SORT = { pg: (a, b) => b.pg - a.pg || b.victoires - a.victoires || a.jouees - b.jouees, vic: (a, b) => b.victoires - a.victoires || b.pg - a.pg,
  taux: (a, b) => (b.jouees >= 3) - (a.jouees >= 3) || b.taux - a.taux || b.jouees - a.jouees };
const chipRow = (list, key, cur) => `<div class="chips">${list.map(([k, t]) => `<button data-a="${key}" data-v="${k}" class="${cur === k ? "on" : ""}">${t}</button>`).join("")}</div>`;
// joueur ayant un compte (classement général chargé) correspondant à un nom de partie
const cloudOf = n => { if (!n || typeof Cloud === "undefined" || !Cloud.active() || !Cloud.board) return null; const k = Core.norm(n); return Cloud.board.find(p => Core.norm(p.pseudo) === k || (p.stats && p.stats.nom && Core.norm(p.stats.nom) === k)) || null; };
const pHref = n => { if (isMe(n)) return "#/profil"; const c = cloudOf(n); return c ? (c.user_id === Cloud.session().uid ? "#/profil" : "#/joueur/u:" + c.user_id) : "#/joueur/n:" + encodeURIComponent(String(n).trim()); };
const plink = (n, inner) => `<a class="plink" href="${pHref(n)}">${inner === undefined ? E(n) : inner}</a>`;
const face = n => isMe(n) ? `<span class="av ${avc(n)}">${avatarHtml(Core.me())}</span>`
  : (c => c && (c.avatar || (c.stats && c.stats.photo)) ? `<span class="av ${avc(n)}">${avHtml(c)}</span>` : null)(cloudOf(n)) || `<span class="av ${avc(n)}" style="background:hsl(${[...Core.norm(n)].reduce((h, c) => h * 31 + c.charCodeAt(0), 7) % 360} 55% 34%)">${E((n.trim()[0] || "?").toUpperCase())}</span>`;
const forme = f => `<span class="forme">${f.length ? f.map(r => `<i class="d ${r}" title="${{ V: "Victoire", D: "Défaite", E: "Égalité" }[r]}">${r}</i>`).join("") : "<small>—</small>"}</span>`;
const xp = s => `<div class="xp"><div class="xpt"><b>${s.niveau.emoji} ${s.niveau.nom}</b><small>${s.niveau.next ? s.pg + " / " + s.niveau.next + " ⭐ → " + s.niveau.nextNom : s.pg + " ⭐ · niveau max !"}</small></div>
  <div class="bar"><i style="width:${s.niveau.pct}%"></i></div></div>`;
// succès débloqués d'un joueur à partir d'une liste de parties : [[emoji, nom, description], ...]
const unlockedOf = (parties, nom) => { const all = Core.stats(parties), r = all.findIndex(x => Core.norm(x.nom) === Core.norm(nom)); return r < 0 ? [] : Core.badges(all[r], r, Core.extras(parties, nom)).filter(b => b[3]).map(b => [b[0], b[1], b[2]]); };
const detailStats = (s, rang, other, parties) => `${xp(s)}
  <div class="kpis"><div><b>${s.victoires}</b><small>victoires</small></div><div><b>${s.defaites}</b><small>défaites</small></div><div><b>${s.meilleureSerie}</b><small>meilleure série</small></div></div>
  <div class="kpis"><div><b>${s.taux}%</b><small>réussite</small></div><div><b>${s.jouees}</b><small>parties</small></div><div><b>${s.moy}</b><small>points moy.</small></div></div>
  <div class="row"><span>Forme (5 dernières)</span>${forme(s.forme)}</div>
  ${s.serie >= 2 ? `<div class="row"><span>Série en cours</span><b>🔥 ${s.serie} victoires</b></div>` : ""}
  ${s.meilleurJeu ? `<div class="row"><span>Jeu fétiche</span><b>${E(s.meilleurJeu)}</b></div>` : ""}
  ${s.nemesis ? `<div class="row"><span>😈 Bête noire</span><b>${E(s.nemesis.nom)} <small>(${s.nemesis.n}×)</small></b></div>` : ""}
  ${s.victime ? `<div class="row"><span>🎯 ${other ? "Il/elle domine" : "Tu domines"}</span><b>${E(s.victime.nom)} <small>(${s.victime.n}×)</small></b></div>` : ""}
  ${(() => { const un = Core.badges(s, rang, Core.extras(parties || S.hist, s.nom)).filter(b => b[3]); return `<div class="badges">${un.slice(-8).reverse().map(([e, n, d]) => `<span class="bdg" title="${E(d)}">${e} ${n}</span>`).join("") || "<small>Aucun succès débloqué pour l'instant.</small>"}${un.length > 8 ? `<small>+ ${un.length - 8} autres</small>` : ""}</div>`; })()}${other ? "" : `<a class="link" href="#/succes">🏆 Voir tous les succès →</a>`}`;
// défi : combien de gloire pour passer devant / prendre le trône
function defiHtml(byPg) {
  const me = Core.me(); if (!me.nom) return `<p>👤 Crée ton profil pour te mesurer aux autres et viser la 1<sup>re</sup> place.</p><a class="btn main" href="#/profil">Créer mon profil</a>`;
  const i = byPg.findIndex(x => Core.norm(x.nom) === Core.norm(me.nom)); if (i < 0) return `<p>Joue une partie sous le nom <b>${E(me.nom)}</b> pour entrer dans la course au trône. 👑</p><a class="btn main" href="#/nouvelle">🎮 Jouer maintenant</a>`;
  const m = byPg[i], king = byPg[0], up = byPg[i - 1];
  if (i === 0) { const sec = byPg[1]; return sec ? `<p>👑 <b>Tu règnes sur le classement !</b> Tu as <b>${m.pg - sec.pg} ⭐</b> d'avance sur ${E(sec.nom)}. Une seule défaite peut tout changer : défends ta couronne !</p><div class="bar big"><i style="width:100%"></i></div>`
    : `<p>👑 Tu es seul au sommet. Invite des amis à jouer pour défendre ta couronne !</p>`; }
  const gapKing = king.pg - m.pg + 1, gapUp = up.pg - m.pg + 1, wins = Math.ceil(gapKing / Core.VICTOIRE);
  return `<p>Tu es <b>#${i + 1}</b> avec <b>${m.pg} ⭐</b>.<br>⚔️ Il te manque <b>${gapUp} ⭐</b> pour dépasser <b>${E(up.nom)}</b>.<br>👑 Le trône de <b>${E(king.nom)}</b> est à <b>${gapKing} ⭐</b> — environ <b>${wins} victoire${wins > 1 ? "s" : ""}</b>.</p>
    <div class="bar big"><i style="width:${Math.max(4, Math.round(100 * m.pg / king.pg))}%"></i></div><small>${Math.round(100 * m.pg / king.pg)} % de la gloire du roi</small>`;
}
const inMode = (p, m = Core.mode()) => (p.mode === "autres" ? "autres" : "cartes") === m;
const histMode = (m = Core.mode()) => S.hist.filter(p => inMode(p, m));
const histFiltered = () => histMode().filter(p => p.fini);
const known = () => [...new Set([...S.hist.flatMap(p => p.joueurs.map(n => n.trim())), ...(typeof Cloud !== "undefined" && Cloud.active() ? (Cloud.board || []).map(p => p.pseudo) : [])].filter(Boolean))];

// ---------- accueil : sélecteur de jeu ----------
function pickerHtml() {
  const q = Core.norm(S.q);
  const pf = Core.mode() === "autres" ? S.pf : "tout";
  const fv = Core.favs(), rank = g => fv.includes(g.id) ? 0 : 1;
  return gamesOf(Core.mode()).map((g, i) => [g, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(x => x[0]).filter(g => (pf === "tout" || (pf === "play" && g.play) || (pf === "solo" && g.solo)) && (!q || Core.norm(g.name).includes(q) || Core.norm(g.cat).includes(q))).map(g =>
    `<button class="choice ${S.pick && S.pick.id === g.id ? "on" : ""}" data-a="pick" data-v="${g.id}">
      <span>${fv.includes(g.id) ? "⭐ " : ""}${g.emoji} ${E(g.name)}${g.play ? " ▶️" : ""}</span><small>${g.id.startsWith("libre") ? "au choix" : g.solo ? "solo" : nbJoueurs(g)}</small></button>`).join("")
    || `<p class="empty">Aucun jeu trouvé</p>`;
}
function limiteHtml(g, vv) {
  const auto = limiteAuto(g, vv, S.np);
  return `<label for="lim">📏 Limite de points par manche</label><select id="lim">
      <option value="auto" ${S.lim === "auto" ? "selected" : ""}>Automatique ${auto ? "(" + auto + " points, selon le jeu et la variante)" : "(aucune pour ce jeu)"}</option>
      <option value="0" ${S.lim === "0" ? "selected" : ""}>Sans limite</option>
      <option value="custom" ${S.lim === "custom" ? "selected" : ""}>Je choisis le nombre…</option></select>
    ${S.lim === "custom" ? `<input id="limv" type="number" min="1" inputmode="numeric" placeholder="Points maximum par manche" value="${E(S.limv)}">` : ""}`;
}
const favBtn = g => g.id.startsWith("libre") ? "" : `<button class="star ${Core.favs().includes(g.id) ? "on" : ""}" data-a="fav" data-v="${g.id}" aria-label="Favori" title="Ajouter aux favoris">${Core.favs().includes(g.id) ? "⭐" : "☆"}</button>`;
// joueurs les plus fréquents (raccourcis sous les champs de noms)
const frequent = () => { const c = {}; S.hist.forEach(p => p.joueurs.forEach(n => { n = n.trim(); if (n) c[n] = (c[n] || 0) + 1; })); return Object.entries(c).sort((a, b) => b[1] - a[1]).map(x => x[0]); };
function setupHtml() {
  const g = S.pick; if (!g) return "";
  const vl = picked(g), vv = combo(g), ag = autoGoal(g, vl), manual = S.goalAuto === false && S.goal !== null && S.goal !== undefined, curGoal = manual ? S.goal : ag.goal,
    goals = [...new Set([ag.goal, curGoal, ...vl.map(v => v[2] && v[2].target), g.target, ...(g.targets || [])].filter(Boolean))];
  const meU = typeof Cloud !== "undefined" && Cloud.active() ? Cloud.session().uid : null, accs = meU ? (Cloud.board || []).filter(p => p.user_id !== meU && p.pseudo).sort((a, b) => a.pseudo.localeCompare(b.pseudo, "fr")) : [];
    const accHint = accs.length ? `<p class="empty"><small>🔗 Écris simplement le pseudo d'un joueur qui a un compte : la partie comptera aussi pour lui (stats, classement, profil).</small></p>` : meU && !Cloud.board ? `<p class="empty"><small>Chargement des comptes…</small></p>` : "";
  const part = (t, a) => a && a.length ? `<details><summary>${t}</summary>${a.map(x => `<p>${E(x)}</p>`).join("")}</details>` : "";
  if (g.solo) return `<div class="detail"><h3>${g.emoji} ${E(g.name)} ${favBtn(g)}</h3><small>${g.cat} · jeu solo · jouable ici</small>
      ${part("📖 But et déroulement", g.rules)}${part("🧮 Comptage des points", g.scoring)}${part("🏁 Fin de partie", g.winner)}</div>
    <button class="btn main" data-a="launch">▶️ Jouer maintenant</button><p class="empty"><small>🏅 Ton record est sauvegardé avec tes réglages.</small></p>`;
  const opts = []; for (let n = Math.max(1, g.min); n <= g.max; n++) opts.push(`<option value="${n}" ${n === S.np ? "selected" : ""}>${n} ${label(g)}${n > 1 ? "s" : ""}</option>`);
  return `<div class="detail"><h3>${g.emoji} ${E(g.name)} ${favBtn(g)}</h3><small>${g.id.startsWith("libre") ? "Règles libres" : g.cat + " · " + nbJoueurs(g)}</small>
      ${part("📖 But et déroulement", g.rules)}${part("🧮 Comptage des points", g.scoring)}${part("🏁 Fin de partie", g.winner)}</div>
    ${g.variants ? `<label>🧩 Variantes et règles supplémentaires <small>(tu peux en cumuler plusieurs)</small></label><div class="vchk">${g.variants.map((x, k) => `<label class="vck"><input type="checkbox" class="vc" value="${k + 1}" ${S.vs.includes(k + 1) ? "checked" : ""}><span><b>${E(x[0])}</b><small>${E(x[1])}</small></span></label>`).join("")}</div>` : ""}
    <label for="vx">➕ Autre règle <small>(facultatif)</small></label><input id="vx" maxlength="80" placeholder="➕ Autre règle à ajouter (facultatif)" value="${E(S.vx)}">
    <label for="np">Nombre de ${label(g)}s</label><select id="np" data-a="np">${opts.join("")}</select>
    ${accHint}${(kn => Array.from({ length: S.np }, (_, i) => `<div class="nmrow"><input class="nm" list="known" placeholder="Nom du ${label(g)} ${i + 1}" value="${E(S.names[i] || "")}">${kn.length ? `<select class="pk" aria-label="Choisir un joueur déjà enregistré"><option value="">👤 Choisir</option>${kn.map(k => `<option value="${E(k)}">${E(k)}</option>`).join("")}</select>` : ""}</div><small class="lk" data-i="${i}">${lkText(S.names[i])}</small>`).join(""))(known())}
    ${(fq => fq.length ? `<div class="chips recentp"><small>Récents :</small>${fq.map(n => `<button data-a="nm" data-v="${E(n)}">${E(n)}</button>`).join("")}</div>` : "")(frequent().filter(n => !S.names.map(Core.norm).includes(Core.norm(n))).slice(0, 6))}
    <datalist id="known">${known().map(k => `<option value="${E(k)}">`).join("")}</datalist>
    ${g.play ? `<button class="btn main" data-a="launch">▶️ Jouer maintenant</button><p class="empty"><small>${g.min < 2 ? "1 joueur = contre l'IA (si le jeu en a une). " : ""}Le téléphone passe de main en main.</small></p>` : ""}
    ${limiteHtml(g, vv)}
    <label for="goal">🎯 Objectif (comptage manuel)</label><select id="goal">${goals.map(t => `<option value="${t}" ${curGoal === t ? "selected" : ""}>${t} points${!manual && t === ag.goal && ag.steps.length ? " (auto)" : ""}</option>`).join("")}<option value="" ${curGoal === 0 ? "selected" : ""}>Sans objectif</option></select>
    ${!manual && ag.goal && (ag.steps.length || (ag.base !== (g.target || 0))) ? `<p class="empty"><small>🎯 Objectif réglé automatiquement : <b>${ag.goal} points</b>${ag.lab ? " (base " + ag.base + " — " + E(ag.lab) + ")" : " (base " + ag.base + ")"}${ag.steps.length ? " " + E(ag.steps.join(" ")) : ""}. Tu peux le changer à la main.</small></p>` : ""}
    <button class="btn ${g.play ? "" : "main"}" data-a="create">${g.play ? "📝 Compter les points à la main" : "Créer la partie"}</button>`;
}

// gloire gagnée grâce à la partie qui vient de se terminer
function gloire(p) {
  const pm = p.mode === "autres" ? "autres" : "cartes", after = Core.stats(S.hist, pm), before = Core.stats(S.hist.filter(x => x.id !== p.id), pm), f = (a, n) => a.find(x => Core.norm(x.nom) === Core.norm(n));
  const gain = n => { const a = f(after, n), b = f(before, n), d = a ? a.pg - (b ? b.pg : 0) : 0; return d > 0 ? `<br><small class="gain">+${d} ⭐</small>` : ""; };
  const msgs = [];
  if (after[0] && (!before[0] || Core.norm(before[0].nom) !== Core.norm(after[0].nom)) && p.joueurs.length > 1) msgs.push(`👑 <b>${E(after[0].nom)}</b> prend la tête du classement !`);
  p.joueurs.forEach(n => { const a = f(after, n), b = f(before, n); if (a && (!b || a.niveau.i > b.niveau.i || (a.niveau.i === b.niveau.i && (a.niveau.dv || 0) > (b.niveau.dv || 0)))) msgs.push(`⬆️ <b>${E(a.nom)}</b> passe <b>${a.niveau.emoji} ${a.niveau.nom}</b> !`); });
  return { gain, banner: msgs.map(m => `<div class="alert gold">${m}</div>`).join("") };
}

const spark = v => {
  if (v.length < 2) return `<p class="empty"><small>Joue encore quelques parties pour voir ta courbe.</small></p>`;
  const W = 300, H = 90, mx = Math.max(...v), mn = Math.min(...v), r = Math.max(1, mx - mn), pts = v.map((y, i) => [Math.round(i * W / (v.length - 1)), Math.round(H - 8 - (y - mn) / r * (H - 22))]);
  const line = pts.map(q => q.join(",")).join(" "), last = pts[pts.length - 1];
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Évolution de la gloire"><defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgb(var(--rgb))" stop-opacity=".45"/><stop offset="1" stop-color="rgb(var(--rgb))" stop-opacity="0"/></linearGradient></defs>
    <polygon points="0,${H} ${line} ${W},${H}" fill="url(#sg)"/><polyline points="${line}" fill="none" stroke="rgb(var(--rgb))" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
    <circle cx="${last[0]}" cy="${last[1]}" r="5" fill="#fff"/></svg><div class="sparkl"><small>${v[0]} ⭐</small><small>${v.length} parties</small><small><b>${v[v.length - 1]} ⭐</b></small></div>`;
};
const soloRecords = () => Core.bests().map(x => ({ g: findGame(x.id), v: x.v })).filter(x => x.g);
const RES = { V: ["🏆", "Victoire", "V"], D: ["💔", "Défaite", "D"], E: ["🤝", "Égalité", "E"], S: ["🧍", "Solo", "S"] };
function profilStats(me, all, rang, st) {
  const pr = Core.profil(S.hist, me.nom), find = a => a.find(x => Core.norm(x.nom) === Core.norm(me.nom));
  const sc = find(Core.stats(S.hist, "cartes")), sa = find(Core.stats(S.hist, "autres")), week = pr.mine.filter(g => Date.now() - new Date(g.date) <= 7 * 864e5).length;
  const modeBox = (m, x) => `<div class="mbox"><b>${MODES[m].emoji} ${MODES[m].nom}</b>${x ? `<span>${x.jouees} parties · ${x.victoires} 🏆 · ${x.taux} %</span><small>${x.pg} ⭐</small>` : `<span><small>Pas encore joué</small></span>`}</div>`;
  const games = Object.entries(st.jeux).map(([j, n]) => ({ j, n, v: st.vic[j] || 0 })).sort((a, b) => b.n - a.n || b.v - a.v).slice(0, 8);
  const rivals = [...new Set([...Object.keys(st.bat), ...Object.keys(st.perdu)])].map(key => { const o = all.find(x => Core.norm(x.nom) === key); return o ? { nom: o.nom, v: st.bat[key] || 0, d: st.perdu[key] || 0 } : null; })
    .filter(Boolean).sort((a, b) => (b.v + b.d) - (a.v + a.d)).slice(0, 6);
  const solo = soloRecords();
  return `<section class="card"><h2>📊 Mes statistiques</h2>
      <p>${rang === 0 ? "👑 Tu es <b>n°1</b> du classement !" : `Tu es <b>#${rang + 1}</b> sur ${all.length} au classement.`}${week ? ` Cette semaine : <b>${week}</b> partie${week > 1 ? "s" : ""}.` : ""}</p>${detailStats(st, rang)}
      <a class="btn main" href="#/classement">${rang === 0 ? "👑 Voir mon trône" : "⚔️ Aller chercher la 1re place"}</a></section>
    <section class="card"><h2>📈 Évolution de ma gloire</h2>${spark(pr.evo)}</section>
    <section class="card"><h2>🎛️ Par mode</h2><div class="mboxes">${modeBox("cartes", sc)}${modeBox("autres", sa)}</div></section>
    ${games.length ? `<section class="card"><h2>🎮 Mes jeux</h2><div class="scroll"><table class="tbl left"><thead><tr><th>Jeu</th><th>Parties</th><th>🏆</th><th>Réussite</th></tr></thead><tbody>${games.map(g => `<tr><td><a class="plink" href="${gameHref(g.j)}">${E(g.j)}</a></td><td>${g.n}</td><td>${g.v}</td><td>${g.n ? Math.round(100 * g.v / g.n) : 0} %</td></tr>`).join("")}</tbody></table></div></section>` : ""}
    ${rivals.length ? `<section class="card"><h2>🤝 Face à face</h2>${rivals.map(r => `<div class="h2h"><div class="h2ht"><b>${face(r.nom)} ${plink(r.nom)}</b><small>${r.v} 🏆 · ${r.d} 💔</small></div><div class="h2hb"><i style="width:${Math.round(100 * r.v / (r.v + r.d || 1))}%"></i></div></div>`).join("")}<p class="hint">🏆 = parties où tu finis mieux classé que lui · 💔 = parties où c'est l'inverse. Une égalité ne compte pas. La barre montre ta part de victoires : pleine = tu gagnes toujours, rouge = tu perds toujours.</p></section>` : ""}
    <section class="card"><h2>🏆 Mes records</h2>
      <div class="row"><span>Joueur depuis le</span><b>${pr.premiere ? new Date(pr.premiere).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "—"}</b></div>
      <div class="row"><span>Points marqués au total</span><b>${pr.points}</b></div>
      ${pr.bestScore ? `<div class="row"><span>Meilleur score</span><b>${pr.bestScore.score} <small>${pr.bestScore.emoji || ""} ${E(pr.bestScore.jeu)}</small></b></div>` : ""}
      ${pr.bestMarge && pr.bestMarge.marge ? `<div class="row"><span>Plus large victoire</span><b>+${pr.bestMarge.marge} <small>${pr.bestMarge.emoji || ""} ${E(pr.bestMarge.jeu)}</small></b></div>` : ""}
      <div class="row"><span>Meilleure série</span><b>🔥 ${st.meilleureSerie} victoire${st.meilleureSerie > 1 ? "s" : ""}</b></div>
      ${solo.map(x => `<div class="row"><span>🏅 Record ${E(x.g.name)}</span><b>${E(x.v)}</b></div>`).join("")}</section>
    <section class="card"><h2>🕒 Mes dernières parties</h2>${pr.mine.slice(-8).reverse().map(g => `<div class="gm"><i class="d ${g.res === "S" ? "E" : g.res}">${RES[g.res][2]}</i><span class="who"><b>${g.emoji || ""} ${E(g.jeu)}</b><small>${dateFr(g.date)}${g.adv.length ? " · vs " + E(g.adv.slice(0, 3).join(", ")) : " · solo"}</small></span><em>${g.n > 1 ? "#" + g.rang + " · " : ""}${g.score}</em></div>`).join("")}</section>`;
}
// jeu du jour : même jeu toute la journée, pour chaque mode
function jeuDuJour(m) {
  const l = gamesOf(m).filter(g => !g.id.startsWith("libre")); if (!l.length) return null;
  const d = new Date(), k = d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate();
  return l[(k * 7 + (m === "autres" ? 3 : 0)) % l.length];
}

// ---------- profil d'un autre joueur ----------
// résultat d'un joueur dans une partie : V / D / E (égalité) / S (solo), rang et score
function resultOf(p, nom) {
  const k = Core.norm(nom), i = p.joueurs.findIndex(n => Core.norm(n) === k); if (i < 0) return null;
  const t = Core.totals(p), n = p.joueurs.length, rk = Core.rank(p, t).rk, tops = Core.rank(p, t).tops;
  return { i, n, rang: rk[i], score: t[i], res: n < 2 ? "S" : rk[i] === 1 && tops === 1 ? "V" : rk[i] === 1 ? "E" : "D" };
}
// succès d'un autre joueur (calculés à partir de ses parties lisibles) : une ligne par catégorie, dépliable
function succesCard(st, rang, parties, nom) {
  const bs = Core.badges(st, rang, Core.extras(parties, nom)), got = bs.filter(b => b[3]).length;
  return `<section class="card"><h2>🏆 Ses succès</h2><p><b>${got}</b> sur ${bs.length}</p><div class="bar big"><i style="width:${Math.round(100 * got / bs.length)}%"></i></div>
    ${Core.ACH_CATS.map(([k, e, t]) => { const l = bs.filter(x => x[5] === k), g = l.filter(x => x[3]).length; return `<details class="sdet"><summary><span>${e} ${t}</span><b>${g}/${l.length}</b></summary><div class="badges">${l.map(([e2, n, d, ok, pr2, c6, rar]) => `<span class="bdg rar${rar || 0} ${ok ? "" : "off"}" title="${E(d)}">${e2} ${n}</span>`).join("")}</div></details>`; }).join("")}</section>`;
}
function joueurView(nom, avatarHtmlStr, parties, board, info) {
  const k = Core.norm(nom), fin = parties.filter(p => p.fini && p.joueurs.some(n => Core.norm(n) === k)).sort((a, b) => new Date(b.date) - new Date(a.date));
  const all = Core.stats(parties), st = all.find(x => Core.norm(x.nom) === k), find = a => a.find(x => Core.norm(x.nom) === k);
  const head = `${backTo}<section class="card"><h1>👤 ${E(nom)}</h1>${(window.Cadres ? Cadres.wrap : (n, x) => x)(nom, `<div class="av big ${avc(nom)}">${avatarHtmlStr}</div>`)}${info || ""}</section>`;
  if (!st && !fin.length) return `${head}<section class="card empty"><p>Aucune partie terminée pour ${E(nom)} pour l'instant.</p></section>`;
  const pr = Core.profil(parties, nom), sc = find(Core.stats(parties, "cartes")), sa = find(Core.stats(parties, "autres"));
  const modeBox = (m, x) => `<div class="mbox"><b>${MODES[m].emoji} ${MODES[m].nom}</b>${x ? `<span>${x.jouees} parties · ${x.victoires} 🏆 · ${x.taux} %</span><small>${x.pg} ⭐</small>` : `<span><small>Pas encore joué</small></span>`}</div>`;
  const games = st ? Object.entries(st.jeux).map(([j, n]) => ({ j, n, v: st.vic[j] || 0 })).sort((a, b) => b.n - a.n || b.v - a.v).slice(0, 8) : [];
  const rivals = st ? [...new Set([...Object.keys(st.bat), ...Object.keys(st.perdu)])].map(key => { const o = all.find(x => Core.norm(x.nom) === key); return o ? { nom: o.nom, v: st.bat[key] || 0, d: st.perdu[key] || 0 } : null; })
    .filter(Boolean).sort((a, b) => (b.v + b.d) - (a.v + a.d)).slice(0, 6) : [];
  const shown = fin.filter(p => S.filter === "tout" || inMode(p, S.filter)), max = S.pmax || 30;
  return `${head}
    ${st ? `<section class="card"><h2>📊 Statistiques</h2>${detailStats(st, all.indexOf(st), true, parties)}</section>
    ${succesCard(st, all.indexOf(st), parties, nom)}
    <section class="card"><h2>📈 Évolution de sa gloire</h2>${spark(pr.evo)}</section>
    <section class="card"><h2>🎛️ Par mode</h2><div class="mboxes">${modeBox("cartes", sc)}${modeBox("autres", sa)}</div></section>` : ""}
    ${games.length ? `<section class="card"><h2>🎮 Ses jeux</h2><div class="scroll"><table class="tbl left"><thead><tr><th>Jeu</th><th>Parties</th><th>🏆</th><th>Réussite</th></tr></thead><tbody>${games.map(g => `<tr><td>${E(g.j)}</td><td>${g.n}</td><td>${g.v}</td><td>${g.n ? Math.round(100 * g.v / g.n) : 0} %</td></tr>`).join("")}</tbody></table></div></section>` : ""}
    ${rivals.length ? `<section class="card"><h2>🤝 Face à face</h2>${rivals.map(r => `<div class="h2h"><div class="h2ht"><b>${face(r.nom)} ${plink(r.nom)}</b><small>${r.v} 🏆 · ${r.d} 💔</small></div><div class="h2hb"><i style="width:${Math.round(100 * r.v / (r.v + r.d || 1))}%"></i></div></div>`).join("")}<p class="hint">🏆 = parties où il finit mieux classé que lui · 💔 = parties où c'est l'inverse. Une égalité ne compte pas. La barre montre sa part de victoires : pleine = il gagne toujours, rouge = il perd toujours.</p></section>` : ""}
    ${st ? `<section class="card"><h2>🏆 Records</h2>
      <div class="row"><span>Joueur depuis le</span><b>${pr.premiere ? new Date(pr.premiere).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "—"}</b></div>
      <div class="row"><span>Points marqués au total</span><b>${pr.points}</b></div>
      ${pr.bestScore ? `<div class="row"><span>Meilleur score</span><b>${pr.bestScore.score} <small>${pr.bestScore.emoji || ""} ${E(pr.bestScore.jeu)}</small></b></div>` : ""}
      ${pr.bestMarge && pr.bestMarge.marge ? `<div class="row"><span>Plus large victoire</span><b>+${pr.bestMarge.marge} <small>${pr.bestMarge.emoji || ""} ${E(pr.bestMarge.jeu)}</small></b></div>` : ""}
      <div class="row"><span>Meilleure série</span><b>🔥 ${st.meilleureSerie} victoire${st.meilleureSerie > 1 ? "s" : ""}</b></div></section>` : ""}
    <section class="card"><h2>📜 Toutes ses parties (${fin.length})</h2>${chips()}
      ${shown.slice(0, max).map(p => { const r = resultOf(p, nom); return `<details class="gdet"><summary><i class="d ${r.res === "S" ? "E" : r.res}">${RES[r.res][2]}</i><span class="who"><b>${p.emoji || ""} ${E(p.jeu)}</b><small>${dateFr(p.date)}${p.joueurs.length > 1 ? " · vs " + E(p.joueurs.filter((_, j) => j !== r.i).slice(0, 3).join(", ")) : " · solo"}</small></span><em>${r.n > 1 ? "#" + r.rang + " · " : ""}${r.score}</em></summary>
        <div class="scroll"><table class="tbl"><thead><tr><th>#</th>${p.joueurs.map((n, j) => `<th class="${j === r.i ? "lead" : ""}">${j === r.i ? E(n) : plink(n)}</th>`).join("")}<th class="rt" title="Total de la manche">Σ manche</th></tr></thead>
        <tbody>${p.manches.map((m, q) => `<tr><th>${q + 1}</th>${m.map(x => `<td>${x}</td>`).join("")}<td class="rt">${rowTot(m)}</td></tr>`).join("")}</tbody>
        <tfoot><tr><th>Σ</th>${Core.totals(p).map((v, j) => `<td class="${j === r.i ? "lead" : ""}">${v}</td>`).join("")}<td class="rt">${rowTot(Core.totals(p))}</td></tr></tfoot></table></div>
        ${p.variante ? `<small>🧩 ${E(p.variante)}</small>` : ""}${p.partage ? `<small>🔗 Partie de ${E(p.partage)}</small>` : ""}</details>`; }).join("") || `<p class="empty"><small>Aucune partie dans ce mode.</small></p>`}
      ${shown.length > max ? `<button class="btn" data-a="more">Voir plus (${shown.length - max} restantes)</button>` : ""}</section>`;
}
const gameOf = name => ALL.find(x => x.name === name);
const gameHref = name => "#/jeu/" + (gameOf(name) ? gameOf(name).id : "libre-" + Core.mode());
const backTo = `<a class="back" href="#/joueurs">← Joueurs</a>`;

// ---------- pages ----------

// --- écran de fin : podium animé + faits marquants de la partie ---
const finPodium = (p, r) => {
  if (r.length < 2) return "";
  const slot = k => { const x = r[k]; return x ? `<div class="pod p${k + 1}" style="--d:${k === 0 ? .9 : k === 1 ? .4 : .1}s"><span class="pav">${k === 0 ? `<i class="crown">👑</i>` : ""}${face(x.nom)}</span><b>${E(x.nom)}</b><small>${x.total}</small><div class="blk"><span>${k + 1}</span></div></div>` : `<div class="pod"></div>`; };
  return `<div class="podium fpod">${[1, 0, 2].map(slot).join("")}</div>`;
};
const finFacts = (p, r) => {
  try {
    if (!p.manches || !p.manches.length) return "";
    const low = !!p.low, f = [];
    let best = null, ch = 0, prev = -1;
    const cum = p.joueurs.map(() => 0);
    p.manches.forEach((m, k) => {
      m.forEach((v, i) => { v = Number(v) || 0; cum[i] += v; if (!best || (low ? v < best.v : v > best.v)) best = { v, i, k }; });
      const mx = low ? Math.min(...cum) : Math.max(...cum), L = cum.indexOf(mx);
      if (prev !== -1 && L !== prev && cum.filter(x => x === mx).length === 1) ch++;
      if (cum.filter(x => x === mx).length === 1) prev = L;
    });
    if (best) f.push(["🔥", "Meilleure manche", E(p.joueurs[best.i]) + " · " + best.v + " pts (manche " + (best.k + 1) + ")"]);
    if (r.length > 1) f.push(["📏", "Écart final", Math.abs(r[0].total - r[1].total) + " pt" + (Math.abs(r[0].total - r[1].total) > 1 ? "s" : "") + " entre 1er et 2e"]);
    f.push(["🔁", "Manches jouées", p.manches.length + (ch ? " · " + ch + " changement" + (ch > 1 ? "s" : "") + " de leader" : "")]);
    return `<div class="facts">${f.map(([e, t, d]) => `<div><i>${e}</i><span><b>${t}</b><small>${d}</small></span></div>`).join("")}</div>`;
  } catch (e) { return ""; }
};

// --- profil : prochain succès à débloquer + derniers débloqués ---
const profilSucces = (me, all, rang, st) => {
  try {
    const bs = Core.badges(st, rang, Core.extras(S.hist, me.nom)), got = bs.filter(x => x[3]), next = bs.filter(x => !x[3] && x[5] !== "secrets").sort((a, b) => b[4][0] / b[4][1] - a[4][0] / a[4][1])[0];
    return `<section class="card psucc"><h2>🏆 Mes succès <small>${got.length}/${bs.length}</small></h2><div class="bar big"><i style="width:${Math.round(100 * got.length / bs.length)}%"></i></div>
      ${got.length ? `<div class="chipsA">${got.slice(-8).reverse().map(b => `<span title="${E(b[1])}">${b[0]}</span>`).join("")}</div>` : ""}
      ${next ? `<div class="nextA"><span>${next[0]}</span><div><b>${E(next[1])}</b><small>${E(next[2])}</small><div class="bar"><i style="width:${Math.min(100, Math.round(100 * next[4][0] / next[4][1]))}%"></i></div><small>${next[4][0]} / ${next[4][1]}</small></div></div>` : ""}</section>`;
  } catch (e) { return ""; }
};
const PAGES = {
  "": () => {
    const m = Core.mode(), me = Core.me(), all = Core.stats(S.hist, m), rang = all.findIndex(s => Core.norm(s.nom) === Core.norm(me.nom)), st = all[rang];
    const recent = histFiltered().slice(0, 3), h = new Date().getHours(), hi = h < 6 ? "Bonne nuit" : h < 12 ? "Bonjour" : h < 18 ? "Bon après-midi" : "Bonsoir";
    const jours = me.nom ? Core.jours(histMode(), me.nom) : 0, dj = jeuDuJour(m);
    return `<section class="card hero"><div class="hello"><span class="av big2 ${avc(me.nom)}">${avatarHtml(me)}</span><div><h1>${hi}${me.nom ? " " + E(me.nom) : ""}&nbsp;👋</h1>
        <small>${st ? st.niveau.emoji + " " + st.niveau.nom + (typeof Aventure !== "undefined" ? Aventure.tag(me.nom) : "") + " · " + st.pg + " ⭐" + (rang >= 0 ? " · #" + (rang + 1) + (rang === 0 ? " 👑" : "") : "") : me.nom ? "Joue ta première partie !" : "Crée ton profil pour suivre tes stats"}</small></div></div>
      ${jours >= 2 ? `<div class="flame">🔥 <b>${jours}</b> jours de jeu d'affilée</div>` : ""}
      <a class="btn main" href="#/nouvelle">🎮 Nouvelle partie</a>
      <div class="row2"><button class="btn" data-a="surprise">🎲 Surprends-moi</button><a class="btn" href="${me.nom ? "#/classement" : "#/profil"}">${me.nom ? (rang === 0 ? "👑 Mon trône" : "⚔️ Classement") : "👤 Mon profil"}</a></div></section>
    ${S.cur ? `<section class="card"><h2>Partie en cours</h2><p>${S.cur.emoji} ${E(S.cur.jeu)} · ${S.cur.manches.length} manche(s)</p>
      <a class="btn main" href="#/partie">▶️ Reprendre la partie</a></section>` : ""}
    ${dj ? `<section class="card daily"><h2>🌟 Jeu du jour</h2><div class="dj"><span class="djicon">${dj.emoji}</span><div><b>${E(dj.name)}</b><small>${dj.solo ? "Solo · bats ton record" : nbJoueurs(dj)}${dj.play ? " · jouable ici" : ""}</small></div></div>
      <button class="btn" data-a="play" data-v="${dj.id}">${dj.solo ? "▶️ Jouer maintenant" : "🎮 Lancer ce jeu"}</button></section>` : ""}
    <section class="card"><h2>Dernières parties ${MODES[m].emoji}</h2>${recent.map(p => `<div class="recent"><span>${p.emoji} ${E(p.jeu)} <small>${dateFr(p.date)}</small></span>
      <b>🏆 ${E(Core.ranking(p)[0].nom)}</b></div>`).join("") || "Aucune partie enregistrée."}${recent.length ? `<a class="btn" href="#/historique">📜 Tout l'historique</a>` : ""}</section>`;
  },

  nouvelle: () => { const m = Core.mode(); return `${back}<section class="card"><h1>Nouvelle partie</h1>
      <p>Mode ${MODES[m].emoji} <b>${MODES[m].nom}</b> — choisis un jeu, puis règle la partie.</p>
      ${m === "autres" ? `<div class="chips">${[["tout", "Tout"], ["play", "▶️ Jouables ici"], ["solo", "🧍 Solo"]].map(([k, t]) => `<button data-a="pf" data-v="${k}" class="${S.pf === k ? "on" : ""}">${t}</button>`).join("")}</div>` : ""}
      <input id="q" type="search" placeholder="🔍 Rechercher un jeu…" value="${E(S.q)}" autocomplete="off">
      <div class="picker" id="picker">${pickerHtml()}</div><div id="setup">${setupHtml()}</div></section>`; },

  plus: () => `<section class="card"><h1>Plus</h1></section>
      <section class="card nav"><h2>🎮 Jeux</h2>
        <a href="#/jeux"><i>📚</i><span>Jeux et règles</span><u>›</u></a><a href="#/historique"><i>📜</i><span>Historique</span><u>›</u></a></section>
      <section class="card nav"><h2>📊 Mes résultats</h2>
        <a href="#/stats"><i>📊</i><span>Statistiques</span><u>›</u></a><a href="#/succes"><i>🏆</i><span>Succès</span><u>›</u></a></section>
      <section class="card nav"><h2>🌍 Communauté</h2>
        <a href="#/joueurs"><i>🧑‍🤝‍🧑</i><span>Joueurs</span><u>›</u></a><a href="#/general"><i>🌍</i><span>Classement général</span><u>›</u></a><a href="#/compte"><i>👥</i><span>Mon compte</span><u>›</u></a></section>
      <section class="card nav"><h2>🛠️ Application</h2>
        <a href="#/parametres"><i>⚙️</i><span>Paramètres</span><u>›</u></a><a href="#/aide"><i>💡</i><span>Aide et nouveautés</span><u>›</u></a></section>`,

  compte: () => {
    if (!Cloud.enabled()) return `${backPlus}<section class="card"><h1>👥 Comptes joueurs</h1><p>Les comptes ne sont pas encore activés sur cette installation. Ton jeu fonctionne normalement, avec les données gardées sur ce téléphone.</p></section>`;
    if (Cloud.active() && Cloud.resetMode) return `${backPlus}<section class="card"><h1>🔑 Nouveau mot de passe</h1>
      <p>Tu es connecté grâce au lien reçu par e-mail. Choisis un nouveau mot de passe.</p>
      <label for="cNew">Nouveau mot de passe</label><input id="cNew" type="password" placeholder="6 caractères minimum" autocomplete="new-password">
      <p id="cMsg" role="status"><small>${E(Cloud.msg || "")}</small></p>
      <button class="btn main" data-a="cnewpw">✅ Enregistrer</button> <button class="btn" data-a="cskippw">Plus tard</button></section>`;
    if (Cloud.active()) return `${backPlus}<section class="card"><h1>👤 Mon compte</h1>
      <div class="row"><span>Pseudo</span><b>${E(Cloud.pseudo())}</b></div>
      <div class="row"><span>Sauvegarde</span><b>${Core.server === false ? "📱 Hors ligne (envoi au retour du réseau)" : "☁️ En ligne"}</b></div>
      <small>Tes parties, favoris, profil et records sont rattachés à ton compte : retrouve-les sur n'importe quel téléphone en te connectant.</small>
      <section class="card" style="margin:10px 0"><h2>✉️ E-mail de récupération</h2><p class="hint">Facultatif : avec un e-mail, tu pourras retrouver ton mot de passe si tu l'oublies. <b>Ensuite, tu te connecteras avec cet e-mail</b> (ton pseudo reste ton nom dans l'appli).</p>
        <input id="cAddMail" type="email" placeholder="ton@email.com" autocomplete="email" autocapitalize="off"><p id="cMsg" role="status"><small>${E(Cloud.msg || "")}</small></p>
        <button class="btn" data-a="caddmail">✉️ Ajouter mon e-mail</button></section>
      <a class="btn main" href="#/general">🌍 Classement général</a>
      <button class="btn" data-a="sync">🔄 Synchroniser maintenant</button>
      <button class="btn" data-a="logout">🚪 Se déconnecter</button></section>`;
    return `${backPlus}<section class="card"><h1>👥 Mon compte</h1>
      <p>Crée ton compte pour retrouver tes parties sur tous tes appareils et apparaître au classement général.</p>
      <label for="cPseudo">Pseudo (ou e-mail pour te connecter)</label><input id="cPseudo" placeholder="Ton pseudo" autocomplete="username" autocapitalize="off" maxlength="60">
      <label for="cPass" style="margin-top:12px">Mot de passe</label><input id="cPass" type="password" placeholder="6 caractères minimum" autocomplete="current-password">
      <label for="cMail" style="margin-top:12px">E-mail <small>(facultatif, pour retrouver ton mot de passe)</small></label><input id="cMail" type="email" placeholder="ton@email.com" autocomplete="email" autocapitalize="off">
      <p id="cMsg" role="status"><small>${E(Cloud.msg || "")}</small></p>
      <button class="btn main" data-a="login">🔑 Se connecter</button>
      <button class="btn" data-a="signup">✨ Créer mon compte</button>
      <button class="btn" data-a="cforgot">❓ Mot de passe oublié</button>
      <small>Tes données d'avant la connexion sur ce téléphone seront rattachées à ton compte.</small></section>`;
  },

  joueur: () => {
    const key = decodeURIComponent(location.hash.slice(2).split("/")[1] || ""), raw = key.replace(/^[un]:/, "");
    let c = key.startsWith("u:") ? (Cloud.board || []).find(p => p.user_id === raw) : cloudOf(raw), uid = key.startsWith("u:") ? raw : c && c.user_id;
    if (Cloud.active() && uid && uid === Cloud.session().uid) { setTimeout(() => { location.hash = "#/profil"; }); return ""; }
    if (!key.startsWith("u:") && isMe(raw)) { setTimeout(() => { location.hash = "#/profil"; }); return ""; }
    if (key.startsWith("u:") && !c) return `${backTo}<section class="card empty"><h1>👤 Joueur</h1><p>${Cloud.boardErr || (Cloud.active() ? "Chargement du profil…" : "Connecte-toi pour voir les profils des joueurs.")}</p>${Cloud.active() ? "" : `<a class="btn main" href="#/compte">👥 Me connecter</a>`}</section>`;
    if (!c) {                                     // joueur sans compte : profil construit avec les parties de ce téléphone
      const nom = (S.hist.flatMap(p => p.joueurs).find(n => Core.norm(n) === Core.norm(raw)) || raw).trim();
      return joueurView(nom, face(nom).replace(/^<span[^>]*>|<\/span>$/g, ""), S.hist, null, `<p><small>Pas de compte : stats calculées avec les parties enregistrées sur ce téléphone.</small></p>`) ;
    }
    const nom = (c.stats && c.stats.nom) || c.pseudo, cache = Cloud.pc[c.user_id];
    if (!cache || (!cache.busy && Date.now() - cache.t > 20000)) Cloud.loadPlayer(c.user_id, nom).then(() => { if (S.page === "joueur" && !typing()) draw(); });
    const k = Core.norm(nom), mine = S.hist.filter(p => p.joueurs.some(n => Core.norm(n) === k)), seen = new Set(), parties = [...((cache && cache.parties) || []), ...mine].filter(p => !seen.has(p.id) && seen.add(p.id));
    const pg = m => c.stats && c.stats[m] ? c.stats[m].pg : null;
    const info = `<p><small>${E(c.pseudo)} · compte ScoreMaster${c.updated_at ? " · vu le " + dateFr(c.updated_at) : ""}</small></p>${!cache || cache.busy && !parties.length ? `<p><small>⏳ Chargement de ses parties…</small></p>` : ""}${cache && cache.err ? `<p><small>${E(cache.err)}</small></p>` : ""}`;
    return joueurView(nom, avHtml(c), parties, Cloud.board, info);
  },

  joueurs: () => {
    const rows = [], seen = new Set(), me = Cloud.active() ? Cloud.session().uid : null;
    (Cloud.active() ? Cloud.board || [] : []).forEach(p => {
      const nom = (p.stats && p.stats.nom) || p.pseudo; seen.add(Core.norm(nom)); seen.add(Core.norm(p.pseudo));
      const a = p.stats && p.stats.cartes, b = p.stats && p.stats.autres;
      rows.push({ nom: p.pseudo, av: avHtml(p), href: p.user_id === me ? "#/profil" : "#/joueur/u:" + p.user_id, pg: (a ? a.pg : 0) + (b ? b.pg : 0), sub: `${a ? "🃏 " + a.pg + " ⭐" : ""}${a && b ? " · " : ""}${b ? "🎲 " + b.pg + " ⭐" : ""}` || "Pas encore classé", acc: true, me: p.user_id === me });
    });
    Core.stats(S.hist).forEach(x => { if (seen.has(Core.norm(x.nom))) return; rows.push({ nom: x.nom, av: null, href: pHref(x.nom), pg: x.pg, sub: `${x.jouees} partie(s) · ${x.victoires} 🏆`, acc: false, me: isMe(x.nom) }); });
    known().forEach(n => { const key = Core.norm(n); if (!seen.has(key) && !rows.some(r => Core.norm(r.nom) === key)) rows.push({ nom: n, av: null, href: pHref(n), pg: 0, sub: "Pas encore classé", acc: false, me: isMe(n) }); });
    rows.sort((a, b) => b.pg - a.pg || a.nom.localeCompare(b.nom));
    return `${backPlus}<section class="card"><h1>🧑‍🤝‍🧑 Joueurs</h1><p><small>Touche un joueur pour voir son profil, ses stats et toutes ses parties. 🌐 = joueur avec un compte.</small></p>
      ${Cloud.active() ? "" : `<p><small>Connecte-toi pour voir aussi tous les joueurs ayant un compte.</small></p><a class="btn" href="#/compte">👥 Me connecter</a>`}
      <div class="list">${rows.map(r => `<a class="row plrow ${r.me ? "me" : ""}" href="${r.href}"><span>${r.av ? `<span class="av mini ${avc(r.nom)}">${r.av}</span>` : face(r.nom)} <b class="nmc ${avc(r.nom)}">${E(r.nom)}</b>${r.acc ? " 🌐" : ""}${r.me ? " (toi)" : ""}<br><small>${E(r.sub)}</small></span><b>${r.pg} ⭐ ›</b></a>`).join("") || `<p class="empty">Aucun joueur pour l'instant.</p>`}</div>${Cloud.boardErr && !Cloud.board ? `<small>${E(Cloud.boardErr)}</small>` : ""}</section>`;
  },

  parjeu: () => {
    const m = Core.mode(), c = {}; histFiltered().forEach(p => { c[p.jeu] = c[p.jeu] || { n: 0, last: 0 }; c[p.jeu].n++; c[p.jeu].last = Math.max(c[p.jeu].last, new Date(p.date).getTime()); });
    const rows = Object.entries(c).sort((x, y) => y[1].n - x[1].n || y[1].last - x[1].last);
    return `<a class="back" href="#/classement">← Classement</a><section class="card"><h1>🎮 Classement par jeu ${MODES[m].emoji}</h1><p><small>Choisis un jeu pour voir qui est le meilleur à ce jeu. Seuls les jeux déjà joués apparaissent.</small></p>
      <div class="list">${rows.map(([j, v]) => { const g = gameOf(j); return `<a class="row plrow" href="${gameHref(j)}"><span>${g ? g.emoji : "✏️"} <b>${E(j)}</b><br><small>${v.n} partie(s) · dernière le ${dateFr(v.last)}</small></span><b>🏅 ›</b></a>`; }).join("") || `<p class="empty">Termine une partie pour voir apparaître les jeux.</p>`}</div></section>`;
  },

  jeu: () => {
    const id = decodeURIComponent(location.hash.slice(2).split("/")[1] || ""), g = findGame(id);
    if (!g) return `<a class="back" href="#/parjeu">← Par jeu</a><section class="card empty"><p>Jeu introuvable.</p></section>`;
    const gc = Cloud.active() ? Cloud.gc[g.name] : null;
    if (Cloud.active() && (!gc || (!gc.busy && Date.now() - gc.t > 20000))) Cloud.loadGame(g.name).then(() => { if (S.page === "jeu" && !typing()) draw(); });
    const seen = new Set(), parties = [...(gc ? gc.parties : []), ...S.hist].filter(p => p.fini && p.jeu === g.name && !seen.has(p.id) && seen.add(p.id));
    const low = !!g.low, best = {}, recs = [];
    parties.forEach(p => { const t = Core.totals(p); p.joueurs.forEach((n, i) => { const k = Core.norm(n); if (!k) return; const b = best[k] || (best[k] = { n: 0, sum: 0, best: null });
      b.n++; b.sum += t[i]; if (b.best === null || (low ? t[i] < b.best : t[i] > b.best)) b.best = t[i]; recs.push({ nom: n, score: t[i], date: p.date, n: p.joueurs.length }); }); });
    const st = Core.stats(parties).sort(SORT[S.sort]), val = x => S.sort === "vic" ? x.victoires + " 🏆" : S.sort === "taux" ? x.taux + " %" : x.pg + " ⭐";
    const top = recs.filter(r => r.n > 1 || g.solo).sort((x, y) => low ? x.score - y.score : y.score - x.score).slice(0, 5), recent = [...parties].sort((x, y) => new Date(y.date) - new Date(x.date)).slice(0, 5);
    const solo = Core.best(g.id);
    return `<a class="back" href="#/parjeu">← Par jeu</a><section class="card"><h1>${g.emoji} ${E(g.name)}</h1>
      <div class="kpis"><div><b>${parties.length}</b><small>parties</small></div><div><b>${st.length}</b><small>joueurs</small></div><div><b>${top[0] ? top[0].score : "—"}</b><small>${low ? "meilleur (le plus bas)" : "meilleur score"}</small></div></div>
      ${solo !== null ? `<div class="row"><span>🏅 Mon record solo</span><b>${solo}</b></div>` : ""}
      ${gc && gc.busy && !gc.parties.length ? `<small>⏳ Chargement des parties de tous les comptes…</small>` : ""}${gc && gc.err ? `<small>${E(gc.err)}</small>` : ""}
      <a class="btn" href="#/jeux">📖 Règles du jeu</a></section>
    <section class="card"><h2>🏅 Meilleurs joueurs</h2>${chipRow(SORTS, "sort", S.sort)}<div class="list">${st.map((x, k) => { const b = best[Core.norm(x.nom)] || {}; return `<a class="row plrow ${isMe(x.nom) ? "me" : ""}" href="${pHref(x.nom)}"><span>${["🥇", "🥈", "🥉"][k] || k + 1 + "."} ${face(x.nom)} <b>${E(x.nom)}</b>${isMe(x.nom) ? " (toi)" : ""}<br><small>${x.jouees} partie(s) · ${x.victoires} 🏆 · ${x.taux} %${b.n ? " · meilleur " + b.best + " · moy. " + Math.round(b.sum / b.n) : ""}</small></span><b>${val(x)} ›</b></a>`; }).join("") || `<p class="empty">Aucune partie terminée à ce jeu.</p>`}</div></section>
    ${top.length ? `<section class="card"><h2>🏆 Records</h2>${top.map((r, k) => `<div class="row"><span>${["🥇", "🥈", "🥉"][k] || k + 1 + "."} ${plink(r.nom)} <small>${dateFr(r.date)}</small></span><b>${r.score}</b></div>`).join("")}</section>` : ""}
    ${recent.length ? `<section class="card"><h2>🕒 Dernières parties</h2>${recent.map(p => `<div class="row"><span>${dateFr(p.date)} · ${E(p.joueurs.join(", "))}</span><b>🏆 ${E(Core.ranking(p)[0].nom)}</b></div>`).join("")}</section>` : ""}`;
  },

  general: () => {
    const mode = Core.mode();
    if (!Cloud.enabled()) return `${backPlus}<section class="card"><h1>🌍 Classement général</h1><p>Les comptes ne sont pas activés sur cette installation.</p></section>`;
    if (!Cloud.active()) return `${backPlus}<section class="card"><h1>🌍 Classement général</h1><p>Connecte-toi pour voir le classement de tous les joueurs.</p><a class="btn main" href="#/compte">👥 Me connecter</a></section>`;
    if (Date.now() - Cloud.boardT > 15000) Cloud.loadBoard().then(() => { if (S.page === "general" && !typing()) draw(); });
    const me = Cloud.session().uid, rows = (Cloud.board || []).filter(p => p.stats && p.stats[mode]).sort((a, b) => b.stats[mode].pg - a.stats[mode].pg);
    return `${backPlus}<section class="card"><h1>🌍 Classement général ${MODES[mode].emoji}</h1><p><small>Tous les joueurs ayant un compte · mode ${MODES[mode].nom}. Touche un joueur pour voir son profil et toutes ses parties.</small></p><div class="row2"><a class="btn" href="#/parjeu">🎮 Par jeu</a><a class="btn" href="#/joueurs">👥 Joueurs</a></div>
      <div class="list">${rows.map((p, k) => { const s = p.stats[mode]; return `<a class="row plrow ${p.user_id === me ? "me" : ""}" href="${p.user_id === me ? "#/profil" : "#/joueur/u:" + p.user_id}"><span>${["🥇", "🥈", "🥉"][k] || k + 1 + "."} ${avHtml(p)} <b>${E(p.pseudo)}</b>${p.user_id === me ? " (toi)" : ""}<br><small>${p.stats.lvl ? "🎮 Niv. " + p.stats.lvl + " · " : ""}${s.niveau ? s.niveau.emoji + " " + s.niveau.nom + " · " : ""}${s.jouees} partie(s) · ${s.victoires} 🏆</small></span><b>${s.pg} ⭐ ›</b></a>`; }).join("") || `<p class="empty">${Cloud.boardT && !Cloud.board ? (Cloud.boardErr || "Chargement…") : "Personne n'est encore classé : termine une partie !"}</p>`}</div>
      ${Cloud.boardErr && Cloud.board ? `<small>${E(Cloud.boardErr)}</small>` : ""}</section>`;
  },


  stats: () => {
    const done = histFiltered(), all = Core.stats(S.hist, Core.mode()), days = [...Array(7)].map((_, k) => { const d = new Date(); d.setDate(d.getDate() - (6 - k)); return d; });
    const perDay = days.map(d => done.filter(p => new Date(p.date).toDateString() === d.toDateString()).length), mx = Math.max(1, ...perDay);
    const games = {}; done.forEach(p => games[p.jeu] = (games[p.jeu] || 0) + 1);
    const top = Object.entries(games).sort((a, b) => b[1] - a[1]).slice(0, 6), tm = Math.max(1, ...top.map(x => x[1]));
    const rounds = done.reduce((t, p) => t + p.manches.length, 0);
    return `${backPlus}<section class="card"><h1>📊 Statistiques</h1><p>Parties du mode ${MODES[Core.mode()].emoji} <b>${MODES[Core.mode()].nom}</b> uniquement.</p>
      <div class="kpis"><div><b>${done.length}</b><small>parties</small></div><div><b>${all.length}</b><small>joueurs</small></div><div><b>${rounds}</b><small>manches</small></div></div></section>
      <section class="card"><h2>📅 7 derniers jours</h2><div class="bars7">${perDay.map((n, k) => `<div><i style="height:${Math.max(6, Math.round(100 * n / mx))}%" class="${n ? "" : "z"}"><u>${n || ""}</u></i><small>${days[k].toLocaleDateString("fr-FR", { weekday: "short" }).slice(0, 3)}</small></div>`).join("")}</div></section>
      <section class="card"><h2>🎮 Jeux les plus joués</h2>${top.map(([n, c]) => `<div class="h2h"><div class="h2ht"><b>${E(n)}</b><small>${c} partie${c > 1 ? "s" : ""}</small></div><div class="h2hb ok"><i style="width:${Math.round(100 * c / tm)}%"></i></div></div>`).join("") || `<p class="empty">Aucune partie pour l'instant.</p>`}</section></section>`;
  },

  succes: () => {
    const me = Core.me(), all = Core.stats(S.hist), rang = all.findIndex(x => Core.norm(x.nom) === Core.norm(me.nom)), st = all[rang];
    if (!st) return `${backPlus}<section class="card empty"><h1>🏆 Succès</h1><p>${me.nom ? "Termine une partie sous le nom <b>" + E(me.nom) + "</b> pour débloquer tes premiers succès." : "Crée ton profil pour débloquer des succès."}</p><a class="btn main" href="${me.nom ? "#/nouvelle" : "#/profil"}">${me.nom ? "🎮 Jouer maintenant" : "👤 Créer mon profil"}</a></section>`;
    const bs = Core.badges(st, rang, Core.extras(S.hist, me.nom)), got = bs.filter(x => x[3]).length, cat = location.hash.split("/")[2];
    const card = ([e, n, d, ok, pr, c6, rar]) => `<div class="a ${ok ? "ok" : ""} rar${rar || 0}"><span>${e}</span><b>${n}</b><small>${d}</small><small class="rtag" style="--rc:${typeof Aventure !== "undefined" ? Aventure.RAR[rar || 0][1] : "#9aa3b2"}">${typeof Aventure !== "undefined" ? Aventure.RAR[rar || 0][0] + " · +" + Aventure.XPA[rar || 0] + " XP" : ""}</small>${ok ? `<small class="gain">✔ Débloqué</small>` : `<div class="bar"><i style="width:${Math.min(100, Math.round(100 * pr[0] / pr[1]))}%"></i></div><small>${pr[0]} / ${pr[1]}</small>`}</div>`;
    const c = Core.ACH_CATS.find(x => x[0] === cat);
    if (c) { const l = bs.filter(x => x[5] === cat), g = l.filter(x => x[3]).length;
      return `<a class="back" href="#/succes">← Succès</a><section class="card"><h1>${c[1]} ${c[2]}</h1><p><b>${g}</b> sur ${l.length} débloqué${g > 1 ? "s" : ""}</p><div class="bar big"><i style="width:${Math.round(100 * g / l.length)}%"></i></div></section><div class="ach">${l.map(card).join("")}</div>`; }
    // à venir : les 3 succès non débloqués les plus avancés
    const next = bs.filter(x => !x[3] && x[5] !== "secrets").sort((a, b) => b[4][0] / b[4][1] - a[4][0] / a[4][1]).slice(0, 3);
    return `${backPlus}<section class="card"><h1>🏆 Succès</h1><p><b>${got}</b> débloqué${got > 1 ? "s" : ""} sur ${bs.length}</p><div class="bar big"><i style="width:${Math.round(100 * got / bs.length)}%"></i></div></section>
      ${next.length ? `<section class="card"><h2>🎯 Bientôt débloqués</h2><div class="ach one">${next.map(card).join("")}</div></section>` : `<section class="card"><h2>🎉 Tout est débloqué !</h2><p>Bravo, tu as tous les succès.</p></section>`}
      <section class="card nav"><h2>Par catégorie</h2>${Core.ACH_CATS.map(([k, e, t]) => { const l = bs.filter(x => x[5] === k), g = l.filter(x => x[3]).length; return `<a href="#/succes/${k}"><i>${e}</i><span>${t}</span><b>${g}/${l.length}</b><u>›</u></a>`; }).join("")}</section>`;
  },

  aide: () => {
    const sub = decodeURIComponent(location.hash.slice(2).split("/")[1] || ""), V = Core.VERSION;
    const P = {
      gloire: ["⭐", "Comment fonctionne la gloire ?", `<p>+2 par partie jouée.</p><p>Victoire : +8, plus +2 par adversaire (maximum 8).</p><p>Égalité en tête : la moitié d'une victoire. 2e place à 3 joueurs ou plus : +1 par joueur.</p><p>Série de victoires : +2 de plus à chaque victoire d'affilée (maximum +10).</p>`],
      niveaux: ["🎖️", "Rangs de Gloire", `<p>Tes points de gloire ⭐ font monter ton rang. ${Core.LEVELS.length} rangs à conquérir ! Les ligues (Bronze à Diamant) se jouent en 3 divisions : III, puis II, puis I.</p>` + Core.LEVELS.map((l, k) => `<div class="row rkrow rk${Math.min(5, Math.floor(l[0] >= 100000 ? 5 : l[0] >= 17000 ? 4 : l[0] >= 2400 ? 3 : l[0] >= 360 ? 2 : l[0] >= 60 ? 1 : 0))}"><span class="rke">${l[2]}</span><span><b>${l[1]}</b><small>${l[3] || ""}</small></span><b class="rkp">${l[0]} ⭐</b></div>`).join("")],
      grades: ["🧬", "Grades d'Aventure", `<p>Chaque niveau d'Aventure demande plus d'XP que le précédent (jusqu'au niveau 150). Environ tous les 2 à 5 niveaux, tu gagnes un nouveau grade : ceintures, dan, métiers du jeu… puis, après le niveau 99, les Prestiges !</p>` + (window.AV_GRADES || []).map(g => `<div class="row"><span>${g[2]} <b>${g[1]}</b><small>${g[3]}</small></span><b>niv. ${g[0]}</b></div>`).join("")],
      limites: ["📏", "Limites de points par manche", `<p>Au début d'une partie, la limite se règle toute seule d'après les règles du jeu (ou à la main).</p><p>Au-dessus de la limite, la manche est refusée : c'est surtout une protection contre les fautes de frappe.</p><p>Un « score inhabituel » demande seulement une confirmation.</p><p>Les jeux sans plafond dans leurs règles n'ont pas de limite automatique : tu peux en fixer une à la main.</p>`],
      succes: ["🏆", "Les succès", `<p>${Core.badges({ jeux: {}, vic: {}, pg: 0, jouees: 0, victoires: 0, meilleureSerie: 0, multi: 0 }, -1, {}).length} succès à débloquer, rangés par catégorie (menu Plus › Succès).</p><p>À la fin d'une partie, les succès débloqués s'affichent sur l'écran de fin.</p><p>Tu peux aussi voir les succès des autres joueurs sur leur profil.</p>`],
      aventure: ["🧬", "L'Aventure : niveaux, XP et quêtes", `<p>Chaque partie rapporte de l'XP : partie terminée +10, manche +3, victoire +25, podium +10, nouveau jeu +15, jour de jeu +10 (plus un bonus de série).</p><p>3 quêtes par jour (+20 XP chacune, +30 si tu les fais toutes) et 1 quête de la semaine (+100 XP). Elles sont les mêmes sur tous les appareils.</p><p>Les succès ont une rareté : commun, rare, épique, légendaire. Plus ils sont rares, plus ils donnent d'XP.</p><p>Tout est recalculé depuis tes parties : si tu les réimportes, ton niveau revient.</p><p>Retrouve-les sur l'accueil et dans Plus › L'Aventure.</p>`],
      joueurs: ["👥", "Noms des joueurs et comptes", `<p>À la création d'une partie, écris le nom du joueur à la main, ou choisis-le dans la liste 👤 s'il est déjà enregistré (parties précédentes ou comptes).</p><p>Si le nom écrit est le pseudo d'un joueur qui a un compte, la partie compte aussi pour lui : stats, classement et profil.</p><p>Après avoir créé ton compte, Plus › Mon compte › « Retrouver mes parties » récupère les parties où ton nom apparaît.</p>`],
      regles: ["🧩", "Règles supplémentaires", `<p>Sur un jeu qui a des variantes, coche toutes celles que tu veux : elles se cumulent.</p><p>Le champ « Autre règle » ajoute une règle libre au nom de la partie.</p><p>L'objectif de points se règle tout seul selon les règles cochées. Tu peux le changer à la main.</p>`],
      soiree: ["🎉", "Soirées et outils", `<p>« Que jouer ce soir ? » propose des jeux selon le nombre de joueurs, l'ambiance, la durée et le type de jeu.</p><p>Outils de soirée : équipes au hasard, tournoi à élimination directe (sauvegardé), gage au hasard.</p><p>Jeux coopératifs : on te demande à la fin si l'équipe a gagné ou perdu.</p><p>Mode TV, minuteur et donneur sont dans la page de la partie.</p>`],
      astuces: ["🧭", "Astuces", `<p>⭐ sur un jeu = favori, il passe en tête de liste.</p><p>Les noms récents se remplissent d'un appui.</p><p>Dans le tableau, la colonne Σ manche donne le total de chaque manche.</p><p>Les couleurs des courbes se changent en touchant la pastille du joueur.</p><p>« Annuler la dernière manche » corrige une faute de saisie.</p><p>Touche une manche du tableau pour la modifier.</p><p>Les boutons − et + changent le score de 1.</p>`],
      nouveautes: ["🆕", "Nouveautés de la v" + V, `<h3>Dernières nouveautés (v2.121)</h3><p>🔒 <b>Transfert de parties sécurisé</b> : « Retrouver mes parties » et « Changer un nom dans mes parties » refusent maintenant les noms qui sont le pseudo d'un autre joueur. Tu ne peux récupérer que tes propres parties (limites par jour, confirmation avant de récupérer).</p><p>💡 « Aide et nouveautés » ouvre bien l'aide (elle ouvrait par erreur le guide des événements, qui a son propre bouton « Guide » dans l'écran Événement).</p><p>🧩 Les règles supplémentaires (variantes) s'affichent à nouveau correctement sur téléphone.</p><p>🛠️ Mode admin : menu rangé par thèmes, page Visiteurs (nouveau / déjà venu / IP partagée), fiches de comptes complètes, bannissement, mot de passe temporaire, annulation des modifications, vérification de l'installation.</p><h3>Plus anciennes</h3><p><b>v2.22</b> : 66 cadres de profil équipables (formes, anneaux animés, effets), 10 ambiances animées, titres colorés selon leur rareté, rangs de Gloire en cartes colorées, bouton pour tout retirer, renommer un nom dans ses parties, classement commun à tous les comptes, mode fluide amélioré, alerte « Nouveau cadre débloqué ».</p><p>Site réorganisé : Plus = 5 rubriques (Jouer, Jeux et parties, Mes résultats, Entre amis, Application), chacune avec sa page et des descriptions.</p><p>Recherche d'une page dans Plus, bouton retour vers la bonne rubrique, raccourcis sur l'accueil.</p><p>Noms des joueurs : écris-les à la main ou choisis un joueur déjà enregistré dans la liste 👤.</p><p>Le champ « joueurs de chaque équipe » a été retiré de la création de partie.</p><p>Liaison automatique avec les comptes quand le nom écrit est un pseudo existant.</p><p>Divisions III, II, I dans les ligues, cadres d'avatar selon ta ligue, vitrine de profil, rivalités (Némésis, revanche), saisons mensuelles, alerte « Nouveau titre ! » en fin de partie.</p><p>Plus de rangs de Gloire (51, des ligues Bronze à Diamant aux titres de Grand Maître), plus de grades d'Aventure (ceintures et dan) et des Prestiges jusqu'au niveau 150.</p><p>Titres équipables : chaque rang, grade et succès donne un titre à porter à côté de ton nom (Plus › Mes résultats › Titres).</p><p>L'Aventure : niveaux, XP, quêtes et plus de 80 succès avec raretés.</p><p>Règles supplémentaires cumulables et objectif de points automatique.</p><p>Plus de 330 jeux, outils de soirée, tournoi, mode TV, Elo par jeu.</p><p>Export de toutes les données et récupération de ses parties après création du compte.</p>`]
    };
    if (window.SM_ADM && SM_ADM.on && SM_ADM.on()) P.admin = ["🛠️", "Guide du mode admin", `<p>Le mode admin s\'active avec l\'interrupteur de la page 🛠 Mode admin. Il se verrouille tout seul après 30 minutes sans rien toucher, ou tout de suite avec « 🔒 Verrouiller ».</p><h3>Le menu</h3><p>Les pages sont rangées par thèmes : Comptes et joueurs, Suivi et sécurité, Événements et annonces, Mes données, Outils, Zone sensible. La barre en haut cherche une page ; « Récents » rappelle les 4 dernières.</p><h3>Fiches des comptes</h3><p>Liste avec recherche (pseudo, e-mail, identifiant), filtres et tri. Cases à cocher pour agir en groupe : activer, bannir, copier les e-mails, exporter en CSV. Chaque fiche permet de changer le pseudo, l\'e-mail ou l\'avatar, de modifier les réglages, les statistiques, la gloire et les parties, d\'activer le compte et de le bannir. ↩️ « Annuler une modification » remet l\'ancienne valeur (8 dernières, gardées sur cet appareil).</p><h3>Mots de passe</h3><p>Personne ne peut voir un mot de passe, pas même toi : Supabase n\'en garde qu\'une empreinte chiffrée. Pour dépanner quelqu\'un, utilise « 🎲 Générer un mot de passe temporaire » : il s\'affiche une seule fois, à donner à la personne.</p><h3>Bannir</h3><p>Le bannissement agit à deux niveaux : la liste « Bannis » de l\'appli et la connexion Supabase (si <code>supabase-admin-securite.sql</code> est installé). Les administrateurs sont protégés. Une confirmation à taper (BANNIR) évite les erreurs.</p><h3>Visiteurs</h3><p>Chaque appareil qui ouvre l\'appli est compté. La page indique 🆕 nouveau (première visite il y a moins de 24 h), 🔁 déjà venu (nombre de visites), ⚠️ IP partagée avec un autre visiteur ou compte (peut être une famille ou un même réseau) et 📱 compte utilisé sur plusieurs appareils.</p><h3>Suivi</h3><p>« Tableau de bord » = ce qu\'il y a à faire (signalements, retours, scores suspects). « Comptes et activité » = inscriptions, actifs, parties, jeux les plus joués. « Journal d\'audit » = toutes les actions sensibles, filtrables et exportables.</p><h3>Mon compte — mode test</h3><p>Change l\'affichage de tes propres statistiques (gloire, parties, victoires, niveau) pour tester. Rien n\'est effacé et « Tout remettre à zéro » rétablit tout ; la case « Publier » les montre aussi aux autres.</p><h3>Si quelque chose ne marche pas</h3><p>Ouvre « 🩺 Vérifier l\'installation » : elle teste chaque fonction Supabase et donne le SQL à coller pour celles qui manquent. Tes suivis ⭐ et notes 📝 se sauvegardent dans « 💾 Sauvegarde admin ».</p>`];
    if (P[sub]) { const [e, t, h] = P[sub]; return `<a class="back" href="#/aide">← Aide</a><section class="card"><h1>${e} ${t}</h1>${h}</section>`; }
    return `${backPlus}<section class="card"><h1>💡 Aide et nouveautés</h1><p>ScoreMaster v${V}</p></section>
      <section class="card"><input id="qa" type="search" placeholder="Chercher dans l'aide…" aria-label="Chercher dans l'aide" autocomplete="off"></section>
      <section class="card nav" id="alist">${Object.entries(P).map(([k, [e, t, h]]) => `<a href="#/aide/${k}" data-t="${E(Core.norm(t + " " + String(h).replace(/<[^>]+>/g, " ")))}"><i>${e}</i><span>${t}</span><u>›</u></a>`).join("")}</section>
      <section class="card empty" id="anone" hidden><p>Rien dans l'aide pour cette recherche.</p><a class="btn" href="#/jeux">🎲 Chercher un jeu</a></section>`;
  },

  jeux: () => {
    const gameDetail = g => `<details><summary>${g.emoji} ${E(g.name)} <small>· ${g.solo ? "solo" : nbJoueurs(g)}${g.play ? " · ▶️ jouable" : ""}</small></summary>
        ${[...(g.rules || []), ...(g.scoring || []), ...(g.winner || [])].map(x => `<p>${E(x)}</p>`).join("")}
        ${(g.variants || []).map(x => `<p>🧩 <b>${E(x[0])}</b> : ${E(x[1])}</p>`).join("")}
        ${(l => l ? `<p>📏 Limite par manche (automatique) : <b>${l} points</b></p>` : "")(limiteAuto(g, null, g.dp || 2))}
        <div class="row2"><button class="btn" data-a="play" data-v="${g.id}">🎮 Jouer</button><a class="btn" href="#/jeu/${g.id}">🏅 Classement</a></div></details>`;
    window.jeuxSearchHtml = q => { const n = Core.norm(q); if (!n) return ""; const r = gamesOf(Core.mode()).filter(g => !g.id.startsWith("libre") && Core.norm(g.name + " " + g.cat).includes(n)).slice(0, 40); return r.length ? `<section class="card"><h2>${r.length} résultat${r.length > 1 ? "s" : ""}</h2>${r.map(gameDetail).join("")}</section>` : `<section class="card empty"><p>Aucun jeu trouvé.</p></section>`; };
    const m = Core.mode(), games = gamesOf(m).filter(g => !g.id.startsWith("libre")), cats = [...new Set(games.map(g => g.cat))];
    const sub = decodeURIComponent(location.hash.slice(2).split("/")[1] || ""), cat = cats.find(c => c === sub);
    if (cat) {
      return `<a class="back" href="#/jeux">← Jeux et règles</a><section class="card"><h1>${MODES[m].emoji} ${E(cat)}</h1><p>${games.filter(g => g.cat === cat).length} jeux</p></section>
        <section class="card">${games.filter(g => g.cat === cat).map(gameDetail).join("")}</section>`;
    }
    return `${backPlus}<section class="card"><h1>${MODES[m].emoji} Jeux et règles</h1><p>${games.length} jeux en mode ${MODES[m].nom}, rangés par catégorie. Change de mode avec le bouton du haut.</p>
      <input id="qj" type="search" placeholder="🔎 Chercher un jeu…" autocomplete="off"></section><div id="jres"></div>
      <section class="card nav" id="jcats">${cats.map(c => `<a href="#/jeux/${encodeURIComponent(c)}"><i>${games.find(g => g.cat === c).emoji}</i><span>${E(c)}</span><b>${games.filter(g => g.cat === c).length}</b><u>›</u></a>`).join("")}</section>`;
  },

  partie: () => {
    const p = S.cur; if (!p) return `${back}<section class="card empty"><p>Aucune partie en cours.</p></section>`;
    const t = Core.totals(p), lead = p.manches.length ? Core.leaders(p) : [], rank = Core.ranking(p), max = Math.max(1, ...t.map(Math.abs));
    const ed = S.edit, val = i => ed !== null ? p.manches[ed][i] : "";
    return `${back}<section class="card"><h1>${p.emoji} ${E(p.jeu)}</h1>
      <p>${MODES[p.mode || "cartes"].emoji} ${MODES[p.mode || "cartes"].nom}${p.variante ? " · 🧩 " + E(p.variante) : ""}${p.target ? " · objectif " + p.target + " pts" : ""}${p.limite ? " · 📏 max " + p.limite + " pts par manche" : ""}${p.low ? " · le plus petit score gagne" : ""}</p>
      ${Core.targetReached(p) ? `<div class="alert">🎯 Objectif atteint : tu peux terminer la partie.</div>` : ""}</section>
    <section class="card live" id="live"><div class="lv">${p.joueurs.map((n, i) => { const rk = rank.findIndex(x => x.nom === n), lm = p.manches.length ? Number(p.manches[p.manches.length - 1][i]) || 0 : 0, pc = p.target ? Math.max(0, Math.min(100, Math.round(100 * Math.abs(t[i]) / p.target))) : 0;
      return `<div class="lt ${lead.includes(i) ? "first" : ""}" data-i="${i}" data-t="${t[i]}"><span class="lm">${[ "🥇", "🥈", "🥉" ][rk] || rk + 1}</span><b class="ln">${E(n)}</b><strong class="lsc">${t[i]}</strong><small class="ld ${lm > 0 ? "up" : lm < 0 ? "dn" : ""}">${p.manches.length ? (lm > 0 ? "▲ +" : lm < 0 ? "▼ " : "• ") + lm : "—"}</small><small class="pv"></small>${p.target ? `<div class="bar"><i style="width:${pc}%"></i></div>` : ""}</div>`; }).join("")}</div>
      <p class="lr"><small>Manche ${ed !== null ? ed + 1 : p.manches.length + 1}${p.target ? " · objectif " + p.target : ""}</small></p></section>
    <section class="card"><h2>📋 Tableau des scores</h2><div class="scroll"><table class="tbl">
      <thead><tr><th>#</th>${p.joueurs.map(n => `<th>${E(n)}</th>`).join("")}<th class="rt" title="Total de la manche">Σ manche</th></tr></thead>
      <tbody>${p.manches.map((m, r) => `<tr data-a="edit" data-v="${r}" class="${ed === r ? "on" : ""}${r === p.manches.length - 1 && ed === null ? " newest" : ""}"><th>${r + 1}</th>${m.map(x => `<td>${x}</td>`).join("")}<td class="rt">${rowTot(m)}</td></tr>`).join("")
        || `<tr><td colspan="${p.joueurs.length + 1}"><small>Aucune manche</small></td></tr>`}</tbody>
      <tfoot><tr><th>Σ</th>${t.map((v, i) => `<td class="${lead.includes(i) ? "lead" : ""}">${v}</td>`).join("")}<td class="rt">${rowTot(t)}</td></tr></tfoot></table></div>
      <small>Touche une manche pour la modifier.</small></section>
    <section class="card"><h2>${ed !== null ? "✏️ Modifier la manche " + (ed + 1) : "➕ Nouvelle manche"}</h2>
      ${(o => o ? `<p class="alert">🎯 <b>Objectif de la manche ${ed !== null ? ed + 1 : p.manches.length + 1}</b> : ${E(o)}</p>` : "")(objectifDe(p, ed !== null ? ed + 1 : p.manches.length + 1))}
      <p class="limrow"><small>📏 ${p.limite ? "Limite : " + p.limite + " points par manche" : "Pas de limite par manche"}${p.usuel ? " · ⚠️ confirmation au-dessus de " + p.usuel : ""}</small> <button class="link" data-a="limit">✏️ Changer</button></p>
      ${p.joueurs.map((n, i) => `<div class="line"><label for="s${i}">${E(n)}</label><div class="stp"><button type="button" class="mini2" data-a="stp" data-v="${i}:-1" aria-label="Moins 1">−</button><input id="s${i}" class="sc" data-i="${i}" type="number" inputmode="numeric" placeholder="0" value="${val(i)}"><button type="button" class="mini2" data-a="stp" data-v="${i}:1" aria-label="Plus 1">+</button></div></div>`).join("")}
      ${p.quick.length ? `<div class="pills">${p.quick.map((q, k) => `<button data-a="quick" data-v="${k}">${E(q[0])}</button>`).join("")}</div>` : ""}
      <button class="btn main" data-a="add">${ed !== null ? "💾 Enregistrer" : "✅ Valider la manche"}</button>
      ${ed !== null ? `<button class="btn" data-a="cancel">↩️ Annuler</button><button class="btn danger" data-a="del">🗑️ Supprimer cette manche</button>` : ""}</section>
    <section class="card"><h2>🏅 Classement</h2>${rank.map((x, k) => `<div class="rk"><span>${["🥇", "🥈", "🥉"][k] || k + 1}</span><b>${E(x.nom)}</b><em>${x.total}</em>
      <div class="bar"><i style="width:${Math.round(100 * Math.abs(x.total) / max)}%"></i></div></div>`).join("")}</section>
    <section class="card"><button class="btn main" data-a="end">🏁 Terminer la partie</button>${p.manches.length ? `<button class="btn" data-a="undo">↩️ Annuler la dernière manche</button>` : ""}<button class="btn danger" data-a="drop">🗑️ Abandonner</button></section>`;
  },

  jouer: () => {
    const g = S.run && findGame(S.run.id); if (!g) return `${back}<section class="card empty"><p>Aucun jeu lancé.</p></section>`;
    const rules = [...(g.rules || []), ...(g.scoring || []), ...(g.winner || [])];
    return `${back}<section class="card game"><h1>${g.emoji} ${E(g.name)}</h1><div id="gbox"></div><div id="gend"></div></section>
      <section class="card"><details><summary>📖 Règles</summary>${rules.map(x => `<p>${E(x)}</p>`).join("")}</details></section>`;
  },

  fin: () => {
    const p = S.last; if (!p) return `${back}<section class="card empty"><h1>🏁 Fin de partie</h1><p>Aucune partie terminée pour l'instant.</p><a class="btn main" href="#/nouvelle">🎮 Nouvelle partie</a></section>`;
    const gl = gloire(p), r = Core.ranking(p), win = Core.leaders(p).map(i => p.joueurs[i]).join(" & ");
    return `<section class="card"><div class="trophy">🏆</div><h1 style="text-align:center">${E(win)}</h1>
      <p style="text-align:center">gagne à ${p.emoji} ${E(p.jeu)}</p>${finPodium(p, r)}${gl.banner}${r.map((x, k) => `<div class="rk"><span>${["🥇", "🥈", "🥉"][k] || k + 1}</span><b>${plink(x.nom)}${gl.gain(x.nom)}</b><em>${x.total}</em></div>`).join("")}
      ${finFacts(p, r)}
      ${(S.newBadges || []).length ? `<div class="newbdg ach one"><b>🏆 ${S.newBadges.length > 1 ? "Succès débloqués" : "Succès débloqué"} !</b>${S.newBadges.map(([e, n, d]) => `<div class="a ok"><span>${e}</span><b>${n}</b><small>${d}</small></div>`).join("")}<a class="link" href="#/succes">Voir tous mes succès →</a></div>` : ""}<button class="btn main" data-a="again">🔁 Rejouer avec les mêmes joueurs</button><button class="btn" data-a="share">📤 Partager le résultat</button><a class="btn" href="#/nouvelle">🎮 Nouvelle partie</a><a class="btn" href="#/historique">📜 Historique</a></section>`;
  },

  historique: () => {
    const list = histFiltered();
    return `${backPlus}<section class="card"><h1>📜 Historique ${MODES[Core.mode()].emoji}</h1><p>Parties du mode <b>${MODES[Core.mode()].nom}</b>. Change de mode avec le sélecteur en haut.</p></section>` + (list.map(p => `<section class="card"><details>
      <summary>${p.emoji} ${E(p.jeu)} <small>· ${dateFr(p.date)} · 🏆 ${E(Core.ranking(p)[0].nom)}${p.partage ? " · 🔗 de " + E(p.partage) : ""}</small></summary>
      <div class="scroll"><table class="tbl"><thead><tr><th>#</th>${p.joueurs.map(n => `<th>${E(n)}</th>`).join("")}<th class="rt" title="Total de la manche">Σ manche</th></tr></thead>
      <tbody>${p.manches.map((m, r) => `<tr><th>${r + 1}</th>${m.map(x => `<td>${x}</td>`).join("")}<td class="rt">${rowTot(m)}</td></tr>`).join("")}</tbody>
      <tfoot><tr><th>Σ</th>${Core.totals(p).map(v => `<td>${v}</td>`).join("")}<td class="rt">${rowTot(Core.totals(p))}</td></tr></tfoot></table></div>
      <button class="btn danger" data-a="rm" data-v="${p.id}">🗑️ Supprimer</button></details></section>`).join("")
      || `<section class="card empty"><p>Aucune partie terminée.</p></section>`);
  },

  classement: () => {
    const mode = Core.mode(), days = S.per === "tout" ? 0 : Number(S.per);
    // avec un compte : parties de TOUS les comptes (même classement pour tout le monde) ; sinon seulement celles de ce téléphone
    let pool = S.hist;
    if (typeof Cloud !== "undefined" && Cloud.active()) {
      if (Date.now() - Cloud.sh.t > 60000) Cloud.loadShared().then(() => { if (Cloud.sh.changed && S.page === "classement" && !typing()) draw(); });
      const seen = new Set(), all = [...S.hist, ...Cloud.sh.parties]; pool = all.filter(p => p && p.id && !seen.has(p.id) && seen.add(p.id));
    }
    const byPg = Core.stats(pool, mode, days), st = [...byPg].sort(SORT[S.sort]), list = pool.filter(p => p.fini && inMode(p, mode) && inPer(p));
    if (location.hash.split("/")[2] === "defi") return `<a class="back" href="#/classement">← Classement</a><section class="card"><h1>⚔️ Ton défi</h1>${defiHtml(byPg)}</section>
      <section class="card"><h2>⭐ Comment gagner de la gloire ?</h2><p>+2 par partie jouée.</p><p>Victoire : +8, plus +2 par adversaire.</p><p>Série de victoires : bonus à chaque victoire d'affilée.</p></section>`;
    const games = {}; list.forEach(p => games[p.jeu] = (games[p.jeu] || 0) + 1);
    const king = byPg[0], val = x => S.sort === "vic" ? x.victoires + " 🏆" : S.sort === "taux" ? x.taux + " %" : x.pg + " ⭐";
    const pod = [1, 0, 2].map(k => { const x = st[k]; return x ? `<div class="pod p${k + 1}"><span class="pav">${k === 0 ? `<i class="crown">👑</i>` : ""}${face(x.nom)}</span><b>${plink(x.nom)}</b><small>${val(x)}</small><div class="blk"><span>${k + 1}</span></div></div>` : `<div class="pod"></div>`; }).join("");
    return `${back}<section class="card"><h1>🏅 Classement ${MODES[mode].emoji}</h1>${chipRow(PERS, "per", S.per)}
      <div class="kpis"><div><b>${list.length}</b><small>parties</small></div><div><b>${st.length}</b><small>joueurs</small></div></div>${(() => { const k = st.findIndex(x => isMe(x.nom)); return k < 0 ? "" : `<p class="mepos">📍 Tu es <b>n° ${k + 1}</b> sur ${st.length} · ${val(st[k])}</p>`; })()}<p class="hint">⭐ La gloire de ce classement ne compte que ce mode (${mode === "cartes" ? "Cartes" : "Autres jeux"}). Ton profil additionne les deux.</p></section>
    ${king ? `<section class="card throne"><div class="crownbig">👑</div><h2>${S.per === "7" ? "Roi de la semaine" : S.per === "30" ? "Roi du mois" : "Roi de la colline"}</h2>
        <div class="kingline"><div><b>${plink(king.nom)}</b><small>${king.niveau.emoji} ${king.niveau.nom}${typeof Aventure !== "undefined" ? Aventure.tag(king.nom) : ""} · ${king.pg} ⭐</small></div></div>
        <div class="podium">${pod}</div></section>` : ""}
    <section class="card"><h2>Tous les joueurs</h2>${chipRow(SORTS, "sort", S.sort)}<div class="list">${st.map((s, k) => `<a class="pl lnk ${k === 0 ? "king" : ""}${isMe(s.nom) ? " me" : ""}" style="--k:${k}" href="${pHref(s.nom)}">
        <span class="pos">${["🥇", "🥈", "🥉"][k] || k + 1}</span>${face(s.nom)}<span class="who"><b>${E(s.nom)}${byPg[0] === s ? " 👑" : ""}</b><small>${s.niveau.emoji} ${s.niveau.nom}${typeof Aventure !== "undefined" ? Aventure.tag(s.nom) : ""}</small></span><em>${val(s)}</em></a>`).join("")
        || `<p class="empty">Termine une partie pour voir le classement.</p>`}</div></section>
    <section class="card nav"><a href="#/defis"><i>🤝</i><span>Défis entre amis<small>Duels, gages et rivalités</small></span><u>›</u></a><a href="#/classement/defi"><i>⚔️</i><span>Ton défi<small>Où tu en es face au roi</small></span><u>›</u></a><a href="#/parjeu"><i>🎮</i><span>Classement par jeu</span><u>›</u></a><a href="#/joueurs"><i>👥</i><span>Tous les profils</span><u>›</u></a></section>`;
  },

  profil: () => {
    const me = Core.me(), all = Core.stats(S.hist), rang = all.findIndex(s => Core.norm(s.nom) === Core.norm(me.nom)), st = all[rang];
    if (location.hash.split("/")[2] === "stats" && st) return `<a class="back" href="#/profil">← Mon profil</a>${profilStats(me, all, rang, st)}`;
    if (location.hash.split("/")[2] === "modifier") return `<a class="back" href="#/profil">← Mon profil</a><section class="card"><h1>✏️ Modifier mon profil</h1>
      <div class="av big ${avc(me.nom)}">${avatarHtml(me)}</div>
      <label for="photoFile" class="btn">📷 ${me.photo ? "Changer la photo" : "Importer une photo"}</label>
      <input id="photoFile" type="file" accept="image/*" hidden>
      ${me.photo ? `<button class="btn danger" data-a="rmphoto">🗑️ Retirer la photo</button>` : ""}
      <label for="meName" style="margin-top:18px">Mon nom</label><input id="meName" value="${E(me.nom)}" placeholder="Ton prénom" autocomplete="off">
      <label>Ou choisis un avatar</label><div class="emojis">${AVATARS.map(a => `<button data-a="avatar" data-v="${a}" class="${!me.photo && a === me.emoji ? "on" : ""}">${a}</button>`).join("")}</div>
      <button class="btn main" data-a="saveme">💾 Enregistrer</button></section>`;
    const tier = !st ? 0 : st.pg >= 1000 ? 5 : st.pg >= 300 ? 4 : st.pg >= 100 ? 3 : st.pg >= 30 ? 2 : 1;
    return `${back}<section class="card prof ${st ? "played t" + tier : "fresh"}"><div class="pring"><i class="aura"></i><i class="r2"></i><i class="orb"><b></b><b></b><b></b></i><div class="av big ${avc(me.nom)}">${avatarHtml(me)}</div>${st ? `<span class="ptag">${["", "Débutant", "Joueur", "Confirmé", "Expert", "Légende"][tier]}</span>` : `<span class="ptag">🔒 Pas encore joué</span>`}</div><h1>${me.nom ? E(me.nom) : "Mon profil"}</h1>${st ? `<p>${st.niveau.emoji} ${st.niveau.nom}</p><div class="kpis"><div><b>${st.pg}</b><small>⭐ gloire totale</small></div><div><b>${st.jouees}</b><small>parties</small></div><div><b>${st.victoires}</b><small>victoires</small></div></div>${(() => { const g = m => { const x = Core.stats(S.hist, m).find(y => Core.norm(y.nom) === Core.norm(me.nom)); return x ? x.pg : 0; }; return `<p class="gsplit"><small>🃏 Cartes <b>${g("cartes")}</b> ⭐ · 🎲 Autres jeux <b>${g("autres")}</b> ⭐</small></p>`; })()}` : `<p><small>${me.nom ? "Termine une partie sous le nom " + E(me.nom) + " pour voir tes stats." : "Ajoute ton nom pour suivre tes stats."}</small></p>`}</section>
    ${st ? profilSucces(me, all, rang, st) : ""}
    <section class="card nav"><a href="#/profil/modifier"><i>✏️</i><span>Modifier mon profil<small>Nom, photo, avatar</small></span><u>›</u></a>${st ? `<a href="#/profil/stats"><i>📊</i><span>Mes statistiques<small>Records, jeux, rivaux</small></span><u>›</u></a>` : ""}<a href="#/succes"><i>🏆</i><span>Mes succès</span><u>›</u></a></section>`;
  },

  parametres: () => {
    const done = S.hist.filter(p => p.fini).length, sub = location.hash.split("/")[2], backP = `<a class="back" href="#/parametres">← Paramètres</a>`;
    const sync = Core.status === "ok" && !Core.pending() ? "✅ À jour" : Core.status === "off" ? "📱 Sur le téléphone" + (Core.pending() ? " (" + Core.pending() + " en attente)" : "") : "⏳ En cours…";
    if (sub === "prefs") return `${backP}<section class="card"><h1>🎛️ Préférences</h1><p><small>Touche un réglage pour l'activer ou le couper.</small></p>${[["sound", "🔊", "Sons des jeux"], ["haptic", "📳", "Vibrations légères"], ["fond", "✨", "Fond et effets animés"], ["confetti", "🎉", "Confettis de victoire"], ["grand", "🔠", "Texte plus grand"], ["veille", "💡", "Écran allumé pendant une partie"], ["assist", "🧮", "Assistants de manche (Tarot, Cribbage, Skyjo)"], ["photo", "📷", "Photo de la feuille de score"], ["rappel", "🔔", "Rappels (partie en pause, défi du jour)"]]
      .map(([k, e, t]) => `<button class="sw ${Core.opt(k) ? "on" : ""}" data-a="opt" data-v="${k}" role="switch" aria-checked="${!!Core.opt(k)}"><span>${e} ${t}</span><i></i></button>`).join("")}${window.SMRappel ? SMRappel.prefsHtml() : ""}<button class="btn" data-a="introplay">▶ Revoir l'animation de démarrage</button></section>`;
    if (sub === "sauvegarde") return `${backP}<section class="card"><h1>☁️ Synchronisation</h1><p>Tes favoris, préférences, profil et records sont gardés sur ton téléphone, et copiés sur le serveur s'il y en a un.</p>
      <div class="row"><span>État</span><b>${sync}</b></div><div class="row"><span>Favoris</span><b>${Core.favs().length}</b></div>
      <button class="btn main" data-a="sync">🔄 Synchroniser maintenant</button></section>`;
    if (sub === "donnees") return `${backP}<section class="card"><h1>💾 Mes données</h1><p>Garde une copie de tes parties dans un fichier, ou restaure une sauvegarde (les anciennes sauvegardes sont acceptées).</p>
      <div class="row"><span>Parties enregistrées</span><b>${done}</b></div>
      <button class="btn main" data-a="export">📤 Exporter mes parties</button>
      <p class="empty"><small>Les actions sensibles (export de tous les comptes, import de sauvegarde, suppression totale) sont réservées à l'administrateur.</small></p>
      ${window.SM_ADM && SM_ADM.on() ? `<a class="btn" href="#/admin/danger">⚠️ Zone dangereuse (admin)</a>` : ""}</section>`;
    if (sub === "apropos") return `${backP}<section class="card"><h1>📱 À propos</h1>
      <div class="row"><span>Nom</span><b>ScoreMaster</b></div><div class="row"><span>Version</span><b>${Core.VERSION}</b></div>
      <div class="row"><span>Mode actuel</span><b>${MODES[Core.mode()].emoji} ${MODES[Core.mode()].nom}</b></div>
      <div class="row"><span>Parties</span><b>${done}</b></div></section><a class="btn" href="#/aide">💡 Aide et nouveautés</a>`;
    return `${backPlus}<section class="card"><h1>⚙️ Paramètres</h1><p><small>Choisis une rubrique.</small></p></section>
      <section class="card nav">
        <a href="#/parametres/prefs"><i>🎛️</i><span>Préférences<small>Sons, vibrations, animations, texte</small></span><u>›</u></a>
        <a href="#/parametres/sauvegarde"><i>☁️</i><span>Synchronisation<small>${sync}</small></span><u>›</u></a>
        <a href="#/parametres/donnees"><i>💾</i><span>Mes données<small>Exporter, importer, supprimer</small></span><u>›</u></a>
        <a href="#/parametres/apropos"><i>📱</i><span>À propos<small>Version ${Core.VERSION}</small></span><u>›</u></a></section>`;
  }
};

// ---------- routage ----------
const NEED = ["", "aventure", "compte", "nouvelle", "jeux", "historique", "classement", "profil", "parametres", "fin", "stats", "succes", "general", "joueur", "joueurs", "jeu", "parjeu"];
const typing = () => /^(INPUT|SELECT|TEXTAREA)$/.test((document.activeElement || {}).tagName || "");
let rendering = null, redo = false;
// Un seul rendu à la fois : si on change de page pendant un rendu, on refait un seul rendu final (plus de page périmée qui écrase la bonne).
function draw() {
  if (rendering) { redo = true; return rendering; }
  rendering = (async () => { try { do { redo = false; await render(); } while (redo); } catch (e) { console.error(e); } finally { rendering = null; } })();
  return rendering;
}
async function render() {
  S.stops.splice(0).forEach(f => { try { f(); } catch (e) {} });
  const page = location.hash.slice(2).split("/")[0], mode = Core.mode(); S.rh = location.hash;
  // navigation mise à jour tout de suite (avant tout chargement)
  document.querySelectorAll("#modes button").forEach(b => b.classList.toggle("on", b.dataset.v === mode));
  document.body.dataset.mode = mode; document.body.dataset.page = page; document.documentElement.dataset.mode = mode;
  const lg = document.querySelector(".logo>span"); if (lg) lg.textContent = MODES[mode].emoji;
  const tg = document.querySelector(".tag .mtag"); if (tg) tg.textContent = MODES[mode].emoji + " " + MODES[mode].nom;
  const tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.content = mode === "autres" ? "#040a16" : "#12060b";
  const tab = { "": "", partie: "", jouer: "nouvelle", fin: "classement", jeux: "plus", historique: "plus", stats: "plus", succes: "plus", parametres: "plus", aide: "plus", compte: "plus", general: "classement", defis: "classement", joueur: "classement", joueurs: "classement", jeu: "classement", parjeu: "classement" }[page] ?? (window.TABMAP && window.TABMAP[page]) ?? page;
  document.querySelectorAll("#tabs a").forEach(t => t.classList.toggle("on", t.dataset.p === tab));
  document.body.dataset.theme = { classement: "or", fin: "or", succes: "or", profil: "emeraude", historique: "braise", stats: "emeraude", parametres: "acier", aide: "acier", plus: "acier", compte: "acier", general: "or", joueur: "emeraude", joueurs: "or", jeu: "or", parjeu: "or" }[page] || "";
  const needs = NEED.includes(page);
  if (needs) S.hist = Core.hist || await Core.list();   // données déjà en mémoire : affichage instantané
  if (redo) return;                                      // on a changé de page entre-temps : inutile de dessiner celle-ci
  // classement des comptes (noms cliquables, avatars) : chargé en arrière-plan, au plus toutes les 30 s
  if (needs && Cloud.active() && !Cloud._bl && Date.now() - Cloud.boardT > 30000) { Cloud._bl = 1; Cloud.loadBoard().finally(() => { Cloud._bl = 0; if (!rendering && !typing() && ["", "classement", "fin", "general", "joueur", "joueurs"].includes(S.page)) draw(); }); }
  const root = $("#root"), enter = S.force || page !== S.page || S.pmode !== mode, newPage = page !== S.page;
  S.force = false; S.page = page; S.pmode = mode;
  root.classList.toggle("enter", enter);
  try { root.innerHTML = (PAGES[page] || PAGES[""])(); }
  catch (err) { console.error(err); root.innerHTML = `<section class="card"><h2>😕 Oups</h2><p>Cette page a rencontré un problème. Tes données ne sont pas perdues.</p><a class="btn main" href="#/">🏠 Retour à l'accueil</a></section>`; }
  if (newPage) window.scrollTo(0, 0);
  if (enter) FX.countUp(root);
  if (page === "fin" && enter) setTimeout(() => { if (S.page === "fin") { if (FX.victory) FX.victory(); else FX.confetti(170); FX.sfx("win"); } }, 450);
  FX.veille(page === "jouer" || page === "partie");
  if (page === "jouer") startPlay();
  // actualisation discrète en arrière-plan (nouvelles parties d'un autre appareil)
  if (needs && Date.now() - Core.histT > 8000) Core.list().then(h => {
    if (JSON.stringify(h) === JSON.stringify(S.hist)) return;
    S.hist = h;
    if (S.rh === location.hash && !rendering && !typing() && ["", "classement", "historique", "stats", "succes", "parametres"].includes(S.page)) draw();
  });
}

// ---------- jeux jouables dans l'appli ----------
function startPlay() {
  const g = S.run && findGame(S.run.id), box = $("#gbox"); if (!g || !window.PLAY[g.id] || !box) return;
  const key = "sm_best_" + g.id;
  const ctx = { box, players: S.run.names, solo: !!g.solo, onStop: f => S.stops.push(f),
    best: () => Core.best(g.id), end: r => endPlay(g, r) };
  try { window.PLAY[g.id](ctx); } catch (err) { box.innerHTML = `<p class="empty">Ce jeu a rencontré une erreur : ${E(err.message)}</p>`; console.error(err); }
}
function endPlay(g, r) {
  S.res = { ...r, g, names: r.names || S.run.names, comptes: S.run.comptes || [], saved: false, newBest: false };
  if (g.solo && r.scores && r.win) {
    const old = Core.best(g.id), v = r.scores[0];
    if (old === null || ((r.low ?? g.low) ? v < Number(old) : v > Number(old))) { Core.setBest(g.id, v); S.res.newBest = true; }
  }
  drawEnd();
}
function drawEnd() {
  const r = S.res, el = $("#gend"); if (!r || !el) return; const low = !!(r.low ?? r.g.low);
  const rank = r.scores && r.names.length > 1 ? r.names.map((n, i) => ({ n, s: r.scores[i] })).sort((a, b) => low ? a.s - b.s : b.s - a.s) : null;
  el.innerHTML = `<div class="endcard"><h2>${E(r.text || "Partie terminée")}</h2>${r.newBest ? `<div class="alert">🏅 Nouveau record : ${r.scores[0]}</div>` : ""}
    ${rank ? rank.map((x, k) => `<div class="rk"><span>${["🥇", "🥈", "🥉"][k] || k + 1}</span><b>${E(x.n)}</b><em>${x.s}</em></div>`).join("") : r.scores ? `<p class="big">Score : <b>${r.scores[0]}</b></p>` : ""}
    <button class="btn main" data-a="replay">🔁 Rejouer</button>
    ${r.scores ? `<button class="btn" data-a="saveplay" ${r.saved ? "disabled" : ""}>${r.saved ? "✅ Enregistré dans l'historique" : "💾 Enregistrer dans l'historique"}</button>` : ""}
    <a class="btn" href="#/nouvelle">🎮 Choisir un autre jeu</a></div>`;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  if (r.win || r.newBest) FX.confetti(90);
}
window.addEventListener("hashchange", () => { if (location.hash !== S.rh) draw(); });
const readNames = () => { const x = document.querySelector("#vx"); if (x) S.vx = x.value; if (document.querySelector(".nm")) S.acc = [...document.querySelectorAll(".ac")].map(e => e.value); return [...document.querySelectorAll(".nm")].map(i => i.value); };
const objectifDe = (p, n) => { const g = [...(window.CAT_CARTES || []), ...(window.CAT_AUTRES || [])].find(x => x.name === p.jeu), f = g && window.OBJ && window.OBJ[g.id]; return f ? f(n, { np: p.joueurs.length, v: p.variante || "" }) : ""; };
const refreshSetup = () => { $("#picker").innerHTML = pickerHtml(); $("#setup").innerHTML = setupHtml(); };
const scores = () => [...document.querySelectorAll(".sc")].map(i => Number(i.value) || 0);
let autoT = null, autoId = null;
const autoNow = () => { clearTimeout(autoT); autoT = null; const p = S.cur; if (!p || p.fini || !p.manches || !p.manches.length) return; autoId = p.id; try { Core.save({ ...p, fini: false }); } catch (e) {} };
const autoStop = () => { clearTimeout(autoT); autoT = null; };
const save = () => { Core.setCurrent(S.cur, Core.mode()); autoStop(); if (S.cur && autoId === S.cur.id && !(S.cur.manches || []).length) { Core.remove(S.cur.id); autoId = null; } if (S.cur && !S.cur.fini && S.cur.manches && S.cur.manches.length) autoT = setTimeout(autoNow, 3000); };
window.addEventListener("pagehide", () => { if (autoT) autoNow(); });
document.addEventListener("visibilitychange", () => { if (document.hidden && autoT) autoNow(); });

// ---------- actions ----------
const authDo = async kind => {
  const msg = $("#cMsg"), say = x => { Cloud.msg = x; if (msg) msg.innerHTML = "<small>" + E(x) + "</small>"; };
  const p = $("#cPseudo").value, w = $("#cPass").value; say("⏳ Un instant…");
  document.querySelectorAll('[data-a="login"],[data-a="signup"]').forEach(b => b.disabled = true);
  try { await Cloud[kind](p, w, kind === "signup" ? (($("#cMail") || {}).value || "") : undefined); Cloud.msg = ""; FX.apply(); FX.toast("✅ Connecté : " + Cloud.pseudo()); S.hist = Core.hist; S.force = true; draw(); }
  catch (e) { say("❌ " + (navigator.onLine === false ? "Pas de connexion Internet." : e.message)); document.querySelectorAll('[data-a="login"],[data-a="signup"]').forEach(b => b.disabled = false); }
};
const mailMsg = x => { Cloud.msg = x; const m = $("#cMsg"); if (m) m.innerHTML = "<small>" + E(x) + "</small>"; };
const ACTIONS = {
  cforgot: async () => {
    const m = (($("#cMail") || {}).value || "").trim() || (Cloud.isMail((($("#cPseudo") || {}).value || "").trim()) ? $("#cPseudo").value.trim() : "");
    if (!Cloud.isMail(m)) return mailMsg("Écris ton e-mail dans la case « E-mail », puis touche « Mot de passe oublié ».");
    mailMsg("⏳ Envoi…");
    try { await Cloud.recover(m); mailMsg("📧 Si un compte existe avec cet e-mail, un lien vient de partir (regarde aussi les indésirables). Ouvre-le sur ce téléphone."); }
    catch (e) { mailMsg("❌ " + (/rate|seconds|limit/i.test(e.message) ? "Trop de demandes : réessaie dans quelques minutes." : e.message)); }
  },
  caddmail: async () => {
    const m = (($("#cAddMail") || {}).value || "").trim(); mailMsg("⏳ Un instant…");
    try { const d = await Cloud.addEmail(m); mailMsg(d && d.direct ? "✅ E-mail enregistré, rien à confirmer. Connecte-toi désormais avec " + m.toLowerCase() + " (ton pseudo reste ton nom dans l'appli)." : "✅ E-mail enregistré. Si Supabase t'envoie un message de confirmation, ouvre-le. Connecte-toi ensuite avec " + m.toLowerCase() + "."); }
    catch (e) { mailMsg("❌ " + e.message); }
  },
  cnewpw: async () => {
    mailMsg("⏳ Un instant…");
    try { await Cloud.setPassword((($("#cNew") || {}).value || "")); Cloud.msg = ""; FX.toast("✅ Mot de passe changé"); draw(); }
    catch (e) { mailMsg("❌ " + e.message); }
  },
  cskippw: () => { Cloud.resetMode = false; Cloud.msg = ""; draw(); },
  login: () => authDo("login"),
  signup: () => authDo("signup"),
  logout: async () => {
    await Core.sync().catch(() => {}); await Core.list().catch(() => {});
    const lost = Core._pq().length + Core.pending();
    if (!confirm(lost ? `⚠️ ${lost} élément(s) pas encore envoyé(s) en ligne seront PERDUS. Se déconnecter quand même ?` : "Te déconnecter ? Tes données restent dans ton compte ; elles seront effacées de ce téléphone.")) return;
    Cloud.logout(); FX.apply(); S.hist = []; S.force = true; location.hash = "#/compte"; draw();
  },
  mode: v => {
    Core.setMode(v); S.pick = null; S.q = ""; S.force = true;
    const page = location.hash.slice(2).split("/")[0];
    if (["", "jeux", "nouvelle"].includes(page)) draw(); else location.hash = "#/";
  },
  pick: v => {
    S.vi = 0; S.vs = []; S.vx = ""; S.acc = []; S.lim = "auto"; S.limv = "";
    S.pick = findGame(v); S.np = Math.min(S.pick.max, Math.max(S.pick.min, S.pick.dp || 2)); S.names = [Core.me().nom];
    S.pick.mode = S.pick.mode || Core.mode(); S.goal = null; S.goalAuto = true;
    const sv = Core.setup(v);
    if (sv) {
      const nv = S.pick.variants ? S.pick.variants.length : 0;
      if (Array.isArray(sv.vs)) S.vs = sv.vs.filter(k => k >= 1 && k <= nv); else if (sv.vi >= 1 && sv.vi <= nv) S.vs = [sv.vi];
      if (sv.np >= S.pick.min && sv.np <= S.pick.max) S.np = sv.np;
      if (["auto", "0", "custom"].includes(sv.lim)) { S.lim = sv.lim; S.limv = sv.limv || ""; }
      if (typeof sv.goal === "number") { S.goal = sv.goal; S.goalAuto = sv.goal === autoGoal(S.pick, picked(S.pick)).goal; }
    }
    refreshSetup();
    if (typeof Cloud !== "undefined" && Cloud.active() && (!Cloud.board || Date.now() - Cloud.boardT > 60000)) Cloud.loadBoard().then(() => { if (S.pick && $("#setup")) { S.names = readNames(); refreshSetup(); } });
    $("#setup").scrollIntoView({ behavior: "smooth", block: "start" });
  },
  np: () => { S.names = readNames(); S.np = Number($("#np").value); if (S.goalAuto === false) S.goal = Number(($("#goal") || {}).value) || S.goal; $("#setup").innerHTML = setupHtml(); },
  create: () => {
    const g = S.pick, names = readNames().map((s, i) => s.trim() || `${label(g)[0].toUpperCase() + label(g).slice(1)} ${i + 1}`);
    const vl = picked(g), vv = combo(g), vx = (S.vx || "").trim();
    let limite = S.lim === "custom" ? Math.floor(Number($("#limv") && $("#limv").value)) : S.lim === "0" ? 0 : limiteAuto(g, vv, names.length);
    if (!(limite >= 0)) return alert("Entre un nombre de points valide pour la limite par manche, ou choisis une autre option.");
    S.cur = Core.create({ ...g, low: vv && vv[2] && vv[2].low !== undefined ? vv[2].low : g.low, mode: g.mode || Core.mode() }, names, Number($("#goal").value) || 0, limite, S.lim === "auto" ? usuelAuto(g, vv) : 0);
    const vn = [...vl.map(v => v[0]), ...(vx ? [vx] : [])].join(" + "); if (vn) S.cur.variante = vn;
    const cu = linked(names); if (cu.length) { S.cur.comptes = cu; S.cur.par = Cloud.pseudo(); }
    S.edit = null; save(); Core.setSetup(g.id, { vs: S.vs, vi: S.vs[0] || 0, np: S.np, lim: S.lim, limv: S.limv, goal: Number($("#goal").value) || 0 }); location.hash = "#/partie";
  },
  play: v => {
    const g = findGame(v); Core.setMode(g.mode); S.pick = null; location.hash = "#/nouvelle";
    draw().then(() => { ACTIONS.pick(v); if (g.solo) ACTIONS.launch(); });
  },
  pf: v => { S.pf = v; $("#picker").innerHTML = pickerHtml(); document.querySelectorAll('[data-a="pf"]').forEach(b => b.classList.toggle("on", b.dataset.v === v)); },
  launch: () => {
    const g = S.pick; if (!g || !g.play) return; Core.setMode(g.mode || "autres");
    const names = g.solo ? [Core.me().nom || "Moi"] : readNames().map((s, i) => s.trim() || `${label(g)[0].toUpperCase() + label(g).slice(1)} ${i + 1}`);
    const was = location.hash === "#/jouer"; S.run = { id: g.id, names, comptes: linked(names) }; S.res = null; location.hash = "#/jouer"; if (was) draw();
  },
  replay: () => { S.res = null; draw(); },
  saveplay: async () => {
    const r = S.res; if (!r || r.saved || !r.scores) return;
    const okS = await Core.save({ id: Core.uid(), mode: "autres", jeu: r.g.name, emoji: r.g.emoji, low: !!(r.low ?? r.g.low), target: 0, joueurs: r.names, manches: [r.scores],
      quick: [], date: new Date().toISOString(), fini: true, solo: r.names.length < 2, ...(r.comptes && r.comptes.length ? { comptes: r.comptes, par: Cloud.pseudo() } : {}) });
    if (!okS) return alert("❌ Échec de l'enregistrement : le stockage du téléphone est plein ou bloqué. La partie n'est PAS sauvegardée.");
    r.saved = true; drawEnd(); FX.toast("✅ Enregistré dans l'historique");
  },
  quick: v => {
    const q = S.cur.quick[v], inp = document.querySelectorAll(".sc")[S.focus] || document.querySelector(".sc");
    inp.value = q[2] === "set" ? q[1] : (Number(inp.value) || 0) + q[1]; inp.focus();
  },
  limit: () => {
    const v = prompt("Limite de points par manche (0 = aucune) :", S.cur.limite || 0); if (v === null) return;
    const n = Math.floor(Number(v)); if (!(n >= 0)) return alert("Entre un nombre positif, ou 0 pour supprimer la limite.");
    S.cur.limite = n; S.cur.usuel = 0; save(); draw();
  },
  add: () => {
    const sc = scores(), bad = Core.depasse(S.cur, sc);
    if (bad.length) return alert(`Limite de ${S.cur.limite} points par manche dépassée : ${bad.join(", ")}.\nCorrige les scores ou change la limite.`);
    const odd = Core.inhabituel(S.cur, sc);
    if (odd.length && !confirm(`Score inhabituel (plus de ${S.cur.usuel} points sur une manche) : ${odd.join(", ")}.\nValider quand même ?`)) return;
    const had = Core.targetReached(S.cur);
    if (S.edit !== null) S.cur.manches[S.edit] = sc; else S.cur.manches.push(sc);
    if (!had && Core.targetReached(S.cur)) { FX.confetti(110); FX.sfx("win"); setTimeout(() => FX.toast("🎯 Objectif atteint !"), 300); } else FX.sfx("ok");
    S.edit !== null ? FX.toast("💾 Manche modifiée") : FX.toast("✅ Manche " + S.cur.manches.length + " ajoutée"); S.edit = null; save(); draw();
  },
  edit: v => { S.edit = S.edit === Number(v) ? null : Number(v); draw(); },
  cancel: () => { S.edit = null; draw(); },
  del: () => { S.cur.manches.splice(S.edit, 1); S.edit = null; save(); draw(); },
  end: async () => {
    if (!S.cur.manches.length) return alert("Ajoute au moins une manche.");
    if (S.cur.coop && S.cur.victoire === undefined) S.cur.victoire = confirm("🤝 Jeu coopératif : l'équipe a-t-elle GAGNÉ ?\n\nOK = victoire · Annuler = défaite");
    autoStop(); S.cur.fini = true;
    if (!(await Core.save(S.cur))) { S.cur.fini = false; return alert("❌ Échec de l'enregistrement : le stockage du téléphone est plein ou bloqué. La partie est conservée, libère de la place puis réessaie."); }
    S.newBadges = [];
    try { const me = Core.me().nom, p = S.cur; if (me && p.joueurs.some(n => Core.norm(n) === Core.norm(me))) { const h = (Core.hist || S.hist || []).filter(x => x.id !== p.id), before = unlockedOf(h, me).map(b => b[1]); S.newBadges = unlockedOf([p, ...h], me).filter(b => !before.includes(b[1])); } } catch (e) { S.newBadges = []; }
    S.last = S.cur; S.cur = null; save(); location.hash = "#/fin";
    if (S.newBadges.length) setTimeout(() => { if (FX.badges) FX.badges(S.newBadges); else FX.toast("🏆 Succès débloqué : " + S.newBadges.map(b => b[0] + " " + b[1]).join(", ")); }, 2600);
  },
  drop: () => { if (confirm("Abandonner cette partie ?")) { autoStop(); if (S.cur && autoId === S.cur.id) Core.remove(S.cur.id); autoId = null; S.cur = null; save(); location.hash = "#/"; } },
  rm: async v => { if (confirm("Supprimer cette partie ?")) { await Core.remove(v); draw(); } },
  opt: v => { Core.setOpt(v, Core.opt(v) ? 0 : 1); FX.apply(); const y = scrollY; draw().then(() => scrollTo(0, y)); },
  sync: async () => {
    FX.toast("🔄 Synchronisation…"); const ch = await Core.sync(); FX.apply();
    FX.toast(Core.status === "ok" ? "☁️ Réglages à jour" : "📱 Enregistré sur le téléphone"); if (ch || S.page === "parametres") draw();
  },
  fav: v => { const on = Core.toggleFav(v); if ($("#picker")) refreshSetup(); FX.toast(on ? "⭐ Ajouté aux favoris" : "Retiré des favoris"); FX.sfx(on ? "star" : "undo"); },
  nm: v => { const f = [...document.querySelectorAll(".nm")].find(i => !i.value.trim()); if (!f) return FX.toast("Tous les noms sont remplis"); f.value = v; S.names = readNames(); refreshSetup(); },
  undo: () => { if (!S.cur || !S.cur.manches.length) return; S.cur.manches.pop(); S.edit = null; save(); draw(); FX.toast("↩️ Dernière manche annulée"); FX.sfx("undo"); },
  again: () => { const p = S.last; if (!p) return; Core.setMode(p.mode === "autres" ? "autres" : "cartes"); S.cur = { ...p, victoire: undefined, id: Core.uid(), manches: [], fini: false, date: new Date().toISOString() }; S.edit = null; save(); location.hash = "#/partie"; },
  share: async () => {
    const p = S.last; if (!p) return; const r = Core.ranking(p), txt = `🏆 ${r[0].nom} gagne à ${p.jeu} !\n` + r.map((x, k) => `${["🥇", "🥈", "🥉"][k] || k + 1 + "."} ${x.nom} — ${x.total}`).join("\n") + "\n(ScoreMaster)";
    try { if (navigator.share) await navigator.share({ text: txt }); else { await navigator.clipboard.writeText(txt); FX.toast("📋 Résultat copié"); } } catch (e) {}
  },
  stp: v => { const [i, d] = v.split(":"), inp = document.querySelectorAll(".sc")[Number(i)]; if (!inp) return; inp.value = (Number(inp.value) || 0) + Number(d); inp.dispatchEvent(new Event("input", { bubbles: true })); S.focus = Number(i); },
  surprise: () => { const l = gamesOf(Core.mode()).filter(g => !g.id.startsWith("libre")); ACTIONS.play(l[Math.floor(Math.random() * l.length)].id); FX.sfx("star"); },
  filter: v => { S.filter = v; S.pmax = 30; draw(); },
  more: () => { S.pmax = (S.pmax || 30) + 30; draw(); },
  per: v => { S.per = v; S.force = true; draw(); },
  sort: v => { S.sort = v; draw(); },
  avatar: v => { Core.setMe({ nom: $("#meName").value.trim(), emoji: v, photo: null }); draw(); },
  rmphoto: () => { Core.setMe({ ...Core.me(), nom: $("#meName").value.trim(), photo: null }); draw(); },
  saveme: () => { Core.setMe({ ...Core.me(), nom: $("#meName").value.trim() }); location.hash = "#/profil"; },
  exportall: async () => {
    if (!(window.SM_ADM && SM_ADM.on())) return alert("🔒 Réservé à l'administrateur.");
    if (typeof Cloud === "undefined" || !Cloud.active()) return alert("Connecte-toi à ton compte pour exporter les données de tous les comptes.");
    const btn = document.querySelector('[data-a="exportall"]'), txt = btn && btn.textContent; if (btn) { btn.disabled = true; btn.textContent = "⏳ Export en cours…"; }
    try {
      const { profils, parties } = await Cloud.exportAll(), uniq = rows => { const seen = new Set(); return rows.filter(r => r.data && r.data.id && Array.isArray(r.data.joueurs) && Array.isArray(r.data.manches) && !seen.has(r.owner + "/" + r.data.id) && seen.add(r.owner + "/" + r.data.id)); };
      const rows = uniq(parties);
      const comptes = profils.map(pr => {
        const nom = (pr.stats && pr.stats.nom) || pr.pseudo, k = Core.norm(nom), seen = new Set();
        const sien = rows.filter(r => r.owner === pr.user_id || r.data.joueurs.some(n => Core.norm(n) === k)).map(r => r.data).filter(p => !seen.has(p.id) && seen.add(p.id));
        const succes = succesList(sien.map(p => normalizeGame(p) || p), nom);
        return { user_id: pr.user_id, pseudo: pr.pseudo, nom, avatar: pr.avatar, stats: pr.stats, parties: sien.length, nb_succes: succes.length, succes };
      });
      const data = { app: "scoremaster", type: "export-complet", version: Core.VERSION, exportedAt: new Date().toISOString(), par: Cloud.pseudo(),
        comptes, parties: rows.map(r => ({ owner: r.owner, id: r.id, updated_at: r.updated_at, data: r.data })),
        // pour pouvoir réimporter ce fichier avec « Importer une sauvegarde » : mes parties, mon profil, mes réglages et mes succès
        games: S.hist, profile: Core.me(), settings: Core._load(), succes: succesList(S.hist, Core.me().nom) };
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      a.download = `scoremaster-TOUT-${new Date().toISOString().slice(0, 10)}.json`; a.click();
      FX.toast(`✅ ${comptes.length} compte(s), ${rows.length} partie(s) exportés`);
    } catch (err) { console.error(err); alert("Export impossible (hors ligne ?) : " + (err.message || err)); }
    if (btn) { btn.disabled = false; btn.textContent = txt; }
  },
  export: () => {
    const data = { version: Core.VERSION, exportedAt: new Date().toISOString(), games: S.hist, profile: Core.me(), settings: Core._load(), succes: succesList(S.hist, Core.me().nom) };
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    a.download = `scoremaster-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(a.href);
  },
  wipe: async () => {
    if (!(window.SM_ADM && SM_ADM.on())) return alert("🔒 Réservé à l'administrateur.");
    if (!confirm("ATTENTION : supprimer toutes les parties ?")) return;
    await Core.removeAll(); alert("Toutes les parties ont été supprimées."); draw();
  }
};
document.addEventListener("click", e => {
  const el = e.target.closest("[data-a]");
  if (el && el.tagName !== "SELECT" && ACTIONS[el.dataset.a]) ACTIONS[el.dataset.a](el.dataset.v);
});
// en écrivant un nom : la ligne « 🔗 compte de … » apparaît dès que le pseudo existe
document.addEventListener("input", e => {
  if (e.target && e.target.id === "qa") { const q = Core.norm(e.target.value).split(" ").filter(Boolean); let n = 0; document.querySelectorAll("#alist a").forEach(a => { const ok = q.every(w => a.dataset.t.includes(w)); a.hidden = !ok; if (ok) n++; }); const z = document.getElementById("anone"); if (z) z.hidden = n > 0; return; }
 const t = e.target; if (t.classList && t.classList.contains("nm")) { const l = [...document.querySelectorAll(".nm")].indexOf(t), el = document.querySelector('.lk[data-i="' + l + '"]'); if (el) el.innerHTML = lkText(t.value); } });
document.addEventListener("change", async e => {
  const t = e.target;
  if (t.id === "goal") { S.goal = Number(t.value) || 0; S.goalAuto = false; $("#setup").innerHTML = setupHtml(); return; }
  if (t.id === "np") return ACTIONS.np();
  if (t.classList.contains("pk")) { const inp = t.parentNode.querySelector(".nm"); if (t.value && inp) { inp.value = t.value; S.names = readNames(); refreshSetup(); } return; }
  if (t.id === "lim") { S.names = readNames(); S.lim = t.value; $("#setup").innerHTML = setupHtml(); return; }
  if (t.classList.contains("vc")) { S.names = readNames(); S.vs = [...document.querySelectorAll(".vc:checked")].map(x => Number(x.value)); S.goal = null; S.goalAuto = true; $("#setup").innerHTML = setupHtml(); return; }
  if (t.id === "photoFile" && t.files[0]) {
    try {
      const photo = await photoToAvatar(t.files[0]);
      Core.setMe({ ...Core.me(), nom: $("#meName").value.trim(), photo }); draw();
    } catch (err) { alert(err.message); }
  }
  if (t.id === "importFile" && t.files[0]) {
    if (!(window.SM_ADM && SM_ADM.on())) { t.value = ""; return alert("🔒 Réservé à l'administrateur."); }
    try {
      const data = JSON.parse(await t.files[0].text());
      const games = (data.games || []).map(normalizeGame).filter(Boolean);
      if (!games.length) throw new Error("Aucune partie dans ce fichier");
      if (!confirm(`Importer ${games.length} partie(s) ? Elles seront ajoutées à celles déjà présentes.`)) { t.value = ""; return; }
      for (const g of games) await Core.save(g);
      if (data.settings) { Core._merge(data.settings, true); Core._save(); Core.push(); FX.apply(); }
      else if (data.profile && !Core.me().nom) Core.setMe({ ...Core.me(), ...data.profile });
      alert("Sauvegarde importée avec succès !"); draw();
    } catch (err) { alert("Impossible d'importer cette sauvegarde."); console.error(err); }
  }
});
document.addEventListener("input", e => {
  if (e.target.id === "q") { S.q = e.target.value; $("#picker").innerHTML = pickerHtml(); }
  if (e.target.id === "qj") { const h = window.jeuxSearchHtml(e.target.value); $("#jres").innerHTML = h; const c = $("#jcats"); if (c) c.hidden = !!h; }
  if (e.target.id === "limv") S.limv = e.target.value;
  if (e.target.classList.contains("sc") && S.cur) { const a = Math.abs(Number(e.target.value) || 0); e.target.classList.toggle("over", !!S.cur.limite && a > S.cur.limite); e.target.classList.toggle("odd", !!S.cur.usuel && a > S.cur.usuel && !(S.cur.limite && a > S.cur.limite)); }
});
document.addEventListener("focusin", e => { if (e.target.classList.contains("sc")) S.focus = Number(e.target.dataset.i); });
document.addEventListener("keydown", e => {
  if (e.key !== "Enter" || !e.target.classList.contains("sc")) return;
  const all = [...document.querySelectorAll(".sc")], i = all.indexOf(e.target);
  i < all.length - 1 ? all[i + 1].focus() : ACTIONS.add();
});

FX.apply();
draw();
// récupère les réglages du serveur sans bloquer l'affichage, puis à chaque retour dans l'appli
const resync = () => Core.sync().then(ch => { if (ch) { FX.apply(); if (!rendering && !typing() && ["", "nouvelle", "classement", "profil", "parametres", "plus"].includes(S.page) && S.page !== "nouvelle") draw(); } });
resync();
document.addEventListener("visibilitychange", () => { if (!document.hidden) resync(); });
window.addEventListener("online", resync);
