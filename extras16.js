// ScoreMaster v2.10.1 : « Retrouver mes parties » — après avoir créé son compte, on peut récupérer les parties où notre nom apparaît
// mais qui n'étaient pas liées à notre compte (notées par un ami avant). Chargé après extras15.js.
(function () {
  "use strict";
  const E = Core.esc, K = s => Core.norm(s), $q = s => document.querySelector(s);
  const ST = { busy: false, list: null, sel: new Set(), err: "", name: "", took: 0, searched: false };
  const owner = (r, d) => { const o = (Cloud.board || []).find(p => p.user_id === r.owner); return (o && o.pseudo) || d.par || "un autre compte"; };

  // parties des AUTRES comptes qui contiennent mon nom et qui ne me désignent pas (comptes ne contient pas mon identifiant)
  async function find(extraName) {
    const uid = Cloud.session().uid, names = [Cloud.pseudo(), Core.me().nom, extraName].filter(x => x && x.trim()).map(K);
    if (!Cloud.board) { try { await Cloud.loadBoard(); } catch (e) { } }
    const have = new Set((Core.hist || []).map(p => p.id)), out = [];
    for (let off = 0; off < 10000; off += 1000) {
      const rows = (await Cloud.rest("GET", "parties?select=owner,id,data,updated_at&owner=neq." + uid + "&order=owner,id&limit=1000&offset=" + off)) || [];
      rows.forEach(r => { const p = r.data; if (!p || !p.id || !Array.isArray(p.joueurs) || !Array.isArray(p.manches) || !p.manches.length) return;
        if (have.has(p.id) || (p.comptes || []).includes(uid) || !p.joueurs.some(n => names.includes(K(n)))) return;
        out.push({ r, p, de: owner(r, p) }); });
      if (rows.length < 1000) break;
    }
    return out.sort((a, b) => new Date(b.p.date) - new Date(a.p.date));
  }

  const dfr = d => { try { return new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }); } catch (e) { return ""; } };
  const card = () => {
    const nm = ST.name || Core.me().nom || Cloud.pseudo();
    let res = "";
    if (ST.busy) res = `<p class="empty"><small>⏳ Recherche dans les parties des autres comptes…</small></p>`;
    else if (ST.err) res = `<p class="empty"><small>❌ ${E(ST.err)}</small></p>`;
    else if (ST.took) res = `<div class="alert gold">✅ ${ST.took} partie${ST.took > 1 ? "s" : ""} récupérée${ST.took > 1 ? "s" : ""} : elles sont dans ton historique, tes stats, ton niveau et tes succès.</div>`;
    else if (ST.list && !ST.list.length) res = `<p class="empty"><small>Aucune partie non liée trouvée avec ce nom. Si tes amis t'ont écrit autrement (surnom…), tape-le ci-dessus et relance la recherche.</small></p>`;
    else if (ST.list) res = `<p><b>${ST.list.length}</b> partie${ST.list.length > 1 ? "s" : ""} trouvée${ST.list.length > 1 ? "s" : ""} à ton nom. Décoche celles qui ne sont pas à toi.</p>
      <div class="cllist">${ST.list.map((x, i) => `<label class="cl"><input type="checkbox" class="clk" data-i="${i}" ${ST.sel.has(i) ? "checked" : ""}><span><b>${x.p.emoji || "🎮"} ${E(x.p.jeu)}</b><small>${dfr(x.p.date)} · avec ${E(x.p.joueurs.filter(n => K(n) !== K(nm)).join(", ") || "—")} · noté par ${E(x.de)}</small></span></label>`).join("")}</div>
      <button class="btn main" data-a="claimtake">📥 Récupérer ${ST.sel.size} partie${ST.sel.size > 1 ? "s" : ""}</button>`;
    return `<section class="card" id="claims"><h2>🔎 Retrouver mes parties</h2>
      <p><small>Des amis ont peut-être noté des parties avec ton nom avant que tu aies un compte. Cherche-les ici et récupère-les : elles rejoignent ton historique, tes stats, ton niveau et tes succès.</small></p>
      <label for="clname">Nom utilisé dans ces parties</label><input id="clname" maxlength="30" value="${E(nm)}" placeholder="Ton nom ou surnom">
      <button class="btn ${ST.list ? "" : "main"}" data-a="claimsearch" ${ST.busy ? "disabled" : ""}>🔎 Chercher mes parties</button>${res}</section>`;
  };
  const redraw = () => { if (location.hash.split("/")[1] === "compte") { const el = $q("#claims"); if (el) el.outerHTML = card(); else draw(); } };

  const compte0 = PAGES.compte;
  PAGES.compte = function () { const h = compte0.apply(this, arguments); return Cloud.enabled() && Cloud.active() ? h + card() : h; };

  ACTIONS.claimsearch = async () => {
    const f = $q("#clname"); ST.name = f ? f.value.trim() : ST.name; ST.busy = true; ST.err = ""; ST.took = 0; ST.list = null; redraw();
    try { ST.list = await find(ST.name); ST.sel = new Set(ST.list.map((_, i) => i)); } catch (e) { ST.err = navigator.onLine === false ? "Pas de connexion Internet." : "Recherche impossible (" + (e.message || e) + ")."; }
    ST.busy = false; redraw();
  };
  ACTIONS.claimtake = async () => {
    if (!ST.list || !ST.sel.size) return FX.toast("Rien de coché");
    const uid = Cloud.session().uid, btn = $q('[data-a="claimtake"]'); if (btn) { btn.disabled = true; btn.textContent = "⏳ Récupération…"; }
    let n = 0;
    for (const i of [...ST.sel].sort((a, b) => a - b)) {
      const x = ST.list[i]; if (!x) continue;
      const q = { ...x.p, partage: x.de, recupere: true, comptes: [...new Set([...(x.p.comptes || []), uid])] };
      try { if (await Core.save(q)) n++; } catch (e) { }
    }
    try { await Core.list(); S.hist = Core.hist; S.force = true; } catch (e) { }
    ST.took = n; ST.list = null; ST.sel = new Set(); FX.toast("✅ " + n + " partie(s) récupérée(s)"); if (Core.opt("confetti")) FX.confetti(100); draw();
  };
  document.addEventListener("change", e => { const t = e.target; if (t.classList && t.classList.contains("clk")) { const i = Number(t.dataset.i); if (t.checked) ST.sel.add(i); else ST.sel.delete(i); const b = $q('[data-a="claimtake"]'); if (b) b.textContent = "📥 Récupérer " + ST.sel.size + " partie" + (ST.sel.size > 1 ? "s" : ""); } });

  // juste après la création du compte : on cherche tout seul et on prévient
  const sign0 = ACTIONS.signup;
  ACTIONS.signup = async function () {
    await sign0.apply(this, arguments);
    if (!Cloud.active()) return;
    ST.busy = true; ST.took = 0; ST.list = null; redraw();
    try { ST.list = await find(""); ST.sel = new Set(ST.list.map((_, i) => i)); if (ST.list.length) FX.toast("🔎 " + ST.list.length + " partie(s) à ton nom trouvée(s) : récupère-les dans Mon compte"); } catch (e) { ST.list = null; }
    ST.busy = false; redraw();
  };
  window.Claims = { find, ST };
})();
