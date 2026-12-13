// ScoreMaster v2.42.0 : appli en anglais, phase 1. Bouton FR/EN dans l'en-tête (réglage gardé sur l'appareil : localStorage sm_lang).
// Traduction à l'affichage : chaque texte français connu (lang-en.js) est remplacé ; le texte d'origine est gardé pour revenir en français. Ce qui n'est pas dans le dictionnaire reste en français.
(function () {
  "use strict";
  const D = window.SM_EN || {}, RE = window.SM_EN_RE || [];
  let lang = "fr"; try { lang = localStorage.getItem("sm_lang") === "en" ? "en" : "fr"; } catch (e) {}
  const SPLIT = /^([^A-Za-zÀ-ÿ0-9]*)([^]*?)(\s*)$/;
  function tr1(core) {
    if (/[\u2011\u00a0]/.test(core)) core = core.replace(/\u2011/g, "-").replace(/\u00a0/g, " ");   // traits d'union / espaces insécables (extras26) : mêmes clés que le dictionnaire
    if (Object.prototype.hasOwnProperty.call(D, core)) return D[core];
    for (const [re, to] of RE) if (re.test(core)) { let bad = false; const r = core.replace(re, typeof to === "function" ? (...a) => { const v = to(...a); if (v == null) bad = true; return v; } : to); if (!bad) return r; }
    return null;
  }
  function tr(core) {
    let r = tr1(core); if (r != null) return r;
    if (core.indexOf(" · ") > 0) { const ps = core.split(" · "), out = ps.map(p => { const m = p.match(SPLIT), t = tr1(m[2]); return t == null ? p : m[1] + t + m[3]; }); if (out.some((x, i) => x !== ps[i])) return out.join(" · "); }
    return null;
  }
  function tText(s) {
    const m = s.match(/^(\s*)([^]*?)(\s*)$/); if (!m[2]) return null;
    let t = tr(m[2]); if (t != null) return m[1] + t + m[3];
    if (m[2].length > 30 && /[.!?]\s+\S/.test(m[2])) {   // texte de plusieurs phrases : on traduit celles qu'on connaît
      const ps = m[2].split(/(?<=[.!?])(\s+)/); let hit = false;
      const out = ps.map(x => { if (!x.trim()) return x; const y = tr(x.trim()); if (y == null) return x; hit = true; return y; });
      if (hit) return m[1] + out.join("") + m[3];
    }
    const m2 = m[2].match(/^([^A-Za-zÀ-ÿ0-9]*)([^]*?)([^A-Za-zÀ-ÿ0-9.!?…)»]*)$/); if (!m2[2] || (!m2[1] && !m2[3])) return null;
    t = tr(m2[2]); return t == null ? null : m[1] + m2[1] + t + m2[3] + m[3];
  }
  const ATT = ["placeholder", "aria-label", "title"];
  let busy = false;
  function scan(root) {
    if (busy) return; busy = true;
    try {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        const p = n.parentNode; if (!p || /^(SCRIPT|STYLE|TEXTAREA|INPUT)$/.test(p.nodeName)) continue;
        if (lang === "en") { if (n.__fr !== undefined && n.nodeValue === n.__en) continue; const t = tText(n.nodeValue); if (t != null && t !== n.nodeValue) { n.__fr = n.nodeValue; n.__en = t; n.nodeValue = t; } }
        else if (n.__fr !== undefined) { n.nodeValue = n.__fr; n.__fr = undefined; }
      }
      (root.querySelectorAll ? root.querySelectorAll("[placeholder],[aria-label],[title]") : []).forEach(e => ATT.forEach(a => {
        if (!e.hasAttribute(a)) return; const k = "_fr_" + a, cur = e.getAttribute(a);
        if (lang === "en") { const m = cur.match(/^([^A-Za-zÀ-ÿ0-9]*)([^]*)$/), t = tr(m[2]); if (t != null && e[k] === undefined) { e[k] = cur; e.setAttribute(a, m[1] + t); } }
        else if (e[k] !== undefined) { e.setAttribute(a, e[k]); e[k] = undefined; }
      }));
      document.documentElement.lang = lang;
    } finally { busy = false; }
  }
  function btn() {
    const b = document.getElementById("langbtn"); if (!b) return;
    b.textContent = lang === "en" ? "FR" : "EN"; b.setAttribute("aria-label", lang === "en" ? "Passer en français" : "Switch to English");
  }
  function set(l) { lang = l; try { localStorage.setItem("sm_lang", l); } catch (e) {} if (l === "en" && !window.SM_EN) return location.reload();   // les dictionnaires ne sont chargés qu'en anglais
    btn(); scan(document.body); }
  const hd = document.querySelector("header");
  if (hd && !document.getElementById("langbtn")) {
    const b = document.createElement("button"); b.id = "langbtn"; b.type = "button"; b.onclick = () => set(lang === "en" ? "fr" : "en"); hd.appendChild(b);
    const st = document.createElement("style"); st.textContent = "#langbtn{position:absolute;top:16px;left:14px;width:46px;height:46px;border-radius:50%;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.1);color:inherit;font:700 14px/1 inherit;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.35);z-index:25}#langbtn:active{transform:scale(.9)}body[data-look=clair] #langbtn{background:rgba(255,255,255,.85);border-color:rgba(20,20,50,.18);color:#1c1c2e}";
    document.head.appendChild(st);
  }
  btn();
  let t = 0; new MutationObserver(() => { if (busy || lang !== "en") return; clearTimeout(t); t = setTimeout(() => { t = 0; scan(document.body); }, 30); }).observe(document.body, { childList: true, subtree: true });
  window.SMLang = { get: () => lang, set, tr };
  if (lang === "en") scan(document.body);
})();
