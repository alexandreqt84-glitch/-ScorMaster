// ScoreMaster v2.47.0 : anglais, phase 3d : corps de l'Aide (11 sujets, nouveautés) et page « Sauvegardes automatiques ». N'écrase jamais une traduction existante.
(function () {
  "use strict";
  const E = window.SM_EN || (window.SM_EN = {}), RE = window.SM_EN_RE || (window.SM_EN_RE = []);
  const P = a => { for (let i = 0; i < a.length; i += 2) if (!Object.prototype.hasOwnProperty.call(E, a[i])) E[a[i]] = a[i + 1]; };
  P([
  // Aide : gloire, grades, limites
  "+2 par partie jouée.","+2 per game played.",
  "Victoire : +8, plus +2 par adversaire (maximum 8).","Win: +8, plus +2 per opponent (maximum 8).",
  "Égalité en tête : la moitié d'une victoire. 2e place à 3 joueurs ou plus : +1 par joueur.","Tie for first: half a win. 2nd place with 3 or more players: +1 per player.",
  "Série de victoires : +2 de plus à chaque victoire d'affilée (maximum +10).","Win streak: +2 more for each win in a row (maximum +10).",
  "Chaque niveau d'Aventure demande plus d'XP que le précédent (jusqu'au niveau 150). Environ tous les 2 à 5 niveaux, tu gagnes un nouveau grade : ceintures, dan, métiers du jeu… puis, après le niveau 99, les Prestiges !","Each Adventure level needs more XP than the last (up to level 150). Roughly every 2 to 5 levels you earn a new rank: belts, dan, gaming jobs… then, after level 99, the Prestiges!",
  "Au début d'une partie, la limite se règle toute seule d'après les règles du jeu (ou à la main).","At the start of a game, the limit sets itself from the game's rules (or by hand).",
  "Au-dessus de la limite, la manche est refusée : c'est surtout une protection contre les fautes de frappe.","Above the limit, the round is rejected: it's mostly a safeguard against typos.",
  "Un « score inhabituel » demande seulement une confirmation.","An “unusual score” only asks for confirmation.",
  "Les jeux sans plafond dans leurs règles n'ont pas de limite automatique : tu peux en fixer une à la main.","Games with no cap in their rules have no automatic limit: you can set one by hand.",
  // Aide : succès, Aventure, joueurs, règles
  "À la fin d'une partie, les succès débloqués s'affichent sur l'écran de fin.","At the end of a game, unlocked achievements show on the end screen.",
  "Tu peux aussi voir les succès des autres joueurs sur leur profil.","You can also see other players' achievements on their profile.",
  "Chaque partie rapporte de l'XP : partie terminée +10, manche +3, victoire +25, podium +10, nouveau jeu +15, jour de jeu +10 (plus un bonus de série).","Every game earns XP: finished game +10, round +3, win +25, podium +10, new game +15, play day +10 (plus a streak bonus).",
  "3 quêtes par jour (+20 XP chacune, +30 si tu les fais toutes) et 1 quête de la semaine (+100 XP). Elles sont les mêmes sur tous les appareils.","3 quests a day (+20 XP each, +30 if you complete them all) and 1 weekly quest (+100 XP). They're the same on every device.",
  "Les succès ont une rareté : commun, rare, épique, légendaire. Plus ils sont rares, plus ils donnent d'XP.","Achievements have a rarity: common, rare, epic, legendary. The rarer they are, the more XP they give.",
  "Tout est recalculé depuis tes parties : si tu les réimportes, ton niveau revient.","Everything is recalculated from your games: if you re-import them, your level comes back.",
  "Retrouve-les sur l'accueil et dans Plus › L'Aventure.","Find them on the home page and in More › The Adventure.",
  "À la création d'une partie, écris le nom du joueur à la main, ou choisis-le dans la liste 👤 s'il est déjà enregistré (parties précédentes ou comptes).","When creating a game, type the player's name by hand, or pick it from the 👤 list if it's already saved (previous games or accounts).",
  "Si le nom écrit est le pseudo d'un joueur qui a un compte, la partie compte aussi pour lui : stats, classement et profil.","If the name you type is the username of a player with an account, the game counts for them too: stats, ranking and profile.",
  "Après avoir créé ton compte, Plus › Mon compte › « Retrouver mes parties » récupère les parties où ton nom apparaît.","After creating your account, More › My account › “Find my games” recovers the games where your name appears.",
  "Sur un jeu qui a des variantes, coche toutes celles que tu veux : elles se cumulent.","On a game that has variants, tick as many as you like: they stack.",
  "Le champ « Autre règle » ajoute une règle libre au nom de la partie.","The “Other rule” field adds a free-text rule to the game's name.",
  "L'objectif de points se règle tout seul selon les règles cochées. Tu peux le changer à la main.","The points target sets itself from the ticked rules. You can change it by hand.",
  // Aide : soirées, astuces
  "« Que jouer ce soir ? » propose des jeux selon le nombre de joueurs, l'ambiance, la durée et le type de jeu.","“What to play tonight?” suggests games by number of players, mood, duration and game type.",
  "Outils de soirée : équipes au hasard, tournoi à élimination directe (sauvegardé), gage au hasard.","Party tools: random teams, single-elimination tournament (saved), random dare.",
  "Jeux coopératifs : on te demande à la fin si l'équipe a gagné ou perdu.","Co-op games: at the end, you're asked whether the team won or lost.",
  "Mode TV, minuteur et donneur sont dans la page de la partie.","TV mode, timer and dealer are on the game page.",
  "⭐ sur un jeu = favori, il passe en tête de liste.","⭐ on a game = favorite, it moves to the top of the list.",
  "Les noms récents se remplissent d'un appui.","Recent names fill in with one tap.",
  "Dans le tableau, la colonne Σ manche donne le total de chaque manche.","In the table, the Σ round column gives each round's total.",
  "Les couleurs des courbes se changent en touchant la pastille du joueur.","Change the curve colors by tapping the player's dot.",
  "« Annuler la dernière manche » corrige une faute de saisie.","“Undo last round” fixes an entry mistake.",
  "Touche une manche du tableau pour la modifier.","Tap a round in the table to edit it.",
  "Les boutons − et + changent le score de 1.","The − and + buttons change the score by 1.",
  // Aide : nouveautés
  "66 cadres de profil équipables (formes, anneaux animés, effets), 10 ambiances animées, titres colorés selon leur rareté, rangs de Gloire en cartes colorées, bouton pour tout retirer, renommer un nom dans ses parties, classement commun à tous les comptes, mode fluide amélioré, alerte « Nouveau cadre débloqué ».","66 equippable profile frames (shapes, animated rings, effects), 10 animated moods, titles colored by rarity, Glory ranks as colored cards, a button to remove everything, renaming a name across your games, a ranking shared by all accounts, improved smooth mode, a “New frame unlocked” alert.",
  "Site réorganisé : Plus = 5 rubriques (Jouer, Jeux et parties, Mes résultats, Entre amis, Application), chacune avec sa page et des descriptions.","Reorganized site: More = 5 sections (Play, Games and rules, My results, With friends, App), each with its own page and descriptions.",
  "Recherche d'une page dans Plus, bouton retour vers la bonne rubrique, raccourcis sur l'accueil.","Page search in More, a back button to the right section, shortcuts on the home page.",
  "Noms des joueurs : écris-les à la main ou choisis un joueur déjà enregistré dans la liste 👤.","Player names: type them by hand or pick an already saved player from the 👤 list.",
  "Le champ « joueurs de chaque équipe » a été retiré de la création de partie.","The “players per team” field has been removed from game creation.",
  "Liaison automatique avec les comptes quand le nom écrit est un pseudo existant.","Automatic link to accounts when the name typed is an existing username.",
  "Divisions III, II, I dans les ligues, cadres d'avatar selon ta ligue, vitrine de profil, rivalités (Némésis, revanche), saisons mensuelles, alerte « Nouveau titre ! » en fin de partie.","Divisions III, II, I in the leagues, avatar frames by league, profile showcase, rivalries (Nemesis, rematch), monthly seasons, a “New title!” alert at the end of a game.",
  "Plus de rangs de Gloire (51, des ligues Bronze à Diamant aux titres de Grand Maître), plus de grades d'Aventure (ceintures et dan) et des Prestiges jusqu'au niveau 150.","More Glory ranks (51, from the Bronze to Diamond leagues up to Grandmaster titles), more Adventure ranks (belts and dan) and Prestiges up to level 150.",
  "Titres équipables : chaque rang, grade et succès donne un titre à porter à côté de ton nom (Plus › Mes résultats › Titres).","Equippable titles: every rank, grade and achievement gives a title to wear next to your name (More › My results › Titles).",
  "L'Aventure : niveaux, XP, quêtes et plus de 80 succès avec raretés.","The Adventure: levels, XP, quests and over 80 achievements with rarities.",
  "Règles supplémentaires cumulables et objectif de points automatique.","Stackable extra rules and an automatic points target.",
  "Plus de 330 jeux, outils de soirée, tournoi, mode TV, Elo par jeu.","Over 330 games, party tools, tournament, TV mode, Elo per game.",
  "Export de toutes les données et récupération de ses parties après création du compte.","Export of all your data and recovery of your games after creating an account.",
  // Sauvegardes automatiques (extras17.js)
  "Sauvegardes automatiques","Automatic backups",
  "Copie automatique chaque jour","Automatic daily copy",
  "Créer une copie maintenant","Create a copy now",
  "Les copies restent sur cet appareil : si tu effaces les données du navigateur, elles disparaissent aussi. Pour changer de téléphone, utilise la sauvegarde en fichier.","Copies stay on this device: if you clear your browser data, they disappear too. To switch phones, use the file backup.",
  "Les copies automatiques ne sont pas disponibles sur ce navigateur (mode privé ?). Utilise la sauvegarde en fichier.","Automatic copies aren't available in this browser (private mode?). Use the file backup.",
  "Aucune copie pour l'instant. La première est créée automatiquement après quelques secondes d'utilisation, ou touche « Créer une copie maintenant ».","No copies yet. The first one is created automatically after a few seconds of use, or tap “Create a copy now”.",
  "Automatique","Automatic","Manuelle","Manual","Avant restauration","Before restore",
  "Récupérer les parties manquantes","Recover missing games",
  "Tout remettre comme ce moment-là","Restore everything as of that moment",
  "Télécharger","Download",
  "Copies automatiques","Automatic copies","Retrouver une partie supprimée","Recover a deleted game",
  "Copies automatiques activées","Automatic copies enabled","Copies automatiques désactivées","Automatic copies disabled",
  "Copie créée","Copy created","Rien à copier pour l'instant","Nothing to copy yet","Copie impossible sur ce navigateur","Couldn't copy in this browser",
  "Aucune partie manquante","No missing games","Restauré","Restored"
  ]);
  P([
  // Aide : guide « Comment ça marche » (extras19.js)
  "Comment ça marche ?","How does it work?","Touche une rubrique pour l'ouvrir.","Tap a section to open it.",
  "Face à face","Head to head",
  "Dans ton profil et sur la fiche d'un joueur, la liste montre contre qui tu as joué.","On your profile and on a player's page, the list shows who you've played against.",
  "Pour chaque partie jouée à plusieurs, celui qui finit","In each multiplayer game, whoever finishes","mieux classé","ranked higher",
  "marque une victoire 🏆 contre l'autre ; l'autre compte une défaite 💔. Une égalité ne compte pas.","scores a win 🏆 against the other; the other gets a loss 💔. A tie doesn't count.",
  "La barre colorée est la part de victoires : pleine = tu gagnes toujours contre lui, rouge = tu perds toujours.","The colored bar is your share of wins: full = you always beat them, red = you always lose.",
  "Signaler un joueur","Report a player","Signaler","Report",
  "Classement général › touche un joueur › en bas de sa fiche :","Overall ranking › tap a player › at the bottom of their page:",
  "Choisis un motif, ajoute une précision si tu veux. Tu ne peux pas signaler le même joueur deux fois par jour.","Pick a reason, add details if you like. You can't report the same player twice a day.",
  "Suis la réponse dans","Follow the response in","Mes signalements et retours","My reports and feedback","en attente, pris en compte ou sans suite.","pending, acknowledged or dismissed.",
  "Écrire à l'administrateur","Message the administrator",
  "Un bug, une idée, une question :","A bug, an idea, a question:","La réponse de l'administrateur apparaît sur la même page.","The administrator's reply appears on the same page.",
  "E-mail de récupération","Recovery email","Plus › Mon compte ›","More › My account ›","Ajouter mon e-mail","Add my email",
  "Avec un e-mail, tu peux retrouver ton mot de passe si tu l'oublies.","With an email, you can recover your password if you forget it.",
  "Après l'ajout, tu te connectes avec cet e-mail ; ton pseudo reste ton nom dans l'appli.","After adding it, you sign in with this email; your username stays your name in the app.",
  "Si un message d'erreur parle d'adresse « invalid », demande à l'administrateur de relancer le SQL (lot 5) : l'ajout se fera alors sans confirmation.","If an error message mentions an “invalid” address, ask the administrator to re-run the SQL (batch 5): the email will then be added without confirmation.",
  "Assistants de manche et 📷 photo","Round assistants and 📷 photo",
  "Plus › Paramètres › Préférences : active","More › Settings › Preferences: turn on","Assistants de manche","Round assistants",
  "Tarot, Cribbage, Skyjo) et/ou","Tarot, Cribbage, Skyjo) and/or","Photo de la feuille","Score sheet photo",
  "Les assistants calculent et remplissent les cases ; tu valides toujours toi-même.","The assistants calculate and fill in the boxes; you always confirm yourself.",
  "Jeux dans l'appli","Games in the app",
  "Échecs, Dames, Bataille navale, Blackjack, Défi du jour : cherche le jeu, touche","Chess, Checkers, Battleship, Blackjack, Daily Challenge: find the game, tap",
  "Jouer dans l'appli","Play in the app",
  "Contre l'IA ou à plusieurs sur le même téléphone selon le jeu.","Against the AI or with several people on the same phone, depending on the game.",
  // Mon compte : e-mail de récupération + signalements
  "Comment marche l'e-mail de récupération ?","How does the recovery email work?",
  "Tu peux ajouter un e-mail","You can add an email","quand tu veux","whenever you like","c'est facultatif.","it's optional.",
  "Une fois ajouté, tu te connectes avec","Once added, you sign in with","cet e-mail","this email","et ton mot de passe. Ton pseudo reste ton nom dans l'appli.","and your password. Your username stays your name in the app.",
  "Mot de passe oublié ? Sur l'écran de connexion, « Mot de passe oublié » envoie un lien à cet e-mail.","Forgot your password? On the sign-in screen, “Forgot password” sends a link to this email.",
  "Message « Email address … is invalid » : l'administrateur doit relancer le SQL (lot 5) dans Supabase ; l'e-mail s'enregistre alors sans confirmation.","“Email address … is invalid” message: the administrator must re-run the SQL (batch 5) in Supabase; the email is then saved without confirmation.",
  "Signalements et messages","Reports and messages","Suivre ce que tu as signalé ou écrire à l'administrateur.","Follow what you've reported or write to the administrator.",
  "Ouvrir « Mes signalements et retours »","Open “My reports and feedback”",
  // page « Mes signalements et retours » (extras19.js)
  "Connecte-toi à ton compte (Plus › Mon compte) pour signaler un joueur ou écrire à l'administrateur.","Sign in to your account (More › My account) to report a player or write to the administrator.",
  "ouvre sa fiche (Classement général › touche son nom), tout en bas : choisis un motif, précise si tu veux, envoie.","open their page (Overall ranking › tap their name), at the very bottom: pick a reason, add details if you like, send.",
  "un bug, une idée, une question ? Remplis le formulaire ci-dessous.","a bug, an idea, a question? Fill in the form below.",
  "Ici tu vois si ton message est","Here you can see whether your message is","pris en compte","acknowledged","sans suite","dismissed","ou","or",
  "avec la réponse de l'administrateur quand il en a écrit une.","with the administrator's reply when they've written one.",
  "Limites : 5 envois par heure, et un seul signalement par joueur et par jour. Les messages sont lus par l'administrateur uniquement.","Limits: 5 submissions per hour, and only one report per player per day. Messages are read by the administrator only.",
  "Cette fonction n'est pas encore activée : l'administrateur doit relancer le SQL (lot 5).","This feature isn't enabled yet: the administrator must re-run the SQL (batch 5).",
  "Sujet","Subject","Ton message","Your message","Idée","Idea","Autre","Other",
  "Explique en quelques mots (que s'est-il passé, sur quel écran ?)","Explain in a few words (what happened, on which screen?)",
  "Mes messages","My messages","Réponse reçue","Reply received","Vu","Seen","En attente","Pending",
  "Réponse de l'administrateur","Administrator's reply","Note de l'administrateur","Administrator's note",
  "Aucun message envoyé.","No messages sent.","Mes signalements","My reports","Joueur","Player",
  "Tu n'as signalé personne.","You haven't reported anyone.","Actualiser","Refresh","Pris en compte","Acknowledged","Sans suite","Dismissed",
  "Écris au moins quelques mots.","Write at least a few words.","Message envoyé, merci !","Message sent, thank you!","Message envoyé","Message sent",
  "Pas encore activé : l'administrateur doit relancer le SQL (lot 5).","Not enabled yet: the administrator must re-run the SQL (batch 5).",
  "Trop de messages récents (5 par heure). Réessaie plus tard.","Too many recent messages (5 per hour). Try again later."
  ]);
  const add = (re, fn) => RE.push([re, fn]);
  add(/^Tes points de gloire ⭐ font monter ton rang\. (\d+) rangs à conquérir ! Les ligues \(Bronze à Diamant\) se jouent en 3 divisions : III, puis II, puis I\.$/, (m, n) => "Your Glory points ⭐ raise your rank. " + n + " ranks to conquer! The leagues (Bronze to Diamond) are played in 3 divisions: III, then II, then I.");
  add(/^(\d+) succès à débloquer, rangés par catégorie \(menu Plus › Succès\)\.$/, (m, n) => n + " achievements to unlock, sorted by category (More › Achievements menu).");
  add(/^Nouveautés de la v(\S+)$/, (m, v) => "What's new in v" + v);
  add(/^Chaque jour, l'appli garde une copie datée de tes parties et réglages sur ce téléphone \(les (\d+) dernières\)\. Si tu supprimes une partie par erreur, tu peux la récupérer ici\.$/, (m, n) => "Every day, the app keeps a dated copy of your games and settings on this phone (the last " + n + "). If you delete a game by mistake, you can recover it here.");
  add(/^(\d+) parties? récupérées?$/, (m, n) => n + (n === "1" ? " game recovered" : " games recovered"));
  add(/^Remettre tes parties et réglages comme le (.+) \? Une copie de l'état actuel est gardée avant\.$/, (m, d) => "Restore your games and settings as of " + d + "? A copy of the current state is kept first.");
  add(/^Échec de l'envoi : (.+)$/, (m, a) => "Send failed: " + a);
  add(/^niv\. (\d+)$/, (m, n) => "lvl " + n);

  // dates : « fr-FR » devient « en-GB » quand la langue est « EN » (un seul endroit au lieu de ~20 fichiers)
  ["toLocaleString", "toLocaleDateString", "toLocaleTimeString"].forEach(n => {
    const o = Date.prototype[n]; if (typeof o !== "function" || o.__sm) return;
    const f = function (loc, ...r) {
      try { if ((loc === "fr-FR" || loc === "fr") && window.SMLang && window.SMLang.get() === "en") loc = "en-GB"; } catch (e) {}
      return o.call(this, loc, ...r);
    };
    f.__sm = true; Date.prototype[n] = f;
  });
})();
