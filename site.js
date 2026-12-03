// ScoreMaster v2.11.0 : site réorganisé. Chargé EN DERNIER.
//  - Plus = 5 grandes rubriques ; chaque rubrique = une page (#/hub/<rubrique>) qui range ses pages avec une courte description
//  - recherche d'une page dans Plus
//  - toutes les pages gardent le bon onglet allumé et un bouton « ← retour » vers LEUR rubrique
//  - accueil : raccourcis rangés à la place du bouton « Outils » isolé
//  - la page est redessinée une fois tout chargé (avant, le menu Plus s'affichait dans l'ancien format après un rechargement)
(function () {
  "use strict";
  const E = Core.esc;
  const HUBS = [
    ["jouer", "🎮", "Jouer", "Idées, défis et outils pour la table", [
      ["cesoir", "🍿", "Que jouer ce soir ?", "Des idées de jeux selon vous, l'ambiance et la durée"],
      ["defis", "🎯", "Défis de la semaine", "Des objectifs à réaliser entre deux parties"],
      ["outils", "🧰", "Outils de jeu", "Dés, pile ou face, qui commence, points de vie"],
      ["aventure", "🧬", "L'Aventure", "Niveau, XP, quêtes du jour et de la semaine"]]],
    ["jeux", "📚", "Jeux et parties", "Les règles, tes favoris et ton historique", [
      ["jeux", "📚", "Jeux et règles", "Tous les jeux par catégorie, avec leurs règles"],
      ["envies", "⭐", "Liste d'envies", "Les jeux que tu veux essayer"],
      ["regles", "📌", "Règles maison", "Vos variantes à vous"],
      ["historique", "📜", "Historique", "Toutes les parties jouées"]]],
    ["resultats", "📊", "Mes résultats", "Stats, succès, records et bilans", [
      ["stats", "📊", "Statistiques", "Victoires, moyennes, jeux préférés"],
      ["succes", "🏆", "Succès", "Les succès débloqués, par catégorie"],
      ["titres", "🎖️", "Titres", "Équipe un titre à côté de ton nom"],
      ["vitrine", "🖼️", "Ma vitrine", "Ton titre et tes succès épinglés"],
      ["forces", "💪", "Forces et faiblesses", "Là où tu brilles, là où tu peux progresser"],
      ["records", "🥇", "Records et anecdotes", "Tes meilleurs moments"],
      ["activite", "📈", "Mon activité", "Ton rythme de jeu au fil du temps"],
      ["graphiques", "📊", "Mes graphiques", "Parties par mois, résultats, taux de victoire"],
      ["recap", "📅", "Récap du mois", "Ton mois de jeux en un coup d'œil"],
      ["bilan", "🎁", "Bilan de l'année", "Ton année de jeux"]]],
    ["amis", "🧑‍🤝‍🧑", "Entre amis", "Soirées, duels et classements du groupe", [
      ["soirees", "🌙", "Soirées jeux", "Préparer une soirée, palmarès et distinctions"],
      ["soireeoutils", "🎉", "Outils de soirée", "Équipes au hasard, tournoi, gage"],
      ["messages", "💬", "Messages et défis", "Écrire à un joueur, le défier"],
      ["duels", "⚔️", "Duels entre joueurs", "Qui bat qui ?"],
      ["rivalites", "🤺", "Rivalités", "Némésis, souffre-douleur et revanche"],
      ["saisons", "📅", "Saisons", "Classement du mois et titres de saison"],
      ["gages", "🍻", "Gages et dettes", "Qui doit quoi à qui"],
      ["joueurs", "🧑‍🤝‍🧑", "Joueurs", "Les profils des autres joueurs"],
      ["general", "🌍", "Classement général", "Tous les joueurs, tous les jeux"]]],
    ["appli", "🛠️", "Application", "Compte, sauvegarde et réglages", [
      ["compte", "👥", "Mon compte", "Connexion, pseudo et parties récupérées"],
      ["messig", "🚩", "Mes signalements et retours", "Signaler, écrire à l'administrateur, suivre les réponses"],
      ["sauvegarde", "💾", "Sauvegarde", "Exporter et importer tes parties"],
      ["sauvegardes", "🗂️", "Copies automatiques", "Une copie par jour, retrouver une partie supprimée"],
      ["parametres", "⚙️", "Paramètres", "Thème, sons, données"],
      ["acces", "♿", "Accessibilité", "Taille du texte, contraste, animations"],
      ["aide", "💡", "Aide et nouveautés", "Comment ça marche, nouveautés"]]]
  ];
  const ok = id => !!PAGES[id];
  const hubOf = {}; HUBS.forEach(h => h[4].forEach(x => { if (!hubOf[x[0]]) hubOf[x[0]] = h; }));
  window.TABMAP = {}; Object.keys(hubOf).forEach(k => { window.TABMAP[k] = "plus"; }); window.TABMAP.hub = "plus";
  ["tv", "regles", "outils", "cesoir", "bilan", "aventure"].forEach(k => { window.TABMAP[k] = "plus"; });

  // ---------- Plus : 5 rubriques + recherche ----------
  PAGES.plus = () => {
    const tiles = HUBS.map(h => { const n = h[4].filter(x => ok(x[0])).length; return n ? `<a class="card hubt" href="#/hub/${h[0]}"><i>${h[1]}</i><b>${h[2]}</b><small>${h[3]}</small><em>${n}</em></a>` : ""; }).join("");
    return `<section class="card"><h1>Plus</h1><input id="qpg" type="search" placeholder="🔍 Chercher une page…" autocomplete="off" aria-label="Chercher une page"><div id="qres" class="nav" hidden></div></section>
      <div class="hubgrid" id="hubgrid">${tiles}</div>`;
  };
  const norm = s => Core.norm(String(s || ""));
  document.addEventListener("input", e => {
    if (e.target.id !== "qpg") return;
    const q = norm(e.target.value), box = document.getElementById("qres"), grid = document.getElementById("hubgrid"); if (!box) return;
    if (!q) { box.hidden = true; box.innerHTML = ""; if (grid) grid.hidden = false; return; }
    const r = []; HUBS.forEach(h => h[4].forEach(x => { if (ok(x[0]) && norm(x[2] + " " + x[3] + " " + h[2]).includes(q) && !r.some(y => y[0] === x[0])) r.push(x); }));
    box.hidden = false; if (grid) grid.hidden = true;
    box.innerHTML = r.length ? r.map(x => `<a href="#/${x[0]}"><i>${x[1]}</i><span>${E(x[2])}<small>${E(x[3])}</small></span><u>›</u></a>`).join("") : `<p class="empty">Aucune page ne correspond.</p>`;
  });

  // ---------- une page par rubrique ----------
  PAGES.hub = () => {
    const id = decodeURIComponent(location.hash.slice(2).split("/")[1] || ""), h = HUBS.find(x => x[0] === id);
    if (!h) return PAGES.plus();
    return `<a class="back" href="#/plus">← Plus</a><section class="card"><h1>${h[1]} ${h[2]}</h1><p>${h[3]}</p></section>
      <section class="card nav">${h[4].filter(x => ok(x[0])).map(x => `<a href="#/${x[0]}"><i>${x[1]}</i><span>${E(x[2])}<small>${E(x[3])}</small></span><u>›</u></a>`).join("")}</section>`;
  };

  // ---------- chaque page revient à SA rubrique ----------
  Object.keys(hubOf).forEach(k => {
    const f = PAGES[k]; if (typeof f !== "function") return; const h = hubOf[k];
    PAGES[k] = function () {
      const out = f.apply(this, arguments);
      const bk = `<a class="back" href="#/hub/${h[0]}">← ${h[2]}</a>`;
      return typeof out === "string" ? out.replace('<a class="back" href="#/plus">← Plus</a>', bk).replace('<a class="back" href="#/">← Accueil</a>', bk) : out;
    };
  });

  // ---------- accueil : raccourcis rangés ----------
  const home0 = PAGES[""];
  PAGES[""] = function () {
    const h = home0.apply(this, arguments);
    const sc = [["cesoir", "🍿", "Que jouer ?"], ["historique", "📜", "Historique"], ["succes", "🏆", "Succès"], ["soirees", "🌙", "Soirées"], ["outils", "🧰", "Outils"]].filter(x => ok(x[0]));
    const box = `<section class="card"><h2>⚡ Raccourcis</h2><div class="shortg">${sc.map(x => `<a href="#/${x[0]}"><i>${x[1]}</i><span>${x[2]}</span></a>`).join("")}<a href="#/plus"><i>☰</i><span>Tout voir</span></a></div></section>`;
    return h.replace(/<section class="card tile wide"><a class="btn" href="#\/outils">[^]*?<\/section>/, box);
  };

  // tout est chargé : on redessine la page courante une fois
  if (typeof S !== "undefined") { S.force = true; try { draw(); } catch (e) { console.error(e); } }
})();
