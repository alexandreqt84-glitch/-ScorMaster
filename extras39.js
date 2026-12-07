// ScoreMaster v2.75.0 — INTRO « LA TABLE DES CHAMPIONS » (canvas, ~14 s, passable).
// 1) voyage dans les étoiles  2) cartes + dé qui orbitent en 3D  3) effondrement, flash, onde de choc
// 4) le nom ScoreMaster se forme avec des milliers de particules (touche l'écran : elles s'écartent)
// 5) l'icône jaillit, un podium monte, une couronne tombe  6) saut hyperespace vers l'appli.
// Remplace l'intro d'apk-pont.js sur l'APK (la sienne est masquée). Revoir : Préférences > « Revoir l'animation ».
(function () {
  "use strict";
  const NATIVE = !!(window.Capacitor && (Capacitor.isNativePlatform ? Capacitor.isNativePlatform() : (Capacitor.getPlatform && Capacitor.getPlatform() !== "web")));
  const T_END = 14200;
  let running = false;

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const ease = { out3: x => 1 - Math.pow(1 - x, 3), in3: x => x * x * x, io: x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, back: x => { const c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); } };
  const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);

  // ---------- sons ----------
  let ac = null;
  const soundOn = () => { try { return !!Core.opt("sound"); } catch (e) { return true; } };
  const actx = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); return ac; } catch (e) { return null; } };
  function tone(f0, f1, ms, type, vol, delay) { const a = actx(); if (!a || !soundOn()) return; const t = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain(); o.type = type || "sine"; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + ms / 1000); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol || .1, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + ms / 1000); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + ms / 1000 + .05); }
  function noise(ms, vol, f0, f1) { const a = actx(); if (!a || !soundOn()) return; const n = a.sampleRate * ms / 1000, buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime; s.buffer = buf; fl.type = "bandpass"; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + ms / 1000); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + ms / 2000); g.gain.exponentialRampToValueAtTime(.0001, t + ms / 1000); s.connect(fl); fl.connect(g); g.connect(a.destination); s.start(t); }
  const buzz = s => { try { if (!soundOn()) return; const H = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.Haptics; if (H) H.impact({ style: s }); else if (navigator.vibrate) navigator.vibrate(s === "HEAVY" ? 60 : 25); } catch (e) {} };

  // ---------- cube 3D (dé) ----------
  const CUBE = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]];
  const FACES = [[0, 1, 2, 3, 1], [5, 4, 7, 6, 6], [4, 0, 3, 7, 4], [1, 5, 6, 2, 3], [4, 5, 1, 0, 2], [3, 2, 6, 7, 5]]; // 4 sommets + nb de points
  const PIPS = { 1: [[0, 0]], 2: [[-.5, -.5], [.5, .5]], 3: [[-.5, -.5], [0, 0], [.5, .5]], 4: [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]], 5: [[-.5, -.5], [.5, -.5], [0, 0], [-.5, .5], [.5, .5]], 6: [[-.5, -.5], [.5, -.5], [-.5, 0], [.5, 0], [-.5, .5], [.5, .5]] };
  function rot(v, ax, ay, az) { let [x, y, z] = v, c = Math.cos(ax), s = Math.sin(ax), y1 = y * c - z * s, z1 = y * s + z * c; y = y1; z = z1; c = Math.cos(ay); s = Math.sin(ay); const x2 = x * c + z * s, z2 = -x * s + z * c; x = x2; z = z2; c = Math.cos(az); s = Math.sin(az); return [x * c - y * s, x * s + y * c, z]; }
  function drawDie(ctx, cx, cy, size, ax, ay, az, alpha) {
    const P = CUBE.map(v => rot(v, ax, ay, az)), faces = FACES.map(f => { const q = f.slice(0, 4).map(i => P[i]), cz = (q[0][2] + q[1][2] + q[2][2] + q[3][2]) / 4; return { q, cz, n: f[4] }; }).sort((a, b) => b.cz - a.cz);
    ctx.save(); ctx.globalAlpha = alpha;
    faces.forEach(f => {
      const [a, b, c, d] = f.q, nx = (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), ny = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), nz = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
      if (nz >= 0) return; // face arrière
      const L = clamp(.55 + (-nx * .25 - ny * .45 - nz * .2) / 4, .45, 1), g = Math.round(255 * L);
      ctx.beginPath(); f.q.forEach((p, i) => { const X = cx + p[0] * size, Y = cy + p[1] * size; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.closePath();
      ctx.fillStyle = `rgb(${g},${Math.round(g * .94)},${Math.round(g * .96)})`; ctx.fill(); ctx.strokeStyle = "rgba(40,10,25,.55)"; ctx.lineWidth = 1.5; ctx.stroke();
      const ox = (a[0] + c[0]) / 2, oy = (a[1] + c[1]) / 2, ux = (b[0] - a[0]) / 2, uy = (b[1] - a[1]) / 2, vx = (d[0] - a[0]) / 2, vy = (d[1] - a[1]) / 2;
      ctx.fillStyle = "#2a0a1a"; PIPS[f.n].forEach(([pu, pv]) => { ctx.beginPath(); ctx.arc(cx + (ox + ux * pu * 1.2 + vx * pv * 1.2) * size, cy + (oy + uy * pu * 1.2 + vy * pv * 1.2) * size, size * .13, 0, 6.2832); ctx.fill(); });
    });
    ctx.restore();
  }
  function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function drawCard(ctx, x, y, w, h, rotn, face, alpha) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rotn); ctx.globalAlpha = alpha;
    ctx.shadowColor = "rgba(255,92,122,.45)"; ctx.shadowBlur = 0;
    rrect(ctx, -w / 2, -h / 2, w, h, w * .1); const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); g.addColorStop(0, "#fff"); g.addColorStop(1, "#efe3ea"); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = "rgba(225,29,72,.5)"; ctx.stroke();
    ctx.fillStyle = face.red ? "#e11d48" : "#1a0f1c"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = `800 ${w * .26}px Georgia,serif`; ctx.fillText(face.r, -w * .27, -h * .35); ctx.font = `${w * .2}px system-ui,sans-serif`; ctx.fillText(face.s, -w * .27, -h * .2);
    ctx.font = `${w * .62}px system-ui,sans-serif`; ctx.fillText(face.s, 0, h * .06);
    ctx.restore();
  }

  function play(opts) {
    opts = opts || {};
    if (running || document.getElementById("smIntro2")) return; running = true;
    const root = document.createElement("div"); root.id = "smIntro2"; root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "ScoreMaster");
    root.innerHTML = '<canvas></canvas><img id="smi2ico" src="apk-icon.png" alt="" onerror="this.remove()"><div id="smi2tag"></div><div id="smi2bar"><i></i></div><div id="smi2hint">Touche l\'écran pour entrer</div><button id="smi2skip" type="button" aria-label="Passer l\'animation">Passer ›</button>';
    document.body.appendChild(root);
    const cv = root.querySelector("canvas"), ctx = cv.getContext("2d"), ico = root.querySelector("#smi2ico"), tag = root.querySelector("#smi2tag"), bar = root.querySelector("#smi2bar i"), hint = root.querySelector("#smi2hint");
    let W = 0, H = 0, dpr = 1, q = 2;
    const size = () => { W = innerWidth; H = innerHeight; dpr = Math.min(window.devicePixelRatio || 1, q > 1 ? 2 : 1); while (W * H * dpr * dpr > 2.6e6 && dpr > 1) dpr -= .25; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); buildText(); };
    window.addEventListener("resize", size);

    // étoiles
    const stars = []; for (let i = 0; i < 150; i++) stars.push({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random() * .98 + .02, c: i % 5 === 0 });
    // objets en orbite
    const faces = [{ r: "A", s: "♥", red: 1 }, { r: "K", s: "♠" }, { r: "Q", s: "♦", red: 1 }, { r: "J", s: "♣" }, { r: "10", s: "♥", red: 1 }];
    // texte en particules
    let parts = [], textY = 0, textH = 0;
    function buildText() {
      const oc = document.createElement("canvas"), tw = Math.round(W), th = 140; oc.width = tw; oc.height = th; const o = oc.getContext("2d");
      let fs = Math.min(W * .15, 84); o.font = `800 ${fs}px system-ui,-apple-system,'Segoe UI',Roboto,sans-serif`; const mw = o.measureText("ScoreMaster").width; fs = fs * Math.min(1, W * .88 / mw); o.font = `800 ${fs}px system-ui,-apple-system,'Segoe UI',Roboto,sans-serif`;
      const w1 = o.measureText("Score").width, w2 = o.measureText("Master").width, x0 = (W - w1 - w2) / 2; o.textBaseline = "middle"; o.fillStyle = "#fff"; o.fillText("ScoreMaster", x0, th / 2);
      const d = o.getImageData(0, 0, tw, th).data, step = Math.max(2, Math.round(fs / 24)), pts = [];
      for (let y = 0; y < th; y += step) for (let x = 0; x < tw; x += step) if (d[(y * tw + x) * 4 + 3] > 128) pts.push([x, y]);
      textH = th; textY = H * .46 - th / 2;
      const old = parts; parts = pts.map((p, i) => { const k = old[i]; return { x: k ? k.x : W / 2, y: k ? k.y : H * .42, vx: k ? k.vx : 0, vy: k ? k.vy : 0, tx: p[0], ty: p[1] + textY, m: p[0] > x0 + w1 - 2, dl: (p[0] / W) * 650 + Math.random() * 250, ph: Math.random() * 6.28, s: step }; });
    }
    size();

    const R0 = () => Math.min(W * .4, 170), cx = () => W / 2, cy = () => H * .42;
    let t0 = 0, last = 0, raf = 0, ending = 0, done = false, fl = 0, frames = 0, acc = 0, slowN = 0, ptr = null, fired = {};
    const begin = () => { if (t0) return; t0 = performance.now(); last = t0; tone(70, 380, 5200, "sawtooth", .035); noise(5200, .05, 200, 2600); };
    root.addEventListener("pointermove", e => { ptr = { x: e.clientX, y: e.clientY }; });
    root.addEventListener("pointerdown", e => { ptr = { x: e.clientX, y: e.clientY, down: 1 }; if (t0 && performance.now() - t0 > 600 && !e.target.closest("#smi2skip") && performance.now() - t0 > 9000) exit(); });
    root.addEventListener("pointerup", () => { ptr = null; });
    root.querySelector("#smi2skip").addEventListener("click", e => { e.stopPropagation(); exit(); });

    function exit() { if (ending) return; ending = performance.now(); root.classList.add("go"); tone(300, 1400, 500, "sawtooth", .05); noise(500, .08, 400, 3000); setTimeout(cleanup, 720); }
    function cleanup() { if (done) return; done = true; cancelAnimationFrame(raf); window.removeEventListener("resize", size); try { root.remove(); } catch (e) {} running = false; try { document.documentElement.classList.remove("smi-on"); } catch (e) {} }
    window.SMIntro.skip = exit;

    function frame(now) {
      if (done) return; raf = requestAnimationFrame(frame);
      if (!t0) { ctx.clearRect(0, 0, W, H); return; }
      let dt = Math.min(50, now - last); last = now; const f = dt / 16.667, t = now - t0;
      // qualité adaptative
      frames++; acc += dt; if (frames >= 30) { if (acc / frames > 30 && q > 1) { q = 1; slowN++; stars.length = 80; size(); } frames = 0; acc = 0; }
      const C = cx(), CY = cy(), Rr = R0(), S = Math.min(W, H);
      // fondu des traînées
      ctx.globalCompositeOperation = "destination-out"; ctx.fillStyle = `rgba(0,0,0,${t < 5400 ? .28 : t < 8800 ? .4 : .55})`; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = "source-over";

      // ===== 1. étoiles (voyage) =====
      const warp = t < 3800 ? (t < 1800 ? .35 + 1.5 * ease.io(t / 1800) : 1.85 - 1.8 * ease.out3(seg(t, 1800, 3800))) : .05;
      const sv = warp * dt / 1000 * .8, a1 = t > 11500 ? 1 : 1; ctx.lineCap = "round";
      ctx.beginPath(); ctx.strokeStyle = "rgba(255,255,255,.85)"; let n2 = [];
      stars.forEach(s => { const pz = s.z; s.z -= sv; if (s.z <= .02) { s.x = Math.random() * 2 - 1; s.y = Math.random() * 2 - 1; s.z = 1; return; } if (s.c) { n2.push([s, pz]); return; } const k = S * .55; ctx.lineWidth = .6 + (1 - s.z) * 1.6; ctx.moveTo(C + s.x / pz * k, CY + s.y / pz * k); ctx.lineTo(C + s.x / s.z * k, CY + s.y / s.z * k); });
      ctx.stroke(); ctx.beginPath(); ctx.strokeStyle = "rgba(251,191,36,.95)"; n2.forEach(([s, pz]) => { const k = S * .55; ctx.lineWidth = 1 + (1 - s.z) * 2; ctx.moveTo(C + s.x / pz * k, CY + s.y / pz * k); ctx.lineTo(C + s.x / s.z * k, CY + s.y / s.z * k); }); ctx.stroke();

      // noyau lumineux
      const coreA = t < 1400 ? ease.out3(t / 1400) * .5 : t < 5600 ? .5 + .5 * seg(t, 4200, 5600) : 0;
      if (coreA > 0) { const rr = 30 + 60 * seg(t, 0, 5600), g = ctx.createRadialGradient(C, CY, 0, C, CY, rr * 2.4); g.addColorStop(0, `rgba(255,240,220,${coreA})`); g.addColorStop(.3, `rgba(255,92,122,${coreA * .55})`); g.addColorStop(1, "rgba(225,29,72,0)"); ctx.fillStyle = g; ctx.fillRect(C - rr * 2.4, CY - rr * 2.4, rr * 4.8, rr * 4.8); }

      // ===== 2. orbites 3D =====
      if (t > 1500 && t < 5750) {
        const appear = ease.out3(seg(t, 1500, 2800)), col = ease.in3(seg(t, 4300, 5650)), R = Rr * (1.05 - col * 1.05) * appear + 4, om = t * .0016 * (1 + col * 3.2), items = [];
        for (let i = 0; i < 6; i++) { const ph = om + i * 6.2832 / 6, sd = Math.sin(ph), x = C + Math.cos(ph) * R * 1.05, y = CY + sd * R * .42 - col * 0; items.push({ i, ph, x, y, d: sd, sc: (.62 + .5 * (sd + 1) / 2) * (1 - col * .85) }); }
        items.sort((a, b) => a.d - b.d).forEach(it => {
          const al = appear * (1 - col * .6);
          if (it.i === 5) drawDie(ctx, it.x, it.y, 22 * it.sc * 1.5, t * .0021, t * .0027, t * .0013, al);
          else drawCard(ctx, it.x, it.y, 52 * it.sc, 74 * it.sc, Math.cos(it.ph) * .5 + Math.sin(t * .003 + it.i) * .15, faces[it.i], al);
        });
        // anneau d'orbite
        ctx.strokeStyle = `rgba(255,92,122,${.22 * appear * (1 - col)})`; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(C, CY, R * 1.05, R * .42, 0, 0, 6.2832); ctx.stroke();
      }

      // ===== 3. flash + onde de choc =====
      if (t >= 5650 && !fired.boom) { fired.boom = 1; fl = 1; buzz("HEAVY"); tone(120, 38, 900, "sine", .35); noise(700, .12, 3000, 120); const sp = 17; parts.forEach(p => { const a = Math.random() * 6.2832, v = (Math.random() * .85 + .15) * sp; p.x = C; p.y = CY; p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v; }); }
      if (t >= 5650) { const k = (t - 5650) / 1000; for (let r = 0; r < 3; r++) { const kk = k - r * .16; if (kk > 0 && kk < 1.1) { ctx.strokeStyle = `rgba(255,${180 - r * 40},${150 + r * 20},${(1 - kk / 1.1) * .8})`; ctx.lineWidth = 6 * (1 - kk / 1.1) + 1; ctx.beginPath(); ctx.arc(C, CY, kk * S * .9, 0, 6.2832); ctx.stroke(); } } }
      if (fl > 0) { ctx.fillStyle = `rgba(255,235,225,${fl * .9})`; ctx.fillRect(0, 0, W, H); fl = Math.max(0, fl - dt / 420); }

      // ===== 4. texte en particules =====
      if (t >= 5650) {
        const lt = t - 5650, form = clamp((lt - 350) / 1900, 0, 1); let sweep = -1;
        if (t > 8600) { const c = (t - 8600) % 3600; if (c < 1000) sweep = (c / 1000) * (W + 160) - 80; }
        const pw = Math.pow(.84, f), kk = .045 * f;
        parts.forEach(p => {
          if (lt > p.dl) { p.vx = (p.vx + (p.tx - p.x) * kk) * pw; p.vy = (p.vy + (p.ty - p.y) * kk) * pw; } else { const fr = Math.pow(.985, f); p.vx *= fr; p.vy *= fr; }
          if (ptr) { const dx = p.x - ptr.x, dy = p.y - ptr.y, d2 = dx * dx + dy * dy; if (d2 < 7000) { const d = Math.sqrt(d2) + .1, fo = (1 - d / 84) * 2.2 * f; p.vx += dx / d * fo; p.vy += dy / d * fo; } }
          p.x += p.vx * f; p.y += p.vy * f;
        });
        const s2 = (q > 1 ? 1 : 1.3);
        // couche d'or pendant le vol
        if (form < 1) { ctx.fillStyle = `rgba(253,224,71,${(1 - form) * .95})`; parts.forEach(p => { ctx.fillRect(p.x - 1, p.y - 1, 2.4 * s2, 2.4 * s2); }); }
        ctx.fillStyle = `rgba(255,255,255,${.35 + .65 * form})`; parts.forEach(p => { if (!p.m) { const w = (p.s * (.78 + .2 * form)) * s2 + Math.sin(t * .004 + p.ph) * .3 * form; ctx.fillRect(p.x, p.y, w, w); } });
        ctx.fillStyle = `rgba(255,92,122,${.35 + .65 * form})`; parts.forEach(p => { if (p.m) { const w = (p.s * (.78 + .2 * form)) * s2 + Math.sin(t * .004 + p.ph) * .3 * form; ctx.fillRect(p.x, p.y, w, w); } });
        if (sweep > 0) { ctx.fillStyle = "rgba(255,255,255,.95)"; parts.forEach(p => { if (Math.abs(p.x - sweep) < 34) ctx.fillRect(p.x - 1, p.y - 1, p.s + 1.5, p.s + 1.5); }); }
        if (form > .85 && !fired.chime) { fired.chime = 1; buzz("MEDIUM"); [523, 659, 784, 1047, 1319].forEach((fr, i) => tone(fr, 0, 700, "triangle", .08, i * .07)); }
      }

      // ===== 5. icône, anneaux, tagline, podium, barre =====
      if (t > 7300 && !fired.ico) { fired.ico = 1; ico.classList.add("on"); tone(880, 1760, 300, "sine", .08); const txt = "Tes parties, tes scores"; tag.innerHTML = txt.split("").map((c, i) => `<span style="animation-delay:${i * 45}ms">${c === " " ? "&nbsp;" : c}</span>`).join(""); tag.classList.add("on"); }
      if (t > 7300) { const k = (t - 7300) / 1200; if (k < 1) { ctx.strokeStyle = `rgba(255,92,122,${.7 * (1 - k)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(C, H * .24, 30 + k * 130, 0, 6.2832); ctx.stroke(); } }
      if (t > 9200) {
        const base = H * .8, bw = Math.min(70, W * .18), gap = 10, hs = [58, 92, 44], xs = [C - bw - gap, C, C + bw + gap], cl = [["#cbd5e1", "#64748b"], ["#fde047", "#b45309"], ["#fdba74", "#9a3412"]], md = ["🥈", "🥇", "🥉"], dly = [0, 250, 120];
        for (let i = 0; i < 3; i++) { const k = ease.back(seg(t, 9200 + dly[i], 9900 + dly[i])), h = hs[i] * k; if (h <= 0) continue; const g = ctx.createLinearGradient(0, base - h, 0, base); g.addColorStop(0, cl[i][0]); g.addColorStop(1, cl[i][1]); ctx.fillStyle = g; rrect(ctx, xs[i] - bw / 2, base - h, bw, h, 8); ctx.fill(); ctx.fillStyle = "rgba(20,6,16,.7)"; ctx.font = `800 ${Math.round(bw * .38)}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(String(i === 1 ? 1 : i === 0 ? 2 : 3), xs[i], base - h * .45); ctx.font = `${Math.round(bw * .42)}px system-ui,sans-serif`; ctx.fillText(md[i], xs[i], base - h - bw * .26); }
        const ck = seg(t, 10200, 10900); if (ck > 0) { const bounce = ck < 1 ? ease.back(ck) : 1, y = (base - hs[1] - bw * .82) - (1 - bounce) * 120; ctx.save(); ctx.globalAlpha = Math.min(1, ck * 2); ctx.font = `${Math.round(bw * .55)}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("👑", C, y); ctx.restore(); if (ck >= 1 && !fired.crown) { fired.crown = 1; tone(1175, 0, 400, "triangle", .08); tone(1568, 0, 600, "triangle", .08, .09); buzz("LIGHT"); } }
      }
      if (t > 9500) { root.classList.add("smbar"); bar.style.transform = `scaleX(${clamp((t - 9500) / (T_END - 9500 - 300), 0, 1)})`; }
      if (t > 11200) hint.classList.add("on");
      if (!ending && t >= T_END) exit();
    }
    raf = requestAnimationFrame(frame);

    // départ de la timeline : quand le splash natif se retire (apparition de #smIntro d'apk-pont) ou après le chargement
    const start = () => { if (!t0) { begin(); } };
    if (opts.force) start();
    else {
      const mo = new MutationObserver(() => { if (document.getElementById("smIntro")) { mo.disconnect(); setTimeout(start, 120); } });
      mo.observe(document.body, { childList: true });
      const lo = () => setTimeout(start, 700);
      if (document.readyState === "complete") lo(); else window.addEventListener("load", lo);
      setTimeout(start, 4000);
    }
    setTimeout(() => { exit(); }, T_END + 9000); // sécurité absolue
  }

  window.SMIntro = { play, active: () => !!document.getElementById("smIntro2") };
  if (typeof ACTIONS !== "undefined") ACTIONS.introplay = () => play({ force: true });
  let want = false; try { want = NATIVE && Core.opt("fond"); } catch (e) {}
  if (want) { document.documentElement.classList.add("smi-on"); play(); }
})();
