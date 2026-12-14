// ScoreMaster v2.87.0 : événements de saison (#/evenements). Dates = heure de l'appareil.
(function () {
  "use strict";
  if (typeof Core === "undefined" || typeof PAGES === "undefined") return;
  const E = Core.esc;
  const md = d => (d.getMonth() + 1) * 100 + d.getDate();
  const day = () => new Date().toDateString();
  const EV = [
    ["nouvel", "🎆", "Capsule du Nouvel An", 101, 115],
    ["crepe", "🥞", "Fête de la Chandeleur", 116, 319],
    ["oeufs", "🥚", "La grande chasse aux œufs", 320, 620],
    ["tresor", "🏝️", "L’île au trésor de l’été", 621, 921],
    ["chaudron", "🎃", "Le chaudron d’automne", 922, 1130],
    ["noel", "🎄", "Calendrier de l’Avent", 1201, 1231]
  ];
  const cur = () => EV.find(e => md(new Date()) >= e[3] && md(new Date()) <= e[4]);
  const key = id => "event." + id + "." + new Date().getFullYear();
  const get = id => Core.get(key(id)) || {};
  const put = (id, s) => Core.set(key(id), s);
  const badges = () => Core.get("event.badges") || [];
  const win = b => { if (!badges().includes(b)) Core.set("event.badges", [...badges(), b]); };
  const btn = (a, t, off, c) => `<button class="${c || ""}" data-ev="${a}" ${off ? "disabled" : ""}>${t}</button>`;
  // 24 cases, 24 surprises différentes
  const NOEL = ["⛄ Bonhomme de neige|Défi : laisse le plus jeune choisir le jeu.","🦌 Renne|Défi : une partie sans dire « non ».","🍪 Sablé|Recette : 250 g farine, 125 g beurre, 100 g sucre, 1 œuf.","🧦 Chaussette|Joker : rejoue un tour (à annoncer avant).","🔔 Clochette|Défi : chaque gagnant de manche chante.","🎅 Saint-Nicolas|Cadeau : tu choisis la place à table.","🕯️ Bougie|Dis un compliment à chaque joueur.","🍊 Clémentine|Saviez-tu ? On l’offrait autrefois en cadeau de Noël.","🎁 Paquet|Joker : échange une carte avec un volontaire.","⭐ Étoile|Défi : gagne en restant silencieux.","🍫 Chocolat|Le perdant prépare les boissons chaudes.","🛷 Luge|Défi : partie éclair, 30 secondes par tour.","🧝 Lutin|Tu inventes une règle pour une manche.","❄️ Flocon|Saviez-tu ? Un flocon a souvent six branches.","🎶 Chant|Fredonne, les autres devinent.","🧣 Écharpe|Joker : passe un tour sans pénalité.","🍯 Pain d’épices|Raconte ton meilleur souvenir de Noël.","🐧 Manchot|Défi : lance les dés de l’autre main.","🌟 Comète|Fais un vœu pour la prochaine partie.","🎿 Ski|Revanche offerte à qui la demande.","🦉 Chouette|Devinette : plus on en prend, plus on en laisse ? Des pas.","🔥 Cheminée|Partie coopérative : entraidez-vous.","🥂 Fête|Porte un toast au meilleur perdant.","👑 Grand cadeau|Titre « Gardien de Noël » !"];
  const INGR = ["🕷️", "🍄", "🦇", "🌰", "🍁"];
  const POT = ["Potion de chance", "Élixir du bluffeur", "Brume du stratège", "Sirop de revanche", "Philtre du fou rire", "Essence de citrouille", "Tonique du hibou", "Nectar d’or", "Fumée mystère"];
  const BODY = {
    noel(s) {
      const o = s.o || [], d = new Date().getDate();
      return `<p>Une case par jour. Les jours passés se rattrapent.</p><div class="evg">${NOEL.map((x, i) => btn("noel:" + i, o.includes(i) ? x.split(" ")[0] : i + 1, i >= d, o.includes(i) ? "done" : i === d - 1 ? "today" : "")).join("")}</div>` +
        (s.last != null ? `<p><b>${NOEL[s.last].split("|")[0]}</b><br>${NOEL[s.last].split("|")[1]}</p>` : "") + `<p>${o.length}/24 cases ouvertes</p>`;
    },
    nouvel(s) { return s.t ? `<p>💌 Capsule scellée. Elle s’ouvrira en décembre.</p>` : `<p>Écris ton défi de l’année. Il restera caché jusqu’en décembre.</p><textarea id="evt" maxlength="300"></textarea>` + btn("seal", "Sceller"); },
    crepe(s) { return `<p>Arrête l’aiguille au centre pour retourner la crêpe. 5 réussites = récompense.</p><div class="evbar"><i></i><b></b></div>${btn("flip", "🥞 Retourner !")}<p>${s.n || 0}/5</p>`; },
    oeufs(s) { return `<p>Un œuf se cache chaque jour sur une page de l’appli (Classement, Profil, Jouer ou Plus). Trouve-en 12 !</p><p>🥚 ${(s.d || []).length}/12</p>`; },
    tresor(s) {
      const o = s.o || [], left = 3 - (s.day === day() ? s.n : 0);
      return `<p>3 coups de pelle par jour (reste : ${left}). Trouve les 5 trésors.</p><div class="evg">${Array.from({ length: 36 }, (_, i) => btn("dig:" + i, o.includes(i) ? (i % 7 === 3 ? "💎" : "🕳️") : "🟨", o.includes(i) || left < 1)).join("")}</div>`;
    },
    chaudron(s) {
      const p = s.p || [], done = s.day === day();
      return `<p>Une potion par jour : choisis 3 ingrédients. Chaque mélange a son effet.</p><p>Dans le chaudron : ${p.join(" ") || "rien"}</p><div class="evg">${INGR.map((x, i) => btn("mix:" + i, x, done)).join("")}</div><p>${(s.found || []).map(E).join(" · ")}</p>`;
    }
  };
  PAGES.evenements = function () {
    const e = cur(), s = e && get(e[0]), old = Core.get("event.nouvel." + new Date().getFullYear());
    return `<nav class="evnav">${[["livre", "📜", "Records"], ["bilan", "🎬", "Mon année"], ["anniversaires", "🎂", "Anniversaires"]].map(x => `<a href="#/${x[0]}"><span>${x[1]}</span>${x[2]}</a>`).join("")}</nav><section class="card">${e ? `<h2>${e[1]} ${e[2]}</h2>${BODY[e[0]](s)}` : "<h2>Pas d’événement aujourd’hui</h2>"}</section>` +
      (old && old.t && new Date().getMonth() === 11 ? `<section class="card"><h2>💌 Ta capsule</h2><p>${E(old.t)}</p></section>` : "") +
      `<section class="card"><h2>🏆 Mes récompenses</h2><p>${badges().map(E).join("<br>") || "Aucune pour l’instant."}</p></section>`;
  };
  const draw = () => { document.getElementById("root").innerHTML = PAGES.evenements(); };
  document.addEventListener("click", ev => {
    const b = ev.target.closest("[data-ev]"), e = cur();
    if (!b || !e) return;
    const [a, v] = b.dataset.ev.split(":"), i = Number(v), s = get(e[0]), y = " " + new Date().getFullYear();
    if (a === "egg") { s.d = [...new Set([...(s.d || []), day()])]; put("oeufs", s); if (s.d.length >= 12) win("🐰 Maître des œufs" + y); b.remove(); return; }
    if (a === "noel") { s.o = [...new Set([...(s.o || []), i])]; s.last = i; win(NOEL[i].split("|")[0] + y); }
    if (a === "seal") { const t = document.getElementById("evt").value.trim(); if (!t) return; s.t = t; win("🎆 Visionnaire" + y); }
    if (a === "flip") {
      const n = document.querySelector(".evbar i"), p = n.offsetLeft / n.parentNode.clientWidth;
      const ok = p > .36 && p < .58; s.n = (s.n || 0) + (ok ? 1 : 0); b.textContent = ok ? "Réussi !" : "Raté…";
      if (s.n >= 5) win("🥞 As de la poêle" + y);
    }
    if (a === "dig") { if (s.day !== day()) { s.day = day(); s.n = 0; } if (s.n >= 3) return; s.n++; s.o = [...(s.o || []), i]; if (s.o.filter(x => x % 7 === 3).length >= 5) win("🏴‍☠️ Capitaine du trésor" + y); }
    if (a === "mix") {
      s.p = [...(s.p || []), INGR[i]];
      if (s.p.length === 3) { const n = POT[s.p.reduce((t, x) => t + INGR.indexOf(x) * 2 + 1, 0) % POT.length]; s.found = [...new Set([...(s.found || []), n])]; win("🧪 " + n + y); s.day = day(); }
      else if (s.day && s.day !== day()) { s.p = [INGR[i]]; delete s.day; }
    }
    put(e[0], s); draw();
  });
  // Lien dans l'en-tête + œuf caché
  const chip = document.createElement("a"), e0 = cur();
  chip.href = "#/evenements"; chip.className = "evchip"; chip.textContent = (e0 ? e0[1] : "🏆") + " Événement";
  document.querySelector("header").appendChild(chip);
  const egg = () => {
    document.querySelectorAll(".evegg").forEach(x => x.remove());
    const e = cur(), pages = ["classement", "profil", "nouvelle", "plus"];
    if (!e || e[0] !== "oeufs" || (get("oeufs").d || []).includes(day()) || location.hash !== "#/" + pages[new Date().getDate() % 4]) return;
    document.body.insertAdjacentHTML("beforeend", '<button class="evegg" data-ev="egg" aria-label="Œuf caché">🥚</button>');
  };
  addEventListener("hashchange", egg); egg();
  document.head.insertAdjacentHTML("beforeend", `<style>
.evchip{display:table;margin:12px auto 0;padding:9px 20px;border-radius:99px;text-decoration:none;font-weight:700;color:#fff;background:linear-gradient(90deg,#e11d48,#f59e0b);box-shadow:0 4px 14px #e11d4866}
.evnav{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:14px 0}
.evnav a{display:flex;flex-direction:column;align-items:center;gap:6px;padding:14px 4px;border-radius:18px;text-decoration:none;font-weight:700;font-size:13px;color:#fff;background:linear-gradient(160deg,#4f46e5,#7c3aed);box-shadow:0 4px 0 #312e81}
.evnav a span{font-size:28px}
#root button[data-ev],#root button[data-an]{border:0;border-radius:14px;min-height:46px;padding:8px 16px;font:700 16px inherit;font-family:inherit;color:#fff;background:linear-gradient(160deg,#e11d48,#9f1239);box-shadow:0 4px 0 #5b0a22;cursor:pointer}
#root button:active,.evnav a:active{transform:translateY(3px);box-shadow:none}
.evg{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:12px 0}
#root .evg button{aspect-ratio:1;padding:0;font-size:22px}
#root .evg button:nth-child(even){background:linear-gradient(160deg,#16a34a,#14532d);box-shadow:0 4px 0 #052e16}
#root .evg button:disabled{opacity:.35;box-shadow:none;cursor:default}
#root .evg button.done{opacity:1;font-size:30px;background:linear-gradient(160deg,#fde68a,#f59e0b)}
#root .evg button.today{outline:3px solid #fde047;outline-offset:2px}
#root input,#root textarea,#root select{box-sizing:border-box;width:100%;margin:6px 0;padding:12px;border-radius:12px;font-size:16px}
.evbar{position:relative;height:24px;border:1px solid;border-radius:99px;overflow:hidden;margin:12px 0}.evbar b{position:absolute;left:40%;width:20%;height:100%;background:#4c48}.evbar i{position:absolute;width:6px;height:100%;background:currentColor;animation:evm 1.3s linear infinite alternate}@keyframes evm{to{left:96%}}
.evegg{position:fixed;right:14px;bottom:110px;font-size:26px;z-index:50}
</style>`);
  if (location.hash === "#/evenements") draw();
  // ---------- Bilan de l'année (#/bilan) ----------
  const an = () => new Date().getFullYear() - (new Date().getMonth() === 0 ? 1 : 0);
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0];
  const games = async () => (await Core.list()).filter(p => p.fini && new Date(p.date).getFullYear() === an()).sort((a, b) => new Date(a.date) - new Date(b.date));
  async function bilan(who) {
    const all = await games(), box = document.getElementById("evb");
    if (!box) return;
    const names = {};
    all.forEach(p => p.joueurs.forEach(n => { names[n] = (names[n] || 0) + 1; }));
    if (!top(names)) { box.innerHTML = "<p>Aucune partie terminée cette année.</p>"; return; }
    who = who || top(names)[0];
    const k = Core.norm(who), jeux = {}, amis = {};
    let n = 0, v = 0, serie = 0, best = 0;
    all.forEach(p => {
      const i = p.joueurs.findIndex(x => Core.norm(x) === k);
      if (i < 0) return;
      n++; jeux[p.jeu] = (jeux[p.jeu] || 0) + 1;
      p.joueurs.forEach((x, j) => { if (j !== i) amis[x] = (amis[x] || 0) + 1; });
      if (p.coop) return;
      const rk = Core.rank(p, Core.totals(p)).rk;
      if (rk[i] === Math.min(...rk)) { v++; serie++; best = Math.max(best, serie); } else serie = 0;
    });
    const j = top(jeux), a = top(amis);
    box.innerHTML = `<select id="evw">${Object.keys(names).map(x => `<option ${x === who ? "selected" : ""}>${E(x)}</option>`).join("")}</select>
      <p>🎮 <b>${n}</b> parties, 🏆 <b>${v}</b> victoires</p><p>❤️ Jeu préféré : <b>${E(j[0])}</b> (${j[1]})</p>
      <p>🤝 Partenaire le plus fréquent : <b>${a ? E(a[0]) : "aucun"}</b></p><p>🔥 Plus belle série : <b>${best}</b></p>`;
  }
  PAGES.bilan = () => { setTimeout(bilan); return `<section class="card"><h2>🎬 Mon année ${an()}</h2><div id="evb">Calcul en cours…</div></section>`; };
  document.addEventListener("change", ev => { if (ev.target.id === "evw") bilan(ev.target.value); });
  // ---------- Anniversaires (#/anniversaires) ----------
  const annivs = () => Core.get("event.anniv") || {};
  const today = () => { const d = md(new Date()), b = new Date(new Date().getFullYear(), 1, 29).getMonth() === 1;
    return Object.keys(annivs()).filter(n => annivs()[n] === d || (!b && d === 228 && annivs()[n] === 229)); };
  const DEFIS = ["choisit le jeu et les équipes.", "commence toutes les parties.", "a droit à un joker « on recommence ».", "invente une règle pour une manche.", "se fait applaudir à chaque manche gagnée."];
  const fete = () => today().map(n => `<section class="card"><h2>👑 Joyeux anniversaire ${E(n)} !</h2><p>Défi du jour : ${E(n)} ${DEFIS[new Date().getFullYear() % DEFIS.length]}</p></section>`).join("");
  PAGES.anniversaires = () => fete() + `<section class="card"><h2>🎂 Anniversaires</h2><input id="evn" placeholder="Prénom" maxlength="30"><input id="evd" type="date"><button data-an="add">Ajouter</button>
    ${Object.entries(annivs()).map(([n, d]) => `<p>${E(n)} : ${d % 100}/${Math.floor(d / 100)} <button data-an="del" data-n="${E(n)}">✕</button></p>`).join("")}</section>`;
  document.addEventListener("click", ev => {
    const b = ev.target.closest("[data-an]");
    if (!b) return;
    const all = { ...annivs() };
    if (b.dataset.an === "add") {
      const n = document.getElementById("evn").value.trim(), d = document.getElementById("evd").value;
      if (!n || !d) return;
      all[n] = Number(d.slice(5, 7) + d.slice(8));
    } else delete all[b.dataset.n];
    Core.set("event.anniv", all);
    document.getElementById("root").innerHTML = PAGES.anniversaires();
  });
  if (today().length) { chip.textContent = "👑 Anniversaire"; chip.href = "#/anniversaires"; }
  if (["#/bilan", "#/anniversaires"].includes(location.hash)) document.getElementById("root").innerHTML = PAGES[location.hash.slice(2)]();
  // ---------- Livre des records (#/livre) ----------
  async function livre() {
    const all = (await Core.list()).filter(p => p.fini && !p.coop && !p.teamOf && p.manches && p.manches.length && p.joueurs.length > 1);
    const box = document.getElementById("evl");
    if (!box) return;
    let come = null, close = null, long = null;
    all.forEach(p => {
      const t = Core.totals(p), rk = Core.rank(p, t).rk, w = rk.indexOf(Math.min(...rk));
      if (rk.filter(r => r === rk[w]).length > 1) return;
      const scale = Math.max(1, ...t.map(Math.abs));
      const gap = Math.min(...t.filter((_, i) => i !== w).map(x => Math.abs(x - t[w])));
      const info = { p, nom: p.joueurs[w] };
      if (!close || gap / scale < close.r) close = { ...info, r: gap / scale, gap };
      if (!long || p.manches.length > long.p.manches.length) long = info;
      for (let k = 1; k < p.manches.length; k++) {
        const c = Core.totals({ ...p, manches: p.manches.slice(0, k) });
        const d = p.low ? c[w] - Math.min(...c) : Math.max(...c) - c[w];
        if (d > 0 && (!come || d / scale > come.r)) come = { ...info, r: d / scale, d };
      }
    });
    const line = (titre, x, txt) => x ? `<p>${titre}<br><b>${E(x.nom)}</b>, ${E(x.p.jeu)} : ${txt}<br><small>${new Date(x.p.date).toLocaleDateString("fr-FR")}</small></p>` : "";
    box.innerHTML = line("🚀 Plus grosse remontée", come, come && come.d + " points de retard effacés") +
      line("😰 Victoire la plus serrée", close, close && close.gap + " point(s) d’écart") +
      line("🐢 Partie la plus longue", long, long && long.p.manches.length + " manches") || "<p>Pas encore de record : termine une partie !</p>";
  }
  PAGES.livre = () => { setTimeout(livre); return `<section class="card"><h2>📜 Livre des records</h2><div id="evl">Calcul en cours…</div></section>`; };
  if (location.hash === "#/livre") document.getElementById("root").innerHTML = PAGES.livre();
})();
