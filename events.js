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
  const win = b => { if (!badges().includes(b)) { Core.set("event.badges", [...badges(), b]); if (typeof confetti === "function") confetti(); if (typeof toast === "function") toast(b); } };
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
    return `<nav class="evnav">${[["livre", "📜", "Records"], ["bilan", "🎬", "Mon année"], ["anniversaires", "🎂", "Anniversaires"], ["vestiaire", "🖼️", "Vestiaire"], ["roue", "🎡", "Roue du jour"], ["tournoi", "🏟️", "Tournoi"], ["choisir", "🤔", "On joue à quoi ?"], ["missions", "🎯", "Missions"], ["album", "📒", "Album"], ["boss", "👹", "Boss du mois"], ["defi", "⭐", "Défi du jour"], ["gage", "🎭", "Gage"], ["jours", "🗓️", "Jours spéciaux"]].map(x => `<a href="#/${x[0]}"><span>${x[1]}</span>${x[2]}</a>`).join("")}</nav><section class="card">${e ? `<h2>${e[1]} ${e[2]}</h2>${BODY[e[0]](s)}` : "<h2>Pas d’événement aujourd’hui</h2>"}</section>` +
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
  // ---------- Vestiaire (#/vestiaire) : bordures d'avatar + compagnon ----------
  const has = re => badges().filter(b => re.test(b)).length;
  const CADRES = [
    ["sapin", "🎄 Guirlande", "5 cases de l’Avent", () => badges().filter(b => NOEL.some(x => b.startsWith(x.split("|")[0]))).length >= 5, "#16a34a,#ef4444,#16a34a,#ef4444,#16a34a"],
    ["givre", "❄️ Givre", "récompense de Nouvel An ou de Chandeleur", () => has(/^(🎆|🥞)/) > 0, "#e0f2fe,#38bdf8,#fff,#38bdf8,#e0f2fe"],
    ["prairie", "🌸 Printemps", "réussir la chasse aux œufs", () => has(/^🐰/) > 0, "#f9a8d4,#86efac,#fde047,#f9a8d4"],
    ["pirate", "🏴‍☠️ Pirate", "trouver le trésor de l’été", () => has(/^🏴/) > 0, "#111,#f59e0b,#111,#f59e0b,#111"],
    ["sorciere", "🎃 Sortilège", "3 potions différentes", () => has(/^🧪/) >= 3, "#f97316,#7c3aed,#111,#f97316"],
    ["or", "👑 Légende", "20 récompenses", () => badges().length >= 20, "#fde68a,#b45309,#fff7ed,#f59e0b,#fde68a"]
  ];
  const BETES = [[0, "🥚", "Œuf mystère"], [3, "🐣", "Poussin"], [8, "🦊", "Renard"], [15, "🦄", "Licorne"], [25, "🐉", "Dragon"]];
  const bete = () => BETES.filter(b => badges().length >= b[0]).pop();
  const porte = () => CADRES.find(c => c[0] === Core.get("event.cadre") && c[3]());
  const ring = c => `conic-gradient(${c[4]})`;
  const habille = () => { const c = porte(); document.documentElement.style.setProperty("--evring", c ? ring(c) : "none"); document.documentElement.classList.toggle("evframed", !!c); };
  if (typeof avatarHtml === "function") {
    const old = avatarHtml;
    avatarHtml = function (o) { const h = old.apply(this, arguments); return o && Core.norm(o.nom || "") === Core.norm(Core.me().nom || "") ? `<span class="evme">${h}</span>` : h; };
  }
  PAGES.vestiaire = () => {
    const b = bete(), next = BETES.find(x => x[0] > badges().length), c = porte();
    return `<section class="card"><h2>🐾 Mon compagnon</h2><div class="evpet">${b[1]}<sup style="font-size:.45em">${["⛄", "⛄", "🌸", "🌸", "🌸", "😎", "😎", "😎", "🍂", "🎃", "🍂", "🎅"][new Date().getMonth()]}</sup></div><p style="text-align:center"><b>${b[2]}</b><br>${next ? `Évolue dans ${next[0] - badges().length} récompense(s)` : "Forme finale !"}</p></section>
      <section class="card"><h2>🖼️ Bordures d’avatar</h2><div class="evframes">${CADRES.map(x => `<div><i style="background:${ring(x)}"></i><b>${x[1]}</b><small>${x[3]() ? "Débloquée" : "🔒 " + x[2]}</small>${x[3]() ? `<button data-cad="${x[0]}">${c === x ? "✔ Retirer" : "Porter"}</button>` : ""}</div>`).join("")}</div></section>`;
  };
  document.addEventListener("click", ev => {
    const b = ev.target.closest("[data-cad]");
    if (!b) return;
    Core.set("event.cadre", Core.get("event.cadre") === b.dataset.cad ? "" : b.dataset.cad);
    habille();
    document.getElementById("root").innerHTML = PAGES.vestiaire();
  });
  document.head.insertAdjacentHTML("beforeend", `<style>
.evframed .av:has(.evme),.evframed .pring:has(.evme){box-shadow:0 0 14px #fff6;outline:0;position:relative;border-radius:50%}
.evframed .av:has(.evme)::after,.evframed .pring:has(.evme)::after{content:"";position:absolute;inset:-5px;border-radius:50%;background:var(--evring);-webkit-mask:radial-gradient(closest-side,transparent 84%,#000 86%);mask:radial-gradient(closest-side,transparent 84%,#000 86%);pointer-events:none}
.evpet{font-size:80px;text-align:center;animation:evp 2s ease-in-out infinite}@keyframes evp{50%{transform:translateY(-10px)}}
.evframes{display:grid;grid-template-columns:1fr 1fr;gap:12px}.evframes div{display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px}.evframes i{width:64px;height:64px;border-radius:50%;-webkit-mask:radial-gradient(closest-side,transparent 72%,#000 75%);mask:radial-gradient(closest-side,transparent 72%,#000 75%)}
#root button[data-cad]{border:0;border-radius:14px;padding:10px 18px;font-weight:700;color:#fff;background:linear-gradient(160deg,#4f46e5,#7c3aed)}
.evnav{grid-template-columns:repeat(2,1fr)!important}</style>`);
  habille();
  if (location.hash === "#/vestiaire") document.getElementById("root").innerHTML = PAGES.vestiaire();
  // ---------- Roue du jour, Tournoi, On joue à quoi ? ----------
  const hasard = a => a[Math.floor(Math.random() * a.length)];
  const show = p => { document.getElementById("root").innerHTML = PAGES[p](); };
  const LOTS = ["🍀 Trèfle porte-bonheur", "⚡ Éclair", "🌈 Arc-en-ciel", "💎 Diamant", "🚀 Fusée", "🐙 Pieuvre", "🍕 Part de pizza", "🎸 Guitare", "🛸 Soucoupe", "🦩 Flamant rose"];
  PAGES.roue = () => {
    const s = Core.get("event.roue") || {}, fait = s.day === day();
    return `<section class="card"><h2>🎡 Roue du jour</h2><div class="evroue" id="evr">${fait ? s.lot.split(" ")[0] : "🎁"}</div><p style="text-align:center">${fait ? `<b>${E(s.lot)}</b><br>Reviens demain !` : "Un tour gratuit par jour."}</p>${fait ? "" : '<button data-x="spin">Tourner la roue</button>'}</section>`;
  };
  PAGES.tournoi = () => {
    const t = Core.get("event.tournoi");
    if (!t) return `<section class="card"><h2>🏟️ Tournoi de soirée</h2><p>Un prénom par ligne (3 à 16).</p><textarea id="evj" rows="6"></textarea><button data-x="start">Lancer le tournoi</button></section>`;
    const champ = t.r.length === 1 && !t.n.length;
    return `<section class="card"><h2>🏟️ Tournoi, tour ${t.tour}</h2>${champ ? `<div class="evroue">🏆</div><p style="text-align:center"><b>${E(t.r[0])}</b> remporte le tournoi !</p>` : `<p>Touche le vainqueur du duel.</p><button data-x="win" data-i="0">${E(t.r[0])}</button> contre <button data-x="win" data-i="1">${E(t.r[1])}</button><p>En attente : ${t.r.slice(2).map(E).join(", ") || "personne"}</p>`}<p><button data-x="reset">Nouveau tournoi</button></p></section>`;
  };
  const JEUX = [["Belote", 4, 4], ["Tarot", 3, 5], ["Président", 4, 8], ["Rami", 2, 6], ["Uno", 2, 10], ["Skyjo", 2, 8], ["6 qui prend", 2, 10], ["Yam’s", 2, 8], ["Petits chevaux", 2, 4], ["Dames", 2, 2], ["Échecs", 2, 2], ["Bataille", 2, 4]];
  PAGES.choisir = () => `<section class="card"><h2>🤔 On joue à quoi ?</h2><p>Combien êtes-vous ?</p><div class="evg">${[2, 3, 4, 5, 6, 7, 8, 10].map(n => `<button data-x="pick" data-i="${n}">${n}</button>`).join("")}</div><div id="evc" class="evroue"></div></section>`;
  document.addEventListener("click", ev => {
    const b = ev.target.closest("[data-x]");
    if (!b) return;
    const x = b.dataset.x, i = Number(b.dataset.i);
    if (x === "pick") { document.getElementById("evc").textContent = hasard(JEUX.filter(j => i >= j[1] && i <= j[2]))[0]; return; }
    if (x === "spin") {
      if ((Core.get("event.roue") || {}).day === day()) return;
      const lot = hasard(LOTS);
      Core.set("event.roue", { day: day(), lot }); win(lot + " " + new Date().getFullYear());
      b.remove(); document.getElementById("evr").classList.add("tourne");
      setTimeout(() => { if (location.hash === "#/roue") show("roue"); }, 1500);
      return;
    }
    let t = Core.get("event.tournoi");
    if (x === "start") {
      const r = [...new Set(document.getElementById("evj").value.split("\n").map(n => n.trim()).filter(Boolean))].slice(0, 16);
      if (r.length < 3) return;
      t = { r: r.sort(() => Math.random() - .5), n: [], tour: 1 };
    }
    if (x === "win" && t) {
      t = { r: t.r.slice(2), n: [...t.n, t.r[i]], tour: t.tour };
      if (t.r.length < 2) { const reste = [...t.n, ...t.r]; t = { r: reste, n: [], tour: reste.length > 1 ? t.tour + 1 : t.tour }; }
    }
    Core.set("event.tournoi", x === "reset" ? null : t);
    show("tournoi");
  });
  document.head.insertAdjacentHTML("beforeend", `<style>.evroue{font-size:56px;text-align:center;margin:12px 0}.evroue.tourne{animation:evt .5s linear 3}@keyframes evt{to{transform:rotate(360deg)}}
#root button[data-x]{border:0;border-radius:14px;min-height:46px;padding:10px 16px;font-weight:700;font-size:16px;color:#fff;background:linear-gradient(160deg,#4f46e5,#7c3aed)}
.evframed .av:has(.evme)::after,.evframed .pring:has(.evme)::after,.evframes i{animation:evt 6s linear infinite}</style>`);
  if (["#/roue", "#/tournoi", "#/choisir"].includes(location.hash)) show(location.hash.slice(2));
  // ---------- Encore plus de récompenses ----------
  const palier = n => () => badges().length >= n;
  [["bronze", "🥉 Bronze", 5, "#b45309,#fdba74,#b45309"], ["argent", "🥈 Argent", 12, "#64748b,#fff,#64748b"], ["ocean", "🌊 Océan", 18, "#0ea5e9,#1e3a8a,#67e8f9,#0ea5e9"],
    ["lave", "🌋 Lave", 30, "#111,#ef4444,#f59e0b,#111"], ["galaxie", "🌌 Galaxie", 40, "#1e1b4b,#a855f7,#22d3ee,#1e1b4b"], ["arc", "🌈 Arc-en-ciel", 50, "red,orange,yellow,green,blue,violet,red"]]
    .forEach(c => CADRES.push([c[0], c[1], c[2] + " récompenses", palier(c[2]), c[3]]));
  LOTS.push("🐢 Tortue", "🍩 Donut", "🪐 Planète", "🎈 Ballon", "🦖 Dino", "🍉 Pastèque", "🎩 Haut-de-forme", "🪄 Baguette magique", "🐝 Abeille", "⚓ Ancre", "🧩 Puzzle", "🏰 Château", "🦜 Perroquet", "🌵 Cactus", "🍀 Trèfle d’or");
  BETES.push([40, "🦅", "Phénix"], [60, "🐲", "Dragon ancestral"]);
  const TITRES = [["Débutant", 0], ["Joueur motivé", 3], ["Collectionneur", 10], ["As des fêtes", 20], ["Maître des saisons", 35], ["Légende vivante", 55]];
  const titre = () => TITRES.find(t => t[0] === Core.get("event.titre") && badges().length >= t[1]);
  const ruban = () => { const t = titre(); chip.dataset.titre = t ? "🎖️ " + t[0] : ""; };
  const vest = PAGES.vestiaire;
  PAGES.vestiaire = () => vest() + `<section class="card"><h2>🎖️ Titres</h2>${TITRES.map(t => `<p><button data-titre="${t[0]}" ${badges().length < t[1] ? "disabled" : ""}>${badges().length < t[1] ? "🔒 " : ""}${t[0]}</button> <small>${t[1]} récompenses</small></p>`).join("")}</section>
    <section class="card"><h2>🔥 Série de visites</h2><p>${(Core.get("event.serie") || {}).n || 1} jour(s) d’affilée. Cadeaux à 3, 7, 14 et 30 jours.</p></section>`;
  document.addEventListener("click", ev => {
    const b = ev.target.closest("[data-titre]");
    if (!b) return;
    Core.set("event.titre", b.dataset.titre); ruban(); show("vestiaire");
  });
  const s = Core.get("event.serie") || {};
  if (s.day !== day()) {
    const n = s.day === new Date(Date.now() - 864e5).toDateString() ? s.n + 1 : 1;
    Core.set("event.serie", { day: day(), n });
    const c = { 3: "🔥 Flamme", 7: "☄️ Météore", 14: "⚔️ Fidèle", 30: "🏅 Inarrêtable" }[n];
    if (c) win(c + " " + new Date().getFullYear());
  }
  document.head.insertAdjacentHTML("beforeend", `<style>.evchip:not([data-titre=""])::after{content:" · " attr(data-titre)}#root button[data-titre]{border:0;border-radius:12px;padding:10px 14px;font-weight:700;color:#fff;background:#4f46e5}#root button[data-titre]:disabled{opacity:.35}</style>`);
  ruban();
  if (location.hash === "#/vestiaire") show("vestiaire");
  // ---------- Missions de la semaine, coffre, album ----------
  const lundi = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; };
  const RARES = ["🐉 Œuf de dragon", "🔮 Boule de cristal", "🗝️ Clé ancienne", "🌠 Étoile filante", "🦚 Paon royal", "🧿 Amulette", "⚜️ Lys d’or", "🪙 Pièce antique"];
  const ouverts = () => Core.get("event.coffres") || 0;
  async function missions() {
    const all = (await Core.list()).filter(p => p.fini), box = document.getElementById("evm");
    if (!box) return;
    const sem = all.filter(p => new Date(p.date) >= lundi());
    const M = [["Terminer 3 parties", sem.length, 3], ["Essayer 2 jeux différents", new Set(sem.map(p => p.jeu)).size, 2], ["Jouer avec 4 personnes différentes", new Set(sem.flatMap(p => p.joueurs)).size, 4]];
    M.forEach((m, i) => { if (m[1] >= m[2]) win("🎯 Mission " + (i + 1) + " du " + lundi().toLocaleDateString("fr-FR")); });
    const dispo = Math.floor(all.length / 5) - ouverts();
    box.innerHTML = M.map(m => `<p>${m[1] >= m[2] ? "✅" : "⬜"} ${m[0]} <b>${Math.min(m[1], m[2])}/${m[2]}</b><progress max="${m[2]}" value="${m[1]}"></progress></p>`).join("") +
      `<h2>🧰 Coffres surprise</h2><p>Un coffre toutes les 5 parties terminées.</p><button data-x="coffre" ${dispo > 0 ? "" : "disabled"}>Ouvrir un coffre (${Math.max(0, dispo)})</button>`;
  }
  PAGES.missions = () => { setTimeout(missions); return `<section class="card"><h2>🎯 Missions de la semaine</h2><div id="evm">Chargement…</div></section>`; };
  PAGES.album = () => [["🎄 Noël", NOEL.map(x => x.split("|")[0])], ["🎡 Roue", LOTS], ["🧰 Trésors rares", RARES]].map(([t, l]) => {
    const a = x => badges().some(b => b.startsWith(x + " "));
    return `<section class="card"><h2>${t} ${l.filter(a).length}/${l.length}</h2><div class="evalbum">${l.map(x => `<div class="${a(x) ? "" : "non"}"><span>${x.split(" ")[0]}</span><small>${a(x) ? x.slice(x.indexOf(" ") + 1) : "???"}</small></div>`).join("")}</div></section>`;
  }).join("");
  document.addEventListener("click", ev => {
    if (!ev.target.closest('[data-x="coffre"]')) return;
    const manque = RARES.filter(x => !badges().some(b => b.startsWith(x + " ")));
    const lot = hasard(manque.length ? manque : RARES);
    Core.set("event.coffres", ouverts() + 1); win(lot + " " + new Date().getFullYear());
    show("missions");
    document.getElementById("root").insertAdjacentHTML("afterbegin", `<section class="card"><div class="evroue tourne">${lot.split(" ")[0]}</div><p style="text-align:center">Tu as trouvé : <b>${lot}</b></p></section>`);
  });
  document.head.insertAdjacentHTML("beforeend", `<style>#evm progress{width:100%;height:10px}#root button[data-x]:disabled{opacity:.4}.evalbum{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.evalbum div{display:flex;flex-direction:column;align-items:center;text-align:center;padding:8px 2px;border-radius:12px;border:1px solid #fbbf24}.evalbum span{font-size:28px}.evalbum small{font-size:10px}.evalbum .non{opacity:.3;border-color:currentColor}.evalbum .non span{filter:grayscale(1) brightness(0)}</style>`);
  if (["#/missions", "#/album"].includes(location.hash)) show(location.hash.slice(2));
  // ---------- Boss du mois, gages, défi du jour, jours spéciaux, confettis ----------
  function confetti() {
    const d = document.createElement("div"); d.className = "evconf";
    d.innerHTML = Array.from({ length: 24 }, (_, i) => `<i style="left:${Math.random() * 100}%;animation-delay:${Math.random() * .6}s">${["🎉", "✨", "⭐", "🎊"][i % 4]}</i>`).join("");
    document.body.appendChild(d); setTimeout(() => d.remove(), 2600);
  }
  const BOSS = [["🧊", "Roi des Glaces"], ["💘", "Cupidon rebelle"], ["🌪️", "Tempête de Mars"], ["🐛", "Ver géant d’Avril"], ["🌷", "Reine des Ronces"], ["☀️", "Titan Solaire"], ["🦈", "Requin Mégalodon"], ["🏜️", "Sphinx du Désert"], ["🍂", "Esprit d’Automne"], ["👻", "Fantôme Ancestral"], ["🦃", "Dindon Colossal"], ["🎅", "Père Fouettard"]];
  async function boss() {
    const m = new Date().getMonth(), b = BOSS[m], box = document.getElementById("evbo");
    if (!box) return;
    const debut = new Date(new Date().getFullYear(), m, 1);
    const n = (await Core.list()).filter(p => p.fini && new Date(p.date) >= debut).length, pv = 10, rest = Math.max(0, pv - n);
    if (!rest) win("🏆 Vainqueur : " + b[1] + " " + new Date().getFullYear());
    box.innerHTML = `<div class="evroue">${rest ? b[0] : "💥"}</div><p style="text-align:center"><b>${b[1]}</b></p><progress max="${pv}" value="${rest}" style="width:100%;height:14px"></progress><p style="text-align:center">${rest ? `${rest} PV restants : chaque partie terminée inflige 1 coup.` : "Vaincu ! Reviens le mois prochain."}</p>`;
  }
  PAGES.boss = () => { setTimeout(boss); return `<section class="card"><h2>👹 Boss du mois</h2><div id="evbo">Chargement…</div></section>`; };
  const GAGES = ["Imite un animal jusqu’au prochain tour", "Raconte une blague", "Parle en rimes pendant 2 minutes", "Fais 10 pompes ou 10 squats", "Chante le refrain d’une chanson au choix des autres", "Fais un compliment à chaque joueur", "Joue la prochaine manche les yeux fermés", "Parle avec un accent jusqu’à la fin de la partie", "Prépare une boisson pour tout le monde", "Mime un film, les autres devinent", "Dis ton secret le plus drôle", "Danse 20 secondes"];
  const DEFIS2 = ["Fais gagner quelqu’un d’autre", "Joue une partie sans parler", "Essaie un jeu que tu n’as jamais joué", "Invite un nouveau joueur", "Termine une partie en moins de 10 minutes", "Joue avec ta main non dominante", "Annonce ta victoire avant de jouer"];
  PAGES.gage = () => `<section class="card"><h2>🎭 Gage du perdant</h2><div class="evroue" id="evgg">🎭</div><button data-x="gage">Tirer un gage</button></section>`;
  PAGES.defi = () => { const s = Core.get("event.defi") || {}, i = Math.floor(Date.now() / 864e5) % DEFIS2.length, fait = s.day === day();
    return `<section class="card"><h2>⭐ Défi du jour</h2><p style="text-align:center;font-size:20px"><b>${DEFIS2[i]}</b></p><p>Défis réussis : ${s.n || 0}</p><button data-x="defi" ${fait ? "disabled" : ""}>${fait ? "Réussi aujourd’hui !" : "Je l’ai fait"}</button></section>`; };
  const JOURS = [[214, "💘", "Saint-Valentin"], [321, "🌱", "Premier jour du printemps"], [401, "🐟", "Poisson d’avril"], [621, "🎵", "Fête de la musique"], [714, "🎆", "Fête nationale"], [1031, "🎃", "Halloween"], [1224, "🎁", "Réveillon de Noël"], [1231, "🥂", "Saint-Sylvestre"]];
  PAGES.jours = () => { const aujourdhui = JOURS.find(j => j[0] === md(new Date())), pris = badges();
    return `<section class="card"><h2>🗓️ Jours spéciaux</h2>${aujourdhui ? `<p>Aujourd’hui : <b>${aujourdhui[1]} ${aujourdhui[2]}</b></p><button data-x="jour" ${pris.some(b => b.startsWith(aujourdhui[1] + " " + aujourdhui[2] + " " + new Date().getFullYear())) ? "disabled" : ""}>Récupérer mon cadeau</button>` : "<p>Pas de jour spécial aujourd’hui.</p>"}
      <p>${JOURS.map(j => `${pris.some(b => b.startsWith(j[1] + " " + j[2])) ? "✅" : "⬜"} ${j[1]} ${j[2]} (${j[0] % 100}/${Math.floor(j[0] / 100)})`).join("<br>")}</p></section>`; };
  document.addEventListener("click", ev => {
    const b = ev.target.closest("[data-x]");
    if (!b) return;
    if (b.dataset.x === "gage") document.getElementById("evgg").textContent = hasard(GAGES);
    if (b.dataset.x === "defi") { const s = Core.get("event.defi") || {}; Core.set("event.defi", { day: day(), n: (s.n || 0) + 1 }); win("⭐ Défi n°" + ((s.n || 0) + 1)); show("defi"); }
    if (b.dataset.x === "jour") { const j = JOURS.find(x => x[0] === md(new Date())); if (j) { win(j[1] + " " + j[2] + " " + new Date().getFullYear()); show("jours"); } }
  });
  document.head.insertAdjacentHTML("beforeend", `<style>.evconf{position:fixed;inset:0;pointer-events:none;z-index:99;overflow:hidden}.evconf i{position:absolute;top:-30px;font-style:normal;font-size:26px;animation:evf 2s ease-in forwards}@keyframes evf{to{transform:translateY(105vh) rotate(360deg)}}#evgg{font-size:22px;min-height:60px}</style>`);
  if (["#/boss", "#/gage", "#/defi", "#/jours"].includes(location.hash)) show(location.hash.slice(2));
  // ---------- Ambiance de saison, question du jour, succès, duel ----------
  const SAISON = () => { const m = new Date().getMonth(); return m === 11 || m < 2 ? ["❄️", "Neige"] : m < 5 ? ["🌸", "Pétales"] : m < 8 ? ["✨", "Lucioles"] : ["🍂", "Feuilles"]; };
  const ambiance = () => {
    document.querySelectorAll(".evamb").forEach(x => x.remove());
    if (Core.get("event.amb") === false) return;
    const d = document.createElement("div"); d.className = "evamb";
    d.innerHTML = Array.from({ length: 14 }, () => `<i style="left:${Math.random() * 100}%;animation-duration:${8 + Math.random() * 8}s;animation-delay:-${Math.random() * 12}s;font-size:${12 + Math.random() * 14}px">${SAISON()[0]}</i>`).join("");
    document.body.appendChild(d);
  };
  ambiance();
  const QUIZ = [["Combien de cartes dans un jeu classique ?", ["32 ou 52 (selon le jeu)", "40", "60"], 0], ["Quel jeu se joue avec des petits chevaux ?", ["Les dames", "Le ludo", "Le tarot"], 1], ["Au Yam’s, combien de dés lance-t-on ?", ["3", "5", "6"], 1], ["Combien de cases sur un échiquier ?", ["64", "81", "100"], 0], ["Au Uno, que fait la carte +2 ?", ["Inverse le sens", "Fait piocher 2 cartes", "Passe un tour"], 1], ["Combien de joueurs à la belote ?", ["2", "4", "6"], 1], ["Quelle couleur n’existe pas aux cartes ?", ["Cœur", "Trèfle", "Étoile"], 2], ["Combien de faces a un dé classique ?", ["6", "8", "12"], 0], ["Que vaut la dame de cœur au Président ?", ["Plus que le roi", "Moins que le roi", "Pareil que l’as"], 1], ["Que signifie « jouer atout » ?", ["Jouer sa meilleure couleur", "Jouer la couleur maîtresse", "Passer"], 1]];
  PAGES.question = () => { const s = Core.get("event.quizj") || {}, i = Math.floor(Date.now() / 864e5) % QUIZ.length, q = QUIZ[i];
    return `<section class="card"><h2>🧠 Question du jour</h2><p><b>${q[0]}</b></p>${s.day === day() ? `<p>${s.ok ? "✅ Bravo !" : "❌ Raté, retente demain."} Bonnes réponses : ${s.n || 0}</p>` : q[1].map((x, k) => `<p><button data-x="rep" data-i="${k}">${x}</button></p>`).join("")}</section>`; };
  const SUCCES = [["Premier pas", () => badges().length >= 1], ["Collectionneur", () => badges().length >= 10], ["Habitué", () => badges().length >= 25], ["Légende", () => badges().length >= 50], ["Champion de Noël", () => badges().filter(b => NOEL.some(x => b.startsWith(x.split("|")[0]))).length >= 12], ["Chasseur de trésors", () => badges().some(b => /^(🏴|🐰)/.test(b))], ["Alchimiste", () => has(/^🧪/) >= 3], ["Fidèle", () => badges().some(b => /^(☄️|⚔️|🏅)/.test(b))], ["Chanceux", () => has(/^(🐉|🔮|🗝️|🌠|🦚|🧿|⚜️|🪙)/) >= 3], ["Invaincu", () => badges().some(b => b.startsWith("🏆 Vainqueur"))], ["Fêtard", () => has(/^(💘|🌱|🐟|🎵|🎆 Fête|🎃 Halloween|🎁 Réveillon|🥂)/) >= 3], ["Stratège", () => (Core.get("event.duel") || {}).v >= 5]];
  PAGES.succes = () => `<section class="card"><h2>🏅 Succès ${SUCCES.filter(s => s[1]()).length}/${SUCCES.length}</h2>${SUCCES.map(s => `<p>${s[1]() ? "✅" : "🔒"} <b>${s[0]}</b></p>`).join("")}</section>`;
  const GES = [["🪨", "Pierre"], ["📄", "Feuille"], ["✂️", "Ciseaux"]];
  PAGES.duel = () => { const d = Core.get("event.duel") || {};
    return `<section class="card"><h2>⚔️ Duel contre l’ordi</h2><div class="evg" style="grid-template-columns:repeat(3,1fr)">${GES.map((g, i) => `<button data-x="duel" data-i="${i}">${g[0]}</button>`).join("")}</div><div class="evroue" id="evdu">❔</div><p style="text-align:center" id="evdt">Victoires : ${d.v || 0} (5 = badge)</p></section>`; };
  document.addEventListener("click", ev => {
    const b = ev.target.closest("[data-x]");
    if (!b) return;
    const i = Number(b.dataset.i);
    if (b.dataset.x === "rep") { const q = QUIZ[Math.floor(Date.now() / 864e5) % QUIZ.length], s = Core.get("event.quizj") || {}, ok = i === q[2];
      Core.set("event.quizj", { day: day(), ok, n: (s.n || 0) + (ok ? 1 : 0) }); if (ok) win("🧠 Quiz n°" + ((s.n || 0) + 1)); show("question"); }
    if (b.dataset.x === "duel") { const o = Math.floor(Math.random() * 3), d = Core.get("event.duel") || {}, g = (i - o + 3) % 3 === 1;
      if (g) { d.v = (d.v || 0) + 1; if (d.v === 5) win("⚔️ Maître du duel"); } Core.set("event.duel", d);
      document.getElementById("evdu").textContent = GES[o][0]; document.getElementById("evdt").textContent = (i === o ? "Égalité" : g ? "Gagné !" : "Perdu…") + " · Victoires : " + (d.v || 0); }
    if (b.dataset.x === "amb") { Core.set("event.amb", Core.get("event.amb") === false); ambiance(); show("evenements"); }
  });
  const GROUPES = [["🎉 Fêtes et saisons", [["livre", "📜", "Records"], ["bilan", "🎬", "Mon année"], ["anniversaires", "🎂", "Anniversaires"], ["jours", "🗓️", "Jours spéciaux"], ["boss", "👹", "Boss du mois"]]],
    ["🎁 Collection", [["vestiaire", "🖼️", "Vestiaire"], ["album", "📒", "Album"], ["succes", "🏅", "Succès"], ["missions", "🎯", "Missions"]]],
    ["🎲 Jeux et défis", [["roue", "🎡", "Roue du jour"], ["defi", "⭐", "Défi du jour"], ["question", "🧠", "Question du jour"], ["duel", "⚔️", "Duel"], ["tournoi", "🏟️", "Tournoi"], ["choisir", "🤔", "On joue à quoi ?"], ["gage", "🎭", "Gage"]]]];
  const evp = PAGES.evenements;
  PAGES.evenements = () => evp().replace(/<nav class="evnav">.*?<\/nav>/s, GROUPES.map(g => `<h3 class="evh">${g[0]}</h3><nav class="evnav">${g[1].map(x => `<a href="#/${x[0]}"><span>${x[1]}</span>${x[2]}</a>`).join("")}</nav>`).join("")) +
    `<p style="text-align:center"><button data-x="amb">${Core.get("event.amb") === false ? "Activer" : "Couper"} l’ambiance ${SAISON()[0]}</button></p>`;
  document.head.insertAdjacentHTML("beforeend", `<style>.evamb{position:fixed;inset:0;pointer-events:none;z-index:1;overflow:hidden}.evamb i{position:absolute;top:-30px;font-style:normal;opacity:.7;animation:evf linear infinite}.evh{margin:18px 0 0}.evnav{grid-template-columns:repeat(3,1fr)!important}</style>`);
  if (["#/question", "#/succes", "#/duel"].includes(location.hash)) show(location.hash.slice(2));
  // ---------- Outils : sablier, lanceur, paris, lettre au Père Noël ----------
  let chrono = null;
  PAGES.sablier = () => `<section class="card"><h2>⏳ Sablier de tour</h2><div class="evroue" id="evs">30</div><div class="evg" style="grid-template-columns:repeat(4,1fr)">${[15, 30, 60, 120].map(n => `<button data-x="sab" data-i="${n}">${n}s</button>`).join("")}</div></section>`;
  PAGES.lanceur = () => `<section class="card"><h2>🎲 Lanceur</h2><div class="evroue" id="evl2">🎲</div><div class="evg" style="grid-template-columns:repeat(3,1fr)"><button data-x="de" data-i="6">Dé 6</button><button data-x="de" data-i="20">Dé 20</button><button data-x="de" data-i="2">Pile/Face</button></div><p><input id="evq" placeholder="Prénoms séparés par des virgules"><button data-x="tire">Tirer au sort</button></p></section>`;
  const P = () => Core.get("event.paris") || { p: {}, s: {} };
  PAGES.paris = () => { const d = P(), n = Object.keys(d.p).length;
    return `<section class="card"><h2>🔮 Paris entre amis</h2><p>Avant la partie, chacun devine le vainqueur.</p><input id="evpa" placeholder="Parieur"><input id="evpb" placeholder="Il parie sur…"><button data-x="pari">Parier</button>
      <p>${Object.entries(d.p).map(([a, b]) => `${E(a)} → ${E(b)}`).join("<br>") || "Aucun pari."}</p>${n ? `<input id="evpw" placeholder="Qui a gagné ?"><button data-x="verdict">Valider le résultat</button><button data-x="razp">Vider</button>` : ""}
      <h3>Points de voyant</h3><p>${Object.entries(d.s).sort((a, b) => b[1] - a[1]).map(([a, b]) => `${E(a)} : ${b}`).join("<br>") || "—"}</p></section>`; };
  PAGES.lettre = () => { const m = new Date().getMonth(), s = Core.get("event.lettre") || {};
    return `<section class="card"><h2>🎅 Lettre au Père Noël</h2>${m !== 10 && m !== 11 ? "<p>Le Père Noël ne reçoit le courrier qu’en novembre et décembre.</p>" : `<textarea id="evlt" rows="6" placeholder="Cher Père Noël…">${E(s.t || "")}</textarea><button data-x="lettre">${s.t ? "Mettre à jour" : "Envoyer au pôle Nord"}</button>${s.t ? "<p>✉️ Ta lettre est partie !</p>" : ""}`}</section>`; };
  document.addEventListener("click", ev => {
    const b = ev.target.closest("[data-x]");
    if (!b) return;
    const x = b.dataset.x, i = Number(b.dataset.i), v = id => document.getElementById(id).value.trim();
    if (x === "sab") { clearInterval(chrono); let t = i; const o = document.getElementById("evs"); o.textContent = t;
      chrono = setInterval(() => { t--; if (!document.getElementById("evs")) return clearInterval(chrono); o.textContent = t > 0 ? t : "⏰"; if (t <= 0) { clearInterval(chrono); if (navigator.vibrate) navigator.vibrate([300, 150, 300]); } }, 1000); }
    if (x === "de") document.getElementById("evl2").textContent = i === 2 ? hasard(["Pile", "Face"]) : 1 + Math.floor(Math.random() * i);
    if (x === "tire") { const l = v("evq").split(",").map(n => n.trim()).filter(Boolean); if (l.length) document.getElementById("evl2").textContent = hasard(l); }
    if (x === "pari") { const a = v("evpa"), c = v("evpb"); if (a && c) { const d = P(); d.p[a] = c; Core.set("event.paris", d); show("paris"); } }
    if (x === "razp") { const d = P(); d.p = {}; Core.set("event.paris", d); show("paris"); }
    if (x === "verdict") { const d = P(), g = Core.norm(v("evpw")); if (!g) return; Object.entries(d.p).forEach(([a, c]) => { if (Core.norm(c) === g) d.s[a] = (d.s[a] || 0) + 1; });
      d.p = {}; Core.set("event.paris", d); if (Object.values(d.s).some(n => n >= 3)) win("🔮 Grand voyant"); show("paris"); }
    if (x === "lettre") { const t = v("evlt"); if (t) { Core.set("event.lettre", { t }); win("✉️ Lettre au Père Noël " + new Date().getFullYear()); show("lettre"); } }
  });
  GROUPES.push(["🧰 Outils", [["sablier", "⏳", "Sablier"], ["lanceur", "🎲", "Lanceur"], ["paris", "🔮", "Paris"], ["lettre", "🎅", "Lettre Père Noël"]]]);
  if (["#/sablier", "#/lanceur", "#/paris", "#/lettre"].includes(location.hash)) show(location.hash.slice(2));
  // ---------- Rivalités, meilleur duo, sauvegarde et partage ----------
  const hist = async () => (await Core.list()).filter(p => p.fini && !p.coop && !p.teamOf && p.manches && p.joueurs.length > 1);
  const gagnant = p => { const rk = Core.rank(p, Core.totals(p)).rk, m = Math.min(...rk), w = rk.indexOf(m); return rk.filter(r => r === m).length > 1 ? -1 : w; };
  async function rival(a, b) {
    const all = await hist(), box = document.getElementById("evr2");
    if (!box) return;
    const noms = [...new Set(all.flatMap(p => p.joueurs))].sort(), pair = {};
    all.forEach(p => { const w = gagnant(p), n = p.joueurs.map(Core.norm); p.joueurs.forEach((x, i) => p.joueurs.forEach((y, j) => { if (i < j) { const k = [x, y].sort().join("|"); pair[k] = pair[k] || { n: 0, v: {} }; pair[k].n++; if (w === i || w === j) pair[k].v[p.joueurs[w]] = (pair[k].v[p.joueurs[w]] || 0) + 1; } })); });
    const duo = Object.entries(pair).sort((x, y) => y[1].n - x[1].n).slice(0, 3);
    a = a || noms[0]; b = b || noms[1];
    const s = a && b && pair[[a, b].sort().join("|")];
    const opt = (cur) => noms.map(x => `<option ${x === cur ? "selected" : ""}>${E(x)}</option>`).join("");
    box.innerHTML = `<select id="evra">${opt(a)}</select> ⚔️ <select id="evrb">${opt(b)}</select>` +
      (s ? `<p>${s.n} parties ensemble</p><p>🏆 ${E(a)} : <b>${s.v[a] || 0}</b> · ${E(b)} : <b>${s.v[b] || 0}</b></p>` : "<p>Pas encore de partie commune.</p>") +
      `<h3>💞 Meilleurs duos</h3>` + (duo.map(d => `<p>${d[0].split("|").map(E).join(" & ")} : ${d[1].n} parties</p>`).join("") || "<p>—</p>");
  }
  PAGES.rivalite = () => { setTimeout(rival); return `<section class="card"><h2>⚔️ Rivalités</h2><div id="evr2">Calcul…</div></section>`; };
  document.addEventListener("change", ev => { if (ev.target.id === "evra" || ev.target.id === "evrb") rival(document.getElementById("evra").value, document.getElementById("evrb").value); });
  const CLES = ["badges", "anniv", "cadre", "titre", "serie", "roue", "defi", "duel", "paris", "lettre", "coffres", "quizj", "tournoi", "amb", "cartes", "pack", "mem"];
  for (const id of EV.map(e => e[0])) for (const y of [new Date().getFullYear() - 1, new Date().getFullYear()]) CLES.push(id + "." + y);
  PAGES.sauvegarde = () => `<section class="card"><h2>💾 Sauvegarde et partage</h2><p>🎁 ${badges().length} récompenses · ${bete()[1]} ${bete()[2]}</p><button data-x="partage">Partager ma collection</button><h3>Sauvegarde</h3><p>Copie ce texte pour garder tes récompenses en lieu sûr.</p><button data-x="export">Copier ma sauvegarde</button><textarea id="evsv" rows="4" placeholder="Colle ici une sauvegarde pour la restaurer"></textarea><button data-x="import">Restaurer</button><p id="evsm"></p></section>`;
  document.addEventListener("click", async ev => {
    const b = ev.target.closest("[data-x]");
    if (!b) return;
    const m = t => { const o = document.getElementById("evsm"); if (o) o.textContent = t; };
    if (b.dataset.x === "partage") { const t = `J’ai ${badges().length} récompenses sur ScoreMaster ! Mon compagnon : ${bete()[1]} ${bete()[2]}.`; try { navigator.share ? await navigator.share({ text: t }) : (await navigator.clipboard.writeText(t), m("Texte copié !")); } catch (e) { } }
    if (b.dataset.x === "export") { const o = {}; CLES.forEach(k => { const v = Core.get("event." + k); if (v !== undefined && v !== null) o[k] = v; }); try { await navigator.clipboard.writeText(JSON.stringify(o)); m("Sauvegarde copiée !"); } catch (e) { document.getElementById("evsv").value = JSON.stringify(o); m("Copie-la depuis la zone de texte."); } }
    if (b.dataset.x === "import") { try { const o = JSON.parse(document.getElementById("evsv").value); Object.keys(o).filter(k => CLES.includes(k)).forEach(k => Core.set("event." + k, o[k])); m("Restauré ! " + Object.keys(o).length + " éléments."); habille(); } catch (e) { m("Sauvegarde invalide."); } }
  });
  const ann = PAGES.anniversaires;
  PAGES.anniversaires = () => { const t = new Date(), prochains = Object.entries(annivs()).map(([n, d]) => { let j = new Date(t.getFullYear(), Math.floor(d / 100) - 1, d % 100); if (j < new Date(t.getFullYear(), t.getMonth(), t.getDate())) j.setFullYear(t.getFullYear() + 1); return [n, Math.round((j - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5)]; }).sort((a, b) => a[1] - b[1]).slice(0, 3);
    return ann() + (prochains.length ? `<section class="card"><h2>⏰ Prochains</h2>${prochains.map(p => `<p>${E(p[0])} : ${p[1] ? "dans " + p[1] + " jour(s)" : "aujourd’hui 🎉"}</p>`).join("")}</section>` : ""); };
  GROUPES[0][1].push(["rivalite", "⚔️", "Rivalités"]);
  GROUPES[3][1].push(["sauvegarde", "💾", "Sauvegarde"]);
  if (["#/rivalite", "#/sauvegarde"].includes(location.hash)) show(location.hash.slice(2));
  // ---------- Boosters de cartes, calendrier des événements ----------
  const CARTES = [["🐱", "Chat", 0], ["🐶", "Chien", 0], ["🐰", "Lapin", 0], ["🦊", "Renard", 0], ["🐼", "Panda", 0], ["🐸", "Grenouille", 0], ["🐧", "Manchot", 0], ["🦉", "Hibou", 0], ["🐝", "Abeille", 0], ["🦋", "Papillon", 0], ["🐢", "Tortue", 0], ["🐬", "Dauphin", 0],
    ["🦁", "Lion", 1], ["🐯", "Tigre", 1], ["🦅", "Aigle", 1], ["🐺", "Loup", 1], ["🦈", "Requin", 1], ["🦚", "Paon", 1], ["🐘", "Éléphant", 1], ["🦒", "Girafe", 1],
    ["🦄", "Licorne", 2], ["🐲", "Dragon", 2], ["🦖", "T-Rex", 2], ["🧜", "Sirène", 2], ["🔥", "Phénix", 3], ["👑", "Roi des cartes", 3]];
  const RAR = ["Commune", "Rare", "Épique", "Légendaire"], POIDS = [70, 22, 7, 1];
  const tirer = () => { let r = Math.random() * 100, q = 0; while (q < 3 && r >= POIDS[q]) { r -= POIDS[q]; q++; } return hasard(CARTES.filter(c => c[2] === q)); };
  PAGES.cartes = () => { const col = Core.get("event.cartes") || {}, ok = (Core.get("event.pack") || {}) === day(), nb = CARTES.filter(c => col[c[1]]).length;
    return `<section class="card"><h2>🃏 Boosters de cartes</h2><p>Un booster de 3 cartes par jour. Collection : <b>${nb}/${CARTES.length}</b></p><div id="evpk" class="evroue">🎴</div><button data-x="pack" ${ok ? "disabled" : ""}>${ok ? "Reviens demain !" : "Ouvrir mon booster"}</button></section>
      <section class="card"><div class="evalbum">${CARTES.map(c => `<div class="${col[c[1]] ? "" : "non"}" style="${col[c[1]] ? "border-color:" + ["#94a3b8", "#38bdf8", "#a855f7", "#f59e0b"][c[2]] : ""}"><span>${c[0]}</span><small>${col[c[1]] ? c[1] + " ×" + col[c[1]] : "???"}</small></div>`).join("")}</div></section>`; };
  document.addEventListener("click", ev => {
    if (!ev.target.closest('[data-x="pack"]') || Core.get("event.pack") === day()) return;
    const col = { ...(Core.get("event.cartes") || {}) }, tir = [tirer(), tirer(), tirer()];
    tir.forEach(c => { col[c[1]] = (col[c[1]] || 0) + 1; if (c[2] === 3) win("🃏 Carte légendaire : " + c[1]); });
    Core.set("event.cartes", col); Core.set("event.pack", day());
    if (CARTES.every(c => col[c[1]])) win("🃏 Collection complète " + new Date().getFullYear());
    show("cartes"); confetti();
    document.getElementById("root").insertAdjacentHTML("afterbegin", `<section class="card"><h2>Ton booster</h2><div class="evalbum" style="grid-template-columns:repeat(3,1fr)">${tir.map(c => `<div style="border-color:${["#94a3b8", "#38bdf8", "#a855f7", "#f59e0b"][c[2]]}"><span>${c[0]}</span><small>${c[1]}<br>${RAR[c[2]]}</small></div>`).join("")}</div></section>`);
  });
  PAGES.calendrier = () => { const t = new Date(), auj = md(t), an = t.getFullYear();
    const jours = e => Math.round((new Date(an + (e[3] <= auj && !(auj >= e[3] && auj <= e[4]) ? 1 : 0), Math.floor(e[3] / 100) - 1, e[3] % 100) - new Date(an, t.getMonth(), t.getDate())) / 864e5);
    return `<section class="card"><h2>📅 Calendrier des événements</h2>${EV.map(e => { const actif = auj >= e[3] && auj <= e[4]; return `<p>${e[1]} <b>${E(e[2])}</b><br><small>${e[3] % 100}/${Math.floor(e[3] / 100)} → ${e[4] % 100}/${Math.floor(e[4] / 100)} · ${actif ? "🟢 En cours !" : "dans " + jours(e) + " jour(s)"}</small></p>`; }).join("")}</section>`; };
  GROUPES[0][1].push(["calendrier", "📅", "Calendrier"]);
  GROUPES[1][1].push(["cartes", "🃏", "Boosters"]);
  if (["#/cartes", "#/calendrier"].includes(location.hash)) show(location.hash.slice(2));
  // ---------- Mémoire, blague du jour ----------
  let mem = null;
  const memHtml = () => `<p>Coups : <b>${mem.moves}</b> · Record : <b>${(Core.get("event.mem") || {}).best || "—"}</b></p><div class="evg">${mem.c.map((x, i) => `<button data-x="mem" data-i="${i}" ${mem.f.has(i) ? 'class="done" disabled' : ""}>${mem.f.has(i) || mem.o.includes(i) ? x : "❓"}</button>`).join("")}</div>${mem.f.size === mem.c.length ? `<p style="text-align:center"><b>Bravo, en ${mem.moves} coups !</b></p>` : ""}`;
  PAGES.memoire = () => { mem = { c: [..."🐱🐶🦊🐼🐸🦉🐝🦋"].flatMap(x => [x, x]).sort(() => Math.random() - .5), o: [], f: new Set(), moves: 0, lock: false }; return `<section class="card"><h2>🧩 Mémoire</h2><div id="evm2">${memHtml()}</div><button data-x="mrej">Rejouer</button></section>`; };
  const BLAGUES = [["Que dit un 0 à un 8 ?", "Jolie ceinture !"], ["Pourquoi les plongeurs plongent-ils en arrière ?", "Sinon ils tomberaient dans le bateau."], ["Quel est le comble pour un joueur de cartes ?", "Perdre la face."], ["Que fait un dé qui a perdu ?", "Il passe son tour… de rôle."], ["Pourquoi le joueur de belote est-il toujours calme ?", "Il a de l’atout."], ["Que dit un fantôme à la fin de la partie ?", "C’était à se rouler… en boule de drap !"], ["Quel jeu est toujours en retard ?", "Le Monopoly : il passe toujours par la case départ."], ["Comment appelle-t-on un joueur d’échecs qui triche ?", "Un roque-fort."], ["Pourquoi les cartes sont-elles fatiguées ?", "Elles se font battre toute la soirée."], ["Que dit le joueur de Yam’s en rentrant ?", "J’ai fait un carré, je suis au calme !"]];
  PAGES.blague = () => { const b = BLAGUES[Math.floor(Date.now() / 864e5) % BLAGUES.length]; return `<section class="card"><h2>😄 Blague du jour</h2><p style="font-size:18px"><b>${b[0]}</b></p><button data-x="rep2">Voir la réponse</button><p id="evrp" style="font-size:18px"></p></section>`; };
  document.addEventListener("click", ev => {
    const b = ev.target.closest("[data-x]");
    if (!b) return;
    const x = b.dataset.x, i = Number(b.dataset.i);
    if (x === "rep2") document.getElementById("evrp").textContent = BLAGUES[Math.floor(Date.now() / 864e5) % BLAGUES.length][1];
    if (x === "mrej") show("memoire");
    if (x === "mem" && mem && !mem.lock && !mem.o.includes(i) && !mem.f.has(i)) {
      mem.o.push(i);
      if (mem.o.length === 2) {
        mem.moves++;
        const [a, c] = mem.o;
        if (mem.c[a] === mem.c[c]) { mem.f.add(a); mem.f.add(c); mem.o = []; if (mem.f.size === mem.c.length) { const r = Core.get("event.mem") || {}; if (!r.best || mem.moves < r.best) Core.set("event.mem", { best: mem.moves }); win("🧩 Mémoire en " + mem.moves + " coups"); } }
        else { mem.lock = true; setTimeout(() => { mem.o = []; mem.lock = false; const z = document.getElementById("evm2"); if (z) z.innerHTML = memHtml(); }, 800); }
      }
      document.getElementById("evm2").innerHTML = memHtml();
    }
  });
  GROUPES[2][1].push(["memoire", "🧩", "Mémoire"], ["blague", "😄", "Blague du jour"]);
  if (["#/memoire", "#/blague"].includes(location.hash)) show(location.hash.slice(2));
  // ---------- Recherche et pages récentes dans le menu ----------
  const TOUTES = () => GROUPES.flatMap(g => g[1]);
  const recents = () => (Core.get("event.recent") || []).map(id => TOUTES().find(x => x[0] === id)).filter(Boolean);
  const noter = () => { const id = location.hash.slice(2); if (!TOUTES().some(x => x[0] === id)) return; Core.set("event.recent", [id, ...(Core.get("event.recent") || []).filter(x => x !== id)].slice(0, 4)); };
  addEventListener("hashchange", noter); noter();
  const evp2 = PAGES.evenements;
  PAGES.evenements = () => evp2().replace(/<h3 class="evh">/, `<input id="evsearch" placeholder="🔍 Chercher (roue, cartes, boss…)" autocomplete="off">${recents().length ? `<h3 class="evh">🕘 Récents</h3><nav class="evnav evrec">${recents().map(x => `<a href="#/${x[0]}"><span>${x[1]}</span>${x[2]}</a>`).join("")}</nav>` : ""}<h3 class="evh">`);
  document.addEventListener("input", ev => {
    if (ev.target.id !== "evsearch") return;
    const q = Core.norm(ev.target.value);
    document.querySelectorAll(".evnav:not(.evrec) a").forEach(a => { a.style.display = !q || Core.norm(a.textContent).includes(q) ? "" : "none"; });
  });
  // ---------- Niveau et expérience ----------
  const xp = () => badges().length * 10 + Object.keys(Core.get("event.cartes") || {}).length * 5 + ((Core.get("event.defi") || {}).n || 0) * 3 + ((Core.get("event.serie") || {}).n || 0) * 2;
  const niveau = () => Math.floor(Math.sqrt(xp() / 15)) + 1;
  const seuil = n => Math.ceil(15 * (n - 1) * (n - 1));
  const PALIERS = { 3: "🌱 Niveau 3", 5: "🌟 Niveau 5", 8: "💫 Niveau 8", 10: "🔱 Niveau 10", 15: "👑 Niveau 15" };
  const barre = () => { const n = niveau(); Object.keys(PALIERS).filter(k => n >= k).forEach(k => win(PALIERS[k]));
    const a = seuil(n), b = seuil(n + 1), p = Math.round((xp() - a) / (b - a) * 100), t = titre();
    return `<section class="card"><h2>⚡ Niveau ${n}${t ? " · " + E(t[0]) : ""}</h2><progress max="100" value="${p}" style="width:100%;height:14px"></progress><p style="text-align:center">${xp()} XP · encore ${b - xp()} XP pour le niveau ${n + 1}</p></section>`; };
  const evp3 = PAGES.evenements;
  PAGES.evenements = () => barre() + evp3();
  // ---------- Finitions : retour, notifications, sécurité, accessibilité ----------
  function toast(t) {
    document.querySelectorAll(".evtoast").forEach(x => x.remove());
    const d = document.createElement("div"); d.className = "evtoast"; d.setAttribute("role", "status"); d.textContent = "🎁 Nouvelle récompense : " + t;
    document.body.appendChild(d); setTimeout(() => d.remove(), 3200);
    if (navigator.vibrate) navigator.vibrate(60);
  }
  const dispos = () => { let n = 0; const d = day(), m = new Date().getMonth();
    if ((Core.get("event.roue") || {}).day !== d) n++;
    if ((Core.get("event.defi") || {}).day !== d) n++;
    if ((Core.get("event.quizj") || {}).day !== d) n++;
    if (Core.get("event.pack") !== d) n++;
    if (m === 11 && new Date().getDate() <= 24 && !((get("noel").o || []).includes(new Date().getDate() - 1))) n++;
    return n; };
  const majPuce = () => { chip.dataset.n = dispos(); };
  majPuce(); addEventListener("hashchange", majPuce); document.addEventListener("click", () => setTimeout(majPuce, 50));
  const sauf = ["evenements"];
  GROUPES.flatMap(g => g[1]).map(x => x[0]).concat(sauf).forEach(id => {
    const orig = PAGES[id]; if (!orig) return;
    PAGES[id] = () => { try { return (id === "evenements" ? "" : '<a class="evback" href="#/evenements">← Événement</a>') + orig(); } catch (e) { return '<a class="evback" href="#/evenements">← Événement</a><section class="card"><p>Oups, cette page a eu un souci. Réessaie dans un instant.</p></section>'; } };
  });
  document.head.insertAdjacentHTML("beforeend", `<style>.evtoast{position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:120;max-width:90%;padding:12px 18px;border-radius:99px;font-weight:700;color:#fff;background:linear-gradient(90deg,#e11d48,#f59e0b);box-shadow:0 6px 20px #0008;animation:evd .3s ease-out}@keyframes evd{from{opacity:0;transform:translate(-50%,-20px)}}
.evback{display:inline-block;margin:6px 0 12px;padding:8px 16px;border-radius:99px;text-decoration:none;font-weight:700;color:#fff;background:#4f46e5}
.evchip[data-n]:not([data-n="0"])::before{content:"🔔 " attr(data-n) " · "}
#root button:focus-visible,.evnav a:focus-visible,.evback:focus-visible{outline:3px solid #fde047;outline-offset:2px}
@media (prefers-reduced-motion:reduce){.evamb{display:none}.evamb i,.evconf i,.evpet,.evroue,.evframes i,.evbar i,.evframed .av:has(.evme)::after{animation:none!important}}</style>`);
  // ---------- Carnet de soirée, bonus de week-end ----------
  const carnet = () => Core.get("event.carnet") || [];
  PAGES.carnet = () => `<section class="card"><h2>📓 Carnet de soirée</h2><p>Note tes meilleurs moments de jeu.</p><textarea id="evcn" rows="3" maxlength="300" placeholder="Ce soir : fou rire à la belote…"></textarea><button data-x="carnet">Ajouter</button></section>` +
    (carnet().length ? `<section class="card">${carnet().map((c, i) => `<p><small>${E(c.d)}</small><br>${E(c.t)} <button data-x="cdel" data-i="${i}">✕</button></p>`).join("")}</section>` : "");
  document.addEventListener("click", ev => {
    const b = ev.target.closest("[data-x]");
    if (!b || !["carnet", "cdel"].includes(b.dataset.x)) return;
    let l = carnet().slice();
    if (b.dataset.x === "carnet") { const t = document.getElementById("evcn").value.trim(); if (!t) return; l.unshift({ d: new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }), t }); l = l.slice(0, 30); if (l.length === 5) win("📓 Chroniqueur"); }
    else l.splice(Number(b.dataset.i), 1);
    Core.set("event.carnet", l); show("carnet");
  });
  const wk = new Date(), sem = String(lundi().getTime());
  if ((wk.getDay() === 0 || wk.getDay() === 6) && Core.get("event.weekend") !== sem) { Core.set("event.weekend", sem); win("🏖️ Week-end du " + wk.toLocaleDateString("fr-FR")); }
  CLES.push("carnet", "weekend");
  GROUPES[3][1].push(["carnet", "📓", "Carnet"]);
  { const orig = PAGES.carnet; PAGES.carnet = () => { try { return '<a class="evback" href="#/evenements">← Événement</a>' + orig(); } catch (e) { return "<p>Oups, réessaie.</p>"; } }; }
  if (location.hash === "#/carnet") show("carnet");
})();
