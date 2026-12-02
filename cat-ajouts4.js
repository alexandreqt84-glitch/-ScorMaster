// Lot 8 (v2.29.0) : nouveaux jeux dans 4 catégories : cartes, plateau et duel, jeux vidéo et sport, enfants / quiz / soirée.
// Même format que cat-ajouts3.js. Règles de base résumées : à vérifier avec la boîte ou les règles officielles.
(function () {
  const mk = (list) => (id, name, emoji, cat, min, max, dp, rules, scoring, winner, o = {}) =>
    list.push({ id, name, emoji, cat, min, max, dp, low: false, teams: false, quick: [], targets: [], rules, scoring, winner, ...o });
  const C = mk(window.CAT_CARTES), A = mk(window.CAT_AUTRES);

  // =================== CARTES ===================
  C("durak", "Durak", "🃏", "Défausse", 2, 6, 3,
    ["But du jeu : ne pas être le dernier joueur avec des cartes en main (le « durak », l'imbécile). Jeu de 36 cartes, six cartes chacun, la carte retournée donne l'atout.", "L'attaquant pose une carte, le défenseur doit la battre avec une carte plus forte de la même couleur ou avec un atout. Les autres peuvent ajouter des cartes de même valeur que celles déjà posées. Si le défenseur ne peut pas battre, il ramasse tout."],
    ["On ne marque pas de points : on note les parties perdues ou gagnées."], ["Le dernier joueur à avoir encore des cartes perd la partie. On peut jouer plusieurs parties et compter les défaites (le moins de défaites gagne)."], { low: true, dur: 2, amb: "fun", quick: [["Perdu +1", 1]] });
  C("barbu", "Barbu", "🤴", "Plis", 3, 6, 4,
    ["But du jeu : éviter de ramasser les cartes qui font perdre des points. Chaque joueur choisit à son tour un contrat parmi sept (une seule fois chacun) : ni plis, ni cœurs, ni dames, ni le Roi de cœur (le Barbu), ni le dernier pli, la salade (tout à la fois) et la réussite (domino).", "Les plis se jouent avec obligation de fournir, sans atout."],
    ["Barbu (Roi de cœur) : −50. Chaque pli : −5. Chaque cœur : −5. Chaque dame : −10. Dernier pli : −25. Salade : on additionne tout. Réussite : les premiers à se débarrasser de leurs cartes marquent des points."], ["Après tous les contrats de tous les joueurs, le meilleur total gagne."], { dur: 3, amb: "tete", quick: [["Barbu −50", -50], ["Dame −10", -10], ["Pli −5", -5], ["Cœur −5", -5], ["Dernier −25", -25]] });
  C("tarneeb", "Tarneeb", "♠", "Plis", 4, 4, 4,
    ["But du jeu : jeu de plis du Moyen-Orient, deux équipes de deux. Jeu de 52 cartes, 13 cartes chacun. On enchérit le nombre de plis (de 7 à 13) que son équipe s'engage à gagner. La couleur choisie est l'atout (tarneeb)."],
    ["Contrat rempli : l'équipe marque autant de points que de plis gagnés. Contrat raté : l'équipe perd autant de points que le contrat annoncé. L'équipe adverse marque ses plis."], ["La première équipe à 41 points gagne (certains jouent à 31)."], { teams: true, target: 41, targets: [31], dur: 3, amb: "tete", quick: [["+7", 7], ["+8", 8], ["+9", 9], ["Raté −7", -7]] });
  C("big-two", "Big Two (Deuces)", "2️⃣", "Défausse", 2, 4, 4,
    ["But du jeu : se débarrasser le premier de toutes ses cartes. Le 2 est la carte la plus forte, puis As, Roi… jusqu'au 3. Pour les couleurs : pique > cœur > carreau > trèfle.", "On joue une carte seule, une paire, un brelan ou une combinaison de cinq cartes (suite, couleur, full, carré, quinte flush). Il faut jouer la même combinaison, mais plus forte, ou passer."],
    ["À la fin de la manche, chaque perdant note 1 point par carte restante (parfois doublé à partir de 10 cartes). Le gagnant de la manche marque 0."], ["Après un nombre de manches décidé, le moins de points gagne (ou le premier qui dépasse un seuil perd)."], { low: true, target: 50, dur: 3, amb: "tete", quick: [["+1", 1], ["+5", 5], ["+10", 10]] });
  C("sleeping-queens", "Reines endormies", "👑", "Familial", 2, 5, 3,
    ["But du jeu : réveiller des reines posées face cachée au centre. Un Roi permet de réveiller une reine ; un Chevalier d'en voler une à un adversaire ; un Dragon contre le Chevalier ; une Potion de sommeil endort une reine adverse.", "On peut aussi défausser des nombres, ou une addition de nombres (a + b = c)."],
    ["Chaque reine vaut des points (de 5 à 20 selon la reine : voir la boîte)."], ["Le premier à avoir 5 reines ou 50 points (2 ou 3 joueurs) ou 4 reines ou 40 points (4 ou 5 joueurs) gagne."], { target: 50, targets: [40], dur: 2, amb: "enfants", quick: [["Reine +5", 5], ["Reine +10", 10], ["Reine +15", 15], ["Reine +20", 20]] });
  C("fox-forest", "Le Renard dans la forêt", "🦊", "Plis", 2, 2, 2,
    ["But du jeu : jeu de plis pour 2 joueurs, avec 33 cartes en trois couleurs (de 1 à 11). On gagne les plis en jouant la carte la plus forte de la couleur demandée, ou la plus forte de la couleur d'atout. Chaque carte impaire a un pouvoir.", "Chaque manche : 13 plis, la carte retournée donne l'atout."],
    ["Selon le nombre de plis de la manche : 0 à 3 plis = 6 points, 4 = 1 point, 5 = 2 points, 6 = 3 points, 7 à 9 = 6 points, 10 à 13 = 0 point. Plus des bonus pour les trésors (cartes 7 avec des pierres : 1 point par pierre)."], ["Le premier à 21 points gagne la partie."], { target: 21, dur: 2, amb: "tete", quick: [["Humble +6", 6], ["+3", 3], ["+2", 2], ["+1", 1], ["Trop gourmand 0", 0]] });
  C("cockroach-poker", "Cafard Poker", "🪳", "Bluff", 2, 6, 4,
    ["But du jeu : ne pas ramasser 4 animaux identiques. À son tour on passe une carte face cachée à un adversaire en annonçant un animal (vrai ou faux). Il peut la croire ou la contester, ou la regarder et la repasser en annonçant un autre animal.", "Celui qui se trompe (ou qui ne peut plus passer la carte) la prend devant lui."],
    ["Pas de points : on perd quand on a 4 cartes identiques devant soi. On peut noter les défaites pour jouer plusieurs parties."], ["Le dernier joueur sans perdre la partie gagne (le moins de défaites sur plusieurs parties)."], { low: true, dur: 1, amb: "fun", quick: [["Perdu +1", 1]] });
  C("regicide", "Regicide", "⚔️", "Coopératif", 1, 4, 3,
    ["But du jeu : coopératif avec un jeu de 52 cartes plus 2 jokers. Il faut vaincre les 12 figures (Valets, Dames, Rois) en jouant des cartes pour infliger des dégâts. Les couleurs donnent des pouvoirs : cœurs (soigner), carreaux (piocher), trèfles (double dégâts), piques (réduire l'attaque).", "Si on ne peut pas encaisser les dégâts de l'ennemi en défaussant assez, la partie est perdue."],
    ["Chaque figure vaincue : on note le nombre. Médailles à la fin : Or si on gagne sans joker, Argent avec un joker, Bronze avec deux."], ["On gagne tous ensemble si les 12 figures sont vaincues."], { dur: 3, amb: "coop", quick: [["Figure vaincue +1", 1]] });
  C("schnapsen", "Schnapsen", "🇦🇹", "Plis", 2, 2, 2,
    ["But du jeu : jeu de plis autrichien à 2 joueurs, 20 cartes (As, 10, Roi, Dame, Valet dans les 4 couleurs). Cinq cartes chacun, la carte retournée donne l'atout. Tant que le talon n'est pas épuisé, on peut jouer librement ; ensuite on doit fournir et monter.", "On peut annoncer un mariage (Roi + Dame de la même couleur) : 20 points, 40 à l'atout."],
    ["Points de cartes : As 11, 10 : 10, Roi 4, Dame 3, Valet 2. Il faut atteindre 66 points pour gagner la donne.", "Points de partie : 1 si l'adversaire a 33 points ou plus, 2 s'il en a moins de 33, 3 s'il n'a gagné aucun pli."], ["Le premier à 7 points de partie gagne."], { target: 7, dur: 2, amb: "tete", quick: [["+1", 1], ["+2", 2], ["+3", 3]] });

  // =================== PLATEAU ET DUEL ===================
  A("terraforming-mars", "Terraforming Mars", "🔴", "Plateau", 1, 5, 4,
    ["But du jeu : transformer Mars en planète habitable. Chacun incarne une société qui joue des cartes (projets) pour monter la température, l'oxygène et créer des océans.", "Une génération se joue en plusieurs phases : achat de cartes, actions, production."],
    ["À la fin, quand les trois paramètres globaux sont atteints : Cote de terraformation (TR) + points des jalons (5 chacun) + prix (5 pour le premier, 2 pour le second) + 1 point par forêt + 1 point par ville adjacente à une forêt + points des cartes."], ["Le plus haut total gagne."], { dur: 5, amb: "tete", quick: [["Jalon +5", 5], ["Prix +5", 5], ["Forêt +1", 1], ["Carte +1", 1]] });
  A("everdell", "Everdell", "🌳", "Plateau", 1, 4, 3,
    ["But du jeu : construire la plus belle ville d'animaux de la forêt. À son tour on place un ouvrier ou on joue une carte (construction ou personnage).", "La partie se déroule sur 4 saisons : chaque saison on peut préparer ses ouvriers ou ses cartes."],
    ["On additionne : points des cartes construites + points des jetons posés sur les cartes + points de prospérité + événements + parcours (journey) + cartes spéciales."], ["Le plus haut total gagne à la fin de la 4e saison."], { dur: 3, amb: "fam", quick: [["+1", 1], ["+3", 3], ["+5", 5], ["Événement +4", 4]] });
  A("root", "Root", "🦊", "Plateau", 2, 4, 4,
    ["But du jeu : jeu de guerre asymétrique dans la forêt. Chaque joueur a sa propre faction (Marquise de chat, Dynastie des oiseaux, Alliance de la forêt, Vagabond…) avec des règles propres.", "On joue des cartes pour construire, combattre et faire avancer ses objectifs."],
    ["Les points de victoire (PV) se marquent en construisant, en craftant des objets ou en accomplissant les objectifs de sa faction."], ["Le premier à atteindre 30 points gagne immédiatement (ou en dominant le plateau)."], { target: 30, dur: 4, amb: "tete", quick: [["+1", 1], ["+2", 2], ["+3", 3]] });
  A("railroad-ink", "Railroad Ink", "🚂", "Dés", 1, 6, 3,
    ["But du jeu : jeu de lancer de dés et de dessin. Chaque manche on lance 4 dés routes et rails, et chacun dessine ces 4 tracés sur sa feuille (7 manches).", "On relie le plus de sorties possible dans un réseau, tout en gardant le réseau le plus propre."],
    ["Chaque réseau relié à des sorties : 4 points pour 2 sorties, jusqu'à 45 points pour 12 sorties (selon le tableau de la feuille). Plus le plus long chemin ferré, le plus long chemin routier, 1 point par case centrale remplie, −1 par erreur (route qui ne mène à rien)."], ["Le plus haut total gagne."], { dur: 1, amb: "tete", quick: [["Sorties +4", 4], ["Centre +1", 1], ["Erreur −1", -1]] });
  A("cartographers", "Cartographes", "🗺️", "Plateau", 1, 8, 4,
    ["But du jeu : dessiner la carte de son royaume sur une grille de 11 × 11, en posant des formes de terrain imposées chaque tour (forêt, village, ferme, eau, monstres).", "La partie se joue en 4 saisons. À chaque saison, on marque d'après deux des quatre décrets (objectifs)."],
    ["Chaque saison : points des 2 décrets en vigueur + pièces gagnées (1 point par pièce) − 1 par case vide à côté d'un monstre."], ["On additionne les 4 saisons : le plus haut total gagne."], { dur: 3, amb: "tete", quick: [["Décret +5", 5], ["Pièce +1", 1], ["Monstre −1", -1]] });
  A("star-realms", "Star Realms", "🚀", "Duel", 2, 2, 2,
    ["But du jeu : duel de deck-building spatial. Chacun commence avec 50 points d'autorité et achète des vaisseaux et des bases pour attaquer l'adversaire.", "À son tour on joue ses cartes pour produire de l'or (acheter), du combat (attaquer) ou de l'autorité (se soigner)."],
    ["On note les points d'autorité qui restent : chaque joueur commence à 50 et perd des points quand l'adversaire l'attaque."], ["Le premier qui fait tomber l'autorité adverse à 0 gagne."], { target: 50, dur: 2, amb: "tete", quick: [["−1", -1], ["−5", -5], ["+3", 3]] });
  A("hanamikoji", "Hanamikoji", "🎴", "Duel", 2, 2, 2,
    ["But du jeu : conquérir la faveur de 7 geishas. Chaque joueur a 4 actions à utiliser par manche (cacher une carte, défausser deux, proposer un choix de 3, proposer 2 paires).", "À la fin de la manche, on compare les cartes posées devant chaque geisha : celui qui en a le plus gagne sa faveur."],
    ["Chaque geisha vaut 2 à 5 points de charme (selon la geisha)."], ["Le premier à avoir 4 geishas ou 11 points de charme gagne."], { target: 11, dur: 2, amb: "tete", quick: [["Geisha +2", 2], ["Geisha +3", 3], ["Geisha +4", 4], ["Geisha +5", 5]] });
  A("splendor-duel", "Splendor Duel", "💎", "Duel", 2, 2, 2,
    ["But du jeu : duel de collecte de gemmes et de cartes de développement. À son tour on prend jusqu'à 3 gemmes alignées sur le plateau, on réserve une carte ou on en achète une. Les privilèges permettent de prendre des gemmes sans règle de ligne."],
    ["On compte les points de prestige, les couronnes et les points d'une seule couleur."], ["Le premier qui atteint 20 points de prestige, ou 10 couronnes, ou 10 points dans une même couleur gagne."], { target: 20, dur: 2, amb: "tete", quick: [["+1", 1], ["+3", 3], ["+5", 5]] });
  A("agricola", "Agricola", "🌾", "Plateau", 1, 5, 4,
    ["But du jeu : bâtir la meilleure ferme. 14 manches en 6 périodes : on place des ouvriers pour agrandir sa maison, cultiver, élever des animaux. À chaque fin de période (récolte), il faut nourrir sa famille."],
    ["Chaque catégorie vaut de −1 à 4 points : champs, pâturages, céréales, légumes, moutons, sangliers, bovins. Plus : 1 point par chambre en bois (2 en pierre), 3 par membre de la famille, 1 par case de ferme non utilisée (−1), cartes et bonus."], ["Le plus haut total gagne."], { dur: 5, amb: "tete", quick: [["+1", 1], ["+2", 2], ["+4", 4], ["Famille +3", 3], ["Case vide −1", -1]] });
  A("jeu-moulin", "Jeu du moulin", "⚪", "Duel", 2, 2, 2,
    ["But du jeu : aligner 3 pions pour former un « moulin » et retirer un pion adverse. Chaque joueur a 9 pions. Phase 1 : on pose ses pions un à un ; phase 2 : on les déplace d'une case ; phase 3 : quand il n'en reste que 3, on peut « voler »."],
    ["Pas de points : on note les parties gagnées."], ["Le joueur gagne quand l'adversaire n'a plus que 2 pions ou ne peut plus bouger."], { dur: 1, amb: "tete", quick: [["Victoire +1", 1]] });
  A("mahjong", "Mah-jong", "🀄", "Plateau", 4, 4, 4,
    ["But du jeu : former une main gagnante de 14 tuiles (quatre groupes de trois, plus une paire) en piochant et en défaussant. On peut prendre la défausse d'un adversaire pour former un groupe.", "Les règles varient beaucoup (chinoise, hongkongaise, japonaise « riichi », américaine) : à choisir avant de commencer."],
    ["Le gagnant d'une main marque selon la valeur de sa main (groupes, paires, mains spéciales). Les autres paient ou reçoivent selon la variante."], ["On joue en général un tour complet de 4 vents (4 × 4 mains). Le plus de points gagne."], { dur: 3, amb: "tete", quick: [["+8", 8], ["+16", 16], ["+32", 32], ["−8", -8]] });

  // =================== JEUX VIDÉO ET SPORT ===================
  A("bomberman", "Bomberman", "💣", "Jeux vidéo", 2, 4, 4,
    ["But du jeu : poser des bombes pour éliminer les autres joueurs dans un labyrinthe en les évitant soi-même. On ramasse des bonus (portée, nombre de bombes, vitesse)."],
    ["Chaque manche gagnée donne 1 victoire."], ["Le premier à 3 manches gagnées (ou le plus de victoires après un nombre de manches) gagne."], { target: 3, dur: 1, amb: "fun", quick: [["Manche +1", 1]] });
  A("worms", "Worms", "🪱", "Jeux vidéo", 2, 4, 2,
    ["But du jeu : à tour de rôle, chaque équipe de vers contrôle un ver, choisit une arme et tire sur les autres en tenant compte du vent et du terrain."],
    ["On compte les manches gagnées (la dernière équipe qui reste en vie)."], ["Le premier à 3 manches gagnées ou le plus de victoires gagne."], { target: 3, dur: 2, amb: "fun", quick: [["Manche +1", 1]] });
  A("forza-gt", "Course auto (Forza, Gran Turismo…)", "🏎️", "Jeux vidéo", 2, 8, 3,
    ["But du jeu : franchir la ligne en premier sur un circuit. Chacun joue avec une voiture identique pour que la course soit équitable (écran partagé ou en ligne)."],
    ["Points par course selon la place : 1er 10 points, 2e 7, 3e 5, 4e 3, 5e 2, 6e 1 (à adapter)."], ["Le plus de points après le nombre de courses choisi gagne."], { dur: 2, amb: "fun", quick: [["1er +10", 10], ["2e +7", 7], ["3e +5", 5], ["4e +3", 3]] });
  A("counter-strike", "FPS en équipe (Counter-Strike, Valorant…)", "🔫", "Jeux vidéo", 2, 10, 5,
    ["But du jeu : deux équipes s'affrontent par manches. Une équipe attaque (pose la bombe) et l'autre défend. On gagne la manche en éliminant l'équipe adverse ou en atteignant l'objectif."],
    ["Chaque manche gagnée vaut 1 point pour l'équipe."], ["Le premier à 13 manches gagne (12-12 = prolongation)."], { teams: true, target: 13, dur: 3, amb: "fun", quick: [["Manche +1", 1]] });
  A("arcade-retro", "Arcade rétro (Pac-Man, Tetris…)", "🕹️", "Jeux vidéo", 1, 8, 3,
    ["But du jeu : réaliser le meilleur score sur une borne d'arcade ou une console rétro, chacun son tour avec une seule vie ou un temps limité."],
    ["On note le score affiché par le jeu à la fin de la partie."], ["Le meilleur score gagne (on peut jouer plusieurs parties et prendre la meilleure ou la somme)."], { dur: 1, amb: "fun", quick: [["+1000", 1000], ["+5000", 5000]] });
  A("mini-golf", "Mini-golf", "⛳", "Sport", 2, 8, 4,
    ["But du jeu : mettre la balle dans le trou avec le moins de coups possible sur chacun des 18 parcours. Chaque joueur joue à son tour, sans toucher la balle d'un autre."],
    ["On note le nombre de coups à chaque trou (maximum 6 par trou en général)."], ["Le moins de coups à la fin des 18 trous gagne."], { low: true, dur: 3, amb: "air", quick: [["1 coup", 1], ["2 coups", 2], ["3 coups", 3], ["4 coups", 4]] });
  A("laser-game", "Laser game", "🔦", "Sport", 2, 20, 6,
    ["But du jeu : toucher les capteurs des adversaires avec son pistolet laser dans un labyrinthe. Parties en équipes ou chacun pour soi."],
    ["Le score est affiché sur le gilet ou sur l'écran de fin de partie (touches données moins touches reçues)."], ["Le meilleur score gagne (ou la meilleure équipe)."], { dur: 2, amb: "air", quick: [["+100", 100], ["+500", 500]] });
  A("paintball", "Paintball", "🎯", "Sport", 4, 20, 8,
    ["But du jeu : éliminer les adversaires avec des billes de peinture ou capturer le drapeau. Deux équipes, port du masque obligatoire."],
    ["On marque 1 point par éliminé, ou par drapeau capturé."], ["L'équipe qui marque le plus de points ou de manches gagne."], { teams: true, dur: 3, amb: "air", quick: [["Éliminé +1", 1], ["Drapeau +5", 5]] });
  A("baseball", "Baseball", "⚾", "Sport", 2, 2, 2,
    ["But du jeu : deux équipes se relaient entre l'attaque (frapper la balle et courir les 4 bases) et la défense (éliminer les frappeurs). Une manche (inning) comporte une moitié haute et une moitié basse, 3 éliminés par moitié."],
    ["Chaque coureur qui revient sur la plaque après avoir touché les trois bases marque 1 point."], ["Le plus de points après 9 manches gagne (prolongation en cas d'égalité)."], { teams: true, dur: 3, amb: "air", quick: [["Point +1", 1]] });
  A("hockey-glace", "Hockey sur glace", "🏒", "Sport", 2, 2, 2,
    ["But du jeu : envoyer le palet dans le but adverse avec sa crosse. Deux équipes de 6 (dont le gardien), trois périodes de 20 minutes."],
    ["Chaque but vaut 1 point."], ["Le plus de buts après les trois périodes gagne (prolongation et tirs au but en cas d'égalité)."], { teams: true, dur: 3, amb: "air", quick: [["But +1", 1]] });
  A("cricket", "Cricket", "🏏", "Sport", 2, 2, 2,
    ["But du jeu : une équipe frappe la balle avec une batte et court entre deux guichets (« runs »), l'autre cherche à éliminer les frappeurs. On joue par manches (innings)."],
    ["Chaque aller-retour fait marquer 1 run. Une balle qui touche le sol puis dépasse la limite : 4 runs, sans toucher le sol : 6 runs."], ["L'équipe qui marque le plus de runs gagne."], { teams: true, dur: 3, amb: "air", quick: [["Run +1", 1], ["Quatre +4", 4], ["Six +6", 6]] });
  A("escalade-bloc", "Escalade (bloc)", "🧗", "Sport", 1, 10, 4,
    ["But du jeu : réussir des blocs (parcours courts sans corde) de difficultés différentes. Chacun tente les mêmes blocs, avec un nombre d'essais limité."],
    ["Chaque bloc réussi du premier coup vaut 3 points, du deuxième essai 2 points, du troisième 1 point."], ["Le plus de points gagne."], { dur: 3, amb: "air", quick: [["1er essai +3", 3], ["2e essai +2", 2], ["3e essai +1", 1]] });
  A("course-pied", "Course à pied", "🏃", "Sport", 2, 20, 4,
    ["But du jeu : courir une distance donnée le plus vite possible, ou le plus loin possible dans un temps donné."],
    ["Points selon la place : 1er = nombre de joueurs, 2e = nombre moins 1, etc. (ou on note les temps)."], ["Le plus de points gagne (ou le meilleur temps)."], { dur: 2, amb: "air", quick: [["1er +5", 5], ["2e +4", 4], ["3e +3", 3]] });

  // =================== ENFANTS, QUIZ ET SOIRÉE ===================
  A("blind-test", "Blind test", "🎵", "Quiz", 2, 20, 6,
    ["But du jeu : reconnaître le titre et l'artiste d'un morceau de musique, le plus vite possible, à partir de quelques secondes d'écoute (musique, films, séries, dessins animés…)."],
    ["Titre trouvé : 1 point, artiste trouvé : 1 point. Bonus de rapidité possible."], ["Le plus de points à la fin de la playlist gagne."], { teams: true, dur: 3, amb: "fun", quick: [["Titre +1", 1], ["Artiste +1", 1], ["Les deux +2", 2]] });
  A("kahoot", "Quiz en ligne (Kahoot…)", "📱", "Quiz", 2, 30, 6,
    ["But du jeu : répondre le plus vite possible à des questions à choix multiples sur son téléphone. Un animateur lance le quiz sur un écran."],
    ["Bonne réponse : de 500 à 1000 points selon la rapidité. Mauvaise : 0."], ["Le plus haut total à la fin du quiz gagne."], { dur: 2, amb: "fun", quick: [["+500", 500], ["+1000", 1000]] });
  A("ni-oui-ni-non", "Ni oui ni non", "🤐", "Soirée entre potes", 2, 8, 3,
    ["But du jeu : répondre à des questions sans jamais dire « oui » ni « non » (ni « noir » ni « blanc » dans la version classique). Chacun son tour pose des questions pièges."],
    ["Un joueur qui dit un mot interdit perd 1 point (ou donne la main)."], ["À la fin des tours, le moins de points perdus gagne."], { low: true, dur: 1, amb: "fun", quick: [["Mot interdit +1", 1]] });
  A("crocodile-dentiste", "Crocodile Dentiste", "🐊", "Enfants", 2, 4, 2,
    ["But du jeu : appuyer à tour de rôle sur les dents du crocodile. Une des dents fait refermer sa mâchoire : le joueur qui la déclenche est « mordu » et perd la manche."],
    ["On note les manches perdues (morsures)."], ["Le moins de morsures gagne."], { low: true, dur: 1, amb: "enfants", quick: [["Mordu +1", 1]] });
  A("billes", "Billes", "🔵", "Enfants", 2, 6, 2,
    ["But du jeu : gagner les billes des autres. On joue au « rond » (faire sortir les billes d'un cercle en tapant avec sa bille) ou au « tir » (toucher la bille adverse d'une distance donnée)."],
    ["Chaque bille gagnée vaut 1 point."], ["À la fin du temps de jeu, celui qui a le plus de billes gagne."], { dur: 1, amb: "enfants", quick: [["Bille +1", 1], ["Bille +5", 5]] });
  A("elastique", "Jeu d'élastique", "🪢", "Enfants", 3, 6, 3,
    ["But du jeu : sauter dans une grande bande élastique tendue autour des chevilles de deux joueurs, en réalisant des figures de plus en plus difficiles. On monte l'élastique niveau après niveau : chevilles, mollets, genoux, cuisses, taille."],
    ["On note le niveau le plus haut réussi par chaque joueur (1 pour les chevilles, 2 mollets, 3 genoux, 4 cuisses, 5 taille)."], ["Le niveau le plus haut gagne."], { dur: 1, amb: "enfants", quick: [["Niveau +1", 1]] });
  A("quatre-coins", "Quatre coins", "📐", "Enfants", 5, 12, 5,
    ["But du jeu : un joueur est au centre, quatre ou plus sont chacun dans un coin. Au signal, les joueurs des coins échangent leur place et celui du centre tente d'en prendre une."],
    ["Celui qui reste sans coin passe au milieu. On note les fois où l'on se retrouve au centre."], ["Le moins de passages au centre gagne."], { low: true, dur: 1, amb: "enfants", quick: [["Au centre +1", 1]] });
  A("sardines", "Sardines (cache-cache inversé)", "🐟", "Enfants", 4, 15, 6,
    ["But du jeu : un seul joueur se cache. Quand un autre le trouve, il se cache avec lui sans rien dire. Le dernier à le trouver perd la manche."],
    ["Le dernier à trouver la cachette marque 1 point de défaite."], ["Le moins de défaites gagne."], { low: true, dur: 2, amb: "enfants", quick: [["Dernier +1", 1]] });
  A("pub-quiz", "Pub quiz", "🍻", "Quiz", 2, 30, 8,
    ["But du jeu : plusieurs équipes répondent à des questions de culture générale rangées en manches (musique, sport, histoire, images…). Un animateur lit les questions et les réponses sont écrites sur une feuille."],
    ["Chaque bonne réponse vaut 1 point (2 pour la manche bonus, ou 1 à 3 points selon la difficulté)."], ["L'équipe avec le plus de points à la fin de la dernière manche gagne."], { teams: true, dur: 3, amb: "fun", quick: [["Bonne +1", 1], ["Bonus +2", 2], ["Difficile +3", 3]] });
})();
