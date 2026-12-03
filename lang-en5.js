// ScoreMaster v2.46.0 : anglais, phase 3c : messages et défis, Direct, assistants de manche (tarot, crib), soirées, tournoi, gages, réglages du compte.
// + alert() / confirm() / prompt() natifs traduits quand la langue est « EN ». N'écrase jamais une traduction existante.
(function () {
  "use strict";
  const E = window.SM_EN || (window.SM_EN = {}), RE = window.SM_EN_RE || (window.SM_EN_RE = []);
  const P = a => { for (let i = 0; i < a.length; i += 2) if (!Object.prototype.hasOwnProperty.call(E, a[i])) E[a[i]] = a[i + 1]; };
  P([
  // messages et défis (extras21.js)
  "Activer","Enable",
  "Chargement impossible pour le moment.","Can't load right now.",
  "Choisis un jeu","Pick a game",
  "Choisis un jeu pour le défi.","Pick a game for the challenge.",
  "Connecte-toi à un compte pour échanger avec les autres joueurs.","Sign in to an account to chat with other players.",
  "Envoi impossible.","Couldn't send.",
  "Masquer ce joueur ? Tu ne verras plus ses messages ni ses défis.","Hide this player? You won't see their messages or challenges anymore.",
  "Reçois une alerte quand un joueur t'écrit ou te défie (l'appli doit être ouverte).","Get an alert when a player writes to you or challenges you (the app must be open).",
  "Trop de messages envoyés. Réessaie plus tard.","Too many messages sent. Try again later.",
  "Écris un message.","Write a message.",
  "Messages","Messages","Notifications","Notifications",
  // Direct (extras20.js)
  "Connecte-toi à un compte pour partager la partie en direct.","Sign in to an account to share the game live.",
  "Envoi impossible pour le moment.","Can't send right now.",
  "Lien copié.","Link copied.",
  "Scores en direct","Live scores",
  "Partager en direct","Share live",
  // Que jouer / soirées (extras13.js)
  "Aucun jeu ne correspond : essaie « Tous », « Toutes » ou un autre nombre de joueurs.","No game matches: try “All” or a different number of players.",
  "Aucun jeu ne correspond à ce thème pour ce nombre de joueurs : change le thème ou le nombre de joueurs.","No game matches this theme for this number of players: change the theme or the player count.",
  "Aussi possible ·","Also possible ·",
  "Jeu de la soirée","Game of the night","Jeu des soirées","Game of the nights",
  "Le plus de victoires","Most wins","Roi de la soirée","King of the night","Soirée record","Record night",
  // outils, tournoi, gages, réglages (extras14.js)
  "Cette clé est secrète : utilise la clé anon / publishable","This key is secret: use the anon / publishable key",
  "Clé trop courte : copie la clé anon / publishable en entier","Key too short: copy the whole anon / publishable key",
  "Impossible d'enregistrer sur ce téléphone","Couldn't save on this phone",
  "Joueurs séparés par des virgules","Players separated by commas",
  "L'adresse doit ressembler à https://xxxx.supabase.co","The address should look like https://xxxx.supabase.co",
  "Marc, Léa, Sam, Inès…","Mark, Lea, Sam, Ines…",
  "Match","Match","Équipe","Team","Gage au hasard","Random dare","Tournoi","Tournament",
  "Élimination directe : touche le vainqueur de chaque match. Si le nombre de joueurs n'est pas une puissance de 2, certains sont qualifiés d'office au premier tour.","Single elimination: tap the winner of each match. If the number of players isn't a power of 2, some get a first-round bye.",
  "Appelle quelqu'un et dis-lui « je t'aime bien » sans rien ajouter.","Call someone and tell them “I really like you” without adding anything.",
  "Chante le refrain de la chanson de ton choix.","Sing the chorus of a song of your choice.",
  "Chuchote tout ce que tu dis pendant 3 tours.","Whisper everything you say for 3 turns.",
  "Cite 5 films avec un même acteur en 15 secondes.","Name 5 movies with the same actor in 15 seconds.",
  "Danse 20 secondes sans musique.","Dance for 20 seconds without music.",
  "Dis l'alphabet à l'envers (au moins jusqu'à M).","Say the alphabet backwards (at least down to M).",
  "Fais le tour de la table en marchant comme un canard.","Walk around the table like a duck.",
  "Fais ta meilleure imitation d'un animal choisi par les autres.","Do your best impression of an animal chosen by the others.",
  "Fais ton meilleur cri de poule.","Do your best chicken cluck.",
  "Fais un discours de victoire de 20 secondes… même si tu as perdu.","Give a 20-second victory speech… even if you lost.",
  "Fais un selfie avec la grimace choisie par le groupe.","Take a selfie with the face chosen by the group.",
  "Ferme les yeux et dessine un portrait d'un autre joueur.","Close your eyes and draw a portrait of another player.",
  "Garde un petit objet sur la tête jusqu'à ton prochain tour.","Keep a small object on your head until your next turn.",
  "Imite un autre joueur : les autres doivent deviner qui.","Imitate another player: the others must guess who.",
  "Laisse le joueur à ta droite choisir ton prochain coup de pioche ou de lancer.","Let the player on your right choose your next draw or throw.",
  "Offre un compliment sincère à chaque joueur.","Give each player a sincere compliment.",
  "Parle avec l'accent du Sud jusqu'à la fin du tour.","Speak with a Southern accent until the end of the round.",
  "Parle en rimes jusqu'à ton prochain tour.","Speak in rhymes until your next turn.",
  "Prépare une boisson (ou un snack) pour le joueur de ton choix.","Make a drink (or a snack) for the player of your choice.",
  "Raconte ta pire honte en 30 secondes.","Tell your most embarrassing moment in 30 seconds.",
  "Tu ne peux plus dire « oui » ni « non » pendant 3 tours.","You can't say “yes” or “no” for 3 turns.",
  "Échange ta place avec le joueur de ton choix pour le reste de la partie.","Swap seats with the player of your choice for the rest of the game.",
  // assistants de manche : tarot et crib (extras18.js)
  "4 cartes","4 cards","A fini la manche","Went out",
  "Annoncé et réussi (+400)","Announced and made (+400)","Annoncé, raté (−200)","Announced, failed (−200)",
  "Non annoncé, réussi (+200)","Not announced, made (+200)",
  "Aucun","None","Aucune","None","Personne","Nobody",
  "Bouts du preneur","Taker's oudlers","Carte retournée","Starter card","Chelem","Slam","Contrat","Contract",
  "Garde (×2)","Guard (×2)","Garde contre (×6)","Guard against (×6)","Garde sans (×4)","Guard without (×4)","Petite (×1)","Small (×1)",
  "La défense","The defense","Le preneur","The taker","Preneur","Taker","Partenaire","Partner",
  "Petit au bout","Petit au bout","Poignée","Handful","Points du preneur","Taker's points",
  "Contrat réussi","Contract made","Contrat chuté","Contract failed","Retirer la photo","Remove photo",
  "Écris 4 cartes puis la carte retournée (ex : 5H 5D 5S JC et 5C).","Write 4 cards then the starter card (e.g. 5H 5D 5S JC and 5C).",
  "Entre les points du preneur (0 à 91).","Enter the taker's points (0 to 91).",
  // branchement des comptes (extras14.js)
  "Les comptes ne sont pas encore branchés. Colle ici l'adresse du projet et la clé « anon / publishable » de ton projet Supabase (voir LISEZ-MOI-COMPTES.txt). Elles restent sur ce téléphone.","Accounts aren't connected yet. Paste your project's address and the “anon / publishable” key from your Supabase project here (see LISEZ-MOI-COMPTES.txt). They stay on this phone.",
  "Adresse du projet (Project URL)","Project address (Project URL)",
  "Clé anon / publishable","Anon / publishable key",
  "Brancher les comptes","Connect accounts","Débrancher","Disconnect",
  "Ne colle jamais la clé « service_role » ou « secret ».","Never paste the “service_role” or “secret” key."
  ]);
  const add = (re, fn) => { RE.push([re, fn]); };
  add(/^Comptes branchés depuis cette appli \((.+)\)\.$/, (m, a) => "Accounts connected from this app (" + a + ").");
  add(/^Défi : (.+)$/, (m, a) => "Challenge: " + a);
  add(/^Défier (.+)$/, (m, a) => "Challenge " + a);
  add(/^En direct · (.+)$/, (m, a) => "Live · " + a);

  // alert / confirm / prompt natifs : traduits à l'affichage quand la langue est « EN » (le texte FR reste tel quel sinon)
  const wrap = name => {
    const o = window[name]; if (typeof o !== "function" || o.__sm) return;
    const f = function (msg, ...rest) {
      try {
        if (window.SMLang && window.SMLang.get() === "en" && typeof msg === "string") {
          const t = window.SMLang.tr(msg.trim()); if (t != null) msg = t;
        }
      } catch (e) {}
      return o.call(window, msg, ...rest);
    };
    f.__sm = true; window[name] = f;
  };
  ["alert", "confirm", "prompt"].forEach(wrap);
})();
