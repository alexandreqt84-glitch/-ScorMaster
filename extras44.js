// ScoreMaster v2.82.0 : ÉCRAN PARTAGÉ (TV / PC) + bandeau hors-ligne.
//  - #/tv/<code> : n'importe quel écran affiche EN DIRECT le classement du salon, avec un grand QR + code pour rejoindre (lecture seule, sans compte).
//  - #/tv (Mode TV existant) : si tu es l'hôte d'un salon, le QR et le code s'affichent aussi.
//  - bandeau « Hors-ligne » (les parties restent enregistrées ; le salon a besoin du réseau).
(function () {
  "use strict";
  if (typeof PAGES === "undefined" || typeof ACTIONS === "undefined" || !window.SMSalon) return;
  const E = Core.esc, { rpc, link, errText, keepAwake, freeAwake } = window.SMSalon;
  const T = { code: "", d: null, pend: {}, state: "load", sig: "", timer: 0, busy: false, last: 0 };
  const medal = k => ["🥇", "🥈", "🥉"][k] || String(k + 1);
  const qr = u => { try { return window.SMQR ? window.SMQR.svg(u) : ""; } catch (e) { return ""; } };
  const hostCode = () => { try { const h = JSON.parse(localStorage.getItem("sm_salon_h") || "null"); return h && h.code; } catch (e) { return null; } };

  const st = document.createElement("style");
  st.textContent = `.tvr h1{font-size:clamp(28px,5vw,56px)}.tvr .tvrow{font-size:clamp(22px,4.2vw,48px);padding:.35em .5em}
  .tvr .tvrow small{font-size:.55em;opacity:.8}.tvgrid{display:grid;gap:18px}@media(min-width:1000px){.tvgrid{grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);align-items:center}.tvr .tvrow{font-size:clamp(22px,3.2vw,44px)}}
  .tvj{text-align:center;margin:14px 0}.tvj svg{width:min(260px,60vw);height:auto}
  .tvcode{font-size:clamp(34px,7vw,72px);font-weight:900;letter-spacing:.22em;padding-left:.22em}
  #offB{position:fixed;top:max(8px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:99998;background:#444;color:#fff;border-radius:99px;padding:6px 14px;font-size:13px;font-weight:700;box-shadow:0 2px 10px rgba(0,0,0,.3);display:none}`;
  document.head.appendChild(st);

  // ---------- Mode TV existant : ajoute QR + code si on est hôte
  const tv0 = PAGES.tv;
  PAGES.tv = function () {
    const code = (location.hash.split("/")[2] || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    if (code.length === 6) return remote(code);
    const h = typeof tv0 === "function" ? tv0.apply(this, arguments) : "";
    const hc = hostCode();
    return hc && typeof h === "string" ? h + `<section class="card tv tvr"><div class="tvj"><p>Rejoins la partie avec ton téléphone</p>${qr(link(hc))}<div class="tvcode">${E(hc)}</div></div></section>` : h;
  };

  // ---------- écran partagé distant
  function remote(code) {
    if (code !== T.code) { T.code = code; T.d = null; T.sig = ""; T.state = "load"; T.pend = {}; }
    keepAwake();
    if (!T.timer) { T.timer = setInterval(poll, 600); poll(true); }
    const d = T.d, top = `<a class="back" href="#/">← Quitter</a>`;
    if (!d) return `${top}<section class="card empty"><p>${T.state === "none" ? "Ce salon est fermé ou n'existe pas." : T.state === "err" ? "Connexion impossible…" : "Connexion au salon…"}</p></section>`;
    const t = d.joueurs.map((_, i) => d.manches.reduce((s, m) => s + (Number(m[i]) || 0), 0));
    const o = t.map((_, i) => i).sort((a, b) => d.low ? t[a] - t[b] : t[b] - t[a]);
    const last = d.manches.length ? d.manches[d.manches.length - 1] : null;
    const qz = d.quiz && !d.fini ? d.quiz : null, qi = qz ? d.manches.length - qz.start : -1;
    const quizHtml = !qz ? "" : qi >= qz.list.length ? `<h2>🏁 Quiz terminé !</h2>` : (() => { const Q = qz.list[qi], got = Object.keys(T.pend).length, prev = qi > 0 ? qz.list[qi - 1] : null;
      return `${prev ? `<p><small>Question précédente : <b>${E(prev.a[prev.ok])}</b></small></p>` : ""}<h2>🎓 Question ${qi + 1}/${qz.list.length} · ${E(Q.t)}</h2><p class="big" style="font-size:clamp(22px,3.4vw,40px)">${E(Q.q)}</p>${Q.a.map((a, i) => `<div class="tvrow"><span>${"ABCD"[i]}</span><b>${E(a)}</b></div>`).join("")}<p><small>✅ ${got}/${d.joueurs.length} ont répondu</small></p>`; })();
    const best = o.filter(i => t[i] === t[o[0]]);
    return `${top}<section class="card tv tvr"><h1>${E(d.emoji || "🎲")} ${E(d.jeu)}</h1>
      <p>${d.fini ? "🏁 Partie terminée" : d.quiz ? "🎓 Quiz en direct" : "Manche " + (d.manches.length + 1)}${d.target ? " · objectif " + d.target + " pts" : ""}${d.low ? " · le plus petit gagne" : ""}</p>
      ${d.fini ? `<h2>🏆 ${best.map(i => E(d.joueurs[i])).join(" et ")} ${best.length > 1 ? "gagnent" : "gagne"} avec ${t[o[0]]} points</h2>` : ""}${quizHtml}
      <div class="tvgrid"><div>${o.map((i, k) => `<div class="tvrow ${k === 0 && d.manches.length ? "first" : ""}"><span>${medal(k)}</span><b>${E(d.joueurs[i])}${!d.fini ? ` <small>${T.pend[i] !== undefined ? "✅" : "⏳"}</small>` : ""}</b><em>${t[i]}</em></div>`).join("")}</div>
      ${d.fini ? "" : `<div class="tvj"><p>Rejoins la partie avec ton téléphone</p>${qr(link(code))}<div class="tvcode">${E(code)}</div></div>`}</div>
      ${last ? `<p><small>Dernière manche : ${d.joueurs.map((n, i) => E(n) + " " + E(String(last[i]))).join(" · ")}</small></p>` : ""}</section>
      <section class="card"><button class="btn" data-a="tvfull">⛶ Plein écran</button></section>`;
  }
  async function poll(force) {
    if (!/^#\/tv\/[A-Za-z0-9]{6}/.test(location.hash)) { clearInterval(T.timer); T.timer = 0; freeAwake(); return; }
    if (T.busy || document.hidden) return;
    if (force !== true && Date.now() - T.last < 2000) return;
    T.busy = true; T.last = Date.now();
    try {
      const x = await rpc("salon_get", { p_code: T.code });
      const ns = !x ? "none" : "ok", s = JSON.stringify([ns, x && x.data, x && x.pend]);
      T.state = ns; if (x) { T.d = x.data; T.pend = x.pend || {}; } else T.d = null;
      if (s !== T.sig) { T.sig = s; if (S.page === "tv") draw(); }
    } catch (e) { if (T.state === "load") { T.state = "err"; if (S.page === "tv") draw(); } }
    finally { T.busy = false; }
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && /^#\/tv\//.test(location.hash)) { keepAwake(); poll(true); } });
  ACTIONS.tvfull = () => { try { (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen).call(document.documentElement); } catch (e) {} };

  // ---------- bandeau hors-ligne
  const off = document.createElement("div"); off.id = "offB"; off.textContent = "📴 Hors-ligne : tes parties restent enregistrées"; document.body.appendChild(off);
  const show = v => { off.style.display = v ? "block" : "none"; };
  window.addEventListener("offline", () => show(true));
  window.addEventListener("online", () => { show(false); try { FX.toast("🌐 De retour en ligne"); } catch (e) {} });
  if (!navigator.onLine) show(true);
})();
