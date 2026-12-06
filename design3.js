/* ScoreMaster v2.71.0 — DESIGN 3 (confort visuel). Aucune dépendance, aucune action sur les données.
   Aligne la couleur de la barre du navigateur (theme-color) sur le thème clair / sombre. */
(function () {
  try {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (!meta || !document.body) return;
    var sync = function () {
      try { meta.setAttribute("content", document.body.dataset.look === "clair" ? "#f4f1ec" : "#06060d"); } catch (e) {}
    };
    new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ["data-look"] });
    sync();
  } catch (e) { /* le design ne doit jamais empêcher l'appli de démarrer */ }
})();
