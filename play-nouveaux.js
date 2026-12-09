// Jeux jouables dans l'appli — partie 5 (v2.83.0) : Sept et demi (cartes), Plus haut ou plus bas (cartes), Fermer la boîte (dés),
// Culture générale (quiz), Calcul éclair et Tape-taupe (solos rapides). Même contexte que les autres : c = { box, players, solo, onStop, best, end }.
// Utilise les aides de play-solo.js : G, shuffle, pick, rnd, timer, later, keys, beep, SOLO.
(function () {
  "use strict";
  if (!window.PLAY || typeof G !== "function") return;
  // Niveau des ordinateurs (réglage Paramètres > Niveau des ordinateurs) : 0 facile, 1 normal, 2 difficile
  window.SMIA = window.SMIA || { level: () => { try { const v = Number(Core.get("ia.level")); return v === 0 || v === 2 ? v : 1; } catch (e) { return 1; } }, names: ["Facile", "Normal", "Difficile"] };
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  const reg = (meta, run) => {                                      // rend jouable une entrée du catalogue (cartes ou autres) ou la crée
    window.PLAY[meta.id] = run;
    const ex = [...(window.CAT_CARTES || []), ...(window.CAT_AUTRES || [])].find(x => x.id === meta.id);
    if (ex) Object.assign(ex, { play: meta.id }, ["min", "max", "dp"].reduce((o, k) => (meta[k] !== undefined ? { ...o, [k]: meta[k] } : o), {}));
    else G(meta, run);
  };
  const st = document.createElement("style");
  st.textContent = `.nvrow{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:10px 0}.nvt{min-width:46px;height:58px;border-radius:12px;border:2px solid rgba(127,127,127,.55);background:rgba(127,127,127,.16);color:inherit;font-size:22px;font-weight:800}
  .nvt.sel{background:linear-gradient(90deg,var(--a1,#e11d48),var(--a2,#f59e0b));color:#fff;border-color:transparent}.nvt.off{opacity:.25;text-decoration:line-through}
  .nvd{display:inline-flex;align-items:center;justify-content:center;width:62px;height:62px;border-radius:14px;background:#fff;color:#111;font-size:34px;font-weight:900;box-shadow:0 3px 10px rgba(0,0,0,.3)}
  .nvpad{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;max-width:280px;margin:10px auto}.nvpad button{height:58px;font-size:24px;font-weight:800;border-radius:14px;border:0;background:rgba(127,127,127,.22);color:inherit}
  .nvans{font-size:44px;font-weight:900;text-align:center;min-height:56px;letter-spacing:.05em}.nvq{font-size:40px;font-weight:900;text-align:center;margin:14px 0}
  .nvholes{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;max-width:320px;margin:12px auto}.nvhole{aspect-ratio:1;border-radius:50%;border:0;background:rgba(127,127,127,.35);font-size:44px}
  .nvopt{display:block;width:100%;text-align:left;margin:8px 0;padding:14px;border-radius:14px;border:2px solid rgba(127,127,127,.5);background:rgba(127,127,127,.12);color:inherit;font-size:17px;font-weight:700}
  .nvopt.ok{background:#16a34a;color:#fff;border-color:#16a34a}.nvopt.ko{background:#dc2626;color:#fff;border-color:#dc2626}`;
  document.head.appendChild(st);
  const card = k => `<span class="cd${"♥♦".includes(k.su) ? " rd" : ""}">${k.r}${k.su}</span>`;
  const plural = (n, a, b) => n > 1 ? b : a;

  // =============================================================== SEPT ET DEMI (cartes, 1 à 6 joueurs contre la banque)
  reg({ id: "sept-et-demi", min: 1, max: 6, dp: 2,
    rules: ["Approche-toi de 7,5 sans le dépasser. Les cartes de 1 à 7 valent leur chiffre, les figures (valet, dame, roi) valent 0,5.", "À ton tour : « Carte » pour piocher, « Rester » pour t'arrêter. Au-dessus de 7,5, tu es éliminé pour la manche.", "Ensuite la banque joue : elle pioche tant qu'elle a moins de 5,5 (selon le niveau des ordinateurs : 5 en facile ; en difficile elle tente de battre ton meilleur total)."],
    scoring: ["Battre la banque rapporte 1 point (2 points avec exactement 7,5). En cas d'égalité, la banque gagne.", "5 manches."], winner: ["Le plus de points après 5 manches."] }, c => {
    const P = c.players.slice(0, 6), n = P.length, ROUNDS = 5, pts = P.map(() => 0);
    const val = h => h.reduce((s, k) => s + (typeof k.r === "number" ? k.r : .5), 0);
    const fmt = v => String(v).replace(".", ",");
    let deck, hands, bank, who, round = 0, phase, res;
    const mk = () => shuffle([...Array(1)].flatMap(() => [..."♠♥♦♣"].flatMap(su => [1, 2, 3, 4, 5, 6, 7, "J", "Q", "K"].map(r => ({ r, su })))));
    const startRound = () => { round++; deck = mk(); hands = P.map(() => [deck.pop()]); bank = [deck.pop()]; who = 0; phase = "play"; res = null; show(); };
    const nextWho = () => { who++; if (who >= n) return bankPlay(); show(); };
    const bankPlay = () => {
      const lv = SMIA.level(), live = hands.map(val).filter(v => v <= 7.5), best = live.length ? Math.max(...live) : 0;
      // facile : la banque s'arrête dès 5 ; normal : 5,5 ; difficile : elle regarde le meilleur joueur et tente de le battre
      while (deck.length && (lv === 0 ? val(bank) < 5 : lv === 2 ? val(bank) < Math.max(5.5, best) && val(bank) < 7.5 : val(bank) < 5.5)) bank.push(deck.pop());
      const bv = val(bank); res = hands.map((h, i) => { const v = val(h); if (v > 7.5) return 0; if (bv > 7.5 || v > bv) { const p = v === 7.5 ? 2 : 1; pts[i] += p; return p; } return 0; });
      phase = "result"; show();
    };
    const show = () => {
      const head = `<div class="gbar"><span>Manche <b>${round}/${ROUNDS}</b></span>${P.map((nm, i) => `<span>${esc(nm)} <b>${pts[i]}</b></span>`).join("")}</div>`;
      const bv = val(bank);
      const bankHtml = `<div class="bjr"><p class="muted">Banque</p><div class="hand">${phase === "result" ? bank.map(card).join("") + ` <b>${fmt(bv)}</b>${bv > 7.5 ? " 💥" : ""}` : card(bank[0]) + ` <span class="cd bk">🂠</span>`}</div></div>`;
      const hs = P.map((nm, i) => { const v = val(hands[i]); return `<div class="bjr${phase === "play" && i === who ? " now" : ""}"><p class="muted">${esc(nm)}${phase === "result" ? ` · <b>${res[i] > 0 ? "+" + res[i] + " 🏆" : v > 7.5 ? "éliminé 💥" : "perdu ❌"}</b>` : ""}</p><div class="hand">${hands[i].map(card).join("")} <b>${fmt(v)}</b>${v > 7.5 ? " 💥" : v === 7.5 ? " ✨" : ""}</div></div>`; }).join("");
      let act = "";
      if (phase === "play") act = `<p class="big">${esc(P[who])}, à toi</p><button class="btn main" data-h="1">➕ Carte</button><button class="btn" data-s="1">✋ Rester</button>`;
      else act = `<button class="btn main" data-n="1">${round >= ROUNDS ? "🏁 Voir le résultat" : "Manche suivante"}</button>`;
      c.box.innerHTML = head + bankHtml + hs + act;
    };
    c.box.onclick = e => {
      if (e.target.closest("[data-h]") && phase === "play") { hands[who].push(deck.pop()); if (val(hands[who]) >= 7.5) nextWho(); else show(); }
      else if (e.target.closest("[data-s]") && phase === "play") nextWho();
      else if (e.target.closest("[data-n]") && phase === "result") {
        if (round >= ROUNDS) { const m = Math.max(...pts); c.end({ text: n === 1 ? `🏁 ${pts[0]} point${plural(pts[0], "", "s")} contre la banque` : `🏆 ${P.filter((_, i) => pts[i] === m).join(" et ")} gagne${pts.filter(v => v === m).length > 1 ? "nt" : ""} !`, names: P, scores: pts, win: true }); }
        else startRound();
      }
    };
    startRound();
  });

  // =============================================================== PLUS HAUT OU PLUS BAS (cartes, solo)
  G({ ...SOLO, id: "hilo-cartes", name: "Plus haut ou plus bas", emoji: "🃏",
    rules: ["Une carte est retournée. Devine si la suivante sera plus haute ou plus basse.", "As = 1 (la plus basse), Roi = 13 (la plus haute)."],
    scoring: ["Chaque bonne réponse fait avancer ta série d'un point. Si la carte suivante a la même valeur, on continue sans perdre."], winner: ["Une erreur et c'est fini : bats ton record de série !"] }, c => {
    const R = ["A", 2, 3, 4, 5, 6, 7, 8, 9, 10, "J", "Q", "K"], deck = shuffle([..."♠♥♦♣"].flatMap(su => R.map((r, i) => ({ r, su, v: i + 1 }))));
    let cur = deck.pop(), score = 0, msg = "", over = false;
    const draw = () => {
      c.box.innerHTML = `<div class="gbar"><span>Série <b>${score}</b></span><span>Record <b>${c.best() ?? 0}</b></span><span>Cartes <b>${deck.length}</b></span></div>
        <div class="hand" style="justify-content:center;font-size:44px;margin:14px 0">${card(cur)}</div><p class="muted" style="text-align:center">${msg || "La prochaine carte sera…"}</p>
        <button class="btn main" data-g="1">⬆️ Plus haute</button><button class="btn" data-g="-1">⬇️ Plus basse</button>`;
    };
    c.box.onclick = e => {
      const b = e.target.closest("[data-g]"); if (!b || over) return;
      const nx = deck.pop(), dir = Number(b.dataset.g), ok = nx.v === cur.v || (dir > 0 ? nx.v > cur.v : nx.v < cur.v);
      if (!ok) { over = true; cur = nx; draw(); beep(180, 300); return c.end({ text: `❌ ${card(nx)} : raté ! Série de ${score}.`, scores: [score], win: true }); }
      if (nx.v !== cur.v) score++; msg = nx.v === cur.v ? "Égalité : on continue !" : "✅ Bien vu !"; cur = nx; beep(520, 80);
      if (!deck.length) { over = true; draw(); return c.end({ text: `🏆 Paquet terminé : série de ${score} !`, scores: [score], win: true }); }
      draw();
    };
    draw();
  });

  // =============================================================== FERMER LA BOÎTE (dés, 1 à 4 joueurs)
  reg({ id: "fermer-boite", name: "Fermer la boîte", emoji: "📦", cat: "Dés", min: 1, max: 4, dp: 2, low: true, teams: false, quick: [], targets: [],
    rules: ["Neuf tuiles numérotées de 1 à 9. Lance les dés, puis ferme des tuiles dont la somme fait exactement le total des dés.", "Quand les tuiles 7, 8 et 9 sont fermées, tu ne lances plus qu'un seul dé.", "Si aucune combinaison n'est possible, ton tour s'arrête."],
    scoring: ["Ton score = la somme des tuiles encore ouvertes (0 si tu fermes tout la boîte !).", "Seul : 3 boîtes d'affilée. À plusieurs : 2 boîtes chacun."], winner: ["Le plus petit score gagne."] }, c => {
    const P = c.players.slice(0, 4), n = P.length, ROUNDS = n === 1 ? 3 : 2, scores = P.map(() => 0);
    const sum = a => a.reduce((s, x) => s + x, 0), can = (t, k) => { const rec = (i, k) => k === 0 || (k > 0 && i < t.length && (rec(i + 1, k - t[i]) || rec(i + 1, k))); return rec(0, k); };
    let who = 0, round = 1, open, dice, sel, phase;
    const box = () => { open = [1, 2, 3, 4, 5, 6, 7, 8, 9]; sel = []; dice = null; phase = "roll"; };
    const roll = () => { const one = [7, 8, 9].every(x => !open.includes(x)); dice = one ? [1 + rnd(6)] : [1 + rnd(6), 1 + rnd(6)]; sel = []; phase = can(open, sum(dice)) ? "pick" : "over"; beep(400, 60); show(); };
    const nextTurn = () => {
      scores[who] += sum(open); who++; if (who >= n) { who = 0; round++; }
      if (round > ROUNDS) { const m = Math.min(...scores); return c.end({ text: n === 1 ? `🏁 Total : ${scores[0]}` : `🏆 ${P.filter((_, i) => scores[i] === m).join(" et ")} gagne${scores.filter(v => v === m).length > 1 ? "nt" : ""} avec ${m} !`, names: P, scores, low: true, win: true }); }
      box(); show();
    };
    const show = () => {
      const head = `<div class="gbar"><span>Boîte <b>${round}/${ROUNDS}</b></span>${P.map((nm, i) => `<span>${esc(nm)} <b>${scores[i]}</b></span>`).join("")}</div>`;
      const tiles = `<div class="nvrow">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(t => `<button class="nvt${open.includes(t) ? "" : " off"}${sel.includes(t) ? " sel" : ""}" data-t="${t}" ${open.includes(t) && phase === "pick" ? "" : "disabled"}>${t}</button>`).join("")}</div>`;
      const dh = dice ? `<div class="nvrow">${dice.map(d => `<span class="nvd">${d}</span>`).join("")}<b style="align-self:center;font-size:22px">= ${sum(dice)}</b></div>` : "";
      let act = "";
      if (phase === "roll") act = `<p class="big">${esc(P[who])}, à toi !</p><button class="btn main" data-r="1">🎲 Lancer</button>`;
      else if (phase === "pick") act = `<p class="muted" style="text-align:center">Choisis des tuiles dont la somme fait ${sum(dice)} (sélection : ${sum(sel)})</p><button class="btn main" data-ok="1" ${sum(sel) === sum(dice) ? "" : "disabled"}>✅ Fermer ces tuiles</button>`;
      else if (phase === "won") act = `<p class="big">📦 Boîte fermée ! Score 0 🎉</p><button class="btn main" data-nx="1">Suivant</button>`;
      else act = `<p class="big">Plus de combinaison… ${open.length} tuile${plural(open.length, "", "s")} ouverte${plural(open.length, "", "s")} : <b>+${sum(open)}</b></p><button class="btn main" data-nx="1">Suivant</button>`;
      c.box.innerHTML = head + dh + tiles + act;
    };
    c.box.onclick = e => {
      if (e.target.closest("[data-r]") && phase === "roll") return roll();
      const t = e.target.closest("[data-t]");
      if (t && phase === "pick") { const v = Number(t.dataset.t); sel = sel.includes(v) ? sel.filter(x => x !== v) : [...sel, v]; return show(); }
      if (e.target.closest("[data-ok]") && phase === "pick" && sum(sel) === sum(dice)) { open = open.filter(x => !sel.includes(x)); sel = []; if (!open.length) phase = "won"; else { phase = "roll"; return roll(); } return show(); }
      if (e.target.closest("[data-nx]") && (phase === "over" || phase === "won")) nextTurn();
    };
    box(); show();
  });

  // =============================================================== CULTURE GÉNÉRALE (quiz, 1 à 6 joueurs)
  const Q = [
    ["🌍 Géographie", "Quelle est la capitale de l'Australie ?", "Canberra", "Sydney", "Melbourne", "Perth"],
    ["🌍 Géographie", "Quel est le plus long fleuve de France ?", "La Loire", "La Seine", "Le Rhône", "La Garonne"],
    ["🌍 Géographie", "Quel est le pays le plus peuplé d'Afrique ?", "Le Nigeria", "L'Éthiopie", "L'Égypte", "L'Afrique du Sud"],
    ["🌍 Géographie", "Quelle est la plus haute montagne du monde ?", "L'Everest", "Le K2", "Le Mont Blanc", "Le Kilimandjaro"],
    ["🌍 Géographie", "Quelle mer sépare l'Europe de l'Afrique ?", "La Méditerranée", "La mer Baltique", "La mer Noire", "La mer Rouge"],
    ["🌍 Géographie", "Quelle est la capitale du Canada ?", "Ottawa", "Toronto", "Montréal", "Vancouver"],
    ["🌍 Géographie", "Quel est le plus grand désert chaud du monde ?", "Le Sahara", "Le Gobi", "Le Kalahari", "Le désert d'Arabie"],
    ["🌍 Géographie", "Dans quel pays se trouve le Machu Picchu ?", "Le Pérou", "La Bolivie", "Le Chili", "Le Mexique"],
    ["🌍 Géographie", "Quel est le plus petit pays du monde ?", "Le Vatican", "Monaco", "Malte", "Le Liechtenstein"],
    ["🌍 Géographie", "Quel est l'océan le plus vaste ?", "Le Pacifique", "L'Atlantique", "L'océan Indien", "L'Arctique"],
    ["📜 Histoire", "En quelle année a eu lieu la prise de la Bastille ?", "1789", "1776", "1799", "1804"],
    ["📜 Histoire", "Qui a été le premier homme à marcher sur la Lune ?", "Neil Armstrong", "Buzz Aldrin", "Youri Gagarine", "John Glenn"],
    ["📜 Histoire", "En quelle année la Seconde Guerre mondiale s'est-elle terminée en Europe ?", "1945", "1918", "1939", "1944"],
    ["📜 Histoire", "Qui fut le premier empereur des Français ?", "Napoléon Ier", "Louis XIV", "Charlemagne", "Napoléon III"],
    ["📜 Histoire", "Quelle civilisation a construit les pyramides de Gizeh ?", "Les Égyptiens", "Les Mayas", "Les Romains", "Les Grecs"],
    ["📜 Histoire", "En quelle année le mur de Berlin est-il tombé ?", "1989", "1961", "1991", "1979"],
    ["📜 Histoire", "Qui a atteint l'Amérique en 1492 ?", "Christophe Colomb", "Vasco de Gama", "Magellan", "Marco Polo"],
    ["📜 Histoire", "Quelle reine britannique est morte en 2022 ?", "Élisabeth II", "Victoria", "Élisabeth Ire", "Anne"],
    ["📜 Histoire", "Quels pays s'affrontent pendant la guerre de Cent Ans ?", "La France et l'Angleterre", "La France et l'Espagne", "La France et l'Allemagne", "La France et l'Italie"],
    ["📜 Histoire", "Dans quelle ville Jeanne d'Arc a-t-elle été brûlée ?", "Rouen", "Paris", "Orléans", "Reims"],
    ["🔬 Sciences", "Quel est le symbole chimique de l'or ?", "Au", "Ag", "Or", "Fe"],
    ["🔬 Sciences", "Quelle planète est la plus proche du Soleil ?", "Mercure", "Vénus", "Mars", "La Terre"],
    ["🔬 Sciences", "Combien d'os compte le corps d'un adulte ?", "206", "186", "212", "300"],
    ["🔬 Sciences", "Quel gaz est le plus abondant dans l'atmosphère terrestre ?", "L'azote", "L'oxygène", "Le dioxyde de carbone", "L'argon"],
    ["🔬 Sciences", "Quelle est la vitesse de la lumière dans le vide ?", "300 000 km/s", "30 000 km/s", "150 000 km/s", "1 million de km/s"],
    ["🔬 Sciences", "Quel est le plus grand organe du corps humain ?", "La peau", "Le foie", "Le cœur", "Le cerveau"],
    ["🔬 Sciences", "Combien y a-t-il de planètes dans le système solaire ?", "8", "7", "9", "10"],
    ["🔬 Sciences", "Quelle est la formule chimique de l'eau ?", "H2O", "CO2", "O2", "HO2"],
    ["🔬 Sciences", "Qui a formulé la théorie de la relativité ?", "Albert Einstein", "Isaac Newton", "Galilée", "Nikola Tesla"],
    ["🔬 Sciences", "Quel mammifère sait voler ?", "La chauve-souris", "L'autruche", "Le pingouin", "Le lémurien"],
    ["🎨 Culture", "Qui a peint la Joconde ?", "Léonard de Vinci", "Michel-Ange", "Raphaël", "Picasso"],
    ["🎨 Culture", "Qui a écrit Les Misérables ?", "Victor Hugo", "Émile Zola", "Honoré de Balzac", "Gustave Flaubert"],
    ["🎨 Culture", "Dans quel pays est née la pizza ?", "L'Italie", "La France", "La Grèce", "L'Espagne"],
    ["🎨 Culture", "Quel personnage Disney est apparu en 1928 dans Steamboat Willie ?", "Mickey Mouse", "Donald Duck", "Bugs Bunny", "Dingo"],
    ["🎨 Culture", "Quel instrument possède 88 touches ?", "Le piano", "L'orgue", "L'accordéon", "Le clavecin"],
    ["🎨 Culture", "Qui a écrit Harry Potter ?", "J. K. Rowling", "J. R. R. Tolkien", "Roald Dahl", "Philip Pullman"],
    ["🎨 Culture", "Quel peintre s'est coupé une partie de l'oreille ?", "Vincent van Gogh", "Claude Monet", "Salvador Dalí", "Paul Gauguin"],
    ["🎨 Culture", "Combien de notes comporte la gamme de do à si ?", "7", "5", "8", "12"],
    ["🎨 Culture", "De quel pays vient le sushi ?", "Du Japon", "De Chine", "De Corée", "De Thaïlande"],
    ["🎨 Culture", "Dans quel dessin animé trouve-t-on le lion Simba ?", "Le Roi lion", "Bambi", "Tarzan", "Aladdin"],
    ["⚽ Sport et nature", "Combien de joueurs une équipe de football a-t-elle sur le terrain ?", "11", "9", "10", "12"],
    ["⚽ Sport et nature", "Tous les combien d'années ont lieu les Jeux olympiques d'été ?", "4 ans", "2 ans", "3 ans", "5 ans"],
    ["⚽ Sport et nature", "Quel pays a remporté la Coupe du monde de football en 2018 ?", "La France", "La Croatie", "Le Brésil", "L'Allemagne"],
    ["⚽ Sport et nature", "Quel est le plus grand animal terrestre ?", "L'éléphant d'Afrique", "La girafe", "Le rhinocéros", "L'hippopotame"],
    ["⚽ Sport et nature", "Combien de pattes a une araignée ?", "8", "6", "10", "4"],
    ["⚽ Sport et nature", "Quel sport pratique-t-on lors du Tour de France ?", "Le cyclisme", "La course à pied", "La natation", "L'aviron"],
    ["⚽ Sport et nature", "Quel est l'animal terrestre le plus rapide ?", "Le guépard", "Le lion", "L'antilope", "Le cheval"],
    ["⚽ Sport et nature", "Combien de joueurs une équipe de basket a-t-elle sur le terrain ?", "5", "6", "7", "11"],
    ["⚽ Sport et nature", "Quelle couleur obtient-on en mélangeant du bleu et du jaune ?", "Le vert", "L'orange", "Le violet", "Le marron"],
    ["⚽ Sport et nature", "Roland-Garros est un tournoi de quel sport ?", "Le tennis", "Le golf", "Le badminton", "Le squash"]
  ];
  window.SMQuizBank = Q;                                            // les questions supplémentaires (quiz-data2.js) s'ajoutent ici
  reg({ id: "culture-g", name: "Culture générale", emoji: "🎓", cat: "Ambiance", min: 1, max: 6, dp: 2, teams: false, quick: [], targets: [],
    rules: ["Des questions à choix multiples : 4 réponses, une seule est bonne. Tu as 15 secondes par question.", "Choisis un thème ou « Tout mélangé ». À plusieurs, les questions passent de joueur en joueur sur le même téléphone."],
    scoring: ["Une bonne réponse = 1 point.", "Seul : 10 questions. À plusieurs : 5 questions chacun (selon le thème)."], winner: ["Le plus de bonnes réponses."] }, c => {
    const P = c.players.slice(0, 6), n = P.length, scores = P.map(() => 0), cats = [...new Set(Q.map(q => q[0]))];
    let list, k = 0, locked = false, left = 15, tm = null;
    const menu = () => {
      c.box.innerHTML = `<p class="big">Quel thème ?</p><button class="btn main" data-c="">🎲 Tout mélangé</button>${cats.map((x, i) => `<button class="btn" data-c="${i + 1}">${x}</button>`).join("")}`;
      c.box.onclick = e => { const b = e.target.closest("[data-c]"); if (b) go(b.dataset.c === "" ? null : cats[Number(b.dataset.c) - 1]); };
    };
    const go = cat => {
      const pool = shuffle(Q.filter(q => !cat || q[0] === cat)), per = Math.max(1, Math.min(n === 1 ? 10 : 5, Math.floor(pool.length / n)));
      list = pool.slice(0, per * n).map(q => ({ t: q[0], q: q[1], a: shuffle([q[2], q[3], q[4], q[5]]), ok: q[2] })); k = 0; ask();
    };
    const stop = () => { if (tm) { clearInterval(tm); tm = null; } };
    const reveal = (pick) => {
      stop(); locked = true; const q = list[k], who = k % n, good = pick === q.ok; if (good) { scores[who]++; beep(620, 100); } else beep(180, 200);
      c.box.querySelectorAll("[data-a]").forEach(b => { b.disabled = true; if (b.dataset.a === q.ok) b.classList.add("ok"); else if (b.dataset.a === pick) b.classList.add("ko"); });
      const m = c.box.querySelector("#qmsg"); if (m) m.innerHTML = pick === null ? "⏰ Temps écoulé !" : good ? "✅ Bonne réponse !" : "❌ Raté…";
      const nx = c.box.querySelector("#qnext"); if (nx) nx.style.display = "";
    };
    const ask = () => {
      const q = list[k], who = k % n; locked = false; left = 15;
      c.box.innerHTML = `<div class="gbar"><span>Question <b>${k + 1}/${list.length}</b></span>${P.map((nm, i) => `<span>${esc(nm)} <b>${scores[i]}</b></span>`).join("")}</div>
        <p class="muted">${esc(q.t)}${n > 1 ? ` · à toi, <b>${esc(P[who])}</b>` : ""} · <b id="qt">⏳ 15</b></p><p class="big">${esc(q.q)}</p>
        ${q.a.map(a => `<button class="nvopt" data-a="${esc(a)}">${esc(a)}</button>`).join("")}<p id="qmsg" class="big"></p><button id="qnext" class="btn main" data-nx="1" style="display:none">${k + 1 >= list.length ? "🏁 Résultat" : "Question suivante"}</button>`;
      c.box.onclick = e => {
        const b = e.target.closest("[data-a]"); if (b && !locked) return reveal(b.dataset.a);
        if (e.target.closest("[data-nx]") && locked) { if (++k >= list.length) return finish(); ask(); }
      };
      stop(); tm = setInterval(() => { if (locked) return stop(); left--; const el = c.box.querySelector("#qt"); if (el) el.textContent = "⏳ " + left; if (left <= 0) reveal(null); }, 1000);
    };
    const finish = () => { stop(); const m = Math.max(...scores); c.end({ text: n === 1 ? `🎓 ${scores[0]} bonne${plural(scores[0], "", "s")} réponse${plural(scores[0], "", "s")} sur ${list.length}` : `🏆 ${P.filter((_, i) => scores[i] === m).join(" et ")} gagne${scores.filter(v => v === m).length > 1 ? "nt" : ""} avec ${m} !`, names: P, scores, win: true }); };
    c.onStop(stop); menu();
  });

  // =============================================================== CALCUL ÉCLAIR (solo, 60 secondes)
  G({ ...SOLO, id: "calcul-eclair", name: "Calcul éclair", emoji: "➗",
    rules: ["60 secondes pour résoudre un maximum de calculs mentaux : additions, soustractions, multiplications.", "Tape la réponse avec le pavé (ou le clavier) puis valide avec ✔. Les calculs se compliquent peu à peu."],
    scoring: ["Chaque bonne réponse rapporte 1 point. Une erreur passe simplement au calcul suivant."], winner: ["Bats ton record !"] }, c => {
    let score = 0, t = 60, typed = "", q = null, over = false, flash = "";
    const newQ = () => {
      const lv = Math.min(4, Math.floor(score / 5)), ty = rnd(lv < 1 ? 2 : 3);
      if (ty === 0) { const a = 2 + rnd(9 + lv * 8), b = 2 + rnd(9 + lv * 8); q = { s: `${a} + ${b}`, r: a + b }; }
      else if (ty === 1) { const a = 5 + rnd(15 + lv * 10), b = 1 + rnd(a); q = { s: `${a} − ${b}`, r: a - b }; }
      else { const a = 2 + rnd(5 + lv * 2), b = 2 + rnd(5 + lv * 2); q = { s: `${a} × ${b}`, r: a * b }; }
      typed = "";
    };
    const draw = () => {
      c.box.innerHTML = `<div class="gbar"><span>Temps <b id="ct">${t}s</b></span><span>Score <b>${score}</b></span><span>Record <b>${c.best() ?? 0}</b></span></div><div class="nvq">${q.s} = ?</div>
        <div class="nvans">${typed || "&nbsp;"}${flash ? " " + flash : ""}</div><div class="nvpad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<button data-d="${d}">${d}</button>`).join("")}<button data-b="1">⌫</button><button data-d="0">0</button><button data-ok="1">✔</button></div>`;
    };
    const submit = () => {
      if (typed === "") return;
      if (Number(typed) === q.r) { score++; flash = "✅"; beep(620, 70); } else { flash = "❌"; beep(180, 120); }
      newQ(); draw(); later(c, () => { flash = ""; }, 400);
    };
    const press = k => { if (over) return; if (k === "ok") return submit(); if (k === "b") typed = typed.slice(0, -1); else if (typed.length < 5) typed += k; flash = ""; draw(); };
    c.box.onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.d !== undefined) press(b.dataset.d); else if (b.dataset.b) press("b"); else if (b.dataset.ok) press("ok"); };
    keys(c, e => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === "Backspace") press("b"); else if (e.key === "Enter") press("ok"); });
    timer(c, () => { if (over) return; t--; const el = c.box.querySelector("#ct"); if (el) el.textContent = t + "s"; if (t <= 0) { over = true; c.end({ text: `⏱️ Temps écoulé : ${score} bonne${plural(score, "", "s")} réponse${plural(score, "", "s")} !`, scores: [score], win: true }); } }, 1000);
    newQ(); draw();
  });

  // =============================================================== TAPE-TAUPE (solo, 30 secondes)
  G({ ...SOLO, id: "taupe", name: "Tape-taupe", emoji: "🐹",
    rules: ["30 secondes : tape les taupes dès qu'elles sortent de leur trou.", "Elles sortent de plus en plus vite !"],
    scoring: ["Chaque taupe touchée rapporte 1 point."], winner: ["Bats ton record !"] }, c => {
    let score = 0, t = 30, active = -1, last = -1, over = false, hide = null;
    const draw = () => {
      c.box.innerHTML = `<div class="gbar"><span>Temps <b id="ct">${t}s</b></span><span>Score <b id="cs">${score}</b></span><span>Record <b>${c.best() ?? 0}</b></span></div>
        <div class="nvholes">${Array.from({ length: 9 }, (_, i) => `<button class="nvhole" data-h="${i}">${i === active ? "🐹" : "🕳️"}</button>`).join("")}</div>`;
    };
    const spawn = () => {
      if (over) return; let h; do { h = rnd(9); } while (h === last); last = active = h; draw();
      hide = later(c, () => { active = -1; draw(); later(c, spawn, 220); }, Math.max(420, 900 - score * 18));
    };
    c.box.onclick = e => {
      const b = e.target.closest("[data-h]"); if (!b || over || Number(b.dataset.h) !== active) return;
      clearTimeout(hide); active = -1; score++; beep(620, 60); draw(); later(c, spawn, 150);
    };
    timer(c, () => { if (over) return; t--; const el = c.box.querySelector("#ct"); if (el) el.textContent = t + "s"; if (t <= 0) { over = true; active = -1; c.end({ text: `⏱️ Fini : ${score} taupe${plural(score, "", "s")} touchée${plural(score, "", "s")} !`, scores: [score], win: true }); } }, 1000);
    draw(); later(c, spawn, 600);
  });
})();
