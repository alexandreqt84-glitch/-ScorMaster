// ScoreMaster v2.59.0 : anglais, messagerie (extras29.js : contacts, groupes, discussions).
// N'ecrase jamais une traduction existante. Cle = texte francais sans l'emoji ni les espaces du debut.
// Les textes construits par le code (apercus, « N membres », dates) sont traduits directement dans extras29.js (fonction L).
(function () {
  "use strict";
  const E = window.SM_EN || (window.SM_EN = {});
  const P = a => { for (let i = 0; i < a.length; i += 2) if (!Object.prototype.hasOwnProperty.call(E, a[i])) E[a[i]] = a[i + 1]; };
  P([
    "Les groupes ne sont pas encore activés : relance", "Groups are not enabled yet: run",
    "(lot 9) dans Supabase.", "(batch 9) in Supabase.",
    "Aucune conversation pour l'instant.", "No conversations yet.",
    "Touche « ✏️ Nouveau » pour écrire à un joueur, ou « 👥 Groupe » pour en créer un.", "Tap “✏️ New” to write to a player, or “👥 Group” to create one.",
    "Chercher une conversation…", "Search conversations…",
    "Chercher un joueur…", "Search for a player…",
    "Nouveau", "New",
    "Groupe", "Group",
    "Reçois une alerte quand on t'écrit (l'appli doit être ouverte).", "Get an alert when someone writes to you (the app must be open).",
    "Nouveau message", "New message",
    "Nouveau groupe", "New group",
    "Discuter à plusieurs", "Chat with several people",
    "Aucun autre joueur.", "No other players.",
    "Chargement des joueurs…", "Loading players…",
    "Nom du groupe (ex. Soirée tarot)", "Group name (e.g. Tarot night)",
    "Membres", "Members",
    "Créer le groupe", "Create the group",
    "Jusqu'à 30 membres. Tu seras administrateur du groupe.", "Up to 30 members. You will be the group administrator.",
    "Voir le profil", "View profile",
    "Écrire un message…", "Write a message…",
    "Envoyer", "Send",
    "options", "options",
    "Le texte écrit plus haut est joint au défi.", "The text written above is attached to the challenge.",
    "Aucun message. Écris le premier !", "No messages yet. Write the first one!",
    "Supprimer", "Delete",
    "Écrire au groupe…", "Write to the group…",
    "Infos du groupe", "Group info",
    "Ce groupe n'existe plus ou tu n'en fais plus partie.", "This group no longer exists or you are no longer a member.",
    "Les groupes ne sont pas encore activés (supabase.sql, lot 9).", "Groups are not enabled yet (supabase.sql, batch 9).",
    "Discussion", "Chat",
    "administrateur", "administrator",
    "Retirer", "Remove",
    "Renommer", "Rename",
    "Enregistrer", "Save",
    "Ajouter des membres", "Add members",
    "Ajouter", "Add",
    "Tous les joueurs sont déjà dans le groupe.", "All players are already in the group.",
    "Quitter le groupe", "Leave the group",
    "Supprimer le groupe pour tous", "Delete the group for everyone",
    "Donne un nom au groupe.", "Give the group a name.",
    "Choisis au moins un joueur.", "Choose at least one player.",
    "Coche au moins un joueur.", "Tick at least one player.",
    "Le nom ne peut pas être vide.", "The name can't be empty.",
    "Retirer ce membre du groupe ?", "Remove this member from the group?",
    "Quitter ce groupe ?", "Leave this group?",
    "Supprimer ce groupe et tous ses messages pour TOUS les membres ? Impossible à annuler.", "Delete this group and all its messages for ALL members? This cannot be undone.",
    "Supprimer ce message ? Il disparaît pour vous deux.", "Delete this message? It disappears for both of you.",
    "Supprimer ce message pour tout le groupe ?", "Delete this message for the whole group?",
    "Groupe créé", "Group created",
    "Membres ajoutés", "Members added",
    "Enregistré", "Saved",
    "Action refusée (trop de messages envoyés ou tu n'es plus membre).", "Action refused (too many messages sent, or you are no longer a member).",
        "Fonction pas encore activée : relance supabase.sql (lots 9 et 10).", "Feature not enabled yet: run supabase.sql again (batches 9 and 10).",
    "Répondre", "Reply",
    "Copier", "Copy",
    "Fermer", "Close",
    "Annuler", "Cancel",
    "Copié", "Copied",
    "Écris un message.", "Write a message.",
    "Trop de messages envoyés. Réessaie plus tard.", "Too many messages sent. Try again later.",
    "Envoi impossible.", "Could not send.",
    "Action impossible pour le moment.", "Action not possible right now.",
    "_", "_"
  ]);
  delete E["_"];
  (window.SM_EN_RE || (window.SM_EN_RE = [])).unshift(
    [/^Défier (.+)$/, (m, n) => "Challenge " + n]
  );
})();
