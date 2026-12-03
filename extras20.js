// ScoreMaster v2.33.0 : parties en direct (lien spectateur en lecture seule). Table « live » + fonction live_get (supabase.sql, lot 6).
(function () {
  "use strict";
  if (typeof PAGES === "undefined" || typeof ACTIONS === "undefined") return;
  const E = Core.esc, K = "sm_live_code";
  const on = () => { try { return Cloud.active(); } catch (e) { return false; } };
  const uid = () => { try { return (Cloud.session() || {}).uid || ""; } catch (e) { return ""; } };
  const mk = () => { const a = "abcdefghjkmnpqrstuvwxyz23456789", r = crypto.getRandomValues(new Uint8Array(8)); return Array.from(r, x => a[x % a.length]).join(""); };
  const link = c => location.origin + location.pathname + "#/live/" + c;
  const cur = () => { try { return S.cur || null; } catch (e) { return null; } };
  let last = "", err = "";
  const snap = p => ({ jeu: p.jeu, emoji: p.emoji, joueurs: p.joueurs, manches: p.manches, target: p.target || 0, low: !!p.low });

  async function push(force) {
    const c = localStorage.getItem(K), p = cur(); if (!c || !p || !on()) return;
    const d = snap(p), j = JSON.stringify(d); if (!force && j === last) return;
    try { await Cloud.rest("POST", "live?on_conflict=code", { code: c, owner: uid(), data: d, updated_at: new Date().toISOString() }, { Prefer: "resolution=merge-duplicates,return=minimal" }); last = j; err = ""; }
    catch (e) { err = /42P01|schema cache|does not exist/i.test(String(e && e.message)) ? "Relance supabase.sql (lot 6) dans Supabase." : "Envoi impossible pour le moment."; }
  }
  setInterval(() => push(false), 4000);

  ACTIONS.livestart = async () => {
    if (!on()) return alert("Connecte-toi à un compte pour partager la partie en direct.");
    const c = mk(); localStorage.setItem(K, c); last = ""; await push(true); draw();
  };
  ACTIONS.livestop = async () => {
    const c = localStorage.getItem(K); localStorage.removeItem(K); last = "";
    try { if (c) await Cloud.rest("DELETE", "live?code=eq." + c); } catch (e) {}
    draw();
  };
  ACTIONS.livecopy = async () => {
    const u = link(localStorage.getItem(K) || "");
    try { if (navigator.share) await navigator.share({ title: "Scores en direct", url: u }); else { await navigator.clipboard.writeText(u); alert("Lien copié."); } } catch (e) {}
  };

  // ---------- QR code maison (octets, niveau L, versions 1 à 5 : jusqu'à 106 caractères)
  const QV = [null, [19, 7], [34, 10, 18], [55, 15, 22], [80, 20, 26], [108, 26, 30]];
  function qrMatrix(text) {
    const b = Array.from(new TextEncoder().encode(text)); let v = 1;
    while (v <= 5 && b.length > QV[v][0] - 2) v++; if (v > 5) return null;
    const [nd, ne, ap] = QV[v], n = 17 + 4 * v;
    // octets de données
    let bits = []; const put = (x, k) => { for (let i = k - 1; i >= 0; i--) bits.push((x >> i) & 1); };
    put(4, 4); put(b.length, 8); b.forEach(x => put(x, 8)); put(0, Math.min(4, nd * 8 - bits.length));
    while (bits.length % 8) bits.push(0);
    const d = []; for (let i = 0; i < bits.length; i += 8) d.push(parseInt(bits.slice(i, i + 8).join(""), 2));
    for (let p = 0; d.length < nd; p++) d.push(p % 2 ? 0x11 : 0xEC);
    // Reed-Solomon GF(256)
    const ex = [], lg = []; for (let i = 0, x = 1; i < 255; i++) { ex[i] = x; lg[x] = i; x <<= 1; if (x > 255) x ^= 0x11d; }
    const mul = (a, c) => a && c ? ex[(lg[a] + lg[c]) % 255] : 0;
    let g = [1]; for (let i = 0; i < ne; i++) { const h = new Array(g.length + 1).fill(0); g.forEach((c, j) => { h[j] ^= c; h[j + 1] ^= mul(c, ex[i]); }); g = h; }
    const r = new Array(ne).fill(0); d.forEach(x => { const f = x ^ r.shift(); r.push(0); g.slice(1).forEach((c, j) => { r[j] ^= mul(c, f); }); });
    const cw = d.concat(r);
    // dessin des motifs fixes
    const M = Array.from({ length: n }, () => new Array(n).fill(false)), F = Array.from({ length: n }, () => new Array(n).fill(false));
    const set = (x, y, dk) => { if (x >= 0 && y >= 0 && x < n && y < n) { M[y][x] = dk; F[y][x] = true; } };
    for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    [[3, 3], [n - 4, 3], [3, n - 4]].forEach(([cx, cy]) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const t = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, t !== 2 && t !== 4); } });
    if (ap) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(ap + dx, ap + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    const fmt = m => { const a = (1 << 3) | m; let q = a; for (let i = 0; i < 10; i++) q = (q << 1) ^ ((q >> 9) * 0x537); return ((a << 10) | q) ^ 0x5412; };
    const drawFmt = m => { const t = fmt(m), bt = i => ((t >> i) & 1) === 1;
      for (let i = 0; i <= 5; i++) set(8, i, bt(i)); set(8, 7, bt(6)); set(8, 8, bt(7)); set(7, 8, bt(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, bt(i));
      for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bt(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, bt(i)); set(8, n - 8, true); };
    drawFmt(0);
    // placement des données
    let k = 0; for (let right = n - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) { const x = right - j, y = ((right + 1) & 2) === 0 ? n - 1 - vert : vert; if (!F[y][x] && k < cw.length * 8) { M[y][x] = ((cw[k >> 3] >> (7 - (k & 7))) & 1) === 1; k++; } } }
    // masque : essai des 8, garde le moins pénalisé
    const cond = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x, y) => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => x * y % 2 + x * y % 3 === 0, (x, y) => (x * y % 2 + x * y % 3) % 2 === 0, (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0];
    const pen = Q => { let s = 0; for (let a = 0; a < n; a++) for (const row of [true, false]) { let run = 1; for (let c = 1; c < n; c++) { const p = row ? Q[a][c] === Q[a][c - 1] : Q[c][a] === Q[c - 1][a]; run = p ? run + 1 : 1; if (run === 5) s += 3; else if (run > 5) s++; } } return s; };
    let best = null, bm = 0;
    for (let m = 0; m < 8; m++) { const Q = M.map((row, y) => row.map((c, x) => F[y][x] ? c : c !== cond[m](x, y))); const p = pen(Q); if (!best || p < best.p) { best = { p, Q }; bm = m; } }
    drawFmt(bm); const Q = best.Q; // le format du meilleur masque
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (F[y][x]) Q[y][x] = M[y][x];
    return Q;
  }
  const qrSvg = text => { const Q = qrMatrix(text); if (!Q) return ""; const n = Q.length; let p = "";
    Q.forEach((row, y) => row.forEach((c, x) => { if (c) p += `M${x + 4} ${y + 4}h1v1h-1z`; }));
    return `<svg viewBox="0 0 ${n + 8} ${n + 8}" width="200" height="200" role="img" aria-label="QR code du lien" style="background:#fff;border-radius:8px;shape-rendering:crispEdges"><path d="${p}" fill="#000"/></svg>`; };
  window.SMQR = { matrix: qrMatrix, svg: qrSvg };

  const base = PAGES.partie;
  PAGES.partie = function () {
    const h = base.apply(this, arguments), c = localStorage.getItem(K);
    const card = `<section class="card"><h2>📡 Partager en direct</h2>${c
      ? `<p>Les spectateurs voient les scores se mettre à jour, sans pouvoir les modifier.</p><div style="text-align:center">${qrSvg(link(c))}</div><p><small>${E(link(c))}</small></p>${err ? `<p class="alert">${E(err)}</p>` : ""}
         <button class="btn main" data-a="livecopy">🔗 Envoyer le lien</button><button class="btn danger" data-a="livestop">⏹️ Arrêter le partage</button>`
      : `<p><small>Crée un lien en lecture seule pour que tes amis suivent la partie depuis leur téléphone.</small></p><button class="btn" data-a="livestart">📡 Démarrer le direct</button>`}</section>`;
    return h && h.then ? h.then(x => x + card) : h + card;
  };

  // ---------- page spectateur : #/live/<code>
  const V = { code: "", d: null, t: "", state: "load", timer: 0 };
  async function get(code) {
    const k = Cloud.cfg(); if (!k || !k.url) return null;
    const r = await fetch(k.url + "/rest/v1/rpc/live_get", { method: "POST", headers: { "Content-Type": "application/json", apikey: k.key, Authorization: "Bearer " + k.key }, body: JSON.stringify({ p_code: code }) });
    if (!r.ok) throw new Error(r.status); return r.json();
  }
  async function poll() {
    if (!/^#\/live\//.test(location.hash)) { clearInterval(V.timer); V.timer = 0; return; }
    try { const x = await get(V.code), j = JSON.stringify(x); V.state = x ? "ok" : "none"; if (j !== V.t) { V.t = j; V.d = x; draw(); } }
    catch (e) { if (V.state === "load") { V.state = "err"; draw(); } }
  }
  PAGES.live = function () {
    const code = (location.hash.split("/")[2] || "").replace(/[^a-z0-9]/gi, "").slice(0, 16);
    if (code !== V.code) { V.code = code; V.d = null; V.t = ""; V.state = "load"; }
    if (!V.timer) { V.timer = setInterval(poll, 5000); poll(); }
    const d = V.d, head = `<a class="back" href="#/">← Accueil</a>`;
    if (!d) return `${head}<section class="card empty"><p>${V.state === "none" ? "Ce direct est terminé ou n'existe pas." : V.state === "err" ? "Connexion impossible. Réessaie dans un instant." : "Chargement…"}</p></section>`;
    const t = d.joueurs.map((_, i) => d.manches.reduce((s, m) => s + (Number(m[i]) || 0), 0));
    const o = t.map((v, i) => i).sort((a, b) => d.low ? t[a] - t[b] : t[b] - t[a]);
    return `${head}<section class="card"><h1>${E(d.emoji || "🎲")} ${E(d.jeu)}</h1><p><small>📡 En direct · ${d.manches.length} manche(s)${d.target ? " · objectif " + d.target : ""} · lecture seule</small></p>
      ${o.map((i, k) => `<div class="rk"><span>${["🥇", "🥈", "🥉"][k] || k + 1}</span><b>${E(d.joueurs[i])}</b><em>${t[i]}</em></div>`).join("")}</section>
      <section class="card"><h2>📋 Manches</h2><div class="scroll"><table class="tbl"><thead><tr><th>#</th>${d.joueurs.map(n => `<th>${E(n)}</th>`).join("")}</tr></thead>
      <tbody>${d.manches.map((m, r) => `<tr><th>${r + 1}</th>${m.map(x => `<td>${E(String(x))}</td>`).join("")}</tr>`).join("")}</tbody></table></div></section>`;
  };
})();
