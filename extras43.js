// ScoreMaster v2.80.0 : version ORDINATEUR. Bouton « Installer sur cet ordinateur » (Chrome / Edge), page #/pc avec le mode d'emploi,
// carte sur l'accueil (seulement sur grand écran, tant que l'appli n'est pas installée). La mise en page large est dans desktop.css.
(function () {
  "use strict";
  if (typeof PAGES === "undefined" || typeof ACTIONS === "undefined") return;
  const E = Core.esc;
  let evt = null, manifestOk = null;
  const standalone = () => { try { return matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: window-controls-overlay)").matches || navigator.standalone === true; } catch (e) { return false; } };
  const big = () => { try { return matchMedia("(min-width: 900px) and (hover: hover)").matches; } catch (e) { return false; } };
  const ua = navigator.userAgent, isMac = /Mac/.test(ua) && !/iPhone|iPad/.test(ua), isEdge = /Edg\//.test(ua), isFx = /Firefox\//.test(ua), isSafari = /Safari\//.test(ua) && !/Chrome\/|Chromium\/|Edg\//.test(ua);
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); evt = e; try { if (S.page === "pc" || S.page === "") draw(); } catch (x) {} });
  window.addEventListener("appinstalled", () => { evt = null; try { FX.toast("✅ ScoreMaster est installé sur ton ordinateur"); } catch (e) {} try { draw(); } catch (e) {} });
  fetch("manifest.json", { cache: "no-cache" }).then(r => { manifestOk = r.ok; }).catch(() => { manifestOk = false; });

  ACTIONS.pcinstall = async () => {
    if (!evt) return alert("Ton navigateur ne propose pas l'installation directe ici. Suis les étapes écrites sur cette page.");
    evt.prompt(); try { await evt.userChoice; } catch (e) {} evt = null; draw();
  };
  ACTIONS.pccopy = async () => { const u = location.origin + location.pathname; try { await navigator.clipboard.writeText(u); FX.toast("🔗 Adresse copiée"); } catch (e) { prompt("Adresse de l'appli :", u); } };

  PAGES.pc = function () {
    const steps = standalone() ? `<p>✅ Tu utilises déjà ScoreMaster comme application sur cet appareil.</p>` : evt
      ? `<p>Ton navigateur est prêt : un seul clic suffit.</p><button class="btn main" data-a="pcinstall">💻 Installer sur cet ordinateur</button>`
      : `<p><small>Le bouton d'installation apparaît ici dès que le navigateur l'autorise. Sinon, suis les étapes de ton navigateur :</small></p>`;
    const how = `<details ${evt || standalone() ? "" : "open"}><summary><b>Comment installer ?</b></summary>
      <h3 style="margin-top:10px">${isEdge ? "👉 " : ""}Microsoft Edge (Windows / Mac)</h3><ol><li>Ouvre l'adresse de l'appli.</li><li>Clique sur l'icône « Application disponible » ⊕ à droite de la barre d'adresse (ou menu ⋯ › Applications › Installer ce site en tant qu'application).</li><li>Clique sur « Installer ».</li></ol>
      <h3>${!isEdge && !isFx && !isSafari ? "👉 " : ""}Google Chrome / Brave (Windows, Mac, Linux, Chromebook)</h3><ol><li>Ouvre l'adresse de l'appli.</li><li>Clique sur l'icône d'installation 🖥️ à droite de la barre d'adresse (ou menu ⋮ › « Enregistrer et partager » › « Installer ScoreMaster »).</li><li>Clique sur « Installer » : une fenêtre dédiée s'ouvre et une icône apparaît dans le menu Démarrer / Launchpad / le Bureau.</li></ol>
      <h3>${isSafari && isMac ? "👉 " : ""}Safari (Mac, macOS Sonoma ou plus récent)</h3><ol><li>Menu Fichier › « Ajouter au Dock ».</li></ol>
      <h3>${isFx ? "👉 " : ""}Firefox</h3><p>Firefox ne sait pas installer les applis web sur ordinateur. Utilise-la simplement dans un onglet (mets la page en favori), ou installe-la avec Edge ou Chrome.</p></details>`;
    const warn = manifestOk === false ? `<p class="alert">⚠️ Le fichier manifest.json est introuvable sur ce site : sans lui, le navigateur n'affichera pas le bouton d'installation. Vérifie qu'il est bien sur GitHub à côté de index.html.</p>` : "";
    return `<a class="back" href="#/">← Accueil</a><section class="card"><h1>💻 ScoreMaster sur ordinateur</h1>
      <p>L'appli fonctionne dans n'importe quel navigateur, et peut s'installer comme un vrai programme (fenêtre à part, icône, fonctionne sans connexion). Tes parties restent sur cet ordinateur : pense à « Exporter mes parties » dans les paramètres, et utilise un compte pour les retrouver partout.</p>${warn}${steps}</section>
      <section class="card">${how}</section>
      <section class="card"><h2>🔗 Adresse de l'appli</h2><p><small>${E(location.origin + location.pathname)}</small></p><button class="btn" data-a="pccopy">Copier l'adresse</button>
      <p><small>Astuce : pour jouer à plusieurs, l'ordinateur peut être l'hôte du salon (page Partie) pendant que chacun joue sur son téléphone, ou l'inverse. Sur grand écran, « Mode TV » du menu Plus est idéal pour afficher le score.</small></p></section>`;
  };

  // accueil : carte uniquement sur grand écran et tant que l'appli n'est pas installée
  const h0 = PAGES[""];
  if (typeof h0 === "function") PAGES[""] = function () {
    const h = h0.apply(this, arguments);
    try { if (!big() || standalone()) return h;
      return h + `<section class="card nav"><a href="#/pc"><i>💻</i><span>Installer sur cet ordinateur<small>${evt ? "Un clic suffit" : "Mode d'emploi pour Chrome, Edge, Safari"}</small></span><u>›</u></a></section>`; } catch (e) { return h; }
  };
})();
