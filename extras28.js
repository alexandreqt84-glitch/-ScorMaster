// ScoreMaster v2.58.0 : page « Confidentialité et données » (#/confidentialite) + bouton « Supprimer mon compte » dans Mon compte.
// La suppression appelle la fonction SQL delete_my_account() (supabase.sql, LOT 8). Chargé après extras25.js.
(function () {
  "use strict";
  const K = s => (Core.norm ? Core.norm(s) : String(s).toLowerCase().trim());
  const backC = `<a class="back" href="#/compte">← Mon compte</a>`;

  PAGES.confidentialite = function () {
    return `${backC}<section class="card"><h1>🔒 Confidentialité et données</h1>
      <p><small>Information pratique, pas un avis juridique.</small></p>
      <h2>Sans compte</h2>
      <p>Tout reste sur ton téléphone : parties, joueurs, réglages. Rien n'est envoyé en ligne.</p>
      <h2>Avec un compte</h2>
      <p>Pour que ton compte fonctionne, ces données sont enregistrées en ligne :</p>
      <ul>
        <li>ton pseudo et, si tu l'as ajouté, ton e-mail de récupération ;</li>
        <li>tes parties et tes réglages ;</li>
        <li>ton profil public : statistiques, titre et petite photo (72 px) ;</li>
        <li>tes messages, défis, signalements et retours envoyés ;</li>
        <li>les parties en direct que tu partages (disponibles 12 heures).</li>
      </ul>
      <h2>Appareils visiteurs</h2>
      <p>Quand tu ouvres l'appli, l'appareil est noté une fois par session : type d'appareil, adresse IP, nombre de visites. Seul l'administrateur voit cette liste, pour la sécurité du site.</p>
      <h2>Supprimer tes données</h2>
      <p>Dans « Mon compte », le bouton « Supprimer mon compte » efface en ligne ton compte, tes parties, tes réglages, ton profil, tes messages, tes signalements, tes retours et les appareils visiteurs liés à ton compte. Un compte suspendu ne peut pas être supprimé.</p>
      <p><small>Les copies sur ton téléphone sont effacées à la déconnexion. Pense à faire une sauvegarde avant (Plus › Sauvegarde).</small></p>
    </section>`;
  };

  const card = () => `<section class="card" id="delacc"><h2>🗑️ Supprimer mon compte</h2>
      <p><small>Efface définitivement ton compte et tes données en ligne : parties, profil, messages, réglages. Impossible à annuler. Fais d'abord une sauvegarde (Plus › Sauvegarde).</small></p>
      <button class="btn" data-a="deleteaccount">🗑️ Supprimer mon compte</button></section>`;
  const link = () => `<section class="card"><h2>🔒 Confidentialité</h2>
      <p><small>Ce que l'appli garde sur ton téléphone et en ligne, et comment tout effacer.</small></p>
      <a class="btn" href="#/confidentialite">Lire</a></section>`;

  const compte0 = PAGES.compte;
  PAGES.compte = function () {
    const h = compte0.apply(this, arguments);
    let on = false; try { on = Cloud.enabled() && Cloud.active(); } catch (e) { }
    return h + (on ? card() : "") + link();
  };

  ACTIONS.deleteaccount = async () => {
    let on = false; try { on = Cloud.enabled() && Cloud.active(); } catch (e) { }
    if (!on) return FX.toast("Connecte-toi d'abord");
    const pseudo = (Cloud.pseudo() || "").trim();
    if (!confirm("Supprimer définitivement ton compte et tes données en ligne ? Tes données seront aussi effacées de ce téléphone. Impossible à annuler.")) return;
    const t = prompt("Pour confirmer, écris ton pseudo : " + pseudo);
    if (t == null) return;
    if (K(t) !== K(pseudo)) return FX.toast("Pseudo différent : suppression annulée");
    try { await Cloud.rest("POST", "rpc/delete_my_account", {}); }
    catch (e) {
      const m = String((e && e.message) || e);
      if (/delete_my_account|PGRST202|42883|does not exist|404/i.test(m)) FX.toast("Fonction absente : relance supabase.sql (lot 8)");
      else FX.toast("❌ " + m);
      return;
    }
    Cloud.logout(); try { FX.apply(); } catch (e) { }
    S.hist = []; S.force = true; location.hash = "#/compte"; draw(); FX.toast("✅ Compte supprimé");
  };
})();
