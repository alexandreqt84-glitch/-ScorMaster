// ScoreMaster v2.41.0 : accueil épuré (pas de réglage : c'est la version unique). Chargé en dernier, il range les cartes déjà produites par les autres fichiers :
// Nouvelle partie d'abord ; « L'Aventure » en version courte (les quêtes restent dans #/aventure) ; « Jeu du jour » sur une seule ligne ; pas de carte vide ; 4 raccourcis.
(function () {
  "use strict";
  if (typeof PAGES === "undefined" || typeof PAGES[""] !== "function") return;
  const home0 = PAGES[""];
  const SEC = /<section class="card[^"]*"[^>]*>[^]*?<\/section>/g;
  function simplify(h) {
    const parts = h.match(SEC);
    if (!parts || parts.join("").length < h.replace(/\s/g, "").length * 0.5) return h;      // structure inattendue : on ne touche à rien
    const out = parts.map(s => {
      if (/^<section class="card hero/.test(s)) return s;
      if (/^<section class="card adv/.test(s)) {
        if (/Créer mon profil/.test(s)) return `<section class="card adv slim"><h2>🎮 L'Aventure</h2><p>Crée ton profil : XP, niveaux, quêtes et succès.</p><a class="btn" href="#/profil/modifier">👤 Créer mon profil</a></section>`;
        return s.replace(/<h3>📜 Quêtes du jour[^]*?(?=<a class="btn main" href="#\/aventure">)/, "").replace(/(<a class="btn main" href="#\/aventure">)🎮 Voir toute mon aventure/, "$1🎮 Quêtes et aventure");
      }
      if (/^<section class="card daily/.test(s)) {
        const id = (s.match(/data-v="([^"]+)"/) || [])[1], ic = (s.match(/class="djicon">([^<]*)</) || [])[1], nm = (s.match(/<b>([^<]*)<\/b>/) || [])[1], sub = (s.match(/<small>([^<]*)<\/small>/) || [])[1] || "";
        if (!id || !nm) return s;
        return `<section class="card daily slim"><div class="dj"><span class="djicon sm">${ic || "🎲"}</span><div><small>🌟 Jeu du jour</small><b>${nm}</b><small>${sub}</small></div><button class="btn" data-a="play" data-v="${id}" aria-label="Lancer ${nm}">▶️</button></div></section>`;
      }
      if (/Aucune partie enregistrée/.test(s) && /Dernières parties/.test(s)) return "";   // rien à montrer pour un nouveau joueur
      if (/class="shortg"/.test(s)) {
        let n = 0;
        return s.replace(/<a href="#\/(cesoir|historique|succes|soirees|outils)"><i>[^]*?<\/a>/g, (m, k) => (k === "cesoir" || k === "historique" || k === "succes") && ++n ? m : "")
                .replace('<div class="shortg">', '<div class="shortg s4">');
      }
      return s;
    });
    // ordre : hero, partie en cours, Aventure, Dernières parties, Jeu du jour, Raccourcis
    const w = s => /card hero/.test(s) ? 0 : /<h2>Partie en cours/.test(s) ? 1 : /card adv/.test(s) ? 2 : /Dernières parties/.test(s) ? 3 : /card daily/.test(s) ? 4 : 5;
    return out.filter(Boolean).map((s, i) => [w(s), i, s]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]).join("");
  }
  PAGES[""] = function () { const h = home0.apply(this, arguments); try { return simplify(h); } catch (e) { console.error(e); return h; } };

  // mots à trait d'union (« Surprends-moi », « Dis-moi », « celui-ci »…) : plus jamais coupés en fin de ligne (trait d'union insécable U+2011) ; boutons sur une seule ligne
  const HY = /([A-Za-zÀ-ÿ])-(moi|toi|lui|nous|vous|leur|le|la|les|y|en|ci|là|même|mêmes)(?![A-Za-zÀ-ÿ-])/g;
  function nbhy(root) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), L = [];
    for (let n = w.nextNode(); n; n = w.nextNode()) if (n.nodeValue.indexOf("-") >= 0 && !/^(SCRIPT|STYLE|TEXTAREA)$/.test(n.parentNode.nodeName)) L.push(n);
    L.forEach(n => { const v = n.nodeValue.replace(HY, "$1\u2011$2"); if (v !== n.nodeValue) n.nodeValue = v; });
  }
  const rt = document.getElementById("root");
  if (rt) { let busy = false; new MutationObserver(() => { if (busy) return; busy = true; try { nbhy(rt); } finally { setTimeout(() => { busy = false; }, 0); } }).observe(rt, { childList: true, subtree: true }); nbhy(rt); }
  if (!document.getElementById("sm26css")) { const st = document.createElement("style"); st.id = "sm26css";
    st.textContent = ".slim{padding-top:12px;padding-bottom:12px}.slim p{margin:4px 0 10px}.daily.slim .dj{margin:0;gap:12px}.daily.slim .dj>div{flex:1;min-width:0}.daily.slim .dj b{font-size:17px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.djicon.sm{width:44px;height:44px;font-size:24px;border-radius:14px}.daily.slim .dj .btn{width:auto;min-width:52px;margin:0}.row2 .btn{white-space:nowrap;padding-left:8px;padding-right:8px}.shortg.s4{grid-template-columns:repeat(4,1fr)}.shortg.s4 a{padding:12px 2px}.shortg.s4 a span{font-size:12px}";
    document.head.appendChild(st); }
  if (typeof S !== "undefined") { S.force = true; try { draw(); } catch (e) { console.error(e); } }
})();
