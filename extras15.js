// ScoreMaster v2.10.0 : AVENTURE — niveaux (XP), grades, quêtes du jour et de la semaine, raretés, ~50 nouveaux succès.
// Tout est RECALCULÉ à partir des parties (rien à stocker, rien à synchroniser) : si on réimporte les parties, le niveau et les succès reviennent. Chargé après extras14.js.
(function () {
  "use strict";
  const E = Core.esc, K = s => Core.norm(s);

  // ---------- raretés ----------
  const RAR = [["Commun", "#9aa3b2"], ["Rare", "#38bdf8"], ["Épique", "#a855f7"], ["Légendaire", "#f59e0b"]], XPA = [10, 25, 60, 150];
  const RAR_OLD = {
    1: ["Habitué du podium", "Habitué", "Gagnant", "En feu", "Joueur du week-end", "Explorateur", "Fidèle", "Sociable", "Grande tablée", "Victoire écrasante", "Duelliste", "Spécialiste", "Semaine parfaite"],
    2: ["Accro", "Dominateur", "Série de 5", "Globe-trotter", "Machine à gagner", "Roi du classement", "Invaincu", "Expert"],
    3: ["Centenaire", "Marathonien", "Terreur de la table", "Imparable", "Grand champion", "Légende"]
  };
  const rarOld = n => { for (const r of [3, 2, 1]) if (RAR_OLD[r].includes(n)) return r; return 0; };

  // ---------- niveaux & grades ----------
  const MAXL = 150, T = n => Math.round(40 * Math.pow(n - 1, 1.8));   // MAXL : au-delà du niveau 99, ce sont les Prestiges            // XP nécessaire pour atteindre le niveau n
  const GRADES = [[1, "Recrue", "🌱", "Ton aventure commence : prends ton épée de bois."], [5, "Initié", "🎯", "Tu connais les bases et tu t'entraînes dur."], [10, "Aventurier", "🧭", "Tu pars explorer de nouveaux jeux."], [15, "Vétéran", "⚔️", "Des dizaines de batailles derrière toi."], [20, "Héros", "🛡️", "On chante déjà tes victoires au village."], [25, "Paladin", "🏰", "Gardien de la table, tu défends l'honneur du jeu."], [30, "Archimage", "🔮", "Tu lis la partie comme dans une boule de cristal."], [35, "Titan", "🗿", "Ta force fait trembler le plateau."], [40, "Demi-dieu", "⚡", "Les dieux commencent à te regarder."], [45, "Mythe", "🌌", "Ton histoire devient une légende."], [50, "Divinité", "🔱", "Tu règnes sur l'Olympe des joueurs."], [55, "Seigneur du Temps", "⏳", "Tu fais durer les parties… ou tu les finis en un éclair."], [60, "Gardien des Mondes", "🌍", "Chaque jeu de la Terre est sous ta protection."], [65, "Archange", "👼", "Tes ailes brillent au-dessus de la table."], [70, "Dragon Ancestral", "🐉", "Ton souffle de feu réduit les scores en cendres."], [75, "Souverain Cosmique", "🪐", "Les planètes tournent autour de ton score."], [80, "Entité Suprême", "🌀", "Plus qu'un joueur : une force de l'univers."], [85, "Dieu Primordial", "☄️", "Tu étais là avant le premier dé."], [90, "Maître de l'Infini", "♾️", "Tes parties n'ont plus de limites."], [95, "Créateur de Mondes", "🌠", "Tu inventes de nouveaux jeux d'un claquement de doigts."], [99, "ScoreMaster Absolu", "👑", "Tu as TOUT vu, TOUT gagné… mais les Prestiges t'attendent."], [3, "Rôdeur", "🏹", "Tu rôdes autour des tables à la recherche de parties."], [7, "Chasseur de Jeux", "🗡️", "Aucun nouveau jeu ne t'échappe."], [12, "Mercenaire", "🪙", "Tu joues pour la gloire… et pour les points."], [17, "Chevalier", "🐎", "Tu pars en quête, bouclier au bras."], [22, "Champion d'Arène", "🏟️", "La foule scande ton nom."], [27, "Seigneur de Guerre", "🚩", "Tes adversaires fuient dès que tu poses ta bannière."], [32, "Roi Sorcier", "🧙", "Tes sortilèges font pencher chaque partie."], [37, "Colosse", "🏔️", "Un géant que rien ne peut renverser."], [42, "Phénix", "🦅", "Tu renais de tes défaites, plus fort à chaque fois."], [47, "Étoile Filante", "🌟", "Tu traverses le ciel des joueurs à toute vitesse."], [2, "Écuyer", "🧣", "Tu portes le bouclier des plus grands en attendant ton tour."], [4, "Ceinture Jaune", "🟨", "Les premiers gestes sont acquis."], [6, "Apprenti Mage", "🪄", "Tu lis tes premiers grimoires de règles."], [8, "Habitué de la Taverne", "🍻", "On te garde toujours une place au comptoir."], [9, "Ceinture Orange", "🟧", "Tu prends de l'assurance."], [11, "Stratège en Herbe", "🧩", "Tu commences à voir trois coups plus loin."], [13, "Duelliste", "🤺", "Un à un, tu défies tes adversaires."], [14, "Ceinture Verte", "🟩", "Ta technique devient fluide."], [16, "Fine Lame", "🗡️", "Précis, rapide, redouté."], [18, "Tacticien", "📐", "Chaque coup est calculé."], [19, "Ceinture Bleue", "🟦", "Tu enseignes déjà aux débutants."], [21, "Capitaine", "⚓", "Tu mènes ton équipe à bon port."], [23, "Stratège", "🗺️", "Tu dessines la partie avant de la jouer."], [24, "Ceinture Marron", "🟫", "Le grand examen approche."], [26, "Commandant", "🎖️", "Tes ordres font gagner des parties."], [28, "Mentor", "🧑‍🏫", "Les nouveaux viennent te demander conseil."], [29, "Ceinture Noire · 1er Dan", "⬛", "Le vrai voyage commence ici."], [31, "Grand Stratège", "🏯", "Tu gagnes avant même d'avoir posé la première carte."], [33, "Oracle", "👁️", "Tu sens venir le dernier tour."], [34, "2e Dan", "🥋", "Rien ne t'échappe sur le tapis."], [36, "Maréchal", "🏅", "Les plus grands t'obéissent sur le plateau."], [38, "Gardien du Savoir", "📚", "Toutes les règles, toutes les variantes : tu les connais."], [39, "3e Dan", "🥋", "Ton jeu est une danse."], [41, "Seigneur des Cartes", "🃏", "Chaque paquet te reconnaît."], [43, "Roi des Dés", "🎲", "Le hasard te sourit… et tu le maîtrises."], [44, "4e Dan", "🥋", "On t'observe pour apprendre."], [46, "Maître des Pions", "♟️", "Tu déplaces les pièces comme un chef d'orchestre."], [48, "Sage", "🧘", "Rien ne te trouble, même en fin de partie."], [49, "5e Dan", "🥋", "L'élite des maîtres t'ouvre ses portes."], [51, "Archonte", "🏛️", "Tu gouvernes les tables à plusieurs."], [54, "6e Dan", "🥋", "Un maître parmi les maîtres."], [57, "Stratège Éternel", "♾️", "Tes plans traversent les parties."], [59, "7e Dan", "🥋", "Tu ne joues plus : tu composes."], [62, "Légende des Tavernes", "🍺", "Chaque taverne raconte tes exploits."], [64, "8e Dan", "🥋", "Un nom gravé dans les annales."], [67, "Gardien de l'Arène", "🏟️", "L'arène ne s'ouvre qu'avec ton accord."], [69, "9e Dan", "🥋", "Presque au sommet de l'art."], [72, "Faucheur de Scores", "🌾", "Tu récoltes les points comme du blé."], [74, "10e Dan", "🥋", "Le sommet de l'art du jeu."], [78, "Archiviste Éternel", "📜", "Tu connais chaque partie jamais jouée."], [82, "Gardien de l'Équilibre", "☯️", "Ni trop, ni trop peu : toujours juste."], [87, "Tisseur de Destins", "🕸️", "Tu écris le sort de chaque partie."], [88, "Voyageur des Dimensions", "🚪", "Tu joues sur toutes les tables, de tous les mondes."], [92, "Souffle Originel", "🌬️", "Le premier souffle de la toute première partie."], [97, "Ultime Gardien", "🗝️", "Tu gardes la clé du dernier niveau… ou presque."], [100, "Prestige I", "✨", "Tu as tout fini… et tu recommences, plus fort."], [105, "Prestige II", "✨", "Chaque tour de la roue te rend plus brillant."], [110, "Prestige III", "🌠", "Les étoiles te reconnaissent."], [115, "Prestige IV", "🌠", "Ton éclat est visible de tous."], [120, "Prestige V", "💫", "Le ciel entier te connaît."], [125, "Prestige VI", "💫", "Un astre à part entière."], [130, "Prestige VII", "🔱", "Le trident des légendes est à toi."], [135, "Prestige VIII", "🔱", "Plus fort que les dieux eux-mêmes."], [140, "Prestige IX", "☀️", "Ta lumière éclipse le soleil."], [145, "Prestige X", "☀️", "Le dernier palier avant l'au-delà."], [150, "Au-delà de l'Absolu", "🌌", "Il n'existe plus de niveau au-dessus de toi."]].sort((a, b) => a[0] - b[0]);
  window.AV_GRADES = GRADES; window.AV_MAXL = MAXL;
  const grade = n => { let g = GRADES[0]; GRADES.forEach(x => { if (n >= x[0]) g = x; }); return { nom: g[1], emoji: g[2] }; };
  const levelOf = xp => {
    let n = 1; while (n < MAXL && xp >= T(n + 1)) n++;
    const a = T(n), b = T(n + 1), g = grade(n);
    return { n, xp, cur: a, next: b, reste: b - xp, pct: n >= MAXL ? 100 : Math.max(0, Math.min(100, Math.round(100 * (xp - a) / (b - a)))), nom: g.nom, emoji: g.emoji };
  };

  // ---------- quêtes ----------
  const DQ = [
    ["d2", "🎯", "Termine 2 parties", d => d.done, 2], ["win", "🥇", "Gagne une partie", d => d.wins, 1], ["m10", "🔄", "Joue 10 manches", d => d.manches, 10],
    ["var", "🌍", "Joue à 2 jeux différents", d => d.jeux, 2], ["n3", "👥", "Joue une partie à 3 joueurs ou plus", d => d.maxN >= 3 ? 1 : 0, 1],
    ["long", "⏳", "Joue une partie de 5 manches ou plus", d => d.maxM >= 5 ? 1 : 0, 1], ["pod", "🥉", "Finis sur le podium (3 joueurs ou plus)", d => d.podium, 1],
    ["d3", "🔥", "Termine 3 parties", d => d.done, 3], ["new", "✨", "Essaie un jeu jamais joué", d => d.neufs, 1], ["duel", "🥊", "Fais un duel (2 joueurs)", d => d.duels, 1]
  ];
  const WQ = [["w5", "🎯", "Termine 5 parties cette semaine", w => w.done, 5], ["w3", "🥇", "Gagne 3 parties cette semaine", w => w.wins, 3], ["w4", "📅", "Joue 4 jours différents", w => w.days, 4],
    ["wj", "🌍", "Joue à 4 jeux différents", w => w.jeux, 4], ["w25", "🔄", "Joue 25 manches", w => w.manches, 25]];
  const XQ = 20, XQ_ALL = 30, XW = 100;
  const hsh = s => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const pickN = (arr, key, n) => arr.map((q, i) => [hsh(key + ":" + i), q]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);
  const pad = v => String(v).padStart(2, "0"), dayKey = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const weekKey = d => { const x = new Date(d); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return dayKey(x); };
  const dayAgg = l => ({ done: l.length, wins: l.filter(e => e.win).length, manches: l.reduce((a, e) => a + e.m, 0), jeux: new Set(l.map(e => e.jeu)).size, maxN: Math.max(0, ...l.map(e => e.n)), maxM: Math.max(0, ...l.map(e => e.m)),
    podium: l.filter(e => e.n >= 3 && e.rk <= 3).length, neufs: l.filter(e => e.neuf).length, duels: l.filter(e => e.n === 2).length });
  const weekAgg = (l, days) => ({ done: l.length, wins: l.filter(e => e.win).length, manches: l.reduce((a, e) => a + e.m, 0), jeux: new Set(l.map(e => e.jeu)).size, days });
  const dailyOf = (key, agg) => pickN(DQ, key, 3).map(q => { const v = q[3](agg), ok = v >= q[4]; return { id: q[0], e: q[1], t: q[2], v: Math.min(v, q[4]), goal: q[4], ok }; });
  const weeklyOf = (key, agg) => { const q = pickN(WQ, "w" + key, 1)[0], v = q[3](agg); return { id: q[0], e: q[1], t: q[2], v: Math.min(v, q[4]), goal: q[4], ok: v >= q[4] }; };

  // ---------- analyse des parties d'un joueur ----------
  const mine = (parties, nom) => {
    const k = K(nom), out = [];
    (parties || []).forEach(p => {
      if (!p || !p.fini || !p.manches || !p.manches.length || !p.joueurs) return;
      const i = p.joueurs.findIndex(n => K(n) === k); if (i < 0) return;
      let t, r; try { t = Core.totals(p); r = Core.rank(p, t); } catch (e) { return; }
      const n = p.joueurs.length, rk = r.rk[i], d = new Date(p.date), worst = Math.max(...r.rk);
      let comeback = false;
      if (n >= 3 && p.manches.length >= 4 && rk === 1 && r.tops === 1) {
        const h = Math.floor(p.manches.length / 2), mid = p.joueurs.map((_, j) => p.manches.slice(0, h).reduce((a, m) => a + (Number(m[j]) || 0), 0));
        try { const mr = Core.rank(p, mid).rk; comeback = mr[i] === Math.max(...mr) && Math.max(...mr) > 1; } catch (e) { }
      }
      out.push({ id: p.id, jeu: p.jeu, d, day: dayKey(d), n, m: p.manches.length, rk, win: rk === 1 && n >= 2, egal: rk === 1 && r.tops > 1 && n >= 2, dernier: n >= 3 && rk === worst && worst > 1,
        podium: n >= 3 && rk >= 2 && rk <= 3, gros: Math.max(0, ...p.manches.map(m => Number(m[i]) || 0)), comeback, adv: p.joueurs.filter((_, j) => j !== i).map(K) });
    });
    return out.sort((a, b) => a.d - b.d);
  };
  const cache = {};
  function analyse(parties, nom) {
    if (!nom) return null;
    const ck = K(nom) + "|" + dayKey(new Date()) + "|" + (parties || []).length + ":" + (parties || []).reduce((a, p) => a + (p && p.manches ? p.manches.length : 0) + (p && p.fini ? 1 : 0), 0);
    if (cache[ck]) return cache[ck];
    const g = mine(parties, nom), days = new Map(), seen = new Set(); let xpGame = 0;
    g.forEach(e => { e.neuf = !seen.has(e.jeu); seen.add(e.jeu); e.pts = { partie: 10, manches: Math.min(60, 3 * e.m), victoire: e.win ? 25 : 0, podium: e.podium ? 10 : 0, neuf: e.neuf ? 15 : 0 }; e.xp = Object.values(e.pts).reduce((a, b) => a + b, 0); xpGame += e.xp; if (!days.has(e.day)) days.set(e.day, []); days.get(e.day).push(e); });
    const keys = [...days.keys()].sort(); let xpDay = 0, streak = 0, best = 0, prev = null;
    keys.forEach(kk => { const dt = new Date(kk + "T12:00:00"); streak = prev && Math.round((dt - prev) / 864e5) === 1 ? streak + 1 : 1; prev = dt; best = Math.max(best, streak); xpDay += 10 + 3 * Math.min(7, streak); });
    let questsDone = 0, perfectDays = 0, weeksDone = 0, xpQuest = 0; const weeks = new Map();
    keys.forEach(kk => { const l = days.get(kk), q = dailyOf(kk, dayAgg(l)), c = q.filter(x => x.ok).length; questsDone += c; if (c === 3) perfectDays++; xpQuest += XQ * c + (c === 3 ? XQ_ALL : 0);
      const wk = weekKey(new Date(kk + "T12:00:00")); if (!weeks.has(wk)) weeks.set(wk, { l: [], d: 0 }); const w = weeks.get(wk); w.l.push(...l); w.d++; });
    weeks.forEach((w, wk) => { if (weeklyOf(wk, weekAgg(w.l, w.d)).ok) { weeksDone++; xpQuest += XW; } });
    const vs = {}, ws = {}; g.forEach(e => e.adv.forEach(a => { vs[a] = (vs[a] || 0) + 1; if (e.win) ws[a] = (ws[a] || 0) + 1; }));
    const perDay = [...days.values()];
    const base = xpGame + xpDay + xpQuest, x = {
      manches: g.reduce((a, e) => a + e.m, 0), maxM: Math.max(0, ...g.map(e => e.m)), jourMax: Math.max(0, ...perDay.map(l => l.length)), jourVicMax: Math.max(0, ...perDay.map(l => l.filter(e => e.win).length)),
      joursActifs: keys.length, recordJours: best, remontadas: g.filter(e => e.comeback).length, egalites: g.filter(e => e.egal).length, derniers: g.filter(e => e.dernier).length, gros: Math.max(0, ...g.map(e => e.gros)),
      maxVsSame: Math.max(0, ...Object.values(vs)), winsVsSame: Math.max(0, ...Object.values(ws)), questsDone, perfectDays, weeksDone, lvlBase: levelOf(base).n
    };
    const today = dayKey(new Date()), wkNow = weekKey(new Date()), tl = days.get(today) || [], wl = weeks.get(wkNow) || { l: [], d: 0 };
    const a = { g, days, x, xpGame, xpDay, xpQuest, base, streakRecord: best, today: dailyOf(today, dayAgg(tl)), week: weeklyOf(wkNow, weekAgg(wl.l, wl.d)) };
    cache[ck] = a; return a;
  }

  // ---------- succès supplémentaires ----------
  // [emoji, nom, description, valeur(s, x), objectif, catégorie, rareté]
  const NEW = [
    ["🧱", "Bâtisseur", "Jouer 100 manches", (s, x) => x.manches, 100, "parties", 1], ["🏗️", "Architecte", "Jouer 500 manches", (s, x) => x.manches, 500, "parties", 2], ["🏛️", "Titan des manches", "Jouer 1000 manches", (s, x) => x.manches, 1000, "parties", 3],
    ["🎰", "Cinq cents", "Jouer 500 parties", s => s.jouees, 500, "parties", 3],
    ["🏅", "Centurion", "Gagner 100 parties", s => s.victoires, 100, "victoires", 3], ["🌋", "Inarrêtable", "12 victoires d'affilée (record)", s => s.meilleureSerie, 12, "series", 3],
    ["🔥", "Quinzaine", "Jouer 14 jours d'affilée (record)", (s, x) => x.recordJours, 14, "assidu", 2], ["🏵️", "Mois de feu", "Jouer 30 jours d'affilée (record)", (s, x) => x.recordJours, 30, "assidu", 3],
    ["📅", "Habitué du calendrier", "Jouer 30 jours différents", (s, x) => x.joursActifs, 30, "assidu", 1], ["🗓️", "Fidèle à l'année", "Jouer 100 jours différents", (s, x) => x.joursActifs, 100, "assidu", 3],
    ["🦉", "Hibou", "Jouer 10 parties entre minuit et 5 h", (s, x) => x.nuit || 0, 10, "assidu", 2], ["🐓", "Coq du matin", "Jouer 5 parties entre 5 h et 8 h", (s, x) => x.matin || 0, 5, "assidu", 1],
    ["🎉", "Week-end sans fin", "Jouer 20 parties le week-end", (s, x) => x.weekend || 0, 20, "assidu", 2],
    ["🧩", "Collectionneur", "Jouer à 30 jeux différents", s => Object.keys(s.jeux).length, 30, "variete", 2], ["🌐", "Tour du monde", "Jouer à 50 jeux différents", s => Object.keys(s.jeux).length, 50, "variete", 3],
    ["💞", "Fidèle ami", "Jouer 10 parties contre le même adversaire", (s, x) => x.maxVsSame, 10, "variete", 1], ["🤼", "Rivalité", "Gagner 5 fois contre le même adversaire", (s, x) => x.winsVsSame, 5, "variete", 1],
    ["👥", "Réseau", "Affronter 10 adversaires différents", (s, x) => x.adv || 0, 10, "variete", 2], ["🏘️", "Village", "Affronter 20 adversaires différents", (s, x) => x.adv || 0, 20, "variete", 3],
    ["🪂", "Remontada", "Gagner après avoir été dernier à la mi-partie (3 joueurs ou +, 4 manches ou +)", (s, x) => x.remontadas, 1, "exploits", 2], ["🔄", "Roi de la remontada", "Réussir 5 remontadas", (s, x) => x.remontadas, 5, "exploits", 3],
    ["🤜", "Ex æquo", "Finir à égalité en tête", (s, x) => x.egalites, 1, "exploits", 0], ["🐢", "Bon perdant", "Finir dernier 5 fois (parties à 3 joueurs ou +)", (s, x) => x.derniers, 5, "exploits", 0],
    ["🚀", "Gros score", "Marquer 100 points en une seule manche", (s, x) => x.gros, 100, "exploits", 2], ["🧨", "Doublé", "Gagner 2 parties le même jour", (s, x) => x.jourVicMax, 2, "exploits", 1],
    ["🎩", "Triplé", "Gagner 3 parties le même jour", (s, x) => x.jourVicMax, 3, "exploits", 2], ["🎪", "Soirée folle", "Terminer 5 parties le même jour", (s, x) => x.jourMax, 5, "exploits", 2],
    ["🥵", "Partie fleuve", "Jouer une partie de 15 manches ou plus", (s, x) => x.maxM, 15, "exploits", 1], ["🏟️", "Grande famille", "Jouer une partie à 8 joueurs ou plus", (s, x) => x.maxN || 0, 8, "exploits", 2],
    ["🔱", "Au-delà du mythe", "Atteindre 1200 ⭐", s => s.pg, 1200, "gloire", 3],
    ["🌱", "Niveau 5", "Atteindre le niveau 5 de l'Aventure", (s, x) => x.lvlBase, 5, "niveaux", 0], ["🧭", "Niveau 10", "Atteindre le niveau 10", (s, x) => x.lvlBase, 10, "niveaux", 1],
    ["🛡️", "Niveau 20", "Atteindre le niveau 20", (s, x) => x.lvlBase, 20, "niveaux", 2], ["🔮", "Niveau 30", "Atteindre le niveau 30", (s, x) => x.lvlBase, 30, "niveaux", 2],
    ["⚡", "Niveau 40", "Atteindre le niveau 40", (s, x) => x.lvlBase, 40, "niveaux", 3], ["🌌", "Niveau 50", "Atteindre le niveau 50", (s, x) => x.lvlBase, 50, "niveaux", 3],
    ["📜", "Première quête", "Accomplir une quête du jour", (s, x) => x.questsDone, 1, "quetes", 0], ["🗒️", "Chasseur de quêtes", "Accomplir 10 quêtes", (s, x) => x.questsDone, 10, "quetes", 1],
    ["🪙", "Mercenaire", "Accomplir 50 quêtes", (s, x) => x.questsDone, 50, "quetes", 2], ["🏆", "Légende des quêtes", "Accomplir 150 quêtes", (s, x) => x.questsDone, 150, "quetes", 3],
    ["🌟", "Journée parfaite", "Accomplir les 3 quêtes d'une même journée", (s, x) => x.perfectDays, 1, "quetes", 1], ["💫", "Cinq journées parfaites", "Réussir 5 journées parfaites", (s, x) => x.perfectDays, 5, "quetes", 2],
    ["🗡️", "Quête hebdo", "Accomplir une quête de la semaine", (s, x) => x.weeksDone, 1, "quetes", 1], ["🛡️", "Hebdo ×5", "Accomplir 5 quêtes de la semaine", (s, x) => x.weeksDone, 5, "quetes", 2],
    ["👑", "Hebdo ×20", "Accomplir 20 quêtes de la semaine", (s, x) => x.weeksDone, 20, "quetes", 3]
  ];
  Core.ACH_CATS.push(["niveaux", "🧬", "Niveaux"], ["quetes", "📜", "Quêtes"]);
  const ex0 = Core.extras, bd0 = Core.badges;
  Core.extras = function (parties, nom) { const x = ex0.apply(this, arguments); try { const a = analyse(parties, nom); if (a) Object.assign(x, a.x); } catch (e) { console.error(e); } return x; };
  Core.badges = function (s, rang, x) {
    const out = bd0.apply(this, arguments).map(b => { b[6] = rarOld(b[1]); return b; }); x = x || {};
    NEW.forEach(([e, nom, d, f, goal, cat, rar]) => { let v = 0; try { v = Number(f(s, x)) || 0; } catch (er) { } out.push([e, nom, d, v >= goal, [Math.min(v, goal), goal], cat, rar]); });
    return out;
  };

  // ---------- profil Aventure d'un joueur ----------
  const pc = {};
  function profile(parties, nom) {
    const a = analyse(parties, nom); if (!a) return null;
    const adm = !!(Core.__adm && window.SM_ADM && SM_ADM.on() && K(nom) === K(me())), ck = K(nom) + "|" + (parties || []).length + "|" + a.base + "|" + dayKey(new Date()) + (adm ? "|admin" + (SM_ADM.opt("lvl") ? 1 : 0) + (SM_ADM.val ? SM_ADM.val("lvl") : "") : ""); if (pc[ck]) return pc[ck];   // admin : cache à part, le vrai profil n'est jamais touché
    const all = Core.stats(parties), r = all.findIndex(x => K(x.nom) === K(nom)), byR = [0, 0, 0, 0]; let ach = 0, got = 0, tot = 0;
    if (r >= 0) Core.badges(all[r], r, Core.extras(parties, nom)).forEach(b => { tot++; if (b[3]) { got++; byR[b[6]]++; ach += XPA[b[6]]; } });
    const total = adm && SM_ADM.opt("lvl") ? ((v => v >= 1 ? T(Math.min(MAXL, v | 0)) : Math.max(a.base + ach, T(MAXL)))(SM_ADM.val ? +SM_ADM.val("lvl") || 0 : 0)) : a.base + ach; return (pc[ck] = { a, ach, got, tot, byR, total, level: levelOf(total), streak: Core.jours(parties, nom), adm });
  }
  const me = () => Core.me().nom;
  const tag = nom => { try { const p = profile(S.hist, nom); return p ? " · Niv. " + p.level.n : ""; } catch (e) { return ""; } };
  const levelUp = (nom, lv) => {
    const key = "sm_lvl_seen:" + K(nom); let seen = null; try { seen = localStorage.getItem(key); } catch (e) { }
    try { localStorage.setItem(key, String(lv.n)); } catch (e) { }
    if (seen !== null && lv.n > Number(seen)) setTimeout(() => { FX.toast("⬆️ NIVEAU " + lv.n + " ! " + lv.emoji + " " + lv.nom); if (Core.opt("confetti")) FX.confetti(160); }, 700);
  };

  // ---------- affichage ----------
  const fmt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const ring = lv => `<div class="lvl" style="--p:${lv.pct}"><span><b>${lv.n}</b><small>NIV.</small></span></div>`;
  const qrow = q => `<div class="q ${q.ok ? "done" : ""}"><span class="qe">${q.ok ? "✅" : q.e}</span><div><b>${E(q.t)}</b><div class="bar"><i style="width:${Math.round(100 * q.v / q.goal)}%"></i></div></div><small>${q.v}/${q.goal}</small></div>`;
  const qA = q => (Core.__adm && window.SM_ADM && SM_ADM.on() && SM_ADM.opt("quetes")) ? { ...q, ok: true, v: q.goal } : q;   // mode admin : quêtes affichées accomplies
  const questsHtml = a => `<h3>📜 Quêtes du jour <small>+${XQ} XP chacune · +${XQ_ALL} si les 3</small></h3>${a.today.map(q => qrow(qA(q))).join("")}<h3>🗡️ Quête de la semaine <small>+${XW} XP</small></h3>${qrow(qA(a.week))}`;
  const advCard = (full) => {
    const nom = me(), cur = S.hist;
    if (!nom) return `<section class="card adv"><h2>🎮 L'Aventure</h2><p>Crée ton profil pour gagner de l'XP, monter de niveau, accomplir des quêtes et débloquer plus de 80 succès.</p><a class="btn main" href="#/profil/modifier">👤 Créer mon profil</a></section>`;
    const p = profile(cur, nom), lv = p.level; if (!p.adm) setTimeout(() => levelUp(nom, lv), 0);   // mode admin : niveau d'affichage, jamais mémorisé comme « niveau atteint »
    return `<section class="card adv"><div class="advtop">${ring(lv)}<div class="advinfo"><b>${lv.emoji} ${lv.nom}</b><small>${fmt(lv.xp)} XP · ${lv.n >= MAXL ? "niveau maximal atteint 🎉" : "encore " + fmt(lv.reste) + " pour le niveau " + (lv.n + 1)}</small><div class="bar"><i style="width:${lv.pct}%"></i></div></div></div>
      <div class="advchips"><span>🔥 ${p.streak} jour${p.streak > 1 ? "s" : ""}</span><span>🏆 ${p.got}/${p.tot} succès</span><span>📜 ${p.a.x.questsDone} quêtes</span></div>
      ${full ? "" : questsHtml(p.a)}${full ? "" : `<a class="btn main" href="#/aventure">🎮 Voir toute mon aventure</a>`}</section>`;
  };
  const after1 = (h, add) => { const i = h.indexOf("</section>"); return i < 0 ? h + add : h.slice(0, i + 10) + add + h.slice(i + 10); };

  const home0 = PAGES[""];
  PAGES[""] = function () { const h = home0.apply(this, arguments); try { return after1(h, advCard(false)); } catch (e) { console.error(e); return h; } };
  const prof0 = PAGES.profil;
  PAGES.profil = function () {
    const h = prof0.apply(this, arguments);
    try { if (location.hash.split("/")[2] || !me()) return h; const p = profile(S.hist, me()), lv = p.level;
      return after1(h, `<section class="card adv"><div class="advtop">${ring(lv)}<div class="advinfo"><b>${lv.emoji} ${lv.nom} · niveau ${lv.n}</b><small>${fmt(lv.xp)} XP · ${lv.n >= MAXL ? "niveau maximal atteint 🎉" : "prochain niveau dans " + fmt(lv.reste) + " XP"}</small><div class="bar"><i style="width:${lv.pct}%"></i></div></div></div>
        <div class="rarrow">${RAR.map((r, i) => `<span style="--rc:${r[1]}"><b>${p.byR[i]}</b><small>${r[0]}</small></span>`).join("")}</div><a class="btn" href="#/aventure">🎮 Mon aventure</a></section>`); } catch (e) { return h; }
  };
  const fin0 = PAGES.fin;
  PAGES.fin = function () {
    const h = fin0.apply(this, arguments);
    try {
      const p = S.last, nom = me(); if (!nom || !p || !p.id || !p.joueurs || !p.joueurs.some(n => K(n) === K(nom))) return h;
      const aft = profile(S.hist, nom), bef = profile(S.hist.filter(x => x.id !== p.id), nom), e = aft.a.g.find(x => x.id === p.id), gain = aft.total - (bef ? bef.total : 0);
      if (gain <= 0) return h; setTimeout(() => levelUp(nom, aft.level), 0);
      const lines = [["🎮 Partie terminée", e ? e.pts.partie : 0], ["🔄 Manches jouées", e ? e.pts.manches : 0], ["🥇 Victoire", e ? e.pts.victoire : 0], ["🥉 Podium", e ? e.pts.podium : 0], ["✨ Nouveau jeu", e ? e.pts.neuf : 0],
        ["📅 Jour de jeu / série", aft.a.xpDay - (bef ? bef.a.xpDay : 0)], ["📜 Quêtes", aft.a.xpQuest - (bef ? bef.a.xpQuest : 0)], ["🏆 Succès", aft.ach - (bef ? bef.ach : 0)]].filter(l => l[1] > 0);
      const lvUp = bef && aft.level.n > bef.level.n;
      return h + `<section class="card adv"><h2>⚡ +${gain} XP</h2>${lvUp ? `<div class="alert gold">⬆️ <b>Niveau ${aft.level.n}</b> — ${aft.level.emoji} ${aft.level.nom} !</div>` : ""}
        ${lines.map(l => `<div class="row"><span>${l[0]}</span><b>+${l[1]}</b></div>`).join("")}
        <div class="advtop" style="margin-top:10px">${ring(aft.level)}<div class="advinfo"><b>${aft.level.emoji} ${aft.level.nom}</b><small>${fmt(aft.level.xp)} XP · ${aft.level.n >= MAXL ? "niveau maximal atteint 🎉" : "encore " + fmt(aft.level.reste) + " pour le niveau " + (aft.level.n + 1)}</small><div class="bar"><i style="width:${aft.level.pct}%"></i></div></div></div>
        ${questsHtml(aft.a)}</section>`;
    } catch (er) { console.error(er); return h; }
  };

  PAGES.aventure = () => {
    const back = `<a class="back" href="#/">← Accueil</a>`, nom = me();
    if (!nom) return `${back}${advCard(true)}`;
    const p = profile(S.hist, nom), a = p.a, lv = p.level;
    return `${back}${advCard(true)}
      <section class="card"><h2>📜 Quêtes</h2><p><small>Elles changent chaque jour (et chaque lundi pour la quête de la semaine). Accomplis-les en jouant, l'XP arrive tout seul.</small></p>${questsHtml(a)}</section>
      <section class="card"><h2>🏆 Succès par rareté</h2><div class="rarrow">${RAR.map((r, i) => `<span style="--rc:${r[1]}"><b>${p.byR[i]}</b><small>${r[0]} · +${XPA[i]} XP</small></span>`).join("")}</div><a class="btn" href="#/succes">🏆 Voir tous mes succès</a></section>
      <section class="card"><h2>⚡ D'où vient l'XP ?</h2>
        <div class="row"><span>🎮 Parties et manches</span><b>${fmt(a.xpGame)}</b></div><div class="row"><span>📅 Jours de jeu et séries</span><b>${fmt(a.xpDay)}</b></div><div class="row"><span>📜 Quêtes</span><b>${fmt(a.xpQuest)}</b></div><div class="row"><span>🏆 Succès</span><b>${fmt(p.ach)}</b></div>
        <p><small>Partie terminée +10 · chaque manche +3 (max 60) · victoire +25 · podium +10 · nouveau jeu +15 · jour de jeu +10 (+3 par jour de série, max +21).</small></p></section>
      <section class="card"><h2>🎖️ Les grades</h2>${GRADES.map(g => `<div class="row ${lv.n >= g[0] ? "" : "off"}"><span>${g[2]} ${g[1]}</span><b>niv. ${g[0]}${lv.n >= g[0] ? " ✔" : ""}</b></div>`).join("")}</section>
      <section class="card"><h2>📈 Mes records</h2><div class="row"><span>Plus longue série de jours</span><b>${a.streakRecord}</b></div><div class="row"><span>Journées parfaites</span><b>${a.x.perfectDays}</b></div><div class="row"><span>Quêtes de la semaine</span><b>${a.x.weeksDone}</b></div><div class="row"><span>Manches jouées</span><b>${fmt(a.x.manches)}</b></div></section>`;
  };

  window.Aventure = { profile, levelOf, tag, analyse, grade, RAR, XPA, NEW_COUNT: NEW.length };
})();
