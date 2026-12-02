// Variantes des jeux de cat-ajouts4.js (v2.29.1). Même format que cat-variantes.js : [nom, règle, { target?, low? }]
(function () {
  const T = n => ({ target: n });
  const V = {
    durak: [["Durak à passer (« podkidnoï »)", "Seul l'attaquant peut ajouter des cartes à l'attaque, pas les autres joueurs."], ["Durak qui se transfère", "Le défenseur peut renvoyer l'attaque au joueur suivant en posant une carte de même valeur."]],
    barbu: [["Un contrat à la fois, sans salade", "On retire la salade : six contrats par joueur."], ["Barbu à points inversés", "Le gagnant d'un contrat marque des points au lieu que les perdants en perdent (variante maison)."]],
    tarneeb: [["Partie à 31", "Le premier à 31 points gagne.", T(31)], ["Partie à 41", "Le premier à 41 points gagne.", T(41)]],
    "big-two": [["Partie à 50 points", "Dès qu'un joueur dépasse 50 points, la partie s'arrête : le plus bas gagne.", { target: 50, low: true }], ["Cartes restantes doublées", "À partir de 10 cartes restantes, les points comptent double."]],
    "sleeping-queens": [["Partie courte", "Le premier à 3 reines gagne (version enfants).", T(3)], ["Partie à points", "Le premier à 50 points gagne.", T(50)]],
    "fox-forest": [["Partie à 21", "Le premier à 21 points gagne.", T(21)], ["Partie courte", "Le premier à 11 points gagne.", T(11)]],
    "cockroach-poker": [["Perdre à 3 cartes", "On perd dès 3 animaux identiques (partie plus courte)."], ["Avec les cartes royales", "On ajoute les cartes spéciales de la boîte (voir les règles)."]],
    regicide: [["Mode facile", "On commence avec une main de plus."], ["Mode difficile", "On joue sans jokers pour atteindre la médaille d'or."]],
    schnapsen: [["Partie à 7 points", "Le premier à 7 points de partie gagne.", T(7)], ["Partie à 5 points", "Le premier à 5 points de partie gagne.", T(5)]],
    "terraforming-mars": [["Version courte (sans prix)", "On joue sans les prix pour raccourcir la partie."], ["Version solo", "Il faut terraformer avant la 14e génération."]],
    everdell: [["Avec les cartes de base seulement", "On retire les extensions pour une partie plus simple."], ["Partie rapide", "On commence en été au lieu du printemps."]],
    root: [["Partie à 30", "Le premier à 30 points gagne.", T(30)], ["Partie à 25", "Le premier à 25 points gagne (plus rapide).", T(25)]],
    "railroad-ink": [["7 manches", "On joue les 7 manches classiques."], ["Avec les dés lacs et volcans", "On utilise les dés des extensions."]],
    cartographers: [["Partie en 4 saisons", "On joue les 4 saisons complètes."], ["Mode solo", "Le score doit battre un total fixé à l'avance."]],
    "star-realms": [["Partie à 50", "Chaque joueur commence à 50 d'autorité.", T(50)], ["Partie à 30", "Chaque joueur commence à 30 d'autorité (plus courte).", T(30)]],
    hanamikoji: [["Partie à 11", "Le premier à 11 points de charme gagne.", T(11)], ["Partie à 4 geishas", "Le premier à avoir 4 geishas gagne."]],
    "splendor-duel": [["Partie à 20", "Le premier à 20 points de prestige gagne.", T(20)], ["Sans couronnes", "On ne tient pas compte de la victoire aux couronnes."]],
    agricola: [["Famille (sans cartes)", "On joue sans cartes mineures et métiers."], ["Avec cartes", "On joue avec cartes mineures et métiers distribués."]],
    "jeu-moulin": [["Partie à 3 victoires", "Le premier à 3 victoires gagne.", T(3)], ["Partie à 5 victoires", "Le premier à 5 victoires gagne.", T(5)]],
    mahjong: [["Règles chinoises", "Chaque main est comptée avec des points de combinaisons."], ["Règles japonaises (riichi)", "On annonce « riichi » quand on est à une tuile de la victoire."]],
    bomberman: [["Premier à 3", "Le premier à 3 manches gagne.", T(3)], ["Premier à 5", "Le premier à 5 manches gagne.", T(5)]],
    worms: [["Premier à 3", "Le premier à 3 manches gagne.", T(3)], ["Premier à 5", "Le premier à 5 manches gagne.", T(5)]],
    "forza-gt": [["3 courses", "On joue 3 courses.", T(3)], ["Championnat de 5 courses", "On joue 5 courses : le plus de points gagne."]],
    "counter-strike": [["Premier à 13", "Le premier à 13 manches gagne.", T(13)], ["Match rapide (7)", "Le premier à 7 manches gagne.", T(7)]],
    "mini-golf": [["9 trous", "On joue seulement 9 trous."], ["18 trous", "On joue le parcours complet de 18 trous."]],
    baseball: [["9 manches", "On joue 9 manches (innings)."], ["5 manches (rapide)", "On joue seulement 5 manches."]],
    "hockey-glace": [["3 périodes", "On joue 3 périodes de 20 minutes."], ["Premier à 5 buts", "Le premier à 5 buts gagne.", T(5)]],
    cricket: [["20 manches par équipe (T20)", "Chaque équipe a 20 « overs » (6 balles chacun)."], ["10 manches par équipe", "Chaque équipe a 10 « overs ».", {}]],
    "escalade-bloc": [["Avec essais illimités", "On compte 1 point par bloc réussi, sans bonus au premier essai."], ["Avec bonus de flash", "Un bloc réussi du premier coup vaut 3 points."]],
    "blind-test": [["Titre seulement", "Seul le titre compte (1 point)."], ["Titre + artiste + année", "On ajoute l'année de sortie (1 point de plus)."]],
    "pub-quiz": [["Une bonne réponse = 1 point", "Toutes les questions valent 1 point."], ["Questions à points croissants", "De 1 à 5 points selon la difficulté."]],
    "ni-oui-ni-non": [["Sans « noir » ni « blanc »", "On ajoute « noir » et « blanc » aux mots interdits."], ["Chrono de 1 minute", "Chacun répond 1 minute sans mot interdit."]]
  };
  [window.CAT_CARTES, window.CAT_AUTRES].forEach(l => (l || []).forEach(g => { if (V[g.id] && !g.variants) g.variants = V[g.id]; }));
})();
