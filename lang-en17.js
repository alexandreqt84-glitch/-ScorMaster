// ScoreMaster v2.58.0 : anglais, page Confidentialité et suppression du compte (extras28.js).
// N'ecrase jamais une traduction existante. Cle = texte francais sans l'emoji ni les espaces du debut.
(function () {
  "use strict";
  const E = window.SM_EN || (window.SM_EN = {});
  const P = a => { for (let i = 0; i < a.length; i += 2) if (!Object.prototype.hasOwnProperty.call(E, a[i])) E[a[i]] = a[i + 1]; };
  P([
    "Confidentialité et données", "Privacy and data",
    "Information pratique, pas un avis juridique.", "Practical information, not legal advice.",
    "Sans compte", "Without an account",
    "Tout reste sur ton téléphone : parties, joueurs, réglages. Rien n'est envoyé en ligne.", "Everything stays on your phone: games, players, settings. Nothing is sent online.",
    "Avec un compte", "With an account",
    "Pour que ton compte fonctionne, ces données sont enregistrées en ligne :", "For your account to work, this data is stored online:",
    "ton pseudo et, si tu l'as ajouté, ton e-mail de récupération ;", "your username and, if you added it, your recovery e-mail;",
    "tes parties et tes réglages ;", "your games and settings;",
    "ton profil public : statistiques, titre et petite photo (72 px) ;", "your public profile: stats, title and a small photo (72 px);",
    "tes messages, défis, signalements et retours envoyés ;", "the messages, challenges, reports and feedback you sent;",
    "les parties en direct que tu partages (disponibles 12 heures).", "the live games you share (available for 12 hours).",
    "Appareils visiteurs", "Visitor devices",
    "Quand tu ouvres l'appli, l'appareil est noté une fois par session : type d'appareil, adresse IP, nombre de visites. Seul l'administrateur voit cette liste, pour la sécurité du site.", "When you open the app, the device is logged once per session: device type, IP address, number of visits. Only the administrator sees this list, for the site's security.",
    "Supprimer tes données", "Delete your data",
    "Dans « Mon compte », le bouton « Supprimer mon compte » efface en ligne ton compte, tes parties, tes réglages, ton profil, tes messages, tes signalements, tes retours et les appareils visiteurs liés à ton compte. Un compte suspendu ne peut pas être supprimé.", "In “My account”, the “Delete my account” button erases your account, games, settings, profile, messages, reports, feedback and the visitor devices linked to your account from the server. A suspended account cannot be deleted.",
    "Les copies sur ton téléphone sont effacées à la déconnexion. Pense à faire une sauvegarde avant (Plus › Sauvegarde).", "Copies on your phone are erased when you sign out. Remember to make a backup first (More › Backup).",
    "Supprimer mon compte", "Delete my account",
    "Efface définitivement ton compte et tes données en ligne : parties, profil, messages, réglages. Impossible à annuler. Fais d'abord une sauvegarde (Plus › Sauvegarde).", "Permanently erases your account and online data: games, profile, messages, settings. This cannot be undone. Make a backup first (More › Backup).",
    "Confidentialité", "Privacy",
    "Ce que l'appli garde sur ton téléphone et en ligne, et comment tout effacer.", "What the app keeps on your phone and online, and how to erase it all.",
    "Lire", "Read",
    "Connecte-toi d'abord", "Sign in first",
    "Pseudo différent : suppression annulée", "Username doesn't match: deletion cancelled",
    "Fonction absente : relance supabase.sql (lot 8)", "Function missing: run supabase.sql again (batch 8)",
    "Compte supprimé", "Account deleted",
    "Supprimer définitivement ton compte et tes données en ligne ? Tes données seront aussi effacées de ce téléphone. Impossible à annuler.", "Permanently delete your account and online data? Your data will also be erased from this phone. This cannot be undone.",
    "← Mon compte", "← My account",
    "_", "_"
  ]);
  delete E["_"];
  (window.SM_EN_RE || (window.SM_EN_RE = [])).unshift(
    [/^Pour confirmer, écris ton pseudo : (.*)$/, (m, n) => "To confirm, type your username: " + n]
  );
})();
