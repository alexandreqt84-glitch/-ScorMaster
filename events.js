// ScoreMaster v2.87.0 : événements de saison (#/evenements). Dates = heure de l'appareil.
(function () {
  "use strict";
  const fakeAdm = () => { try { return !!(window.SM_ADM && window.SM_ADM.on()); } catch (e) { return false; } };
  const NOW = () => { try { const f = fakeAdm() && localStorage.getItem("sm_fakedate"); if (f && /^\d{4}-\d{2}-\d{2}$/.test(f)) { const d = new Date(f + "T12:00:00"); const t = new Date(); d.setHours(t.getHours(), t.getMinutes(), t.getSeconds()); return d; } } catch (e) { } return new Date(); };
  const NOWMS = () => NOW().getTime();
  // Mes boutons ne réagissent que sur mes pages (ni dans les jeux, ni ailleurs) : évite les conflits avec les attributs data-x des jeux
  const MESPAGES = () => { const h = location.hash || ""; if (/^#\/admin/.test(h)) return true; const id = h.slice(2).split(/[/?]/)[0]; return id === "evenements" || id === "bonus" || (typeof GROUPES !== "undefined" && GROUPES.some(g => g[1].some(x => x[0] === id))); };
  const onClick = f => document.addEventListener("click", ev => { if (MESPAGES() || (ev.target.closest && ev.target.closest('.evegg,[data-ev="egg"]'))) return f(ev); });
  const errLog = (m, s) => { try { const l = JSON.parse(localStorage.getItem("sm_errlog")) || [], k = String(m).slice(0, 200); if (l.length && l[l.length - 1].m === k) return; l.push({ t: Date.now(), m: k, s: String(s || "").slice(-60) }); while (l.length > 50) l.shift(); localStorage.setItem("sm_errlog", JSON.stringify(l)); } catch (e) { } };
  addEventListener("error", e => errLog(e.message, String(e.filename || "").split("/").pop() + ":" + e.lineno));
  addEventListener("unhandledrejection", e => errLog("Promesse : " + ((e.reason && e.reason.message) || e.reason), ""));
  document.addEventListener("securitypolicyviolation", e => errLog("CSP bloqué : " + e.violatedDirective + " → " + e.blockedURI, ""));
  const SQLV2 = "create table if not exists public.admin_audit (id bigserial primary key, at timestamptz not null default now(), admin uuid, action text not null, target uuid, detail text);\nalter table public.admin_audit enable row level security;\ncreate or replace function public.sm_audit(p_action text, p_target uuid, p_detail text) returns void language plpgsql security definer set search_path = public as $$\nbegin\n  insert into public.admin_audit(admin, action, target, detail) values (auth.uid(), left(p_action, 60), p_target, left(coalesce(p_detail, ''), 200));\nend $$;\nrevoke all on function public.sm_audit(text, uuid, text) from public, anon, authenticated;\n\ncreate or replace function public.admin_dashboard() returns jsonb language plpgsql security definer set search_path = public, auth as $$\nbegin\n  if not public.is_admin() then raise exception 'Réservé à l''administrateur.' using errcode = '42501'; end if;\n  return jsonb_build_object(\n    'comptes', (select count(*) from auth.users),\n    'nouveaux7', (select count(*) from auth.users where created_at > now() - interval '7 days'),\n    'nouveaux30', (select count(*) from auth.users where created_at > now() - interval '30 days'),\n    'actifs24', (select count(*) from auth.users where last_sign_in_at > now() - interval '1 day'),\n    'actifs7', (select count(*) from auth.users where last_sign_in_at > now() - interval '7 days'),\n    'inactifs', (select count(*) from auth.users where last_sign_in_at is null or last_sign_in_at < now() - interval '30 days'),\n    'attente', (select count(*) from auth.users where email_confirmed_at is null),\n    'parties', (select count(*) from public.parties),\n    'parties7', (select count(*) from public.parties where updated_at > now() - interval '7 days'),\n    'jeux', coalesce((select jsonb_agg(j) from (select jsonb_build_object('jeu', data->>'jeu', 'n', count(*)) as j from public.parties where data->>'jeu' is not null group by data->>'jeu' order by count(*) desc limit 5) t), '[]'::jsonb),\n    'inscriptions', coalesce((select jsonb_agg(jsonb_build_object('d', d::date, 'n', (select count(*) from auth.users u where u.created_at::date = d::date)) order by d) from generate_series(current_date - 13, current_date, interval '1 day') d), '[]'::jsonb));\nend $$;\ncreate or replace function public.admin_audit_list(p_limit integer default 50) returns jsonb language plpgsql security definer set search_path = public, auth as $$\nbegin\n  if not public.is_admin() then raise exception 'Réservé à l''administrateur.' using errcode = '42501'; end if;\n  return coalesce((select jsonb_agg(to_jsonb(a) order by a.at desc) from (select at, action, detail, target, admin from public.admin_audit order by at desc limit least(greatest(coalesce(p_limit, 50), 1), 200)) a), '[]'::jsonb);\nend $$;\ncreate table if not exists public.event_config (id text primary key, data jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now());\nalter table public.event_config enable row level security;\ndrop policy if exists event_config_read on public.event_config;\ncreate policy event_config_read on public.event_config for select to anon, authenticated using (true);\ngrant select on public.event_config to anon, authenticated;\ncreate or replace function public.admin_set_event_config(p_data jsonb) returns boolean language plpgsql security definer set search_path = public as $$\nbegin\n  if not public.is_admin() then raise exception 'Réservé à l''administrateur.' using errcode = '42501'; end if;\n  if length(p_data::text) > 20000 then raise exception 'Configuration trop grande.'; end if;\n  insert into public.event_config(id, data, updated_at) values ('main', p_data, now()) on conflict (id) do update set data = excluded.data, updated_at = now();\n  perform public.sm_audit('event_config', null, '');\n  return true;\nend $$;\nrevoke all on function public.admin_dashboard() from public, anon;\nrevoke all on function public.admin_audit_list(integer) from public, anon;\nrevoke all on function public.admin_set_event_config(jsonb) from public, anon;\ngrant execute on function public.admin_dashboard() to authenticated;\ngrant execute on function public.admin_audit_list(integer) to authenticated;\ngrant execute on function public.admin_set_event_config(jsonb) to authenticated;\n";
  if (typeof Core === "undefined" || typeof PAGES === "undefined") return;
  const E = Core.esc;
  const md = d => (d.getMonth() + 1) * 100 + d.getDate();
  const day = () => NOW().toDateString();
  const EV = [
    ["nouvel", "🎆", "Capsule du Nouvel An", 101, 115],
    ["crepe", "🥞", "Fête de la Chandeleur", 116, 319],
    ["oeufs", "🥚", "La grande chasse aux œufs", 320, 620],
    ["tresor", "🏝️", "L’île au trésor de l’été", 621, 921],
    ["chaudron", "🎃", "Le chaudron d’automne", 922, 1130],
    ["noel", "🎄", "Calendrier de l’Avent", 1201, 1231]
  ];
  const cur = () => EV.find(e => md(NOW()) >= e[3] && md(NOW()) <= e[4]);
  const key = id => "event." + id + "." + NOW().getFullYear();
  const get = id => Core.get(key(id)) || {};
  const put = (id, s) => Core.set(key(id), s);
  const badges = () => Core.get("event.badges") || [];
  const win = b => { if (!badges().includes(b)) { Core.set("event.badges", [...badges(), b]); if (typeof confetti === "function") confetti(); if (typeof toast === "function") toast(b); } };
  const btn = (a, t, off, c) => `<button class="${c || ""}" data-ev="${a}" ${off ? "disabled" : ""}>${t}</button>`;
  // 24 cases, 24 surprises différentes
  const NOEL = ["⛄ Bonhomme de neige|Défi : laisse le plus jeune choisir le jeu.","🦌 Renne|Défi : une partie sans dire « non ».","🍪 Sablé|Recette : 250 g farine, 125 g beurre, 100 g sucre, 1 œuf.","🧦 Chaussette|Joker : rejoue un tour (à annoncer avant).","🔔 Clochette|Défi : chaque gagnant de manche chante.","🎅 Saint-Nicolas|Cadeau : tu choisis la place à table.","🕯️ Bougie|Dis un compliment à chaque joueur.","🍊 Clémentine|Saviez-tu ? On l’offrait autrefois en cadeau de Noël.","🎁 Paquet|Joker : échange une carte avec un volontaire.","⭐ Étoile|Défi : gagne en restant silencieux.","🍫 Chocolat|Le perdant prépare les boissons chaudes.","🛷 Luge|Défi : partie éclair, 30 secondes par tour.","🧝 Lutin|Tu inventes une règle pour une manche.","❄️ Flocon|Saviez-tu ? Un flocon a souvent six branches.","🎶 Chant|Fredonne, les autres devinent.","🧣 Écharpe|Joker : passe un tour sans pénalité.","🍯 Pain d’épices|Raconte ton meilleur souvenir de Noël.","🐧 Manchot|Défi : lance les dés de l’autre main.","🌟 Comète|Fais un vœu pour la prochaine partie.","🎿 Ski|Revanche offerte à qui la demande.","🦉 Chouette|Devinette : plus on en prend, plus on en laisse ? Des pas.","🔥 Cheminée|Partie coopérative : entraidez-vous.","🥂 Fête|Porte un toast au meilleur perdant.","👑 Grand cadeau|Titre « Gardien de Noël » !"];
  const INGR = ["🕷️", "🍄", "🦇", "🌰", "🍁"];
  const POT = ["Potion de chance", "Élixir du bluffeur", "Brume du stratège", "Sirop de revanche", "Philtre du fou rire", "Essence de citrouille", "Tonique du hibou", "Nectar d’or", "Fumée mystère"];
  const BODY = {
    noel(s) {
      const o = s.o || [], d = NOW().getDate();
      return `<p>Une case par jour. Les jours passés se rattrapent.</p><div class="evg">${NOEL.map((x, i) => btn("noel:" + i, o.includes(i) ? x.split(" ")[0] : i + 1, i >= d, o.includes(i) ? "done" : i === d - 1 ? "today" : "")).join("")}</div>` +
        (s.last != null ? `<p><b>${NOEL[s.last].split("|")[0]}</b><br>${NOEL[s.last].split("|")[1]}</p>` : "") + `<p>${o.length}/24 cases ouvertes</p>`;
    },
    nouvel(s) { return s.t ? `<p>💌 Capsule scellée. Elle s’ouvrira en décembre.</p>` : `<p>Écris ton défi de l’année. Il restera caché jusqu’en décembre.</p><textarea id="evt" maxlength="300"></textarea>` + btn("seal", "Sceller"); },
    crepe(s) { return `<p>Arrête l’aiguille au centre pour retourner la crêpe. 5 réussites = récompense.</p><div class="evbar"><i></i><b></b></div>${btn("flip", "🥞 Retourner !")}<p>${s.n || 0}/5</p>`; },
    oeufs(s) { return `<p>Un œuf se cache chaque jour sur une page de l’appli (Classement, Profil, Jouer ou Plus). Trouve-en 12 !</p><p>🥚 ${(s.d || []).length}/12</p>`; },
    tresor(s) {
      const o = s.o || [], left = 3 - (s.day === day() ? s.n : 0);
      return `<p>3 coups de pelle par jour (reste : ${left}). Trouve les 5 trésors.</p><div class="evg">${Array.from({ length: 36 }, (_, i) => btn("dig:" + i, o.includes(i) ? (i % 7 === 3 ? "💎" : "🕳️") : "🟨", o.includes(i) || left < 1)).join("")}</div>`;
    },
    chaudron(s) {
      const p = s.p || [], done = s.day === day();
      return `<p>Une potion par jour : choisis 3 ingrédients. Chaque mélange a son effet.</p><p>Dans le chaudron : ${p.join(" ") || "rien"}</p><div class="evg">${INGR.map((x, i) => btn("mix:" + i, x, done)).join("")}</div><p>${(s.found || []).map(E).join(" · ")}</p>`;
    }
  };
  PAGES.evenements = function () {
    const e = cur(), s = e && get(e[0]), old = Core.get("event.nouvel." + NOW().getFullYear());
    return `<nav class="evnav">${[["livre", "📜", "Records"], ["evbilan", "🎬", "Mon année"], ["anniversaires", "🎂", "Anniversaires"], ["vestiaire", "🖼️", "Vestiaire"], ["roue", "🎡", "Roue du jour"], ["tournoi", "🏟️", "Tournoi"], ["choisir", "🤔", "On joue à quoi ?"], ["missions", "🎯", "Missions"], ["album", "📒", "Album"], ["boss", "👹", "Boss du mois"], ["defi", "⭐", "Défi du jour"], ["gage", "🎭", "Gage"], ["jours", "🗓️", "Jours spéciaux"]].map(x => `<a href="#/${x[0]}"><span>${x[1]}</span>${x[2]}</a>`).join("")}</nav><section class="card">${e ? `<h2>${e[1]} ${e[2]}</h2>${BODY[e[0]](s)}` : "<h2>Pas d’événement aujourd’hui</h2>"}</section>` +
      (old && old.t && NOW().getMonth() === 11 ? `<section class="card"><h2>💌 Ta capsule</h2><p>${E(old.t)}</p></section>` : "") +
      `<section class="card"><h2>🏆 Mes récompenses</h2><p>${badges().map(E).join("<br>") || "Aucune pour l’instant."}</p></section>`;
  };
  const draw = () => { document.getElementById("root").innerHTML = PAGES.evenements(); };
  onClick(ev => {
    const b = ev.target.closest("[data-ev]"), e = cur();
    if (!b || !e) return;
    const [a, v] = b.dataset.ev.split(":"), i = Number(v), s = get(e[0]), y = " " + NOW().getFullYear();
    if (a === "egg") { s.d = [...new Set([...(s.d || []), day()])]; put("oeufs", s); if (s.d.length >= 12) win("🐰 Maître des œufs" + y); b.remove(); return; }
    if (a === "noel") { s.o = [...new Set([...(s.o || []), i])]; s.last = i; win(NOEL[i].split("|")[0] + y); }
    if (a === "seal") { const t = document.getElementById("evt").value.trim(); if (!t) return; s.t = t; win("🎆 Visionnaire" + y); }
    if (a === "flip") {
      const n = document.querySelector(".evbar i"), p = n.offsetLeft / n.parentNode.clientWidth;
      const ok = p > .36 && p < .58; s.n = (s.n || 0) + (ok ? 1 : 0); b.textContent = ok ? "Réussi !" : "Raté…";
      if (s.n >= 5) win("🥞 As de la poêle" + y);
    }
    if (a === "dig") { if (s.day !== day()) { s.day = day(); s.n = 0; } if (s.n >= 3) return; s.n++; s.o = [...(s.o || []), i]; if (s.o.filter(x => x % 7 === 3).length >= 5) win("🏴‍☠️ Capitaine du trésor" + y); }
    if (a === "mix") {
      s.p = [...(s.p || []), INGR[i]];
      if (s.p.length === 3) { const n = POT[s.p.reduce((t, x) => t + INGR.indexOf(x) * 2 + 1, 0) % POT.length]; s.found = [...new Set([...(s.found || []), n])]; win("🧪 " + n + y); s.day = day(); }
      else if (s.day && s.day !== day()) { s.p = [INGR[i]]; delete s.day; }
    }
    put(e[0], s); draw();
  });
  // Lien dans l'en-tête + œuf caché
  const chip = document.createElement("a"), e0 = cur();
  chip.href = "#/evenements"; chip.className = "evchip"; chip.textContent = (e0 ? e0[1] : "🏆") + " Événement";
  document.querySelector("header").appendChild(chip);
  const egg = () => {
    document.querySelectorAll(".evegg").forEach(x => x.remove());
    const e = cur(), pages = ["classement", "profil", "nouvelle", "plus"];
    if (!e || e[0] !== "oeufs" || (get("oeufs").d || []).includes(day()) || location.hash !== "#/" + pages[NOW().getDate() % 4]) return;
    document.body.insertAdjacentHTML("beforeend", '<button class="evegg" data-ev="egg" aria-label="Œuf caché">🥚</button>');
  };
  addEventListener("hashchange", egg); egg();
  document.head.insertAdjacentHTML("beforeend", `<style>
.evchip{display:table;margin:12px auto 0;padding:9px 20px;border-radius:99px;text-decoration:none;font-weight:700;color:#fff;background:linear-gradient(90deg,#e11d48,#f59e0b);box-shadow:0 4px 14px #e11d4866}
.evnav{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:14px 0}
.evnav a{display:flex;flex-direction:column;align-items:center;gap:6px;padding:14px 4px;border-radius:18px;text-decoration:none;font-weight:700;font-size:13px;color:#fff;background:linear-gradient(160deg,#4f46e5,#7c3aed);box-shadow:0 4px 0 #312e81}
.evnav a span{font-size:28px}
#root button[data-ev],#root button[data-an]{border:0;border-radius:14px;min-height:46px;padding:8px 16px;font:700 16px inherit;font-family:inherit;color:#fff;background:linear-gradient(160deg,#e11d48,#9f1239);box-shadow:0 4px 0 #5b0a22;cursor:pointer}
#root button:active,.evnav a:active{transform:translateY(3px);box-shadow:none}
.evg{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:12px 0}
#root .evg button{aspect-ratio:1;padding:0;font-size:22px}
#root .evg button:nth-child(even){background:linear-gradient(160deg,#16a34a,#14532d);box-shadow:0 4px 0 #052e16}
#root .evg button:disabled{opacity:.35;box-shadow:none;cursor:default}
#root .evg button.done{opacity:1;font-size:30px;background:linear-gradient(160deg,#fde68a,#f59e0b)}
#root .evg button.today{outline:3px solid #fde047;outline-offset:2px}
#root input,#root textarea,#root select{box-sizing:border-box;width:100%;margin:6px 0;padding:12px;border-radius:12px;font-size:16px}
.evbar{position:relative;height:24px;border:1px solid;border-radius:99px;overflow:hidden;margin:12px 0}.evbar b{position:absolute;left:40%;width:20%;height:100%;background:#4c48}.evbar i{position:absolute;width:6px;height:100%;background:currentColor;animation:evm 1.3s linear infinite alternate}@keyframes evm{to{left:96%}}
.evegg{position:fixed;right:14px;bottom:110px;font-size:26px;z-index:50}
</style>`);
  if (location.hash === "#/evenements") draw();
  // ---------- Bilan de l'année (#/bilan) ----------
  const an = () => NOW().getFullYear() - (NOW().getMonth() === 0 ? 1 : 0);
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0];
  const games = async () => (await Core.list()).filter(p => p.fini && new Date(p.date).getFullYear() === an()).sort((a, b) => new Date(a.date) - new Date(b.date));
  async function bilan(who) {
    const all = await games(), box = document.getElementById("evb");
    if (!box) return;
    const names = {};
    all.forEach(p => p.joueurs.forEach(n => { names[n] = (names[n] || 0) + 1; }));
    if (!top(names)) { box.innerHTML = "<p>Aucune partie terminée cette année.</p>"; return; }
    who = who || top(names)[0];
    const k = Core.norm(who), jeux = {}, amis = {};
    let n = 0, v = 0, serie = 0, best = 0;
    all.forEach(p => {
      const i = p.joueurs.findIndex(x => Core.norm(x) === k);
      if (i < 0) return;
      n++; jeux[p.jeu] = (jeux[p.jeu] || 0) + 1;
      p.joueurs.forEach((x, j) => { if (j !== i) amis[x] = (amis[x] || 0) + 1; });
      if (p.coop) return;
      const rk = Core.rank(p, Core.totals(p)).rk;
      if (rk[i] === Math.min(...rk)) { v++; serie++; best = Math.max(best, serie); } else serie = 0;
    });
    const j = top(jeux), a = top(amis);
    box.innerHTML = `<select id="evw">${Object.keys(names).map(x => `<option ${x === who ? "selected" : ""}>${E(x)}</option>`).join("")}</select>
      <p>🎮 <b>${n}</b> parties, 🏆 <b>${v}</b> victoires</p><p>❤️ Jeu préféré : <b>${E(j[0])}</b> (${j[1]})</p>
      <p>🤝 Partenaire le plus fréquent : <b>${a ? E(a[0]) : "aucun"}</b></p><p>🔥 Plus belle série : <b>${best}</b></p>`;
  }
  PAGES.evbilan = () => { setTimeout(bilan); return `<section class="card"><h2>🎬 Mon année ${an()}</h2><div id="evb">Calcul en cours…</div></section>`; };
  document.addEventListener("change", ev => { if (ev.target.id === "evw") bilan(ev.target.value); });
  // ---------- Anniversaires (#/anniversaires) ----------
  const annivs = () => Core.get("event.anniv") || {};
  const today = () => { const d = md(NOW()), b = new Date(NOW().getFullYear(), 1, 29).getMonth() === 1;
    return Object.keys(annivs()).filter(n => annivs()[n] === d || (!b && d === 228 && annivs()[n] === 229)); };
  const DEFIS = ["choisit le jeu et les équipes.", "commence toutes les parties.", "a droit à un joker « on recommence ».", "invente une règle pour une manche.", "se fait applaudir à chaque manche gagnée."];
  const fete = () => today().map(n => `<section class="card"><h2>👑 Joyeux anniversaire ${E(n)} !</h2><p>Défi du jour : ${E(n)} ${DEFIS[NOW().getFullYear() % DEFIS.length]}</p></section>`).join("");
  PAGES.anniversaires = () => fete() + `<section class="card"><h2>🎂 Anniversaires</h2><input id="evn" placeholder="Prénom" maxlength="30"><input id="evd" type="date"><button data-an="add">Ajouter</button>
    ${Object.entries(annivs()).map(([n, d]) => `<p>${E(n)} : ${d % 100}/${Math.floor(d / 100)} <button data-an="del" data-n="${E(n)}">✕</button></p>`).join("")}</section>`;
  onClick(ev => {
    const b = ev.target.closest("[data-an]");
    if (!b) return;
    const all = { ...annivs() };
    if (b.dataset.an === "add") {
      const n = document.getElementById("evn").value.trim(), d = document.getElementById("evd").value;
      if (!n || !d) return;
      all[n] = Number(d.slice(5, 7) + d.slice(8));
    } else delete all[b.dataset.n];
    Core.set("event.anniv", all);
    document.getElementById("root").innerHTML = PAGES.anniversaires();
  });
  if (today().length) { chip.textContent = "👑 Anniversaire"; chip.href = "#/anniversaires"; }
  if (["#/evbilan", "#/anniversaires"].includes(location.hash)) document.getElementById("root").innerHTML = PAGES[location.hash.slice(2)]();
  // ---------- Livre des records (#/livre) ----------
  async function livre() {
    const all = (await Core.list()).filter(p => p.fini && !p.coop && !p.teamOf && p.manches && p.manches.length && p.joueurs.length > 1);
    const box = document.getElementById("evl");
    if (!box) return;
    let come = null, close = null, long = null;
    all.forEach(p => {
      const t = Core.totals(p), rk = Core.rank(p, t).rk, w = rk.indexOf(Math.min(...rk));
      if (rk.filter(r => r === rk[w]).length > 1) return;
      const scale = Math.max(1, ...t.map(Math.abs));
      const gap = Math.min(...t.filter((_, i) => i !== w).map(x => Math.abs(x - t[w])));
      const info = { p, nom: p.joueurs[w] };
      if (!close || gap / scale < close.r) close = { ...info, r: gap / scale, gap };
      if (!long || p.manches.length > long.p.manches.length) long = info;
      for (let k = 1; k < p.manches.length; k++) {
        const c = Core.totals({ ...p, manches: p.manches.slice(0, k) });
        const d = p.low ? c[w] - Math.min(...c) : Math.max(...c) - c[w];
        if (d > 0 && (!come || d / scale > come.r)) come = { ...info, r: d / scale, d };
      }
    });
    const line = (titre, x, txt) => x ? `<p>${titre}<br><b>${E(x.nom)}</b>, ${E(x.p.jeu)} : ${txt}<br><small>${new Date(x.p.date).toLocaleDateString("fr-FR")}</small></p>` : "";
    box.innerHTML = line("🚀 Plus grosse remontée", come, come && come.d + " points de retard effacés") +
      line("😰 Victoire la plus serrée", close, close && close.gap + " point(s) d’écart") +
      line("🐢 Partie la plus longue", long, long && long.p.manches.length + " manches") || "<p>Pas encore de record : termine une partie !</p>";
  }
  PAGES.livre = () => { setTimeout(livre); return `<section class="card"><h2>📜 Livre des records</h2><div id="evl">Calcul en cours…</div></section>`; };
  if (location.hash === "#/livre") document.getElementById("root").innerHTML = PAGES.livre();
  // ---------- Vestiaire (#/vestiaire) : bordures d'avatar + compagnon ----------
  const has = re => badges().filter(b => re.test(b)).length;
  const CADRES = [
    ["sapin", "🎄 Guirlande", "5 cases de l’Avent", () => badges().filter(b => NOEL.some(x => b.startsWith(x.split("|")[0]))).length >= 5, "#16a34a,#ef4444,#16a34a,#ef4444,#16a34a"],
    ["givre", "❄️ Givre", "récompense de Nouvel An ou de Chandeleur", () => has(/^(🎆|🥞)/) > 0, "#e0f2fe,#38bdf8,#fff,#38bdf8,#e0f2fe"],
    ["prairie", "🌸 Printemps", "réussir la chasse aux œufs", () => has(/^🐰/) > 0, "#f9a8d4,#86efac,#fde047,#f9a8d4"],
    ["pirate", "🏴‍☠️ Pirate", "trouver le trésor de l’été", () => has(/^🏴/) > 0, "#111,#f59e0b,#111,#f59e0b,#111"],
    ["sorciere", "🎃 Sortilège", "3 potions différentes", () => has(/^🧪/) >= 3, "#f97316,#7c3aed,#111,#f97316"],
    ["or", "👑 Légende", "20 récompenses", () => badges().length >= 20, "#fde68a,#b45309,#fff7ed,#f59e0b,#fde68a"]
  ];
  const BETES = [[0, "🥚", "Œuf mystère"], [3, "🐣", "Poussin"], [8, "🦊", "Renard"], [15, "🦄", "Licorne"], [25, "🐉", "Dragon"]];
  const bete = () => BETES.filter(b => badges().length >= b[0]).pop();
  const porte = () => CADRES.find(c => c[0] === Core.get("event.cadre") && c[3]());
  const ring = c => `conic-gradient(${c[4]})`;
  const habille = () => { const c = porte(); document.documentElement.style.setProperty("--evring", c ? ring(c) : "none"); document.documentElement.classList.toggle("evframed", !!c); };
  if (typeof avatarHtml === "function") {
    const old = avatarHtml;
    avatarHtml = function (o) { const h = old.apply(this, arguments); return o && Core.norm(o.nom || "") === Core.norm(Core.me().nom || "") ? `<span class="evme">${h}</span>` : h; };
  }
  PAGES.vestiaire = () => {
    const b = bete(), next = BETES.find(x => x[0] > badges().length), c = porte();
    return `<section class="card"><h2>🐾 Mon compagnon</h2><div class="evpet">${b[1]}<sup style="font-size:.45em">${["⛄", "⛄", "🌸", "🌸", "🌸", "😎", "😎", "😎", "🍂", "🎃", "🍂", "🎅"][NOW().getMonth()]}</sup></div><p style="text-align:center"><b>${b[2]}</b><br>${next ? `Évolue dans ${next[0] - badges().length} récompense(s)` : "Forme finale !"}</p></section>
      <section class="card"><h2>🖼️ Bordures d’avatar</h2><div class="evframes">${CADRES.map(x => `<div><i style="background:${ring(x)}"></i><b>${x[1]}</b><small>${x[3]() ? "Débloquée" : "🔒 " + x[2]}</small>${x[3]() ? `<button data-cad="${x[0]}">${c === x ? "✔ Retirer" : "Porter"}</button>` : ""}</div>`).join("")}</div></section>`;
  };
  onClick(ev => {
    const b = ev.target.closest("[data-cad]");
    if (!b) return;
    Core.set("event.cadre", Core.get("event.cadre") === b.dataset.cad ? "" : b.dataset.cad);
    habille();
    document.getElementById("root").innerHTML = PAGES.vestiaire();
  });
  document.head.insertAdjacentHTML("beforeend", `<style>
.evframed .av:has(.evme),.evframed .pring:has(.evme){box-shadow:0 0 14px #fff6;outline:0;position:relative;border-radius:50%}
.evframed .av:has(.evme)::after,.evframed .pring:has(.evme)::after{content:"";position:absolute;inset:-5px;border-radius:50%;background:var(--evring);-webkit-mask:radial-gradient(closest-side,transparent 84%,#000 86%);mask:radial-gradient(closest-side,transparent 84%,#000 86%);pointer-events:none}
.evpet{font-size:80px;text-align:center;animation:evp 2s ease-in-out infinite}@keyframes evp{50%{transform:translateY(-10px)}}
.evframes{display:grid;grid-template-columns:1fr 1fr;gap:12px}.evframes div{display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px}.evframes i{width:64px;height:64px;border-radius:50%;-webkit-mask:radial-gradient(closest-side,transparent 72%,#000 75%);mask:radial-gradient(closest-side,transparent 72%,#000 75%)}
#root button[data-cad]{border:0;border-radius:14px;padding:10px 18px;font-weight:700;color:#fff;background:linear-gradient(160deg,#4f46e5,#7c3aed)}
.evnav{grid-template-columns:repeat(2,1fr)!important}</style>`);
  habille();
  if (location.hash === "#/vestiaire") document.getElementById("root").innerHTML = PAGES.vestiaire();
  // ---------- Roue du jour, Tournoi, On joue à quoi ? ----------
  const hasard = a => a[Math.floor(Math.random() * a.length)];
  const show = p => { document.getElementById("root").innerHTML = PAGES[p](); };
  const LOTS = ["🍀 Trèfle porte-bonheur", "⚡ Éclair", "🌈 Arc-en-ciel", "💎 Diamant", "🚀 Fusée", "🐙 Pieuvre", "🍕 Part de pizza", "🎸 Guitare", "🛸 Soucoupe", "🦩 Flamant rose"];
  PAGES.roue = () => {
    const s = Core.get("event.roue") || {}, fait = s.day === day();
    return `<section class="card"><h2>🎡 Roue du jour</h2><div class="evroue" id="evr">${fait ? s.lot.split(" ")[0] : "🎁"}</div><p style="text-align:center">${fait ? `<b>${E(s.lot)}</b><br>Reviens demain !` : "Un tour gratuit par jour."}</p>${fait ? "" : '<button data-x="spin">Tourner la roue</button>'}</section>`;
  };
  PAGES.tournoi = () => {
    const t = Core.get("event.tournoi");
    if (!t) return `<section class="card"><h2>🏟️ Tournoi de soirée</h2><p>Un prénom par ligne (3 à 16).</p><textarea id="evj" rows="6"></textarea><button data-x="start">Lancer le tournoi</button></section>`;
    const champ = t.r.length === 1 && !t.n.length;
    return `<section class="card"><h2>🏟️ Tournoi, tour ${t.tour}</h2>${champ ? `<div class="evroue">🏆</div><p style="text-align:center"><b>${E(t.r[0])}</b> remporte le tournoi !</p>` : `<p>Touche le vainqueur du duel.</p><button data-x="win" data-i="0">${E(t.r[0])}</button> contre <button data-x="win" data-i="1">${E(t.r[1])}</button><p>En attente : ${t.r.slice(2).map(E).join(", ") || "personne"}</p>`}<p><button data-x="reset">Nouveau tournoi</button></p></section>`;
  };
  const JEUX = [["Belote", 4, 4], ["Tarot", 3, 5], ["Président", 4, 8], ["Rami", 2, 6], ["Uno", 2, 10], ["Skyjo", 2, 8], ["6 qui prend", 2, 10], ["Yam’s", 2, 8], ["Petits chevaux", 2, 4], ["Dames", 2, 2], ["Échecs", 2, 2], ["Bataille", 2, 4]];
  PAGES.choisir = () => `<section class="card"><h2>🤔 On joue à quoi ?</h2><p>Combien êtes-vous ?</p><div class="evg">${[2, 3, 4, 5, 6, 7, 8, 10].map(n => `<button data-x="pick" data-i="${n}">${n}</button>`).join("")}</div><div id="evc" class="evroue"></div></section>`;
  onClick(ev => {
    const b = ev.target.closest("[data-x]");
    if (!b) return;
    const x = b.dataset.x, i = Number(b.dataset.i);
    if (x === "pick") { document.getElementById("evc").textContent = hasard(JEUX.filter(j => i >= j[1] && i <= j[2]))[0]; return; }
    if (x === "spin") {
      if ((Core.get("event.roue") || {}).day === day()) return;
      const lot = hasard(LOTS);
      Core.set("event.roue", { day: day(), lot }); win(lot + " " + NOW().getFullYear());
      b.remove(); document.getElementById("evr").classList.add("tourne");
      setTimeout(() => { if (location.hash === "#/roue") show("roue"); }, 1500);
      return;
    }
    if (!["start", "win", "reset"].includes(x)) return;
    let t = Core.get("event.tournoi");
    if (x === "start") {
      const r = [...new Set(document.getElementById("evj").value.split("\n").map(n => n.trim()).filter(Boolean))].slice(0, 16);
      if (r.length < 3) return;
      t = { r: r.sort(() => Math.random() - .5), n: [], tour: 1 };
    }
    if (x === "win" && t) {
      t = { r: t.r.slice(2), n: [...t.n, t.r[i]], tour: t.tour };
      if (t.r.length < 2) { const reste = [...t.n, ...t.r]; t = { r: reste, n: [], tour: reste.length > 1 ? t.tour + 1 : t.tour }; }
    }
    Core.set("event.tournoi", x === "reset" ? null : t);
    show("tournoi");
  });
  document.head.insertAdjacentHTML("beforeend", `<style>.evroue{font-size:56px;text-align:center;margin:12px 0}.evroue.tourne{animation:evt .5s linear 3}@keyframes evt{to{transform:rotate(360deg)}}
#root button[data-x]{border:0;border-radius:14px;min-height:46px;padding:10px 16px;font-weight:700;font-size:16px;color:#fff;background:linear-gradient(160deg,#4f46e5,#7c3aed)}
.evframed .av:has(.evme)::after,.evframed .pring:has(.evme)::after,.evframes i{animation:evt 6s linear infinite}</style>`);
  if (["#/roue", "#/tournoi", "#/choisir"].includes(location.hash)) show(location.hash.slice(2));
  // ---------- Encore plus de récompenses ----------
  const palier = n => () => badges().length >= n;
  [["bronze", "🥉 Bronze", 5, "#b45309,#fdba74,#b45309"], ["argent", "🥈 Argent", 12, "#64748b,#fff,#64748b"], ["ocean", "🌊 Océan", 18, "#0ea5e9,#1e3a8a,#67e8f9,#0ea5e9"],
    ["lave", "🌋 Lave", 30, "#111,#ef4444,#f59e0b,#111"], ["galaxie", "🌌 Galaxie", 40, "#1e1b4b,#a855f7,#22d3ee,#1e1b4b"], ["arc", "🌈 Arc-en-ciel", 50, "red,orange,yellow,green,blue,violet,red"]]
    .forEach(c => CADRES.push([c[0], c[1], c[2] + " récompenses", palier(c[2]), c[3]]));
  LOTS.push("🐢 Tortue", "🍩 Donut", "🪐 Planète", "🎈 Ballon", "🦖 Dino", "🍉 Pastèque", "🎩 Haut-de-forme", "🪄 Baguette magique", "🐝 Abeille", "⚓ Ancre", "🧩 Puzzle", "🏰 Château", "🦜 Perroquet", "🌵 Cactus", "🍀 Trèfle d’or");
  BETES.push([40, "🦅", "Phénix"], [60, "🐲", "Dragon ancestral"]);
  const TITRES = [["Débutant", 0], ["Joueur motivé", 3], ["Collectionneur", 10], ["As des fêtes", 20], ["Maître des saisons", 35], ["Légende vivante", 55]];
  const titre = () => TITRES.find(t => t[0] === Core.get("event.titre") && (badges().length >= t[1] || owned("t:" + t[0])));
  const ruban = () => { const t = titre(); chip.dataset.titre = t ? "🎖️ " + t[0] : ""; };
  const vest = PAGES.vestiaire;
  PAGES.vestiaire = () => vest() + `<section class="card"><h2>🎖️ Titres</h2>${TITRES.map(t => { const ok = badges().length >= t[1] || owned("t:" + t[0]); return `<p><button data-titre="${t[0]}" ${ok ? "" : "disabled"}>${ok ? "" : "🔒 "}${t[0]}</button> <small>${t[1] > 900 ? "boutique" : t[1] + " récompenses"}</small></p>`; }).join("")}</section>
    <section class="card"><h2>🔥 Série de visites</h2><p>${(Core.get("event.serie") || {}).n || 1} jour(s) d’affilée. Cadeaux à 3, 7, 14 et 30 jours.</p></section>`;
  onClick(ev => {
    const b = ev.target.closest("[data-titre]");
    if (!b) return;
    Core.set("event.titre", b.dataset.titre); ruban(); show("vestiaire");
  });
  const s = Core.get("event.serie") || {};
  if (s.day !== day()) {
    const n = s.day === new Date(NOWMS() - 864e5).toDateString() ? s.n + 1 : 1;
    Core.set("event.serie", { day: day(), n });
    const c = { 3: "🔥 Flamme", 7: "☄️ Météore", 14: "⚔️ Fidèle", 30: "🏅 Inarrêtable" }[n];
    if (c) win(c + " " + NOW().getFullYear());
  }
  document.head.insertAdjacentHTML("beforeend", `<style>.evchip:not([data-titre=""])::after{content:" · " attr(data-titre)}#root button[data-titre]{border:0;border-radius:12px;padding:10px 14px;font-weight:700;color:#fff;background:#4f46e5}#root button[data-titre]:disabled{opacity:.35}</style>`);
  ruban();
  if (location.hash === "#/vestiaire") show("vestiaire");
  // ---------- Missions de la semaine, coffre, album ----------
  const lundi = () => { const d = NOW(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; };
  const RARES = ["🐉 Œuf de dragon", "🔮 Boule de cristal", "🗝️ Clé ancienne", "🌠 Étoile filante", "🦚 Paon royal", "🧿 Amulette", "⚜️ Lys d’or", "🪙 Pièce antique"];
  const ouverts = () => Core.get("event.coffres") || 0;
  async function missions() {
    const all = (await Core.list()).filter(p => p.fini), box = document.getElementById("evm");
    if (!box) return;
    const sem = all.filter(p => new Date(p.date) >= lundi());
    const M = [["Terminer 3 parties", sem.length, 3], ["Essayer 2 jeux différents", new Set(sem.map(p => p.jeu)).size, 2], ["Jouer avec 4 personnes différentes", new Set(sem.flatMap(p => p.joueurs)).size, 4]];
    M.forEach((m, i) => { if (m[1] >= m[2]) win("🎯 Mission " + (i + 1) + " du " + lundi().toLocaleDateString("fr-FR")); });
    const dispo = Math.floor(all.length / 5) - ouverts();
    box.innerHTML = M.map(m => `<p>${m[1] >= m[2] ? "✅" : "⬜"} ${m[0]} <b>${Math.min(m[1], m[2])}/${m[2]}</b><progress max="${m[2]}" value="${m[1]}"></progress></p>`).join("") +
      `<h2>🧰 Coffres surprise</h2><p>Un coffre toutes les 5 parties terminées.</p><button data-x="coffre" ${dispo > 0 ? "" : "disabled"}>Ouvrir un coffre (${Math.max(0, dispo)})</button>`;
  }
  PAGES.missions = () => { setTimeout(missions); return `<section class="card"><h2>🎯 Missions de la semaine</h2><div id="evm">Chargement…</div></section>`; };
  PAGES.album = () => [["🎄 Noël", NOEL.map(x => x.split("|")[0])], ["🎡 Roue", LOTS], ["🧰 Trésors rares", RARES]].map(([t, l]) => {
    const a = x => badges().some(b => b.startsWith(x + " "));
    return `<section class="card"><h2>${t} ${l.filter(a).length}/${l.length}</h2><div class="evalbum">${l.map(x => `<div class="${a(x) ? "" : "non"}"><span>${x.split(" ")[0]}</span><small>${a(x) ? x.slice(x.indexOf(" ") + 1) : "???"}</small></div>`).join("")}</div></section>`;
  }).join("");
  onClick(ev => {
    if (!ev.target.closest('[data-x="coffre"]')) return;
    const manque = RARES.filter(x => !badges().some(b => b.startsWith(x + " ")));
    const lot = hasard(manque.length ? manque : RARES);
    Core.set("event.coffres", ouverts() + 1); win(lot + " " + NOW().getFullYear());
    show("missions");
    document.getElementById("root").insertAdjacentHTML("afterbegin", `<section class="card"><div class="evroue tourne">${lot.split(" ")[0]}</div><p style="text-align:center">Tu as trouvé : <b>${lot}</b></p></section>`);
  });
  document.head.insertAdjacentHTML("beforeend", `<style>#evm progress{width:100%;height:10px}#root button[data-x]:disabled{opacity:.4}.evalbum{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.evalbum div{display:flex;flex-direction:column;align-items:center;text-align:center;padding:8px 2px;border-radius:12px;border:1px solid #fbbf24}.evalbum span{font-size:28px}.evalbum small{font-size:10px}.evalbum .non{opacity:.3;border-color:currentColor}.evalbum .non span{filter:grayscale(1) brightness(0)}</style>`);
  if (["#/missions", "#/album"].includes(location.hash)) show(location.hash.slice(2));
  // ---------- Boss du mois, gages, défi du jour, jours spéciaux, confettis ----------
  function confetti() {
    const d = document.createElement("div"); d.className = "evconf";
    d.innerHTML = Array.from({ length: 24 }, (_, i) => `<i style="left:${Math.random() * 100}%;animation-delay:${Math.random() * .6}s">${["🎉", "✨", "⭐", "🎊"][i % 4]}</i>`).join("");
    document.body.appendChild(d); setTimeout(() => d.remove(), 2600);
  }
  const BOSS = [["🧊", "Roi des Glaces"], ["💘", "Cupidon rebelle"], ["🌪️", "Tempête de Mars"], ["🐛", "Ver géant d’Avril"], ["🌷", "Reine des Ronces"], ["☀️", "Titan Solaire"], ["🦈", "Requin Mégalodon"], ["🏜️", "Sphinx du Désert"], ["🍂", "Esprit d’Automne"], ["👻", "Fantôme Ancestral"], ["🦃", "Dindon Colossal"], ["🎅", "Père Fouettard"]];
  async function boss() {
    const m = NOW().getMonth(), b = BOSS[m], box = document.getElementById("evbo");
    if (!box) return;
    const debut = new Date(NOW().getFullYear(), m, 1);
    const n = (await Core.list()).filter(p => p.fini && new Date(p.date) >= debut).length, pv = 10, rest = Math.max(0, pv - n);
    if (!rest) win("🏆 Vainqueur : " + b[1] + " " + NOW().getFullYear());
    box.innerHTML = `<div class="evroue">${rest ? b[0] : "💥"}</div><p style="text-align:center"><b>${b[1]}</b></p><progress max="${pv}" value="${rest}" style="width:100%;height:14px"></progress><p style="text-align:center">${rest ? `${rest} PV restants : chaque partie terminée inflige 1 coup.` : "Vaincu ! Reviens le mois prochain."}</p>`;
  }
  PAGES.boss = () => { setTimeout(boss); return `<section class="card"><h2>👹 Boss du mois</h2><div id="evbo">Chargement…</div></section>`; };
  const GAGES = ["Imite un animal jusqu’au prochain tour", "Raconte une blague", "Parle en rimes pendant 2 minutes", "Fais 10 pompes ou 10 squats", "Chante le refrain d’une chanson au choix des autres", "Fais un compliment à chaque joueur", "Joue la prochaine manche les yeux fermés", "Parle avec un accent jusqu’à la fin de la partie", "Prépare une boisson pour tout le monde", "Mime un film, les autres devinent", "Dis ton secret le plus drôle", "Danse 20 secondes"];
  const DEFIS2 = ["Fais gagner quelqu’un d’autre", "Joue une partie sans parler", "Essaie un jeu que tu n’as jamais joué", "Invite un nouveau joueur", "Termine une partie en moins de 10 minutes", "Joue avec ta main non dominante", "Annonce ta victoire avant de jouer"];
  PAGES.gage = () => `<section class="card"><h2>🎭 Gage du perdant</h2><div class="evroue" id="evgg">🎭</div><button data-x="gage">Tirer un gage</button></section>`;
  PAGES.defi = () => { const s = Core.get("event.defi") || {}, i = Math.floor(NOWMS() / 864e5) % DEFIS2.length, fait = s.day === day();
    return `<section class="card"><h2>⭐ Défi du jour</h2><p style="text-align:center;font-size:20px"><b>${DEFIS2[i]}</b></p><p>Défis réussis : ${s.n || 0}</p><button data-x="defi" ${fait ? "disabled" : ""}>${fait ? "Réussi aujourd’hui !" : "Je l’ai fait"}</button></section>`; };
  const JOURS = [[214, "💘", "Saint-Valentin"], [321, "🌱", "Premier jour du printemps"], [401, "🐟", "Poisson d’avril"], [621, "🎵", "Fête de la musique"], [714, "🎆", "Fête nationale"], [1031, "🎃", "Halloween"], [1224, "🎁", "Réveillon de Noël"], [1231, "🥂", "Saint-Sylvestre"]];
  PAGES.jours = () => { const aujourdhui = JOURS.find(j => j[0] === md(NOW())), pris = badges();
    return `<section class="card"><h2>🗓️ Jours spéciaux</h2>${aujourdhui ? `<p>Aujourd’hui : <b>${aujourdhui[1]} ${aujourdhui[2]}</b></p><button data-x="jour" ${pris.some(b => b.startsWith(aujourdhui[1] + " " + aujourdhui[2] + " " + NOW().getFullYear())) ? "disabled" : ""}>Récupérer mon cadeau</button>` : "<p>Pas de jour spécial aujourd’hui.</p>"}
      <p>${JOURS.map(j => `${pris.some(b => b.startsWith(j[1] + " " + j[2])) ? "✅" : "⬜"} ${j[1]} ${j[2]} (${j[0] % 100}/${Math.floor(j[0] / 100)})`).join("<br>")}</p></section>`; };
  onClick(ev => {
    const b = ev.target.closest("[data-x]");
    if (!b) return;
    if (b.dataset.x === "gage") document.getElementById("evgg").textContent = hasard(GAGES);
    if (b.dataset.x === "defi") { const s = Core.get("event.defi") || {}; Core.set("event.defi", { day: day(), n: (s.n || 0) + 1 }); win("⭐ Défi n°" + ((s.n || 0) + 1)); show("defi"); }
    if (b.dataset.x === "jour") { const j = JOURS.find(x => x[0] === md(NOW())); if (j) { win(j[1] + " " + j[2] + " " + NOW().getFullYear()); show("jours"); } }
  });
  document.head.insertAdjacentHTML("beforeend", `<style>.evconf{position:fixed;inset:0;pointer-events:none;z-index:99;overflow:hidden}.evconf i{position:absolute;top:-30px;font-style:normal;font-size:26px;animation:evf 2s ease-in forwards}@keyframes evf{to{transform:translateY(105vh) rotate(360deg)}}#evgg{font-size:22px;min-height:60px}</style>`);
  if (["#/boss", "#/gage", "#/defi", "#/jours"].includes(location.hash)) show(location.hash.slice(2));
  // ---------- Ambiance de saison, question du jour, succès, duel ----------
  const SAISON = () => { const m = NOW().getMonth(); return m === 11 || m < 2 ? ["❄️", "Neige"] : m < 5 ? ["🌸", "Pétales"] : m < 8 ? ["✨", "Lucioles"] : ["🍂", "Feuilles"]; };
  const ambiance = () => {
    document.querySelectorAll(".evamb").forEach(x => x.remove());
    if (Core.get("event.amb") === false) return;
    const d = document.createElement("div"); d.className = "evamb";
    d.innerHTML = Array.from({ length: 14 }, () => `<i style="left:${Math.random() * 100}%;animation-duration:${8 + Math.random() * 8}s;animation-delay:-${Math.random() * 12}s;font-size:${12 + Math.random() * 14}px">${(window.evAmbEmoji ? window.evAmbEmoji() : SAISON()[0])}</i>`).join("");
    document.body.appendChild(d);
  };
  ambiance();
  const QUIZ = [["Combien de cartes dans un jeu classique ?", ["32 ou 52 (selon le jeu)", "40", "60"], 0], ["Quel jeu se joue avec des petits chevaux ?", ["Les dames", "Le ludo", "Le tarot"], 1], ["Au Yam’s, combien de dés lance-t-on ?", ["3", "5", "6"], 1], ["Combien de cases sur un échiquier ?", ["64", "81", "100"], 0], ["Au Uno, que fait la carte +2 ?", ["Inverse le sens", "Fait piocher 2 cartes", "Passe un tour"], 1], ["Combien de joueurs à la belote ?", ["2", "4", "6"], 1], ["Quelle couleur n’existe pas aux cartes ?", ["Cœur", "Trèfle", "Étoile"], 2], ["Combien de faces a un dé classique ?", ["6", "8", "12"], 0], ["Que vaut la dame de cœur au Président ?", ["Plus que le roi", "Moins que le roi", "Pareil que l’as"], 1], ["Que signifie « jouer atout » ?", ["Jouer sa meilleure couleur", "Jouer la couleur maîtresse", "Passer"], 1]];
  PAGES.question = () => { const s = Core.get("event.quizj") || {}, i = Math.floor(NOWMS() / 864e5) % QUIZ.length, q = QUIZ[i];
    return `<section class="card"><h2>🧠 Question du jour</h2><p><b>${q[0]}</b></p>${s.day === day() ? `<p>${s.ok ? "✅ Bravo !" : "❌ Raté, retente demain."} Bonnes réponses : ${s.n || 0}</p>` : q[1].map((x, k) => `<p><button data-x="rep" data-i="${k}">${x}</button></p>`).join("")}</section>`; };
  const SUCCES = [["Premier pas", () => badges().length >= 1], ["Collectionneur", () => badges().length >= 10], ["Habitué", () => badges().length >= 25], ["Légende", () => badges().length >= 50], ["Champion de Noël", () => badges().filter(b => NOEL.some(x => b.startsWith(x.split("|")[0]))).length >= 12], ["Chasseur de trésors", () => badges().some(b => /^(🏴|🐰)/.test(b))], ["Alchimiste", () => has(/^🧪/) >= 3], ["Fidèle", () => badges().some(b => /^(☄️|⚔️|🏅)/.test(b))], ["Chanceux", () => has(/^(🐉|🔮|🗝️|🌠|🦚|🧿|⚜️|🪙)/) >= 3], ["Invaincu", () => badges().some(b => b.startsWith("🏆 Vainqueur"))], ["Fêtard", () => has(/^(💘|🌱|🐟|🎵|🎆 Fête|🎃 Halloween|🎁 Réveillon|🥂)/) >= 3], ["Stratège", () => (Core.get("event.duel") || {}).v >= 5]];
  PAGES.succes = () => `<section class="card"><h2>🏅 Succès ${SUCCES.filter(s => s[1]()).length}/${SUCCES.length}</h2>${SUCCES.map(s => `<p>${s[1]() ? "✅" : "🔒"} <b>${s[0]}</b></p>`).join("")}</section>`;
  const GES = [["🪨", "Pierre"], ["📄", "Feuille"], ["✂️", "Ciseaux"]];
  PAGES.duel = () => { const d = Core.get("event.duel") || {};
    return `<section class="card"><h2>⚔️ Duel contre l’ordi</h2><div class="evg" style="grid-template-columns:repeat(3,1fr)">${GES.map((g, i) => `<button data-x="duel" data-i="${i}">${g[0]}</button>`).join("")}</div><div class="evroue" id="evdu">❔</div><p style="text-align:center" id="evdt">Victoires : ${d.v || 0} (5 = badge)</p></section>`; };
  onClick(ev => {
    const b = ev.target.closest("[data-x]");
    if (!b) return;
    const i = Number(b.dataset.i);
    if (b.dataset.x === "rep") { const q = QUIZ[Math.floor(NOWMS() / 864e5) % QUIZ.length], s = Core.get("event.quizj") || {}, ok = i === q[2];
      Core.set("event.quizj", { day: day(), ok, n: (s.n || 0) + (ok ? 1 : 0) }); if (ok) win("🧠 Quiz n°" + ((s.n || 0) + 1)); show("question"); }
    if (b.dataset.x === "duel") { const o = Math.floor(Math.random() * 3), d = Core.get("event.duel") || {}, g = (i - o + 3) % 3 === 1;
      if (g) { d.v = (d.v || 0) + 1; if (d.v === 5) win("⚔️ Maître du duel"); } Core.set("event.duel", d);
      document.getElementById("evdu").textContent = GES[o][0]; document.getElementById("evdt").textContent = (i === o ? "Égalité" : g ? "Gagné !" : "Perdu…") + " · Victoires : " + (d.v || 0); }
    if (b.dataset.x === "amb") { Core.set("event.amb", Core.get("event.amb") === false); ambiance(); show("evenements"); }
  });
  const GROUPES = [["🎉 Fêtes et saisons", [["livre", "📜", "Records"], ["evbilan", "🎬", "Mon année"], ["anniversaires", "🎂", "Anniversaires"], ["jours", "🗓️", "Jours spéciaux"], ["boss", "👹", "Boss du mois"]]],
    ["🎁 Collection", [["vestiaire", "🖼️", "Vestiaire"], ["album", "📒", "Album"], ["succes", "🏅", "Succès"], ["missions", "🎯", "Missions"]]],
    ["🎲 Jeux et défis", [["roue", "🎡", "Roue du jour"], ["defi", "⭐", "Défi du jour"], ["question", "🧠", "Question du jour"], ["duel", "⚔️", "Duel"], ["tournoi", "🏟️", "Tournoi"], ["choisir", "🤔", "On joue à quoi ?"], ["gage", "🎭", "Gage"]]]];
  const evp = PAGES.evenements;
  PAGES.evenements = () => evp().replace(/<nav class="evnav">.*?<\/nav>/s, GROUPES.map(g => `<h3 class="evh">${g[0]}</h3><nav class="evnav">${g[1].map(x => `<a href="#/${x[0]}"><span>${x[1]}</span>${x[2]}</a>`).join("")}</nav>`).join("")) +
    `<p style="text-align:center"><button data-x="amb">${Core.get("event.amb") === false ? "Activer" : "Couper"} l’ambiance ${SAISON()[0]}</button></p>`;
  document.head.insertAdjacentHTML("beforeend", `<style>.evamb{position:fixed;inset:0;pointer-events:none;z-index:1;overflow:hidden}.evamb i{position:absolute;top:-30px;font-style:normal;opacity:.7;animation:evf linear infinite}.evh{margin:18px 0 0}.evnav{grid-template-columns:repeat(3,1fr)!important}</style>`);
  if (["#/question", "#/succes", "#/duel"].includes(location.hash)) show(location.hash.slice(2));
  // ---------- Outils : sablier, lanceur, paris, lettre au Père Noël ----------
  let chrono = null;
  PAGES.sablier = () => `<section class="card"><h2>⏳ Sablier de tour</h2><div class="evroue" id="evs">30</div><div class="evg" style="grid-template-columns:repeat(4,1fr)">${[15, 30, 60, 120].map(n => `<button data-x="sab" data-i="${n}">${n}s</button>`).join("")}</div></section>`;
  PAGES.lanceur = () => `<section class="card"><h2>🎲 Lanceur</h2><div class="evroue" id="evl2">🎲</div><div class="evg" style="grid-template-columns:repeat(3,1fr)"><button data-x="de" data-i="6">Dé 6</button><button data-x="de" data-i="20">Dé 20</button><button data-x="de" data-i="2">Pile/Face</button></div><p><input id="evq" placeholder="Prénoms séparés par des virgules"><button data-x="tire">Tirer au sort</button></p></section>`;
  const P = () => Core.get("event.paris") || { p: {}, s: {} };
  PAGES.paris = () => { const d = P(), n = Object.keys(d.p).length;
    return `<section class="card"><h2>🔮 Paris entre amis</h2><p>Avant la partie, chacun devine le vainqueur.</p><input id="evpa" placeholder="Parieur"><input id="evpb" placeholder="Il parie sur…"><button data-x="pari">Parier</button>
      <p>${Object.entries(d.p).map(([a, b]) => `${E(a)} → ${E(b)}`).join("<br>") || "Aucun pari."}</p>${n ? `<input id="evpw" placeholder="Qui a gagné ?"><button data-x="verdict">Valider le résultat</button><button data-x="razp">Vider</button>` : ""}
      <h3>Points de voyant</h3><p>${Object.entries(d.s).sort((a, b) => b[1] - a[1]).map(([a, b]) => `${E(a)} : ${b}`).join("<br>") || "—"}</p></section>`; };
  PAGES.lettre = () => { const m = NOW().getMonth(), s = Core.get("event.lettre") || {};
    return `<section class="card"><h2>🎅 Lettre au Père Noël</h2>${m !== 10 && m !== 11 ? "<p>Le Père Noël ne reçoit le courrier qu’en novembre et décembre.</p>" : `<textarea id="evlt" rows="6" placeholder="Cher Père Noël…">${E(s.t || "")}</textarea><button data-x="lettre">${s.t ? "Mettre à jour" : "Envoyer au pôle Nord"}</button>${s.t ? "<p>✉️ Ta lettre est partie !</p>" : ""}`}</section>`; };
  onClick(ev => {
    const b = ev.target.closest("[data-x]");
    if (!b) return;
    const x = b.dataset.x, i = Number(b.dataset.i), v = id => document.getElementById(id).value.trim();
    if (x === "sab") { clearInterval(chrono); let t = i; const o = document.getElementById("evs"); o.textContent = t;
      chrono = setInterval(() => { t--; if (!document.getElementById("evs")) return clearInterval(chrono); o.textContent = t > 0 ? t : "⏰"; if (t <= 0) { clearInterval(chrono); if (navigator.vibrate) navigator.vibrate([300, 150, 300]); } }, 1000); }
    if (x === "de") document.getElementById("evl2").textContent = i === 2 ? hasard(["Pile", "Face"]) : 1 + Math.floor(Math.random() * i);
    if (x === "tire") { const l = v("evq").split(",").map(n => n.trim()).filter(Boolean); if (l.length) document.getElementById("evl2").textContent = hasard(l); }
    if (x === "pari") { const a = v("evpa"), c = v("evpb"); if (a && c) { const d = P(); d.p[a] = c; Core.set("event.paris", d); show("paris"); } }
    if (x === "razp") { const d = P(); d.p = {}; Core.set("event.paris", d); show("paris"); }
    if (x === "verdict") { const d = P(), g = Core.norm(v("evpw")); if (!g) return; Object.entries(d.p).forEach(([a, c]) => { if (Core.norm(c) === g) d.s[a] = (d.s[a] || 0) + 1; });
      d.p = {}; Core.set("event.paris", d); if (Object.values(d.s).some(n => n >= 3)) win("🔮 Grand voyant"); show("paris"); }
    if (x === "lettre") { const t = v("evlt"); if (t) { Core.set("event.lettre", { t }); win("✉️ Lettre au Père Noël " + NOW().getFullYear()); show("lettre"); } }
  });
  GROUPES.push(["🧰 Outils", [["sablier", "⏳", "Sablier"], ["lanceur", "🎲", "Lanceur"], ["paris", "🔮", "Paris"], ["lettre", "🎅", "Lettre Père Noël"]]]);
  if (["#/sablier", "#/lanceur", "#/paris", "#/lettre"].includes(location.hash)) show(location.hash.slice(2));
  // ---------- Rivalités, meilleur duo, sauvegarde et partage ----------
  const hist = async () => (await Core.list()).filter(p => p.fini && !p.coop && !p.teamOf && p.manches && p.joueurs.length > 1);
  const gagnant = p => { const rk = Core.rank(p, Core.totals(p)).rk, m = Math.min(...rk), w = rk.indexOf(m); return rk.filter(r => r === m).length > 1 ? -1 : w; };
  async function rival(a, b) {
    const all = await hist(), box = document.getElementById("evr2");
    if (!box) return;
    const noms = [...new Set(all.flatMap(p => p.joueurs))].sort(), pair = {};
    all.forEach(p => { const w = gagnant(p), n = p.joueurs.map(Core.norm); p.joueurs.forEach((x, i) => p.joueurs.forEach((y, j) => { if (i < j) { const k = [x, y].sort().join("|"); pair[k] = pair[k] || { n: 0, v: {} }; pair[k].n++; if (w === i || w === j) pair[k].v[p.joueurs[w]] = (pair[k].v[p.joueurs[w]] || 0) + 1; } })); });
    const duo = Object.entries(pair).sort((x, y) => y[1].n - x[1].n).slice(0, 3);
    a = a || noms[0]; b = b || noms[1];
    const s = a && b && pair[[a, b].sort().join("|")];
    const opt = (cur) => noms.map(x => `<option ${x === cur ? "selected" : ""}>${E(x)}</option>`).join("");
    box.innerHTML = `<select id="evra">${opt(a)}</select> ⚔️ <select id="evrb">${opt(b)}</select>` +
      (s ? `<p>${s.n} parties ensemble</p><p>🏆 ${E(a)} : <b>${s.v[a] || 0}</b> · ${E(b)} : <b>${s.v[b] || 0}</b></p>` : "<p>Pas encore de partie commune.</p>") +
      `<h3>💞 Meilleurs duos</h3>` + (duo.map(d => `<p>${d[0].split("|").map(E).join(" & ")} : ${d[1].n} parties</p>`).join("") || "<p>—</p>");
  }
  PAGES.rivalite = () => { setTimeout(rival); return `<section class="card"><h2>⚔️ Rivalités</h2><div id="evr2">Calcul…</div></section>`; };
  document.addEventListener("change", ev => { if (ev.target.id === "evra" || ev.target.id === "evrb") rival(document.getElementById("evra").value, document.getElementById("evrb").value); });
  const CLES = ["badges", "anniv", "cadre", "titre", "serie", "roue", "defi", "duel", "paris", "lettre", "coffres", "quizj", "tournoi", "amb", "cartes", "pack", "mem"];
  for (const id of EV.map(e => e[0])) for (const y of [NOW().getFullYear() - 1, NOW().getFullYear()]) CLES.push(id + "." + y);
  PAGES.evsauvegarde = () => `<section class="card"><h2>💾 Sauvegarde et partage</h2><p>🎁 ${badges().length} récompenses · ${bete()[1]} ${bete()[2]}</p><button data-x="partage">Partager ma collection</button><h3>Sauvegarde</h3><p>Copie ce texte pour garder tes récompenses en lieu sûr.</p><button data-x="export">Copier ma sauvegarde</button><textarea id="evsv" rows="3" hidden></textarea><p id="evsm"></p><p><small>Pour restaurer une sauvegarde, utilise le mode admin (zone dangereuse).</small></p></section>`;
  onClick(async ev => {
    const b = ev.target.closest("[data-x]");
    if (!b) return;
    const m = t => { const o = document.getElementById("evsm"); if (o) o.textContent = t; };
    if (b.dataset.x === "partage") { const t = `J’ai ${badges().length} récompenses sur ScoreMaster ! Mon compagnon : ${bete()[1]} ${bete()[2]}.`; try { navigator.share ? await navigator.share({ text: t }) : (await navigator.clipboard.writeText(t), m("Texte copié !")); } catch (e) { } }
    if (b.dataset.x === "export") { const o = {}; CLES.forEach(k => { const v = Core.get("event." + k); if (v !== undefined && v !== null) o[k] = v; }); try { await navigator.clipboard.writeText(JSON.stringify(o)); m("Sauvegarde copiée !"); } catch (e) { document.getElementById("evsv").value = JSON.stringify(o); m("Copie-la depuis la zone de texte."); } }
    if (b.dataset.x === "import") { if (!admin()) return; try { const o = JSON.parse(document.getElementById("evsv").value); let n = 0; Object.keys(o).filter(k => CLES.includes(k) && Object.prototype.hasOwnProperty.call(o, k)).forEach(k => { const v = propre(k, o[k]); if (v !== null) { Core.set("event." + k, v); n++; } }); m("Restauré : " + n + " éléments contrôlés."); habille(); } catch (e) { m("Sauvegarde invalide."); } }
  });
  const ann = PAGES.anniversaires;
  PAGES.anniversaires = () => { const t = NOW(), prochains = Object.entries(annivs()).map(([n, d]) => { let j = new Date(t.getFullYear(), Math.floor(d / 100) - 1, d % 100); if (j < new Date(t.getFullYear(), t.getMonth(), t.getDate())) j.setFullYear(t.getFullYear() + 1); return [n, Math.round((j - new Date(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5)]; }).sort((a, b) => a[1] - b[1]).slice(0, 3);
    return ann() + (prochains.length ? `<section class="card"><h2>⏰ Prochains</h2>${prochains.map(p => `<p>${E(p[0])} : ${p[1] ? "dans " + p[1] + " jour(s)" : "aujourd’hui 🎉"}</p>`).join("")}</section>` : ""); };
  GROUPES[0][1].push(["rivalite", "⚔️", "Rivalités"]);
  GROUPES[3][1].push(["evsauvegarde", "💾", "Sauvegarde"]);
  if (["#/rivalite", "#/evsauvegarde"].includes(location.hash)) show(location.hash.slice(2));
  // ---------- Boosters de cartes, calendrier des événements ----------
  const CARTES = [["🐱", "Chat", 0], ["🐶", "Chien", 0], ["🐰", "Lapin", 0], ["🦊", "Renard", 0], ["🐼", "Panda", 0], ["🐸", "Grenouille", 0], ["🐧", "Manchot", 0], ["🦉", "Hibou", 0], ["🐝", "Abeille", 0], ["🦋", "Papillon", 0], ["🐢", "Tortue", 0], ["🐬", "Dauphin", 0],
    ["🦁", "Lion", 1], ["🐯", "Tigre", 1], ["🦅", "Aigle", 1], ["🐺", "Loup", 1], ["🦈", "Requin", 1], ["🦚", "Paon", 1], ["🐘", "Éléphant", 1], ["🦒", "Girafe", 1],
    ["🦄", "Licorne", 2], ["🐲", "Dragon", 2], ["🦖", "T-Rex", 2], ["🧜", "Sirène", 2], ["🔥", "Phénix", 3], ["👑", "Roi des cartes", 3]];
  const RAR = ["Commune", "Rare", "Épique", "Légendaire"], POIDS = [70, 22, 7, 1];
  const tirer = () => { let r = Math.random() * 100, q = 0; while (q < 3 && r >= POIDS[q]) { r -= POIDS[q]; q++; } return hasard(CARTES.filter(c => c[2] === q)); };
  PAGES.cartes = () => { const col = Core.get("event.cartes") || {}, ok = (Core.get("event.pack") || {}) === day(), nb = CARTES.filter(c => col[c[1]]).length;
    return `<section class="card"><h2>🃏 Boosters de cartes</h2><p>Un booster de 3 cartes par jour. Collection : <b>${nb}/${CARTES.length}</b></p><div id="evpk" class="evroue">🎴</div><button data-x="pack" ${ok ? "disabled" : ""}>${ok ? "Reviens demain !" : "Ouvrir mon booster"}</button></section>
      <section class="card"><div class="evalbum">${CARTES.map(c => `<div class="${col[c[1]] ? "" : "non"}" style="${col[c[1]] ? "border-color:" + ["#94a3b8", "#38bdf8", "#a855f7", "#f59e0b"][c[2]] : ""}"><span>${c[0]}</span><small>${col[c[1]] ? c[1] + " ×" + col[c[1]] : "???"}</small></div>`).join("")}</div></section>`; };
  onClick(ev => {
    if (!ev.target.closest('[data-x="pack"]') || Core.get("event.pack") === day()) return;
    const col = { ...(Core.get("event.cartes") || {}) }, tir = [tirer(), tirer(), tirer()];
    tir.forEach(c => { col[c[1]] = (col[c[1]] || 0) + 1; if (c[2] === 3) win("🃏 Carte légendaire : " + c[1]); });
    Core.set("event.cartes", col); Core.set("event.pack", day());
    if (CARTES.every(c => col[c[1]])) win("🃏 Collection complète " + NOW().getFullYear());
    show("cartes"); confetti();
    document.getElementById("root").insertAdjacentHTML("afterbegin", `<section class="card"><h2>Ton booster</h2><div class="evalbum" style="grid-template-columns:repeat(3,1fr)">${tir.map(c => `<div style="border-color:${["#94a3b8", "#38bdf8", "#a855f7", "#f59e0b"][c[2]]}"><span>${c[0]}</span><small>${c[1]}<br>${RAR[c[2]]}</small></div>`).join("")}</div></section>`);
  });
  PAGES.calendrier = () => { const t = NOW(), auj = md(t), an = t.getFullYear();
    const jours = e => Math.round((new Date(an + (e[3] <= auj && !(auj >= e[3] && auj <= e[4]) ? 1 : 0), Math.floor(e[3] / 100) - 1, e[3] % 100) - new Date(an, t.getMonth(), t.getDate())) / 864e5);
    return `<section class="card"><h2>📅 Calendrier des événements</h2>${EV.map(e => { const actif = auj >= e[3] && auj <= e[4]; return `<p>${e[1]} <b>${E(e[2])}</b><br><small>${e[3] % 100}/${Math.floor(e[3] / 100)} → ${e[4] % 100}/${Math.floor(e[4] / 100)} · ${actif ? "🟢 En cours !" : "dans " + jours(e) + " jour(s)"}</small></p>`; }).join("")}</section>`; };
  GROUPES[0][1].push(["calendrier", "📅", "Calendrier"]);
  GROUPES[1][1].push(["cartes", "🃏", "Boosters"]);
  if (["#/cartes", "#/calendrier"].includes(location.hash)) show(location.hash.slice(2));
  // ---------- Mémoire, blague du jour ----------
  let mem = null;
  const memHtml = () => `<p>Coups : <b>${mem.moves}</b> · Record : <b>${(Core.get("event.mem") || {}).best || "—"}</b></p><div class="evg">${mem.c.map((x, i) => `<button data-x="mem" data-i="${i}" ${mem.f.has(i) ? 'class="done" disabled' : ""}>${mem.f.has(i) || mem.o.includes(i) ? x : "❓"}</button>`).join("")}</div>${mem.f.size === mem.c.length ? `<p style="text-align:center"><b>Bravo, en ${mem.moves} coups !</b></p>` : ""}`;
  PAGES.memoire = () => { mem = { c: [..."🐱🐶🦊🐼🐸🦉🐝🦋"].flatMap(x => [x, x]).sort(() => Math.random() - .5), o: [], f: new Set(), moves: 0, lock: false }; return `<section class="card"><h2>🧩 Mémoire</h2><div id="evm2">${memHtml()}</div><button data-x="mrej">Rejouer</button></section>`; };
  const BLAGUES = [["Que dit un 0 à un 8 ?", "Jolie ceinture !"], ["Pourquoi les plongeurs plongent-ils en arrière ?", "Sinon ils tomberaient dans le bateau."], ["Quel est le comble pour un joueur de cartes ?", "Perdre la face."], ["Que fait un dé qui a perdu ?", "Il passe son tour… de rôle."], ["Pourquoi le joueur de belote est-il toujours calme ?", "Il a de l’atout."], ["Que dit un fantôme à la fin de la partie ?", "C’était à se rouler… en boule de drap !"], ["Quel jeu est toujours en retard ?", "Le Monopoly : il passe toujours par la case départ."], ["Comment appelle-t-on un joueur d’échecs qui triche ?", "Un roque-fort."], ["Pourquoi les cartes sont-elles fatiguées ?", "Elles se font battre toute la soirée."], ["Que dit le joueur de Yam’s en rentrant ?", "J’ai fait un carré, je suis au calme !"]];
  PAGES.blague = () => { const b = BLAGUES[Math.floor(NOWMS() / 864e5) % BLAGUES.length]; return `<section class="card"><h2>😄 Blague du jour</h2><p style="font-size:18px"><b>${b[0]}</b></p><button data-x="rep2">Voir la réponse</button><p id="evrp" style="font-size:18px"></p></section>`; };
  onClick(ev => {
    const b = ev.target.closest("[data-x]");
    if (!b) return;
    const x = b.dataset.x, i = Number(b.dataset.i);
    if (x === "rep2") document.getElementById("evrp").textContent = BLAGUES[Math.floor(NOWMS() / 864e5) % BLAGUES.length][1];
    if (x === "mrej") show("memoire");
    if (x === "mem" && mem && !mem.lock && !mem.o.includes(i) && !mem.f.has(i)) {
      mem.o.push(i);
      if (mem.o.length === 2) {
        mem.moves++;
        const [a, c] = mem.o;
        if (mem.c[a] === mem.c[c]) { mem.f.add(a); mem.f.add(c); mem.o = []; if (mem.f.size === mem.c.length) { const r = Core.get("event.mem") || {}; if (!r.best || mem.moves < r.best) Core.set("event.mem", { best: mem.moves }); win("🧩 Mémoire en " + mem.moves + " coups"); } }
        else { mem.lock = true; setTimeout(() => { mem.o = []; mem.lock = false; const z = document.getElementById("evm2"); if (z) z.innerHTML = memHtml(); }, 800); }
      }
      document.getElementById("evm2").innerHTML = memHtml();
    }
  });
  GROUPES[2][1].push(["memoire", "🧩", "Mémoire"], ["blague", "😄", "Blague du jour"]);
  if (["#/memoire", "#/blague"].includes(location.hash)) show(location.hash.slice(2));
  // ---------- Recherche et pages récentes dans le menu ----------
  const TOUTES = () => GROUPES.flatMap(g => g[1]);
  const recents = () => (Core.get("event.recent") || []).map(id => TOUTES().find(x => x[0] === id)).filter(Boolean);
  const noter = () => { const id = location.hash.slice(2); if (!TOUTES().some(x => x[0] === id)) return; Core.set("event.recent", [id, ...(Core.get("event.recent") || []).filter(x => x !== id)].slice(0, 4)); };
  addEventListener("hashchange", noter); noter();
  const evp2 = PAGES.evenements;
  PAGES.evenements = () => evp2().replace(/<h3 class="evh">/, `<input id="evsearch" placeholder="🔍 Chercher (roue, cartes, boss…)" autocomplete="off">${recents().length ? `<h3 class="evh">🕘 Récents</h3><nav class="evnav evrec">${recents().map(x => `<a href="#/${x[0]}"><span>${x[1]}</span>${x[2]}</a>`).join("")}</nav>` : ""}<h3 class="evh">`);
  document.addEventListener("input", ev => {
    if (ev.target.id !== "evsearch") return;
    const q = Core.norm(ev.target.value);
    document.querySelectorAll(".evnav:not(.evrec) a").forEach(a => { a.style.display = !q || Core.norm(a.textContent).includes(q) ? "" : "none"; });
  });
  // ---------- Niveau et expérience ----------
  const xp = () => badges().length * 10 + Object.keys(Core.get("event.cartes") || {}).length * 5 + ((Core.get("event.defi") || {}).n || 0) * 3 + ((Core.get("event.serie") || {}).n || 0) * 2;
  const niveau = () => Math.floor(Math.sqrt(xp() / 15)) + 1;
  const seuil = n => Math.ceil(15 * (n - 1) * (n - 1));
  const PALIERS = { 3: "🌱 Niveau 3", 5: "🌟 Niveau 5", 8: "💫 Niveau 8", 10: "🔱 Niveau 10", 15: "👑 Niveau 15" };
  const barre = () => { const n = niveau(); Object.keys(PALIERS).filter(k => n >= k).forEach(k => win(PALIERS[k]));
    const a = seuil(n), b = seuil(n + 1), p = Math.round((xp() - a) / (b - a) * 100), t = titre();
    return `<section class="card"><h2>${rang(n)[1]} ${rang(n)[2]} · Niveau ${n}${t ? " · " + E(t[0]) : ""}</h2><progress max="100" value="${p}" style="width:100%;height:14px"></progress><p style="text-align:center">${xp()} XP · encore ${b - xp()} XP pour le niveau ${n + 1}</p></section>`; };
  const evp3 = PAGES.evenements;
  PAGES.evenements = () => barre() + evp3();
  // ---------- Finitions : retour, notifications, sécurité, accessibilité ----------
  function toast(t) {
    document.querySelectorAll(".evtoast").forEach(x => x.remove());
    const d = document.createElement("div"); d.className = "evtoast"; d.setAttribute("role", "status"); d.textContent = "🎁 Nouvelle récompense : " + t;
    document.body.appendChild(d); setTimeout(() => d.remove(), 3200);
    if (navigator.vibrate) navigator.vibrate(60);
  }
  const dispos = () => { let n = 0; const d = day(), m = NOW().getMonth();
    if ((Core.get("event.roue") || {}).day !== d) n++;
    if ((Core.get("event.defi") || {}).day !== d) n++;
    if ((Core.get("event.quizj") || {}).day !== d) n++;
    if (Core.get("event.pack") !== d) n++;
    if (m === 11 && NOW().getDate() <= 24 && !((get("noel").o || []).includes(NOW().getDate() - 1))) n++;
    return n; };
  const majPuce = () => { chip.dataset.n = dispos(); };
  majPuce(); addEventListener("hashchange", majPuce); onClick(() => setTimeout(majPuce, 50));
  const sauf = ["evenements"];
  GROUPES.flatMap(g => g[1]).map(x => x[0]).concat(sauf).forEach(id => {
    const orig = PAGES[id]; if (!orig) return;
    PAGES[id] = () => { try { return (id === "evenements" ? "" : '<a class="evback" href="#/evenements">← Événement</a>') + orig(); } catch (e) { return '<a class="evback" href="#/evenements">← Événement</a><section class="card"><p>Oups, cette page a eu un souci. Réessaie dans un instant.</p></section>'; } };
  });
  document.head.insertAdjacentHTML("beforeend", `<style>.evtoast{position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:120;max-width:90%;padding:12px 18px;border-radius:99px;font-weight:700;color:#fff;background:linear-gradient(90deg,#e11d48,#f59e0b);box-shadow:0 6px 20px #0008;animation:evd .3s ease-out}@keyframes evd{from{opacity:0;transform:translate(-50%,-20px)}}
.evback{display:inline-block;margin:6px 0 12px;padding:8px 16px;border-radius:99px;text-decoration:none;font-weight:700;color:#fff;background:#4f46e5}
.evchip[data-n]:not([data-n="0"])::before{content:"🔔 " attr(data-n) " · "}
#root button:focus-visible,.evnav a:focus-visible,.evback:focus-visible{outline:3px solid #fde047;outline-offset:2px}
@media (prefers-reduced-motion:reduce){.evamb{display:none}.evamb i,.evconf i,.evpet,.evroue,.evframes i,.evbar i,.evframed .av:has(.evme)::after{animation:none!important}}</style>`);
  // ---------- Carnet de soirée, bonus de week-end ----------
  const carnet = () => Core.get("event.carnet") || [];
  PAGES.carnet = () => `<section class="card"><h2>📓 Carnet de soirée</h2><p>Note tes meilleurs moments de jeu.</p><textarea id="evcn" rows="3" maxlength="300" placeholder="Ce soir : fou rire à la belote…"></textarea><button data-x="carnet">Ajouter</button></section>` +
    (carnet().length ? `<section class="card">${carnet().map((c, i) => `<p><small>${E(c.d)}</small><br>${E(c.t)} <button data-x="cdel" data-i="${i}">✕</button></p>`).join("")}</section>` : "");
  onClick(ev => {
    const b = ev.target.closest("[data-x]");
    if (!b || !["carnet", "cdel"].includes(b.dataset.x)) return;
    let l = carnet().slice();
    if (b.dataset.x === "carnet") { const t = document.getElementById("evcn").value.trim(); if (!t) return; l.unshift({ d: NOW().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }), t }); l = l.slice(0, 30); if (l.length === 5) win("📓 Chroniqueur"); }
    else l.splice(Number(b.dataset.i), 1);
    Core.set("event.carnet", l); show("carnet");
  });
  const wk = NOW(), sem = String(lundi().getTime());
  if ((wk.getDay() === 0 || wk.getDay() === 6) && Core.get("event.weekend") !== sem) { Core.set("event.weekend", sem); win("🏖️ Week-end du " + wk.toLocaleDateString("fr-FR")); }
  CLES.push("carnet", "weekend");
  GROUPES[3][1].push(["carnet", "📓", "Carnet"]);
  { const orig = PAGES.carnet; PAGES.carnet = () => { try { return '<a class="evback" href="#/evenements">← Événement</a>' + orig(); } catch (e) { return "<p>Oups, réessaie.</p>"; } }; }
  if (location.hash === "#/carnet") show("carnet");
  // ---------- Gros pack de contenu : cadres, titres, rangs, ambiances, compagnons, cartes... ----------
  const nv = n => () => niveau() >= n;
  [["bois", "🪵 Bois", 2, "#92400e,#d97706,#92400e"], ["menthe", "🍃 Menthe", 3, "#6ee7b7,#059669,#6ee7b7"], ["rose", "🌺 Rose", 4, "#f9a8d4,#be185d,#f9a8d4"], ["soleil", "🌞 Soleil", 6, "#fde047,#f97316,#fde047"], ["glace", "🧊 Glace", 7, "#bae6fd,#fff,#38bdf8,#bae6fd"],
    ["foret", "🌲 Forêt", 9, "#14532d,#4ade80,#14532d"], ["rubis", "❤️ Rubis", 11, "#7f1d1d,#f87171,#7f1d1d"], ["saphir", "💙 Saphir", 12, "#1e3a8a,#60a5fa,#1e3a8a"], ["emeraude", "💚 Émeraude", 13, "#064e3b,#34d399,#064e3b"], ["neon", "🟣 Néon", 14, "#f0abfc,#22d3ee,#f0abfc"],
    ["aurore", "🌌 Aurore", 16, "#22d3ee,#a855f7,#4ade80,#22d3ee"], ["eclair", "⚡ Éclair", 18, "#fde047,#1e1b4b,#fde047"], ["diamant", "💎 Diamant", 20, "#e0f2fe,#a5f3fc,#fff,#c4b5fd,#e0f2fe"], ["cosmos", "🪐 Cosmos", 25, "#0f172a,#7c3aed,#f472b6,#0f172a"], ["dragon", "🐉 Dragon", 30, "#7f1d1d,#f59e0b,#16a34a,#7f1d1d"],
    ["royal", "👸 Royal", 35, "#fde68a,#7c3aed,#fde68a,#7c3aed"], ["infini", "♾️ Infini", 40, "red,orange,yellow,lime,cyan,blue,magenta,red"]]
    .forEach(c => CADRES.push([c[0], c[1], "niveau " + c[2], nv(c[2]), c[3]]));
  [["Curieux", 1], ["Apprenti", 2], ["Joueur du dimanche", 5], ["Joueur assidu", 7], ["Pro des fêtes", 15], ["Expert", 25], ["Maître", 30], ["Grand maître", 45], ["Roi des jeux", 70], ["Empereur", 90], ["Dieu du jeu", 120], ["Immortel", 160], ["Mythique", 200]].forEach(t => TITRES.push(t));
  TITRES.sort((a, b) => a[1] - b[1]);
  Object.assign(PALIERS, { 2: "🌿 Niveau 2", 4: "🌼 Niveau 4", 6: "🔆 Niveau 6", 12: "💎 Niveau 12", 20: "🌠 Niveau 20", 25: "🪐 Niveau 25", 30: "🐲 Niveau 30", 40: "♾️ Niveau 40", 50: "🏛️ Niveau 50" });
  const RANGS = [[1, "🪵", "Novice"], [3, "🥉", "Apprenti"], [5, "🥈", "Joueur"], [8, "🥇", "Expert"], [12, "💎", "Maître"], [16, "🏆", "Champion"], [20, "👑", "Légende"], [30, "🌟", "Mythe"], [40, "♾️", "Éternel"]];
  const rang = n => RANGS.filter(r => n >= r[0]).pop();
  BETES.push([80, "🦕", "Titan"], [100, "🌈", "Esprit arc-en-ciel"], [130, "🪐", "Gardien des étoiles"]);
  CARTES.push(["🐙", "Pieuvre", 0], ["🦀", "Crabe", 0], ["🐌", "Escargot", 0], ["🐞", "Coccinelle", 0], ["🦆", "Canard", 0], ["🐓", "Coq", 0], ["🐷", "Cochon", 0], ["🦔", "Hérisson", 0], ["🦘", "Kangourou", 1], ["🦓", "Zèbre", 1], ["🐻‍❄️", "Ours polaire", 1], ["🦩", "Flamant", 1], ["🦜", "Perroquet", 1], ["🧞", "Génie", 2], ["🧙", "Magicien", 2], ["🐉", "Dragon d’or", 3], ["🌌", "Galaxie", 3]);
  LOTS.push("🍎 Pomme", "🍓 Fraise", "🥐 Croissant", "🎯 Cible", "🎻 Violon", "🚁 Hélicoptère", "🏆 Trophée", "🛡️ Bouclier", "⚔️ Épée", "🧸 Nounours", "🪁 Cerf-volant", "🎨 Palette", "📚 Livres", "🔭 Télescope", "🚲 Vélo", "🍿 Pop-corn", "🥁 Tambour", "🛶 Canoë", "🏝️ Île", "🌋 Volcan");
  RARES.push("🏺 Vase ancien", "📜 Parchemin secret", "💍 Anneau magique", "🧬 Fossile", "🪬 Talisman", "🛞 Roue du destin");
  SUCCES.push(["Roi des cartes", () => Object.keys(Core.get("event.cartes") || {}).length >= 20], ["Collection d’or", () => Object.keys(Core.get("event.cartes") || {}).length >= CARTES.length], ["Niveau 10", () => niveau() >= 10], ["Niveau 25", () => niveau() >= 25], ["Sérieux", () => ((Core.get("event.defi") || {}).n || 0) >= 10], ["Savant", () => ((Core.get("event.quizj") || {}).n || 0) >= 5], ["Mémoire d’éléphant", () => ((Core.get("event.mem") || {}).best || 99) <= 12], ["Chroniqueur", () => carnet().length >= 5], ["Rêveur", () => badges().some(b => b.startsWith("✉️"))], ["Roi de la roue", () => LOTS.filter(l => badges().some(b => b.startsWith(l + " "))).length >= 10]);
  QUIZ.push(["Quel jeu utilise des dominos ?", ["Le mah-jong", "Le mexican train", "Le Uno"], 1], ["Combien de points vaut un as au blackjack ?", ["1 ou 11", "10", "5"], 0], ["Quelle pièce se déplace en L aux échecs ?", ["Le fou", "Le cavalier", "La tour"], 1], ["Au Scrabble, quelle lettre vaut 10 points ?", ["Z", "A", "E"], 0], ["Combien de dés au Petits chevaux ?", ["1", "2", "3"], 0], ["Quel jeu s’appelle aussi « Mille Bornes » ?", ["Un jeu de cartes", "Un jeu de dés", "Un jeu de plateau"], 0]);
  BLAGUES.push(["Pourquoi le roi n’aime-t-il pas les échecs ?", "Parce qu’il finit toujours mat."], ["Que dit un joueur de poker fatigué ?", "Je me couche."], ["Quel est le jeu préféré des chats ?", "Le Mistigri."], ["Pourquoi le dé est-il toujours content ?", "Il a de la chance à chaque tour."], ["Quel jeu se joue en silence ?", "Le Memory, mais personne ne s’en souvient."]);
  GAGES.push("Parle comme un robot 2 minutes", "Fais le tour de la table en marchant en crabe", "Invente un slogan pour le jeu", "Dessine le vainqueur en 20 secondes", "Fais une déclaration d’amour à un objet", "Prends la voix d’un présentateur télé");
  DEFIS2.push("Fais un compliment sincère à chaque joueur", "Gagne une manche en restant debout", "Joue une partie avec une règle inventée", "Propose un jeu à quelqu’un qui hésite", "Range le jeu seul après la partie");
  JOURS.push([501, "🌼", "Fête du muguet"], [1111, "🕊️", "Armistice"], [1101, "🕯️", "Toussaint"], [1217, "🎄", "Veillée de Noël"]);
  JEUX.push(["Mille Bornes", 2, 6], ["Dobble", 2, 8], ["Scrabble", 2, 4], ["Bonne paye", 2, 6], ["Cartes à mémoriser", 2, 5], ["Poker", 2, 9], ["Mistigri", 3, 8], ["Mölkky", 2, 8]);
  // Ambiances
  const AMBS = [["auto", "🔄", "Selon la saison", 1], ["neige", "❄️", "Neige", 1], ["petales", "🌸", "Pétales", 1], ["lucioles", "✨", "Lucioles", 2], ["feuilles", "🍂", "Feuilles", 3], ["etoiles", "⭐", "Étoiles", 4], ["bulles", "🫧", "Bulles", 5], ["coeurs", "💖", "Cœurs", 6], ["fantomes", "👻", "Fantômes", 8], ["pluie", "💧", "Pluie", 10], ["confettis", "🎉", "Confettis", 12], ["flammes", "🔥", "Flammes", 15], ["licornes", "🦄", "Licornes", 20], ["galaxie", "🪐", "Galaxie", 25], ["dragons", "🐉", "Dragons", 30]];
  window.evAmbEmoji = () => { const a = AMBS.find(x => x[0] === Core.get("event.ambid")); return a && a[0] !== "auto" && (niveau() >= a[3] || owned("a:" + a[0])) ? a[1] : SAISON()[0]; };
  PAGES.ambiances = () => `<section class="card"><h2>🎨 Ambiances</h2><p>Niveau ${niveau()}. Choisis les particules qui flottent dans l’appli.</p><div class="evg" style="grid-template-columns:repeat(3,1fr)">${AMBS.map((a, i) => `<button data-x="amb2" data-i="${i}" ${(niveau() < a[3] && !owned("a:" + a[0])) ? "disabled" : ""} class="${(Core.get("event.ambid") || "auto") === a[0] ? "done" : ""}" style="aspect-ratio:auto;padding:8px;font-size:15px">${a[1]}<br><small>${(niveau() < a[3] && !owned("a:" + a[0])) ? (a[3] > 90 ? "🔒 boutique" : "🔒 niv. " + a[3]) : a[2]}</small></button>`).join("")}</div></section>`;
  onClick(ev => { const b = ev.target.closest('[data-x="amb2"]'); if (!b) return; Core.set("event.ambid", AMBS[Number(b.dataset.i)][0]); ambiance(); show("ambiances"); });
  CLES.push("ambid", "mem", "carnet");
  GROUPES[1][1].push(["ambiances", "🎨", "Ambiances"]);
  { const o = PAGES.ambiances; PAGES.ambiances = () => { try { return '<a class="evback" href="#/evenements">← Événement</a>' + o(); } catch (e) { return "<p>Oups, réessaie.</p>"; } }; }
  ambiance();
  if (location.hash === "#/ambiances") show("ambiances");
  // ---------- Événements éclair (bonus) ----------
  const bk = id => "event.bonus." + id + "." + NOW().getFullYear();
  const bget = id => Core.get(bk(id)) || {};
  const NOTES = [262, 294, 330, 349, 392, 440, 494, 523];
  const CHOCO = [["🍫 Chocolat noir", "Un cœur solide comme ton esprit d’équipe."], ["🥛 Chocolat au lait", "Tu rends chaque partie plus douce."], ["🤍 Chocolat blanc", "Un peu de magie dans ta journée."], ["🍓 Fraise enrobée", "Tu es la star de la soirée."], ["🌰 Praliné", "Un secret : tu es meilleur(e) que tu ne le crois."], ["🍊 Orangette", "Une idée vive, comme tes coups de génie."], ["🥜 Noisette", "Tu mérites une revanche… et une victoire."], ["💝 Cœur en sucre", "Les meilleurs jeux se jouent à plusieurs."]];
  const FARCES = ["Tu as gagné… un poisson en papier 🐟", "Récompense : une médaille en chocolat (imaginaire) 🥇", "Attention : ton compagnon a changé de tête (non)", "Bravo, tu as cliqué sur le bouton !", "Mission accomplie : rien. C’est parfait.", "Un poisson s’est caché dans l’appli. Il est parti."];
  const BONUS = [
    ["choco", "💘", "Boîte de chocolats", 207, 214, s => `<p>Un chocolat par jour avec un petit mot doux.</p><div class="evg">${CHOCO.map((c, i) => `<button data-x="choc" data-i="${i}" class="${(s.o || []).includes(i) ? "done" : ""}" ${(s.o || []).includes(i) || s.day === day() ? "disabled" : ""}>${(s.o || []).includes(i) ? c[0].split(" ")[0] : "🎁"}</button>`).join("")}</div><p>${s.last != null ? `<b>${CHOCO[s.last][0]}</b><br>${CHOCO[s.last][1]}` : ""}</p>`],
    ["farce", "🐟", "Poisson d’avril", 328, 401, s => `<p>Ne clique pas sur le gros bouton… ou fais-le.</p><button data-x="farce">🎣 Ne pas cliquer</button><p>${s.t ? E(s.t) : ""}</p><p>Farces : ${s.n || 0}/5</p>`],
    ["piano", "🎵", "Fête de la musique", 618, 621, s => `<p>Joue des notes ! 30 notes = badge.</p><div class="evg" style="grid-template-columns:repeat(4,1fr)">${NOTES.map((n, i) => `<button data-x="note" data-i="${i}">${["Do", "Ré", "Mi", "Fa", "Sol", "La", "Si", "Do"][i]}</button>`).join("")}</div><p id="evn2">Notes jouées : ${s.n || 0}/30</p>`],
    ["feu", "🎆", "Feu d’artifice", 710, 714, s => `<p>Touche le ciel pour lancer des feux ! 30 feux = badge.</p><div id="evfx" data-x="feu" style="position:relative;height:240px;border-radius:16px;background:linear-gradient(#0f172a,#1e1b4b);overflow:hidden"></div><p id="evn2">Feux lancés : ${s.n || 0}/30</p>`],
    ["hantee", "🏚️", "Maison hantée", 1024, 1031, s => `<p>Une porte par jour : bonbon ou sortilège ?</p><div class="evg" style="grid-template-columns:repeat(3,1fr)">${[0, 1, 2, 3, 4, 5].map(i => `<button data-x="porte" data-i="${i}" ${s.day === day() ? "disabled" : ""}>🚪</button>`).join("")}</div><p>🍬 Bonbons : ${s.b || 0}/6 · 👻 Sortilèges : ${s.g || 0}</p><p>${s.t ? E(s.t) : ""}</p>`]
  ];
  const bonusActif = () => BONUS.filter(b => md(NOW()) >= b[3] && md(NOW()) <= b[4]);
  PAGES.bonus = () => { const a = bonusActif(); return a.length ? a.map(b => `<section class="card"><h2>${b[1]} ${b[2]}</h2>${b[5](bget(b[0]))}</section>`).join("") : `<section class="card"><h2>⚡ Événements éclair</h2><p>Aucun pour l’instant. Prochains :</p>${BONUS.map(b => `<p>${b[1]} <b>${b[2]}</b><br><small>du ${b[3] % 100}/${Math.floor(b[3] / 100)} au ${b[4] % 100}/${Math.floor(b[4] / 100)}</small></p>`).join("")}</section>`; };
  onClick(ev => {
    const el = ev.target.closest("[data-x]");
    if (!el) return;
    const x = el.dataset.x, i = Number(el.dataset.i), id = { choc: "choco", farce: "farce", note: "piano", feu: "feu", porte: "hantee" }[x];
    if (!id || !bonusActif().some(b => b[0] === id)) return;
    const s = bget(id), an = " " + NOW().getFullYear();
    if (x === "choc") { s.o = [...(s.o || []), i]; s.last = i; s.day = day(); win(CHOCO[i][0] + an); if (s.o.length === 8) win("💘 Cœur en or" + an); }
    if (x === "farce") { s.n = (s.n || 0) + 1; s.t = hasard(FARCES); if (s.n === 5) win("🐟 Farceur" + an); }
    if (x === "note") { s.n = (s.n || 0) + 1; try { const c = new (window.AudioContext || window.webkitAudioContext)(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = NOTES[i]; o.connect(g); g.connect(c.destination); g.gain.setValueAtTime(.2, c.currentTime); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + .6); o.start(); o.stop(c.currentTime + .6); } catch (e) { } if (s.n === 30) win("🎹 Pianiste" + an); }
    if (x === "feu") { s.n = (s.n || 0) + 1; try { const r = el.getBoundingClientRect(), f = document.createElement("span"); f.textContent = hasard(["🎆", "🎇", "✨"]); f.style.cssText = `position:absolute;font-size:34px;left:${ev.clientX - r.left - 15}px;top:${ev.clientY - r.top - 15}px;animation:evd .6s`; el.appendChild(f); } catch (e) { } if (s.n === 30) win("🎆 Artificier" + an); }
    if (x === "porte") { s.day = day(); if (Math.random() < .65) { s.b = (s.b || 0) + 1; s.t = "🍬 Un bonbon !"; if (s.b === 6) win("🎃 Roi des bonbons" + an); } else { s.g = (s.g || 0) + 1; s.t = "👻 Un sortilège : " + hasard(GAGES); } }
    Core.set(bk(id), s);
    if (x === "note" || x === "feu") { const o = document.getElementById("evn2"); if (o) o.textContent = (x === "note" ? "Notes jouées : " : "Feux lancés : ") + s.n + "/30"; } else show("bonus");
  });
  { const o = PAGES.bonus; PAGES.bonus = () => { try { return '<a class="evback" href="#/evenements">← Événement</a>' + o(); } catch (e) { return "<p>Oups, réessaie.</p>"; } }; }
  GROUPES[0][1].unshift(["bonus", "⚡", "Événements éclair"]);
  ["choco", "farce", "piano", "feu", "hantee"].forEach(id => [NOW().getFullYear() - 1, NOW().getFullYear()].forEach(y => CLES.push("bonus." + id + "." + y)));
  if (bonusActif().length) { chip.textContent = bonusActif()[0][1] + " Événement"; }
  { const o = PAGES.evenements; PAGES.evenements = () => (bonusActif().length ? `<a class="evback" href="#/bonus" style="display:block;text-align:center">⚡ ${bonusActif()[0][1]} ${E(bonusActif()[0][2])} : c’est maintenant !</a>` : "") + o(); }
  if (location.hash === "#/bonus") show("bonus");
  // ---------- Quêtes de saison et guide ----------
  const saisonNom = () => { const m = NOW().getMonth(); return m === 11 || m < 2 ? 0 : m < 5 ? 1 : m < 8 ? 2 : 3; };
  const NOMSAI = [["⛄", "Hiver"], ["🌸", "Printemps"], ["☀️", "Été"], ["🍂", "Automne"]];
  const QUETES = [
    [["Ouvrir 12 cases de l’Avent", () => (get("noel").o || []).length >= 12], ["Sceller la capsule du Nouvel An", () => !!get("nouvel").t], ["Réussir 5 crêpes", () => (get("crepe").n || 0) >= 5], ["Envoyer ta lettre au Père Noël", () => !!(Core.get("event.lettre") || {}).t]],
    [["Trouver 6 œufs", () => (get("oeufs").d || []).length >= 6], ["Avoir 10 cartes différentes", () => Object.keys(Core.get("event.cartes") || {}).length >= 10], ["Atteindre le niveau 5", () => niveau() >= 5], ["Réussir 3 défis du jour", () => ((Core.get("event.defi") || {}).n || 0) >= 3]],
    [["Creuser 10 cases du trésor", () => (get("tresor").o || []).length >= 10], ["Jouer 1 note au piano ou 1 feu d’artifice", () => (bget("piano").n || 0) + (bget("feu").n || 0) > 0], ["Gagner 5 objets à la roue", () => LOTS.filter(l => badges().some(b => b.startsWith(l + " "))).length >= 5], ["Finir une partie de mémoire", () => !!(Core.get("event.mem") || {}).best]],
    [["Préparer 3 potions", () => (get("chaudron").found || []).length >= 3], ["Ouvrir une porte de la maison hantée", () => (bget("hantee").b || 0) + (bget("hantee").g || 0) > 0], ["Ouvrir 3 coffres", () => (Core.get("event.coffres") || 0) >= 3], ["Avoir 15 récompenses", () => badges().length >= 15]]
  ];
  PAGES.quetes = () => { const s = saisonNom(), q = QUETES[s], ok = q.filter(x => x[1]()).length;
    if (ok === q.length) win("🏅 Saison " + NOMSAI[s][1] + " " + NOW().getFullYear());
    return `<section class="card"><h2>${NOMSAI[s][0]} Quêtes de saison : ${NOMSAI[s][1]}</h2><p>Termine les 4 quêtes pour un badge de saison.</p>${q.map(x => `<p>${x[1]() ? "✅" : "⬜"} ${x[0]}</p>`).join("")}<progress max="4" value="${ok}" style="width:100%;height:12px"></progress><p style="text-align:center">${ok}/4</p></section>`; };
  PAGES.evguide = () => `<section class="card"><h2>❓ Guide des événements</h2>
    <p>🎄 <b>Événement principal</b> : en haut de la page, change selon la période de l’année (Avent en décembre, chasse aux œufs au printemps…).</p>
    <p>⚡ <b>Événements éclair</b> : de courtes fêtes (Saint-Valentin, Poisson d’avril, Fête de la musique, 14 juillet, Halloween).</p>
    <p>🎁 <b>Récompenses</b> : chaque badge te donne de l’expérience, fait grandir ton compagnon et débloque des bordures, titres et ambiances.</p>
    <p>🔔 Le chiffre sur le bouton « Événement » indique ce qu’il te reste à faire aujourd’hui.</p>
    <p>💾 Pense à faire une <b>sauvegarde</b> dans Outils avant de changer de téléphone.</p></section>
    <section class="card"><h2>📊 Mon tableau de bord</h2><p>🎁 ${badges().length} récompenses · ⚡ niveau ${niveau()} (${xp()} XP)<br>🃏 ${Object.keys(Core.get("event.cartes") || {}).length}/${CARTES.length} cartes · 🧰 ${Core.get("event.coffres") || 0} coffres<br>🏅 ${SUCCES.filter(s => s[1]()).length}/${SUCCES.length} succès · 🔥 série ${(Core.get("event.serie") || {}).n || 1} j</p></section>`;
  [["quetes"], ["evguide"]].forEach(([id]) => { const o = PAGES[id]; PAGES[id] = () => { try { return '<a class="evback" href="#/evenements">← Événement</a>' + o(); } catch (e) { return "<p>Oups, réessaie.</p>"; } }; });
  GROUPES[1][1].unshift(["quetes", "🧭", "Quêtes de saison"]);
  GROUPES[3][1].push(["evguide", "❓", "Guide"]);
  if (["#/quetes", "#/evguide"].includes(location.hash)) show(location.hash.slice(2));
  // ---------- Réglages ----------
  const opts = () => Object.assign({ son: false, vib: true, conf: true, toast: true }, Core.get("event.opts") || {});
  const carillon = () => { try { const c = new (window.AudioContext || window.webkitAudioContext)(); [523, 659, 784].forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; o.connect(g); g.connect(c.destination); const t = c.currentTime + i * .12; g.gain.setValueAtTime(.15, t); g.gain.exponentialRampToValueAtTime(.001, t + .4); o.start(t); o.stop(t + .4); }); } catch (e) { } };
  { const c0 = confetti, t0 = toast;
    confetti = function () { if (opts().conf) c0(); };
    toast = function (t) { if (opts().son) carillon(); if (opts().toast) t0(t); if (!opts().vib && navigator.vibrate) navigator.vibrate(0); }; }
  const LBL = [["son", "🔊 Sons de récompense"], ["vib", "📳 Vibrations"], ["conf", "🎉 Confettis"], ["toast", "🎁 Messages de récompense"]];
  PAGES.reglages = () => `<section class="card"><h2>⚙️ Réglages</h2>${LBL.map(l => `<p><button data-x="opt" data-k="${l[0]}" class="${opts()[l[0]] ? "done" : ""}" style="min-width:64px">${opts()[l[0]] ? "Oui" : "Non"}</button> ${l[1]}</p>`).join("")}
    <p><button data-x="amb">${Core.get("event.amb") === false ? "Activer" : "Couper"} les particules d’ambiance</button></p></section>`;
  let confirme = false;
  onClick(ev => {
    const b = ev.target.closest("[data-x]");
    if (!b) return;
    if (b.dataset.x === "opt") { const o = opts(); o[b.dataset.k] = !o[b.dataset.k]; Core.set("event.opts", o); if (b.dataset.k === "son" && o.son) carillon(); show("reglages"); }
    if (b.dataset.x === "raz") {
      if (!admin()) return;
      if (!confirme) { confirme = true; document.getElementById("evrz").textContent = "Touche encore une fois pour confirmer. Action définitive."; setTimeout(() => { confirme = false; }, 5000); return; }
      confirme = false; CLES.forEach(k => Core.set("event." + k, null)); Core.set("event.opts", null); habille(); ambiance(); redraw();
      document.getElementById("root").insertAdjacentHTML("afterbegin", '<section class="card"><p>✅ Tout a été remis à zéro.</p></section>');
    }
  });
  CLES.push("opts", "recent", "ambid", "weekend", "serie", "lettre");
  { const o = PAGES.reglages; PAGES.reglages = () => { try { return '<a class="evback" href="#/evenements">← Événement</a>' + o(); } catch (e) { return "<p>Oups, réessaie.</p>"; } }; }
  GROUPES[3][1].push(["reglages", "⚙️", "Réglages"]);
  if (location.hash === "#/reglages") show("reglages");
  // ---------- Atelier de doublons + pack de contenu 2 ----------
  const doublons = () => Object.values(Core.get("event.cartes") || {}).reduce((t, n) => t + Math.max(0, n - 1), 0) - 5 * (Core.get("event.recycle") || 0);
  PAGES.atelier = () => { const d = doublons(); return `<section class="card"><h2>⚗️ Atelier</h2><p>Échange <b>5 doublons</b> de cartes contre un trésor rare.</p><div class="evroue" id="evat">⚗️</div><p style="text-align:center">Doublons disponibles : <b>${d}</b></p><button data-x="recycle" ${d >= 5 ? "" : "disabled"}>Fabriquer un trésor</button></section>`; };
  onClick(ev => {
    if (!ev.target.closest('[data-x="recycle"]') || doublons() < 5) return;
    const manque = RARES.filter(x => !badges().some(b => b.startsWith(x + " "))), lot = hasard(manque.length ? manque : RARES);
    Core.set("event.recycle", (Core.get("event.recycle") || 0) + 1); win(lot + " " + NOW().getFullYear());
    show("atelier"); document.getElementById("root").insertAdjacentHTML("afterbegin", `<section class="card"><div class="evroue tourne">${lot.split(" ")[0]}</div><p style="text-align:center">Fabriqué : <b>${lot}</b></p></section>`);
  });
  CLES.push("recycle");
  [["nuit", "🌙 Nuit", 5, "#1e1b4b,#6366f1,#1e1b4b"], ["corail", "🪸 Corail", 8, "#fb7185,#fdba74,#fb7185"], ["lavande", "💜 Lavande", 10, "#ddd6fe,#8b5cf6,#ddd6fe"], ["miel", "🍯 Miel", 15, "#fde68a,#d97706,#fde68a"], ["jade", "🟢 Jade", 17, "#a7f3d0,#047857,#a7f3d0"], ["orage", "⛈️ Orage", 19, "#334155,#a5b4fc,#334155"], ["sakura", "🌸 Sakura", 22, "#fbcfe8,#fff,#f472b6,#fbcfe8"], ["magma", "🌋 Magma", 24, "#450a0a,#f97316,#fde047,#450a0a"], ["abysses", "🌊 Abysses", 27, "#082f49,#0ea5e9,#082f49"], ["prisme", "🔮 Prisme", 32, "red,yellow,lime,cyan,blue,magenta,red"], ["celeste", "☁️ Céleste", 38, "#e0f2fe,#fff,#fde68a,#e0f2fe"], ["supreme", "👑 Suprême", 45, "#fde68a,#f43f5e,#7c3aed,#22d3ee,#fde68a"]]
    .forEach(c => CADRES.push([c[0], c[1], "niveau " + c[2], nv(c[2]), c[3]]));
  AMBS.push(["nuages", "☁️", "Nuages", 3], ["papillons", "🦋", "Papillons", 7], ["roses", "🌹", "Roses", 9], ["bonbons", "🍬", "Bonbons", 11], ["pizzas", "🍕", "Pizzas", 13], ["lunes", "🌙", "Lunes", 14], ["ballons", "🎈", "Ballons", 16], ["cartes", "🃏", "Cartes", 18], ["des", "🎲", "Dés", 22], ["aliens", "👽", "Extraterrestres", 28], ["couronnes", "👑", "Couronnes", 35], ["arc", "🌈", "Arcs-en-ciel", 45]);
  [["Pionnier", 3], ["Débrouillard", 4], ["Éclaireur", 6], ["Habitué des fêtes", 10], ["Gardien des saisons", 12], ["Virtuose", 20], ["Prodige", 35], ["Légende des fêtes", 40], ["Champion du monde", 55], ["Titan", 100], ["Éternel", 140], ["Divinité", 250], ["L’Unique", 300]].forEach(t => TITRES.push(t));
  TITRES.sort((a, b) => a[1] - b[1]);
  CARTES.push(["🐿️", "Écureuil", 0], ["🦥", "Paresseux", 0], ["🦦", "Loutre", 0], ["🐹", "Hamster", 0], ["🦢", "Cygne", 0], ["🐠", "Poisson", 0], ["🦎", "Lézard", 0], ["🐊", "Crocodile", 1], ["🦏", "Rhinocéros", 1], ["🐆", "Léopard", 1], ["🦬", "Bison", 1], ["🪼", "Méduse", 1], ["🧚", "Fée", 2], ["🧛", "Vampire", 2], ["🥷", "Ninja", 2], ["🤴", "Prince", 3], ["👸", "Princesse", 3]);
  LOTS.push("🥨 Bretzel", "🧁 Cupcake", "🍪 Cookie", "🎷 Saxophone", "🎺 Trompette", "🧭 Boussole", "⛺ Tente", "🪂 Parachute", "🚂 Locomotive", "🔔 Cloche", "🕹️ Manette", "🎳 Quilles", "♟️ Pion", "🪀 Yo-yo", "🧿 Œil bleu", "🎠 Manège", "🎡 Grande roue", "🍭 Sucette", "🍀 Quatre feuilles", "🌻 Tournesol");
  RARES.push("🔱 Trident", "🪽 Aile d’ange", "🗡️ Dague ancienne", "🏵️ Rosette d’or");
  PALIERS[60] = "🌌 Niveau 60"; PALIERS[75] = "🌠 Niveau 75"; PALIERS[100] = "👑 Niveau 100";
  RANGS.push([50, "🌌", "Divin"], [75, "🌠", "Cosmique"], [100, "👑", "Absolu"]);
  GROUPES[1][1].push(["atelier", "⚗️", "Atelier"]);
  { const o = PAGES.atelier; PAGES.atelier = () => { try { return '<a class="evback" href="#/evenements">← Événement</a>' + o(); } catch (e) { return "<p>Oups, réessaie.</p>"; } }; }
  if (location.hash === "#/atelier") show("atelier");
  // ---------- Page triée + réglages de toute l'appli ----------
  const APP = () => Object.assign({ zoom: 100, anim: true, lisible: false, veille: false, son: true, vib: true }, Core.get("app.opts") || {});
  const ZOOMS = [90, 100, 110, 120, 135];
  let wl = null;
  const veille = async () => { try { if (wl) { await wl.release(); wl = null; } if (APP().veille && navigator.wakeLock && document.visibilityState === "visible") wl = await navigator.wakeLock.request("screen"); } catch (e) { } };
  const appliquer = () => {
    const o = APP(), h = document.documentElement;
    h.style.zoom = o.zoom === 100 ? "" : o.zoom / 100;
    h.classList.toggle("evnomo", !o.anim); h.classList.toggle("evlisible", o.lisible);
    veille();
  };
  { const v = navigator.vibrate && navigator.vibrate.bind(navigator);
    if (v) navigator.vibrate = function () { return APP().vib === false ? false : v.apply(null, arguments); };
    if (typeof AudioNode !== "undefined") { const c = AudioNode.prototype.connect; AudioNode.prototype.connect = function (d) { if (APP().son === false && typeof AudioDestinationNode !== "undefined" && d instanceof AudioDestinationNode) return d; return c.apply(this, arguments); }; }
    if (typeof HTMLMediaElement !== "undefined") { const p = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { return APP().son === false ? Promise.resolve() : p.apply(this, arguments); }; } }
  document.addEventListener("visibilitychange", veille);
  appliquer();
  const sw = (k, t, d) => `<p><button data-x="app" data-k="${k}" class="${APP()[k] ? "done" : ""}" style="min-width:64px">${APP()[k] ? "Oui" : "Non"}</button> <b>${t}</b><br><small>${d}</small></p>`;
  const appSection = () => `<section class="card"><h2>📱 Réglages de l’appli</h2>
    <p><b>🔎 Taille de l’interface</b><br><small>Agrandit ou réduit toute l’appli.</small></p><div class="evg" style="grid-template-columns:repeat(5,1fr)">${ZOOMS.map(z => `<button data-x="zoom" data-i="${z}" class="${APP().zoom === z ? "done" : ""}" style="aspect-ratio:auto;padding:8px 0;font-size:14px">${z}%</button>`).join("")}</div>
    ${sw("anim", "✨ Animations", "Coupe-les pour économiser la batterie.")}${sw("lisible", "🔤 Police lisible", "Texte plus espacé, plus facile à lire.")}${sw("veille", "💡 Écran toujours allumé", "Pratique pendant une partie.")}${sw("son", "🔊 Sons de l’appli", "Coupe tous les sons.")}${sw("vib", "📳 Vibrations", "Coupe toutes les vibrations.")}</section>`;
  onClick(ev => {
    const b = ev.target.closest("[data-x]");
    if (!b || !["app", "zoom"].includes(b.dataset.x)) return;
    const o = APP();
    if (b.dataset.x === "zoom") o.zoom = Number(b.dataset.i); else o[b.dataset.k] = !o[b.dataset.k];
    Core.set("app.opts", o); appliquer(); show("reglages");
  });
  { const r0 = PAGES.reglages; PAGES.reglages = () => { const h = r0(), i = h.indexOf("</a>"); return i < 0 ? appSection() + h : h.slice(0, i + 4) + appSection() + h.slice(i + 4); }; }
  { const g = GROUPES[3][1].find(x => x[0] === "reglages"); if (g) g[2] = "Réglages appli"; }
  // Page triée : niveau, à faire, événement en cours, puis menus repliables
  const faits = () => [["roue", "🎡", "Roue", (Core.get("event.roue") || {}).day === day()], ["defi", "⭐", "Défi", (Core.get("event.defi") || {}).day === day()], ["question", "🧠", "Question", (Core.get("event.quizj") || {}).day === day()], ["cartes", "🃏", "Booster", Core.get("event.pack") === day()]];
  const ev0 = PAGES.evenements;
  PAGES.evenements = () => {
    const h = ev0(), m = h.match(/^([\s\S]*?)(<input id="evsearch"[\s\S]*<\/nav>)([\s\S]*)$/);
    if (!m) return h;
    const jour = `<section class="card"><h2>📋 À faire aujourd’hui</h2><div class="evtod">${faits().map(f => `<a href="#/${f[0]}" class="${f[3] ? "ok" : ""}">${f[3] ? "✅" : f[1]} ${f[2]}</a>`).join("")}<a href="#/reglages">⚙️ Réglages</a></div></section>`;
    let i = 0;
    const menu = m[2].replace(/<h3 class="evh">(.*?)<\/h3>(<nav class="evnav[^"]*">[\s\S]*?<\/nav>)/g, (_, t, n) => `<details class="evdet" ${i++ < 2 ? "open" : ""}><summary>${t}</summary>${n}</details>`);
    return m[1] + jour + m[3] + '<h2 class="evh">🧭 Tous les menus</h2>' + menu;
  };
  document.head.insertAdjacentHTML("beforeend", `<style>.evnomo *,.evnomo *::before,.evnomo *::after{animation:none!important;transition:none!important}
.evlisible,.evlisible *{font-family:Verdana,Tahoma,sans-serif!important;letter-spacing:.02em;line-height:1.5}
#root .evnav{grid-template-columns:repeat(4,1fr)!important;gap:8px}#root .evnav a{padding:10px 2px;font-size:11px;border-radius:14px}#root .evnav a span{font-size:24px}
.evdet{margin:10px 0}.evdet summary{font-weight:800;font-size:18px;padding:10px 0;cursor:pointer}
.evtod{display:flex;flex-wrap:wrap;gap:8px}.evtod a{padding:10px 14px;border-radius:99px;text-decoration:none;font-weight:700;color:#fff;background:#4f46e5}.evtod a.ok{background:#15803d}</style>`);
  // ---------- Sécurité : actions dangereuses réservées à l'admin, données importées contrôlées ----------
  const admin = () => { try { return !!(window.SM_ADM && window.SM_ADM.on()); } catch (e) { return false; } };
  const propre = (k, v) => { try {
    if (k === "badges") return Array.isArray(v) ? v.filter(x => typeof x === "string").map(x => x.slice(0, 80)).slice(0, 2000) : null;
    if (k === "amb") return typeof v === "boolean" ? v : null;
    if (["cadre", "titre", "ambid", "pack", "weekend"].includes(k)) return typeof v === "string" ? v.slice(0, 60) : null;
    if (k === "coffres" || k === "recycle") return Number.isFinite(v) ? Math.max(0, Math.min(100000, Math.floor(v))) : null;
    if (k === "depense" || k === "gain") return Number.isFinite(v) ? Math.max(0, Math.min(1000000, Math.floor(v))) : null;
    if (k === "achats") return Array.isArray(v) ? v.filter(x => typeof x === "string").map(x => x.slice(0, 60)).slice(0, 200) : null;
    if (k === "carnet") return Array.isArray(v) ? v.slice(0, 30).map(c => ({ d: String((c || {}).d || "").slice(0, 60), t: String((c || {}).t || "").slice(0, 300) })) : null;
    if (k === "anniv") { const o = {}; Object.entries(v || {}).slice(0, 100).forEach(([n, d]) => { if (Number.isInteger(d) && d >= 101 && d <= 1231) o[String(n).slice(0, 30)] = d; }); return o; }
    const j = JSON.stringify(v); return j && j.length < 50000 ? JSON.parse(j) : null;
  } catch (e) { return null; } };
  const redraw = () => { document.getElementById("root").innerHTML = location.hash.startsWith("#/admin") ? PAGES.admin() : PAGES[location.hash.slice(2)](); };
  const dangerHtml = () => `<section class="card"><h2>🗑️ Événements : zone dangereuse</h2><p class="hint">Ces actions n’existent plus dans les pages publiques.</p>
    <p><b>Remise à zéro</b><br><small>Efface toutes les récompenses, cartes, niveaux et progressions des événements sur cet appareil.</small></p><button class="btn danger" data-x="raz">Tout effacer</button><p id="evrz"></p>
    <p><b>Restaurer une sauvegarde</b><br><small>Remplace les données d’événements par celles d’une sauvegarde. Le contenu est vérifié avant d’être appliqué.</small></p><textarea id="evsv" rows="4" placeholder="Colle ici une sauvegarde"></textarea><button class="btn danger" data-x="import">Restaurer</button><p id="evsm"></p></section>`;
  if (PAGES.admin) { const a0 = PAGES.admin; PAGES.admin = function () { const h = a0.apply(this, arguments); return /^#\/admin\/danger/.test(location.hash) && admin() ? h + dangerHtml() : h; }; }
  // ---------- Export Excel complet + admin « Événements » ----------
  const jrn = t => { try { const l = JSON.parse(localStorage.getItem("sm_admin_journal")) || []; l.push({ t: Date.now(), x: String(t).slice(0, 140) }); while (l.length > 100) l.shift(); localStorage.setItem("sm_admin_journal", JSON.stringify(l)); } catch (e) { } };
  const loadX = () => new Promise((ok, ko) => { if (typeof XLSX !== "undefined") return ok(); const s = document.createElement("script"); s.src = "https://cdn.sheetjs.com/xlsx-0.20.2/package/dist/xlsx.full.min.js"; s.onload = () => ok(); s.onerror = () => ko(new Error("Librairie Excel introuvable (connexion internet nécessaire)")); document.head.appendChild(s); });
  async function exporterExcel(complet) {
    await loadX();
    const all = (await Core.list()).filter(p => p.fini && p.joueurs && p.manches).sort((a, b) => new Date(a.date) - new Date(b.date));
    const DT = "dd/mm/yyyy hh:mm", sheets = [], joueurs = {}, jeux = {};
    const rowsP = [["Date", "Jeu", "Joueurs", "Nb joueurs", "Scores totaux", "Gagnant(s)", "Manches", "Mode"]], rowsM = [["Date", "Jeu", "Manche", "Joueur", "Score", "Cumul"]];
    all.forEach(p => {
      const t = Core.totals(p), rk = Core.rank(p, t).rk, best = Math.min(...rk), d = new Date(p.date), coop = !!(p.coop || p.teamOf);
      const win2 = p.joueurs.filter((_, i) => rk[i] === best);
      rowsP.push([d, p.jeu, p.joueurs.join(", "), p.joueurs.length, p.joueurs.map((n, i) => n + " " + t[i]).join(" · "), coop ? "—" : win2.join(", "), p.manches.length, coop ? "Coopératif / équipes" : p.low ? "Plus petit score gagne" : "Plus grand score gagne"]);
      const cum = p.joueurs.map(() => 0);
      p.manches.forEach((m, k) => p.joueurs.forEach((n, i) => { const v = Number(m[i]) || 0; cum[i] += v; rowsM.push([d, p.jeu, k + 1, n, v, cum[i]]); }));
      const g = jeux[p.jeu] = jeux[p.jeu] || { n: 0, js: new Set(), last: d, best: -Infinity, win: {} }; g.n++; g.last = d; p.joueurs.forEach(x => g.js.add(Core.norm(x))); g.best = Math.max(g.best, ...t);
      p.joueurs.forEach((n, i) => { const k = Core.norm(n), j = joueurs[k] = joueurs[k] || { nom: n, n: 0, v: 0, pts: 0, jeux: {}, last: d, serie: 0, best: 0 }; j.n++; j.pts += t[i]; j.jeux[p.jeu] = (j.jeux[p.jeu] || 0) + 1; j.last = d;
        if (!coop && rk[i] === best && win2.length === 1) { j.v++; j.serie++; j.best = Math.max(j.best, j.serie); g.win[n] = (g.win[n] || 0) + 1; } else j.serie = 0; });
    });
    const top = o => (Object.entries(o).sort((a, b) => b[1] - a[1])[0] || ["—"])[0];
    const rowsJ = [["Joueur", "Parties", "Victoires", "% victoires", "Points totaux", "Points / partie", "Jeu favori", "Meilleure série", "Dernière partie"]];
    Object.values(joueurs).sort((a, b) => b.v - a.v || b.n - a.n).forEach(j => rowsJ.push([j.nom, j.n, j.v, j.n ? j.v / j.n : 0, j.pts, j.n ? Math.round(j.pts / j.n * 10) / 10 : 0, top(j.jeux), j.best, j.last]));
    const rowsG = [["Jeu", "Parties", "Joueurs différents", "Meilleur total", "Gagnant le plus fréquent", "Dernière partie"]];
    Object.entries(jeux).sort((a, b) => b[1].n - a[1].n).forEach(([n, g]) => rowsG.push([n, g.n, g.js.size, g.best, top(g.win), g.last]));
    const rowsR = [["Exporté le", new Date()], ["Parties terminées", all.length], ["Joueurs", Object.keys(joueurs).length], ["Jeux différents", Object.keys(jeux).length], ["Première partie", all.length ? new Date(all[0].date) : "—"], ["Dernière partie", all.length ? new Date(all[all.length - 1].date) : "—"], ["Version", Core.VERSION]];
    const add = (nom, rows, dates, pct) => { const ws = XLSX.utils.aoa_to_sheet(rows, { cellDates: true }), ref = XLSX.utils.decode_range(ws["!ref"]);
      for (let R = 1; R <= ref.e.r; R++) { (dates || []).forEach(C => { const c = ws[XLSX.utils.encode_cell({ r: R, c: C })]; if (c && c.t === "d") c.z = DT; }); (pct || []).forEach(C => { const c = ws[XLSX.utils.encode_cell({ r: R, c: C })]; if (c) c.z = "0%"; }); }
      ws["!cols"] = rows[0].map((_, C) => ({ wch: Math.min(48, Math.max(10, ...rows.map(r => String(r[C] instanceof Date ? "00/00/0000 00:00" : r[C] ?? "").length) ) + 2) }));
      if (rows.length > 1 && nom !== "Résumé" && nom !== "Progression") ws["!autofilter"] = { ref: ws["!ref"] }; sheets.push([nom, ws]); };
    add("Résumé", rowsR, [1, 1].slice(0, 0)); { const ws = sheets[0][1]; [1, 4, 5].forEach(R => { const c = ws[XLSX.utils.encode_cell({ r: R, c: 1 })]; if (c && c.t === "d") c.z = DT; }); const c0 = ws[XLSX.utils.encode_cell({ r: 0, c: 1 })]; if (c0 && c0.t === "d") c0.z = DT; }
    add("Parties", rowsP, [0]); add("Manches", rowsM, [0]); add("Joueurs", rowsJ, [8], [3]); add("Jeux", rowsG, [5]);
    if (complet) {
      add("Récompenses", [["Récompense"], ...badges().map(b => [b])]);
      add("Cartes", [["Carte", "Rareté", "Quantité"], ...CARTES.map(c => [c[1], RAR[c[2]], (Core.get("event.cartes") || {})[c[1]] || 0])]);
      add("Progression", [["Niveau", niveau()], ["XP", xp()], ["Compagnon", bete()[2]], ["Récompenses", badges().length], ["Coffres ouverts", Core.get("event.coffres") || 0], ["Succès", SUCCES.filter(s => s[1]()).length + "/" + SUCCES.length]]);
    }
    const wb = XLSX.utils.book_new(); sheets.forEach(([n, w]) => XLSX.utils.book_append_sheet(wb, w, n));
    const buf = XLSX.write(wb, { bookType: "xlsx", type: "array" }), a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    a.download = "scoremaster-" + NOW().toISOString().slice(0, 10) + (complet ? "-complet" : "") + ".xlsx"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
    return all.length;
  }
  onClick(async ev => {
    const b = ev.target.closest('[data-x="xlsx"]');
    if (!b) return;
    const complet = b.dataset.i === "1", m = t => { const o = document.getElementById("evsm"); if (o) o.textContent = t; };
    if (complet && !admin()) return;
    m("⏳ Création du fichier Excel…");
    try { const n = await exporterExcel(complet); m("✅ Fichier créé : " + n + " partie(s), " + (complet ? "8" : "5") + " feuilles."); if (complet) jrn("📊 Export Excel complet"); } catch (e) { m("❌ " + (e.message || "Export impossible")); }
  });
  { const s0 = PAGES.evsauvegarde; PAGES.evsauvegarde = () => s0().replace("<h3>Sauvegarde</h3>", '<h3>Excel</h3><p>Un classeur avec tes parties, manches, joueurs et jeux (filtres et dates prêts à l’emploi).</p><button data-x="xlsx" data-i="0">📊 Exporter en Excel</button><h3>Sauvegarde</h3>'); }
  // Admin : page Événements
  const bar = t => `<a class="back" href="#/admin">← ${t}</a>`;
  const fakeD = () => { try { return localStorage.getItem("sm_fakedate") || ""; } catch (e) { return ""; } };
  const evAdmin = () => { const b = badges(), cs = Core.get("event.cartes") || {};
    return `${bar("Mode admin")}<section class="card"><h1>🎉 Événements (admin)</h1><p class="hint">Outils de test et de gestion. Visible uniquement en mode admin.</p>
      <p>🎁 ${b.length} récompenses · ⚡ niveau ${niveau()} (${xp()} XP) · 🃏 ${Object.keys(cs).length}/${CARTES.length} cartes · 🧰 ${Core.get("event.coffres") || 0} coffres ouverts</p></section>
    <section class="card"><h2>⏱️ Date simulée</h2><p class="hint">Teste un événement à une autre date. Seuls les événements sont concernés : tes parties gardent leur vraie date.</p>
      <p>${fakeD() ? `<b>Actif : ${E(fakeD())}</b>` : "Aucune : date réelle."}</p><input type="date" id="evfd" value="${E(fakeD() || NOW().toISOString().slice(0, 10))}"><button class="btn" data-x="fake">Simuler cette date</button> <button class="btn" data-x="fakeoff">Revenir à aujourd’hui</button>
      <p class="hint">Raccourcis : ${[["Noël", "-12-10"], ["Pâques", "-04-05"], ["Été", "-07-12"], ["Halloween", "-10-28"], ["Saint-Valentin", "-02-10"]].map(([n, d]) => `<button class="btn" data-x="fakeq" data-i="${d}">${n}</button>`).join(" ")}</p></section>
    <section class="card"><h2>🎁 Récompenses</h2><input id="evgv" placeholder="Nom de la récompense (ex : 👑 Cadeau spécial)" maxlength="80"><button class="btn" data-x="give">Offrir</button>
      <p>${b.slice(-30).map((x, i) => `<span style="display:inline-block;margin:3px">${E(x)} <button class="btn danger" data-x="take" data-i="${b.length - Math.min(30, b.length) + i}" style="padding:0 8px">✕</button></span>`).join("") || "Aucune."}</p><p class="hint">Les 30 plus récentes sont affichées.</p></section>
    <section class="card"><h2>🧰 Outils</h2><p><select id="evgc">${CARTES.map(c => `<option>${E(c[1])}</option>`).join("")}</select> <button class="btn" data-x="gcard">+1 carte</button></p>
      <p><button class="btn" data-x="gchest">🧰 Offrir un coffre</button> <button class="btn" data-x="daily">🔄 Réinitialiser les actions du jour</button></p>
      <p><button class="btn main" data-x="xlsx" data-i="1">📊 Export Excel complet</button> <button class="btn" data-x="export">💾 Copier la sauvegarde</button></p><p id="evsm" class="hint"></p></section>`; };
  onClick(ev => {
    const b = ev.target.closest("[data-x]");
    if (!b || !["fake", "fakeoff", "fakeq", "give", "take", "gcard", "gchest", "daily"].includes(b.dataset.x)) return;
    if (!admin()) return;
    const x = b.dataset.x, v = id => { const o = document.getElementById(id); return o ? String(o.value || "").trim() : ""; };
    try {
      if (x === "fake" || x === "fakeq") { const d = x === "fakeq" ? NOW().getFullYear() + b.dataset.i : v("evfd"); if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || isNaN(new Date(d))) return; localStorage.setItem("sm_fakedate", d); jrn("⏱️ Date simulée : " + d); location.reload(); return; }
      if (x === "fakeoff") { localStorage.removeItem("sm_fakedate"); jrn("⏱️ Date réelle rétablie"); location.reload(); return; }
      if (x === "give") { const t = v("evgv").slice(0, 80); if (!t) return; win(t); jrn("🎁 Récompense offerte : " + t); }
      if (x === "take") { const l = badges().slice(), i = Number(b.dataset.i); if (i >= 0 && i < l.length) { jrn("🗑️ Récompense retirée : " + l[i]); l.splice(i, 1); Core.set("event.badges", l); } }
      if (x === "gcard") { const n = v("evgc"), col = { ...(Core.get("event.cartes") || {}) }; if (CARTES.some(c => c[1] === n)) { col[n] = (col[n] || 0) + 1; Core.set("event.cartes", col); jrn("🃏 Carte offerte : " + n); } }
      if (x === "gchest") { Core.set("event.coffres", (Core.get("event.coffres") || 0) - 1); jrn("🧰 Coffre offert"); }
      if (x === "daily") { ["roue", "defi", "quizj", "pack", "weekend"].forEach(k => Core.set("event." + k, null)); jrn("🔄 Actions du jour réinitialisées"); }
    } catch (e) { }
    redraw();
  });
  if (PAGES.admin) { const a1 = PAGES.admin; PAGES.admin = function () { const h = a1.apply(this, arguments);
    if (!admin()) return h;
    if (/^#\/admin\/evenements/.test(location.hash)) return evAdmin();
    if (/^#\/admin\/?$/.test(location.hash)) return h.replace('<section class="card nav"><h2>Que veux-tu faire ?</h2>', '<section class="card nav"><h2>Que veux-tu faire ?</h2><a href="#/admin/evenements"><i>🎉</i><span>Événements<small>Date simulée, récompenses, cartes, export Excel complet</small></span><u>›</u></a>');
    if (/^#\/admin\/export/.test(location.hash)) return h.replace("</section>", '<button class="btn main" data-x="xlsx" data-i="1">📊 Excel complet (8 feuilles)</button><p id="evsm" class="hint"></p></section>');
    return h; }; }
  if (fakeD() && admin()) { const d = document.createElement("div"); d.className = "evfake"; d.textContent = "⏱️ Date simulée : " + fakeD() + " (admin)"; document.body.appendChild(d); document.head.insertAdjacentHTML("beforeend", "<style>.evfake{position:fixed;left:0;right:0;bottom:0;z-index:130;padding:4px;text-align:center;font:700 12px sans-serif;color:#fff;background:#b91c1c;pointer-events:none}</style>"); }
  // ---------- Carte joueur (image) + contrôle d'intégrité admin ----------
  function dessinerCarte(cv) {
    const g = cv.getContext("2d"); if (!g) return; const n = niveau(), r = rang(n), c = porte(), b = bete(), t = titre(), nom = (Core.me() || {}).nom || "Joueur";
    cv.width = 720; cv.height = 400;
    const fond = g.createLinearGradient(0, 0, 720, 400); fond.addColorStop(0, "#1e1b4b"); fond.addColorStop(1, "#7c3aed"); g.fillStyle = fond; g.fillRect(0, 0, 720, 400);
    g.fillStyle = "#ffffff22"; for (let i = 0; i < 18; i++) { g.beginPath(); g.arc((i * 97) % 720, (i * 61) % 400, 3 + (i % 4), 0, 7); g.fill(); }
    g.lineWidth = 10; g.strokeStyle = c ? c[4].split(",")[1] || "#fde68a" : "#ffffff55"; g.beginPath(); g.arc(130, 150, 78, 0, 7); g.stroke();
    g.font = "90px sans-serif"; g.textAlign = "center"; g.fillStyle = "#fff"; g.fillText(b[1], 130, 182);
    g.textAlign = "left"; g.font = "bold 42px sans-serif"; g.fillText(nom.slice(0, 18), 250, 120);
    g.font = "28px sans-serif"; g.fillStyle = "#fde68a"; g.fillText(r[1] + " " + r[2] + " · Niveau " + n, 250, 165); g.fillStyle = "#e9d5ff"; g.fillText(t ? "🎖️ " + t[0] : "Compagnon : " + b[2], 250, 205);
    g.fillStyle = "#fff"; g.font = "bold 30px sans-serif";
    [["🎁", badges().length, "récompenses"], ["🃏", Object.keys(Core.get("event.cartes") || {}).length, "cartes"], ["🏅", SUCCES.filter(s => s[1]()).length, "succès"], ["🔥", (Core.get("event.serie") || {}).n || 1, "jours"]].forEach((x, i) => { g.textAlign = "center"; g.fillText(x[0] + " " + x[1], 100 + i * 170, 300); g.font = "20px sans-serif"; g.fillStyle = "#ddd6fe"; g.fillText(x[2], 100 + i * 170, 330); g.font = "bold 30px sans-serif"; g.fillStyle = "#fff"; });
    g.textAlign = "right"; g.font = "18px sans-serif"; g.fillStyle = "#c4b5fd"; g.fillText("ScoreMaster · " + NOW().toLocaleDateString("fr-FR"), 700, 385);
  }
  PAGES.carte = () => { setTimeout(() => { const cv = document.getElementById("evcv"); if (cv && cv.getContext) dessinerCarte(cv); }); return `<section class="card"><h2>🪪 Ma carte joueur</h2><canvas id="evcv" style="width:100%;border-radius:16px"></canvas><button data-x="cartepng">📤 Partager / enregistrer l’image</button><p id="evsm"></p></section>`; };
  onClick(ev => {
    if (!ev.target.closest('[data-x="cartepng"]')) return;
    const cv = document.getElementById("evcv"), m = t => { const o = document.getElementById("evsm"); if (o) o.textContent = t; };
    if (!cv || !cv.toBlob) return;
    cv.toBlob(async bl => { if (!bl) return;
      try { const f = new File([bl], "scoremaster-carte.png", { type: "image/png" }); if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text: "Ma carte joueur ScoreMaster" }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
      const a = document.createElement("a"); a.href = URL.createObjectURL(bl); a.download = "scoremaster-carte.png"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800); m("✅ Image enregistrée.");
    }, "image/png");
  });
  { const o = PAGES.carte; PAGES.carte = () => { try { return '<a class="evback" href="#/evenements">← Événement</a>' + o(); } catch (e) { return "<p>Oups, réessaie.</p>"; } }; }
  GROUPES[1][1].unshift(["carte", "🪪", "Ma carte joueur"]);
  // Admin : contrôle d'intégrité
  const verif = () => { let ok = 0; const bad = []; CLES.forEach(k => { const v = Core.get("event." + k); if (v === undefined || v === null) return; (propre(k, v) === null ? bad : { push: () => ok++ }).push(k); }); return { ok, bad }; };
  onClick(ev => {
    const b = ev.target.closest("[data-x]");
    if (!b || !["check", "repair"].includes(b.dataset.x) || !admin()) return;
    const v = verif(), o = document.getElementById("evsm");
    if (b.dataset.x === "repair") { v.bad.forEach(k => Core.set("event." + k, null)); jrn("🩺 Réparation : " + v.bad.length + " élément(s) supprimé(s)"); }
    if (o) o.textContent = b.dataset.x === "repair" ? "🔧 " + v.bad.length + " élément(s) invalide(s) supprimé(s)." : v.bad.length ? "⚠️ " + v.bad.length + " élément(s) invalide(s) : " + v.bad.join(", ") + ". Touche « Réparer »." : "✅ Tout est en ordre : " + v.ok + " élément(s) contrôlé(s).";
  });
  if (PAGES.admin) { const a2 = PAGES.admin; PAGES.admin = function () { const h = a2.apply(this, arguments); return admin() && /^#\/admin\/evenements/.test(location.hash) ? h.replace('<p id="evsm" class="hint"></p>', '<p><button class="btn" data-x="check">🩺 Vérifier les données</button> <button class="btn danger" data-x="repair">🔧 Réparer</button></p><p id="evsm" class="hint"></p>') : h; }; }
  // ---------- Dépannage des comptes (admin) ----------
  const SQLC = "update auth.users set email_confirmed_at = now() where email_confirmed_at is null;";
  const depAdmin = () => `<a class="back" href="#/admin">← Mode admin</a><section class="card"><h1>🔑 Dépannage des comptes</h1>
    <p><b>Symptôme :</b> un joueur crée son compte et l’appli lui dit que la confirmation par e-mail est activée.</p>
    <p class="hint">Cause : Supabase attend un clic dans un e-mail. Les comptes de l’appli utilisent un e-mail interne, donc la confirmation ne peut jamais arriver.</p>
    <h2>⚡ Réparation automatique (recommandée)</h2><p>À installer <b>une seule fois</b>, depuis ton téléphone : colle ce SQL dans Supabase › SQL Editor › Run. Ensuite, les nouveaux comptes sont activés tout seuls, et tu peux activer les anciens d’un bouton, d’où que tu sois.</p><textarea class="admta" rows="8" readonly id="evsql2">${E(SQLAUTO)}</textarea><button class="btn main" data-x="copysql2">📋 Copier tout le SQL</button><p><button class="btn" data-x="pend">🔎 Comptes en attente</button> <button class="btn main" data-x="confirmall">✅ Activer les comptes en attente</button></p><h2>Méthode manuelle : 1. Désactiver la confirmation</h2><p>Supabase → <b>Authentication</b> → <b>Sign In / Providers</b> → <b>Email</b> → désactive <b>Confirm email</b> → <b>Save</b>.</p>
    <h2>2. Activer les comptes déjà créés</h2><p>Supabase → <b>SQL Editor</b> → colle cette ligne → <b>Run</b> (une seule fois).</p>
    <textarea class="admta" rows="3" readonly id="evsql">${E(SQLC)}</textarea><button class="btn main" data-x="copysql">📋 Copier la ligne SQL</button><p id="evsm" class="hint"></p>
    <h2>3. Prévenir le joueur</h2><p>Il doit toucher <b>🔑 Se connecter</b> (et non « Créer mon compte »), avec le même pseudo et le même mot de passe.</p></section>`;
  onClick(async ev => {
    if (!ev.target.closest('[data-x="copysql"]') || !admin()) return;
    const o = document.getElementById("evsm");
    try { await navigator.clipboard.writeText(SQLC); if (o) o.textContent = "✅ Copié. Colle-le dans Supabase › SQL Editor."; jrn("🔑 Ligne SQL de dépannage copiée"); } catch (e) { if (o) o.textContent = "Sélectionne le texte ci-dessus et copie-le à la main."; }
  });
  if (PAGES.admin) { const a3 = PAGES.admin; PAGES.admin = function () { const h = a3.apply(this, arguments);
    if (!admin()) return h;
    if (/^#\/admin\/depannage/.test(location.hash)) return depAdmin();
    if (/^#\/admin\/?$/.test(location.hash)) return h.replace('<section class="card nav"><h2>Que veux-tu faire ?</h2>', '<section class="card nav"><h2>Que veux-tu faire ?</h2><a href="#/admin/depannage"><i>🔑</i><span>Dépannage des comptes<small>Un joueur ne peut pas créer son compte ? Guide pas à pas</small></span><u>›</u></a>');
    return h; }; }
  // ---------- Comptes : réparation automatique à distance ----------
  const SQLAUTO = [
    "create or replace function public.admin_pending_accounts() returns integer language plpgsql security definer set search_path = public, auth as $$",
    "begin",
    "  if not public.is_admin() then raise exception 'Réservé à l''administrateur.' using errcode = '42501'; end if;",
    "  return (select count(*)::integer from auth.users where email_confirmed_at is null);",
    "end $$;",
    "create or replace function public.admin_confirm_accounts() returns integer language plpgsql security definer set search_path = public, auth as $$",
    "declare n integer;",
    "begin",
    "  if not public.is_admin() then raise exception 'Réservé à l''administrateur.' using errcode = '42501'; end if;",
    "  update auth.users set email_confirmed_at = now() where email_confirmed_at is null;",
    "  get diagnostics n = row_count;", "  perform public.sm_audit('confirm_accounts', null, n::text);", "  return n;",
    "end $$;",
    "revoke all on function public.admin_pending_accounts() from public, anon;",
    "revoke all on function public.admin_confirm_accounts() from public, anon;",
    "grant execute on function public.admin_pending_accounts() to authenticated;",
    "grant execute on function public.admin_confirm_accounts() to authenticated;",
    "create or replace function public.sm_auto_confirm() returns trigger language plpgsql security definer set search_path = public, auth as $$",
    "begin",
    "  if new.email_confirmed_at is null then new.email_confirmed_at := now(); end if;",
    "  return new;",
    "end $$;",
    "revoke all on function public.sm_auto_confirm() from public, anon, authenticated;",
    "drop trigger if exists sm_auto_confirm on auth.users;",
    "create trigger sm_auto_confirm before insert on auth.users for each row execute function public.sm_auto_confirm();"
  ].join("\n");
  onClick(async ev => {
    const b = ev.target.closest("[data-x]");
    if (!b || !["copysql2", "pend", "confirmall"].includes(b.dataset.x) || !admin()) return;
    const o = document.getElementById("evsm"), say = t => { if (o) o.textContent = t; };
    try {
      if (b.dataset.x === "copysql2") { await navigator.clipboard.writeText(SQLAUTO); say("✅ SQL copié. Colle-le dans Supabase › SQL Editor puis touche Run."); jrn("🔑 SQL de réparation copié"); return; }
      if (typeof Cloud === "undefined" || !Cloud.rest) { say("Le cloud n’est pas disponible sur cet appareil."); return; }
      say("⏳ Un instant…");
      const fn = b.dataset.x === "pend" ? "admin_pending_accounts" : "admin_confirm_accounts", n = await Cloud.rest("POST", "rpc/" + fn, {});
      if (b.dataset.x === "pend") say(n ? "⏳ " + n + " compte(s) en attente d’activation." : "✅ Aucun compte en attente.");
      else { say("✅ " + n + " compte(s) activé(s)."); jrn("✅ Comptes activés : " + n); }
    } catch (e) { const m = String((e && e.message) || e); say(/PGRST202|42883|404|does not exist|Could not find/i.test(m) ? "Installe d’abord le SQL ci-dessus (une seule fois), puis réessaie." : /not admin|42501|403/i.test(m) ? "Ton compte n’est pas administrateur : connecte-toi dans Mode admin › Connexion." : "❌ " + m.slice(0, 160)); }
  });
  // ---------- Admin : fiches des comptes (infos, profil, parties, modification) ----------
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const FI = { audit: [], list: null, card: null, uid: "", msg: "", edit: null, busy: false, q: "", f: "all", s: "last" };
  const G = "language plpgsql security definer set search_path = public, auth, extensions as $$";
  const PROT = "  if p_uid = auth.uid() or exists (select 1 from public.admins where user_id = p_uid) then raise exception 'Compte protégé.' using errcode = '42501'; end if;";
  const CHK = "  if not public.is_admin() then raise exception 'Réservé à l''administrateur.' using errcode = '42501'; end if;";
  const SQLF = [
    "create or replace function public.admin_users() returns jsonb " + G, "begin", CHK,
    "  return coalesce((select jsonb_agg(x order by x->>'created_at' desc) from (select jsonb_build_object('id', u.id, 'email', u.email, 'created_at', u.created_at, 'last', u.last_sign_in_at, 'confirmed', u.email_confirmed_at is not null, 'pseudo', coalesce(p.pseudo, u.raw_user_meta_data->>'pseudo'), 'parties', (select count(*) from public.parties q where q.owner::text = u.id::text)) as x from auth.users u left join public.profiles p on p.user_id::text = u.id::text order by u.created_at desc limit 500) t), '[]'::jsonb);", "end $$;",
    "create or replace function public.admin_user_card(p_uid uuid) returns jsonb " + G, "begin", CHK,
    "  return jsonb_build_object('auth', (select jsonb_build_object('id', u.id, 'email', u.email, 'created_at', u.created_at, 'last', u.last_sign_in_at, 'confirmed', u.email_confirmed_at, 'meta', u.raw_user_meta_data, 'banned_until', u.banned_until) from auth.users u where u.id = p_uid),",
    "    'profile', (select to_jsonb(p) from public.profiles p where p.user_id::text = p_uid::text),",
    "    'reglages', (select to_jsonb(r) from public.reglages r where r.user_id::text = p_uid::text),",
    "    'nb', (select count(*) from public.parties q where q.owner::text = p_uid::text),",
    "    'parties', coalesce((select jsonb_agg(to_jsonb(q) order by q.updated_at desc) from (select owner, id, data, updated_at from public.parties where owner::text = p_uid::text order by updated_at desc limit 50) q), '[]'::jsonb));", "end $$;",
    "create or replace function public.admin_set_password(p_uid uuid, p_pw text) returns boolean " + G, "begin", CHK, PROT,
    "  if length(coalesce(p_pw, '')) < 6 then raise exception 'short password'; end if;",
    "  update auth.users set encrypted_password = crypt(p_pw, gen_salt('bf')), updated_at = now() where id = p_uid;", "  perform public.sm_audit('set_password', p_uid, '');", "  return true;", "end $$;",
    "create or replace function public.admin_set_email(p_uid uuid, p_email text) returns boolean " + G, "begin", CHK, PROT,
    "  update auth.users set email = lower(trim(p_email)), email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now() where id = p_uid;",
    "  begin update auth.identities set identity_data = coalesce(identity_data, '{}'::jsonb) || jsonb_build_object('email', lower(trim(p_email))) where user_id = p_uid and provider = 'email'; exception when others then null; end;",
    "  begin update auth.identities set provider_id = lower(trim(p_email)) where user_id = p_uid and provider = 'email'; exception when others then null; end;", "  perform public.sm_audit('set_email', p_uid, '');", "  return true;", "end $$;",
    "create or replace function public.admin_edit(p_kind text, p_uid uuid, p_id text, p_val jsonb) returns boolean " + G, "begin", CHK, PROT,
    "  if p_kind = 'avatar' then update public.profiles set avatar = p_val #>> '{}', updated_at = now() where user_id::text = p_uid::text;",
    "  elsif p_kind = 'stats' then update public.profiles set stats = p_val, updated_at = now() where user_id::text = p_uid::text;",
    "  elsif p_kind = 'entries' then update public.reglages set entries = p_val, updated_at = now() where user_id::text = p_uid::text;",
    "  elsif p_kind = 'partie' then update public.parties set data = p_val, updated_at = now() where owner::text = p_uid::text and id::text = p_id;",
    "  else raise exception 'bad kind'; end if;", "  perform public.sm_audit('edit_' || p_kind, p_uid, left(coalesce(p_id, ''), 60));", "  return true;", "end $$;",
    ...["admin_users()", "admin_user_card(uuid)", "admin_set_password(uuid, text)", "admin_set_email(uuid, text)", "admin_edit(text, uuid, text, jsonb)"].flatMap(f => ["revoke all on function public." + f + " from public, anon;", "grant execute on function public." + f + " to authenticated;"])
  ].join("\n");
  const rpc = (f, a) => Cloud.rest("POST", "rpc/" + f, a || {});
  const errF = e => { const m = String((e && e.message) || e); return /protégé/i.test(m) ? "Compte protégé : les comptes administrateurs ne peuvent pas être modifiés ici." : /PGRST202|42883|404|Could not find/i.test(m) ? "Installe d’abord le SQL (bloc « Installer » en bas de page)." : /not admin|42501|403/i.test(m) ? "Ton compte n’est pas administrateur : connecte-toi dans Mode admin › Connexion." : /short password/i.test(m) ? "Mot de passe trop court (6 caractères minimum)." : m.slice(0, 160); };
  const dt = s => { try { return s ? new Date(s).toLocaleString("fr-FR") : "—"; } catch (e) { return "—"; } };
  const redrawF = () => { if (/^#\/admin\/fiche/.test(location.hash)) document.getElementById("root").innerHTML = PAGES.admin(); };
  async function loadList() { FI.busy = true; FI.msg = ""; try { FI.list = await rpc("admin_users"); } catch (e) { FI.list = []; FI.msg = errF(e); } FI.busy = false; redrawF(); }
  async function loadCard(uid) { FI.busy = true; FI.msg = ""; try { FI.card = await rpc("admin_user_card", { p_uid: uid }); FI.uid = uid; try { FI.audit = ((await rpc("admin_audit_list", { p_limit: 200 })) || []).filter(x => x.target === uid); } catch (e2) { FI.audit = []; } } catch (e) { FI.card = null; FI.msg = errF(e); } FI.busy = false; redrawF(); }
  const instBox = () => `<details class="evdet"><summary>🛠️ SQL des fiches (à installer une seule fois)</summary><p class="hint">Si cette page affiche bien des comptes, le SQL est déjà installé : tu n’as rien à faire. Sinon : copie, puis Supabase › SQL Editor › colle › Run.</p><textarea class="admta" rows="8" readonly>${E(SQLF)}</textarea><button class="btn main" data-x="copysqlf">📋 Copier le SQL</button><p class="hint">Supabase › SQL Editor › colle › Run. Réservé aux administrateurs.</p></details>`;
  // ----- v2.119.2 : liste des comptes avec recherche conservée, filtres, tri et dates relatives -----
  const ago = d => { const t = d ? new Date(d).getTime() : NaN; if (isNaN(t)) return "jamais"; const j = (Date.now() - t) / 864e5; return j < 1 / 24 ? "à l’instant" : j < 1 ? "il y a " + Math.floor(j * 24) + " h" : j < 60 ? "il y a " + Math.floor(j) + " j" : "il y a " + Math.floor(j / 30) + " mois"; };
  const FILT = [["all", "Tous"], ["new", "Récents (7 j)"], ["idle", "Inactifs (+30 j)"], ["wait", "Non activés"], ["nop", "Sans partie"]];
  const SORTS = [["last", "Dernière connexion"], ["created", "Création"], ["name", "Pseudo (A→Z)"], ["parties", "Nombre de parties"]];
  const fOk = u => { const q = Core.norm(FI.q || ""), now = Date.now(), last = u.last ? new Date(u.last).getTime() : 0, cr = new Date(u.created_at).getTime();
    if (q && !Core.norm((u.pseudo || "") + " " + (u.email || "") + " " + (u.id || "")).includes(q)) return false;
    switch (FI.f) { case "new": return now - cr < 7 * 864e5; case "idle": return !last || now - last > 30 * 864e5; case "wait": return !u.confirmed; case "nop": return !(u.parties > 0); case "pin": return typeof pinsGet === "function" && pinsGet().has(u.id); default: return true; } };
  const fList = () => { const all = FI.list || [], T = x => (x ? new Date(x).getTime() : 0) || 0, l = all.filter(fOk);
    l.sort((x, y) => FI.s === "created" ? T(y.created_at) - T(x.created_at) : FI.s === "name" ? (!x.pseudo - !y.pseudo) || String(x.pseudo || "").localeCompare(String(y.pseudo || ""), "fr") : FI.s === "parties" ? (y.parties || 0) - (x.parties || 0) : T(y.last) - T(x.last));
    return `<p class="hint">${l.length} compte(s) affiché(s) sur ${all.length}</p>` + (l.map(u => `<p class="evfrow"><input type="checkbox" data-sel="${E(u.id)}" ${FI.sel && FI.sel.has(u.id) ? "checked" : ""} style="width:auto;margin-right:8px" aria-label="Sélectionner"><span data-x="fpin" data-id="${E(u.id)}" role="button" aria-label="Suivre" style="float:right;font-size:22px;cursor:pointer;padding:0 6px">${typeof pinsGet === "function" && pinsGet().has(u.id) ? "⭐" : "☆"}</span><a href="#/admin/fiche/${E(u.id)}"><b>${E(u.pseudo || "(sans pseudo)")}</b></a>${u.confirmed ? "" : " <small>⏳ non activé</small>"}${typeof noteOf === "function" && noteOf(u.id) ? " <small>📝</small>" : ""}${typeof banned === "function" && banned(u.id) ? " <small>🚫 banni</small>" : ""}<br><small>${E(u.email || "")}<br>🕒 ${E(ago(u.last))} · 🎲 ${u.parties || 0} partie(s) · 📅 créé le ${E(dt(u.created_at).split(" ")[0].replace(",", ""))}</small></p>`).join("") || "<p>Aucun compte ne correspond.</p>"); };
  const fiBar = () => FILT.map(([k, t]) => `<button class="btn ${FI.f === k ? "main" : ""}" data-x="ffilt" data-v="${k}" style="display:inline-block;width:auto;padding:8px 13px;margin:4px 4px 0 0;font-size:13px">${t}</button>`).join("");
  const fichesPage = () => { if (!FI.list && !FI.busy) setTimeout(loadList);
    return `<a class="back" href="#/admin">← Mode admin</a><section class="card"><h1>👤 Fiches des comptes</h1><p class="hint">Touche un compte pour voir toutes ses infos et les modifier.</p><input id="evfq" value="${E(FI.q || "")}" placeholder="🔍 Chercher un pseudo ou un e-mail" autocomplete="off">
      <div id="evfbar">${fiBar()}</div><p style="margin-top:12px"><label>Trier par <select id="evfs">${SORTS.map(([k, t]) => `<option value="${k}" ${FI.s === k ? "selected" : ""}>${t}</option>`).join("")}</select></label></p>
      ${FI.msg ? `<p>⚠️ ${E(FI.msg)}</p>` : ""}${FI.busy && !FI.list ? "<p>⏳ Chargement…</p>" : ""}
      <div id="evbulk">${typeof bulkBar === "function" ? bulkBar() : ""}</div><div id="evflist">${fList()}</div>
      <button class="btn" data-x="fref">🔄 Recharger</button></section><section class="card">${instBox()}</section>`; };
  // ----- v2.119.1 : fiche lisible (résumés, vignette de la photo, boutons étiquetés, JSON replié, jamais d'image en base64 à l'écran) -----
  const KB = x => Math.max(1, Math.round(String(x).length / 1024)) + " Ko";
  const isImg = v => typeof v === "string" && /^data:image\//.test(v);
  const strip = (v, imgs) => JSON.parse(JSON.stringify(v === undefined ? null : v, (k, x) => { if (isImg(x)) { imgs.push(x); return "@@IMG" + imgs.length + "@@"; } return x; }));
  const unstrip = (v, imgs) => JSON.parse(JSON.stringify(v, (k, x) => { const m = typeof x === "string" && /^@@IMG(\d+)@@$/.exec(x); return m && imgs[m[1] - 1] ? imgs[m[1] - 1] : x; }));
  const brut = v => { try { return JSON.stringify(v === undefined ? null : v, (k, x) => isImg(x) ? "(image " + KB(x) + ")" : x, 1) || ""; } catch (e) { return ""; } };
  const det = (titre, v) => `<details class="evdet"><summary>${titre}</summary><pre style="white-space:pre-wrap;word-break:break-word;max-height:260px;overflow:auto;font-size:12px">${E(brut(v))}</pre></details>`;
  const resume = v => { if (v == null) return "vide"; if (isImg(v)) return "🖼️ image (" + KB(v) + ")"; if (typeof v === "boolean") return v ? "oui" : "non"; if (typeof v === "number") return String(v);
    if (typeof v === "string") return "« " + v.slice(0, 40) + (v.length > 40 ? "…" : "") + " »"; if (Array.isArray(v)) return v.length + " élément" + (v.length > 1 ? "s" : "");
    const k = Object.keys(v); return k.length + " champ" + (k.length > 1 ? "s" : "") + (k.length ? " (" + k.slice(0, 4).join(", ") + (k.length > 4 ? "…" : "") + ")" : ""); };
  const LIB = { me: "Profil (nom, avatar, photo)", "app.opts": "Options de l’appli", "event.titre": "Titre équipé", "event.cadre": "Cadre équipé", "event.ambid": "Ambiance choisie", "event.achats": "Achats de la boutique", "event.gain": "Pièces gagnées", "event.depense": "Pièces dépensées", "event.badges": "Badges obtenus", "event.serie": "Série de jours", "event.opts": "Options des événements" };
  const lib = k => LIB[k] || (/^event\./.test(k) ? "Événements › " + k.slice(6) : /^fav\./.test(k) ? "Favori › " + k.slice(4) : /^best\./.test(k) ? "Record › " + k.slice(5) : /^opt\./.test(k) ? "Option › " + k.slice(4) : /^setup\./.test(k) ? "Préparation › " + k.slice(6) : k);
  const entriesOf = c => ((c.reglages || {}).entries) || {};
  // écrit UN réglage dans le compte, avec une date « maintenant » : sans elle, l’appareil de la personne garderait sa valeur (il ne reprend que le plus récent)
  const putEntry = (uid, c, key, v) => { const en = { ...entriesOf(c) }; en[key] = { v, t: Date.now() }; return rpc("admin_edit", { p_kind: "entries", p_uid: uid, p_id: "", p_val: en }); };
  const pdesc = d => { d = d || {}; let sc = ""; try { const t = Core.totals(d); sc = (d.joueurs || []).map((n, i) => E(n) + " : " + t[i]).join(" · "); } catch (e) { sc = (d.joueurs || []).map(E).join(", "); }
    return `<p>${d.fini ? "✅ Terminée" : "⏳ En cours"} · ${(d.manches || []).length} manche(s)${d.date ? " · " + E(dt(d.date)) : ""}</p><p>${sc || "Aucun joueur"}</p>`; };
  const ACT = { set_password: "🔑 Mot de passe réinitialisé", set_email: "✉️ E-mail modifié", edit_avatar: "😀 Avatar modifié", edit_stats: "📊 Statistiques modifiées", edit_entries: "⚙️ Réglages modifiés", edit_partie: "🎲 Partie modifiée" };
  const histo = () => (FI.audit || []).length ? (FI.audit || []).slice(0, 15).map(x => `<p>${E(ACT[x.action] || x.action)}${x.detail ? " <small>(" + E(x.detail) + ")</small>" : ""}<br><small>${E(dt(x.at))} · ${E(ago(x.at))}</small></p>`).join("") : "<p class='hint'>Aucune action d’administrateur enregistrée sur ce compte.</p>";
  const fichePage = uid => { if (!UUID.test(uid)) return fichesPage(); const c = FI.card;
    if ((!c || FI.uid !== uid) && !FI.busy) { FI.card = null; setTimeout(() => loadCard(uid)); }
    const back = '<a class="back" href="#/admin/fiches">← Fiches des comptes</a>';
    if (!c || FI.uid !== uid) return back + `<section class="card"><p>${FI.msg ? "⚠️ " + E(FI.msg) : "⏳ Chargement…"}</p></section><section class="card">${instBox()}</section>`;
    const a = c.auth || {}, p = c.profile || {}, st = p.stats || {}, en = entriesOf(c), me = (en.me || {}).v || {}, nom = p.pseudo || (a.meta || {}).pseudo || "(sans pseudo)", vit = st.vit || {};
    const photo = isImg(st.photo) ? st.photo : isImg(me.photo) ? me.photo : "", emo = me.emoji || p.avatar || "🎲";
    const ed = FI.edit ? `<section class="card"><h2>✏️ Modifier : ${E(FI.edit.label)}</h2><textarea id="evje" rows="12" style="font-family:monospace;font-size:13px">${E(FI.edit.text)}</textarea>${(FI.edit.imgs || []).length ? `<p class="hint">🖼️ Les images sont remplacées par @@IMG1@@, @@IMG2@@… : ne les efface pas, elles seront remises telles quelles à l’enregistrement.</p>` : ""}<button class="btn main" data-x="fsave">💾 Enregistrer</button><button class="btn" data-x="fcancel">Annuler</button><p class="hint">Le texte doit rester du JSON valide (guillemets doubles, virgules).</p></section>` : "";
    const jeux = ["cartes", "autres"].filter(m => st[m]).map(m => `<li>${m === "cartes" ? "🃏 Cartes" : "🎲 Autres jeux"} : ${st[m].jouees || 0} partie(s) · ${st[m].victoires || 0} victoire(s) · ${st[m].taux || 0} % · niveau ${E(String(st[m].niveau == null ? "—" : typeof st[m].niveau === "object" ? (st[m].niveau.nom || st[m].niveau.base || "—") : st[m].niveau))}</li>`).join("");
    const pins = Array.isArray(vit.pins) ? vit.pins.map(x => E((x && x.e) || "") + " " + E((x && x.n) || "")).join(" · ") : "";
    const rows = Object.keys(en).sort().map(k => { const e = en[k] || {}, v = e.v, im = k === "me" && isImg(v && v.photo);
      return `<details class="evdet"><summary><b>${E(lib(k))}</b> <small>— ${E(resume(v))}</small></summary><p class="hint">Modifié le ${E(dt(e.t))} · clé technique : <code>${E(k)}</code></p>${im ? `<p><img src="${E(v.photo)}" alt="" style="width:72px;height:72px;border-radius:50%;object-fit:cover"></p>` : ""}${det("Voir le contenu", v)}<button class="btn" data-x="fkey" data-k="${E(k)}">✏️ Modifier ce réglage</button></details>`; }).join("");
    return back + ed + `<section class="card"><h1>👤 ${E(nom)}</h1>${FI.msg ? `<p>${E(FI.msg)}</p>` : ""}
      <p>✉️ <b>${E(a.email || "—")}</b><br>🆔 <small>${E(a.id || uid)}</small><br>📅 Créé : ${E(dt(a.created_at))}<br>🕒 Dernière connexion : ${E(dt(a.last))} <small>(${E(ago(a.last))})</small><br>${a.confirmed ? "✅ Compte activé" : "⏳ Compte non activé"}${a.banned_until ? "<br>🚫 Banni jusqu’au " + E(dt(a.banned_until)) : ""}</p>
      <button class="btn" data-x="fname">✏️ Changer le pseudo</button><button class="btn" data-x="fmail">✉️ Changer l’e-mail</button><button class="btn main" data-x="fpw">🔑 Nouveau mot de passe</button>
      <p class="hint">🔒 Le mot de passe actuel est chiffré : personne ne peut le lire, pas même toi ni Supabase. Tu peux en définir un nouveau et le communiquer à la personne.</p></section>
      <section class="card"><h2>🧾 Profil public</h2><div style="display:flex;gap:14px;align-items:center">${photo ? `<img src="${E(photo)}" alt="" style="width:64px;height:64px;border-radius:50%;object-fit:cover">` : `<span style="font-size:46px;line-height:1">${E(emo)}</span>`}<div><b>${E(st.nom || nom)}</b><br><small>${st.lvl != null ? "Niveau d’aventure " + E(String(st.lvl)) : "Niveau inconnu"}</small></div></div>
        <ul>${jeux || "<li>Aucune statistique de jeu.</li>"}${vit.fav && vit.fav.jeu ? `<li>⭐ Jeu favori : ${E(vit.fav.jeu)} (${E(String(vit.fav.n || 0))} parties)</li>` : ""}${pins ? `<li>📌 Succès épinglés : ${pins}</li>` : ""}</ul>
        <button class="btn" data-x="favatar">😀 Changer l’avatar (emoji)</button>${photo ? `<button class="btn danger" data-x="fphoto">🗑️ Retirer la photo de profil</button>` : ""}
        ${det("Voir les statistiques brutes", st)}<button class="btn" data-x="fedit" data-k="stats">🛠️ Modifier les statistiques (avancé)</button>
        <p class="hint">Les statistiques sont recalculées par l’appli de la personne : une modification ici peut être remplacée à sa prochaine connexion. Pour un changement durable, utilise plutôt « Réglages synchronisés ».</p></section>
      <section class="card"><h2>⚙️ Réglages synchronisés (${Object.keys(en).length})</h2><p class="hint">Ce que la personne a enregistré dans son compte (profil, options, boutique…). Un changement fait ici est repris sur son appareil à sa prochaine ouverture de l’appli.</p>${rows || "<p>Aucun réglage enregistré.</p>"}</section>
      <section class="card"><h2>🎲 Parties en ligne (${c.nb || 0})</h2>${(c.parties || []).map((q, i) => `<details class="evdet"><summary><b>${E((q.data || {}).jeu || "Partie")}</b> <small>— ${E(dt(q.updated_at))}</small></summary>${pdesc(q.data)}${det("Voir le détail", q.data)}<button class="btn" data-x="fedit" data-k="partie" data-i="${i}">✏️ Modifier cette partie</button><button class="btn danger" data-x="fdelp" data-i="${i}">🗑️ Supprimer cette partie</button></details>`).join("") || "<p>Aucune.</p>"}${(c.nb || 0) > 50 ? '<p class="hint">Les 50 plus récentes sont affichées.</p>' : ""}</section><section class="card"><h2>🧾 Historique des actions admin</h2>${histo()}</section><section class="card">${instBox()}</section>`; };
  const fUp = () => { const l = document.getElementById("evflist"), bar = document.getElementById("evfbar"); if (l) l.innerHTML = fList(); if (bar) bar.innerHTML = fiBar(); const bk = document.getElementById("evbulk"); if (bk && typeof bulkBar === "function") bk.innerHTML = bulkBar(); };
  document.addEventListener("input", ev => { if (ev.target.id === "evfq") { FI.q = ev.target.value; fUp(); } });
  document.addEventListener("change", ev => { if (ev.target.id === "evfs") { FI.s = ev.target.value; fUp(); } });
  onClick(async ev => {
    const b = ev.target.closest("[data-x]");
    if (!b || !["ffilt", "fref", "fname", "fmail", "fpw", "fedit", "fkey", "favatar", "fphoto", "fsave", "fcancel", "fdelp", "copysqlf"].includes(b.dataset.x) || !admin()) return;
    const x = b.dataset.x, uid = FI.uid, c = FI.card || {}, nom = ((c.profile || {}).pseudo) || "ce compte";
    try {
      if (x === "ffilt") { FI.f = b.dataset.v; fUp(); return; }
      if (x === "copysqlf") { await navigator.clipboard.writeText(SQLF); FI.msg = "✅ SQL copié. Colle-le dans Supabase › SQL Editor puis Run."; jrn("🔑 SQL des fiches copié"); redrawF(); return; }
      if (x === "fref") { FI.list = null; FI.card = null; if (/#\/admin\/fiches/.test(location.hash)) loadList(); else loadCard(uid); return; }
      if (!UUID.test(uid)) return;
      if (x === "fcancel") { FI.edit = null; redrawF(); return; }
      if (x === "fname") { const np = (prompt("Nouveau pseudo pour « " + nom + " » (2 à 20 caractères)", nom) || "").trim(); if (np.length < 2 || np.length > 20 || np === nom) return; await rpc("admin_rename_account", { p_uid: uid, p_pseudo: np, p_email: Cloud.email(np) }); jrn("✏️ Pseudo : " + nom + " → " + np); FI.msg = "✅ Pseudo modifié."; await loadCard(uid); return; }
      if (x === "fmail") { const m = (prompt("Nouvel e-mail pour « " + nom + " »") || "").trim().toLowerCase(); if (!m || !Cloud.isMail(m)) { FI.msg = "E-mail invalide."; redrawF(); return; } if (!confirm("Changer l’e-mail de « " + nom + " » en " + m + " ?\nIl devra s’en servir pour se connecter.")) return; await rpc("admin_set_email", { p_uid: uid, p_email: m }); jrn("✉️ E-mail modifié : " + nom); FI.msg = "✅ E-mail modifié."; await loadCard(uid); return; }
      if (x === "fpw") { const pw = prompt("Nouveau mot de passe pour « " + nom + " » (6 caractères minimum)") || ""; if (pw.length < 6) { if (pw) { FI.msg = "Mot de passe trop court."; redrawF(); } return; } if (!confirm("Définir ce mot de passe pour « " + nom + " » ?\nL’ancien ne fonctionnera plus.")) return; await rpc("admin_set_password", { p_uid: uid, p_pw: pw }); jrn("🔑 Mot de passe réinitialisé : " + nom); FI.msg = "✅ Mot de passe modifié. Communique-le à la personne."; redrawF(); return; }
      if (x === "fedit") { const k = b.dataset.k, i = Number(b.dataset.i); let v, id = "", label = k;
        if (k === "stats") { v = (c.profile || {}).stats ?? {}; label = "statistiques (avancé)"; } else if (k === "partie") { const q = (c.parties || [])[i]; if (!q) return; v = q.data; id = String(q.id); label = "partie « " + ((q.data || {}).jeu || "") + " »"; } else return;
        const imgs = []; FI.edit = { kind: k, id, label, text: JSON.stringify(strip(v, imgs), null, 1), imgs }; redrawF(); window.scrollTo && window.scrollTo(0, 0); return; }
      if (x === "fkey") { const k = b.dataset.k, e = entriesOf(c)[k]; if (!e) return; const imgs = []; FI.edit = { kind: "key", key: k, id: "", label: lib(k), text: JSON.stringify(strip(e.v, imgs), null, 1), imgs }; redrawF(); window.scrollTo && window.scrollTo(0, 0); return; }
      if (x === "favatar") { const en = entriesOf(c), cur = ((en.me || {}).v || {}).emoji || (c.profile || {}).avatar || "", em = (prompt("Nouvel avatar pour « " + nom + " » (un emoji)", cur) || "").trim().slice(0, 8); if (!em || em === cur) return;
        await rpc("admin_edit", { p_kind: "avatar", p_uid: uid, p_id: "", p_val: em }); if (en.me) await putEntry(uid, c, "me", { ...en.me.v, emoji: em }); jrn("😀 Avatar modifié : " + nom); FI.msg = "✅ Avatar modifié" + (en.me ? " (repris sur son appareil à sa prochaine ouverture)." : "."); await loadCard(uid); return; }
      if (x === "fphoto") { if (!confirm("Retirer la photo de profil de « " + nom + " » ?\nSon avatar emoji sera affiché à la place.")) return; const en = entriesOf(c);
        if (en.me && en.me.v && en.me.v.photo) { const v = { ...en.me.v }; delete v.photo; await putEntry(uid, c, "me", v); }
        const s0 = { ...((c.profile || {}).stats || {}) }; if (s0.photo) { delete s0.photo; await rpc("admin_edit", { p_kind: "stats", p_uid: uid, p_id: "", p_val: s0 }); }
        jrn("🗑️ Photo retirée : " + nom); FI.msg = "✅ Photo retirée."; await loadCard(uid); return; }
      if (x === "fsave" && FI.edit) { const t = (document.getElementById("evje") || {}).value || "", e = FI.edit; let val; try { val = unstrip(JSON.parse(t), e.imgs || []); } catch (er) { FI.msg = "JSON invalide : " + er.message; redrawF(); return; }
        if (!confirm("Enregistrer cette modification pour « " + nom + " » ?")) return;
        if (e.kind === "key") { if (!c.reglages) { FI.msg = "Cette personne n’a encore aucun réglage synchronisé : rien à modifier."; redrawF(); return; } await putEntry(uid, c, e.key, val); } else await rpc("admin_edit", { p_kind: e.kind, p_uid: uid, p_id: e.id, p_val: val });
        jrn("✏️ " + e.label + " modifié : " + nom); FI.edit = null; FI.msg = "✅ Enregistré."; await loadCard(uid); return; }
      if (x === "fdelp") { const q = (c.parties || [])[Number(b.dataset.i)]; if (!q || !confirm("Supprimer cette partie de « " + nom + " » ? Impossible à annuler.")) return; await Cloud.rest("DELETE", "parties?owner=eq." + encodeURIComponent(uid) + "&id=eq." + encodeURIComponent(q.id)); jrn("🗑️ Partie supprimée : " + nom); FI.msg = "🗑️ Partie supprimée."; await loadCard(uid); }
    } catch (e) { FI.msg = "❌ " + errF(e); redrawF(); }
  });
  if (PAGES.admin) { const a4 = PAGES.admin; PAGES.admin = function () { const h = a4.apply(this, arguments);
    if (!admin()) return h;
    let m = location.hash.match(/^#\/admin\/fiche\/([^/?#]+)/); if (m) return fichePage(decodeURIComponent(m[1]));
    if (/^#\/admin\/fiches/.test(location.hash)) return fichesPage();
    if (/^#\/admin\/?$/.test(location.hash)) return h.replace('<section class="card nav"><h2>Que veux-tu faire ?</h2>', '<section class="card nav"><h2>Que veux-tu faire ?</h2><a href="#/admin/fiches"><i>👤</i><span>Fiches des comptes<small>Infos, mot de passe, profil, parties : tout voir et modifier</small></span><u>›</u></a>');
    return h; }; }
  // ---------- Diagnostic, réglages d'événements, tableau de bord, audit (admin) ----------
  const errRead = () => { try { return JSON.parse(localStorage.getItem("sm_errlog")) || []; } catch (e) { return []; } };
  const rpcA = (f, a) => { if (typeof Cloud === "undefined" || !Cloud.rest) throw new Error("Cloud indisponible"); return Cloud.rest("POST", "rpc/" + f, a || {}); };
  const errA = e => { const m = String((e && e.message) || e); return /PGRST202|42883|404|Could not find|does not exist/i.test(m) ? "Installe d’abord supabase-admin-distance.sql dans Supabase (une seule fois)." : /42501|403|Réservé/i.test(m) ? "Ton compte n’est pas administrateur : connecte-toi dans Mode admin › Connexion." : m.slice(0, 160); };
  const redrawAdm = () => { if (/^#\/admin/.test(location.hash)) document.getElementById("root").innerHTML = PAGES.admin(); };
  const backA = '<a class="back" href="#/admin">← Mode admin</a>';
  const sqlBox = () => `<details class="evdet"><summary>🛠️ SQL à installer (fichier supabase-admin-distance.sql)</summary><textarea class="admta" rows="6" readonly>${E(SQLV2)}</textarea><button class="btn main" data-x="copysqlv2">📋 Copier cette partie</button></details>`;
  // --- Configuration des événements (publiée par l'admin, lue par tous) ---
  const CFGK = "sm_evcfg", EVDEF = EV.map(e => [e[3], e[4]]), BDEF = BONUS.map(b => [b[3], b[4]]), NB0 = BONUS.length;
  const okMD = n => Number.isInteger(n) && n >= 101 && n <= 1231 && n % 100 >= 1 && n % 100 <= 31 && Math.floor(n / 100) <= 12;
  const cfgClean = c => { const o = { over: {}, custom: [] }; c = c || {};
    Object.entries(c.over || {}).slice(0, 40).forEach(([id, v]) => { if (!/^\w{1,20}$/.test(id) || !v) return; const x = { off: !!v.off }; if (okMD(v.start) && okMD(v.end) && v.start <= v.end) { x.start = v.start; x.end = v.end; } o.over[id] = x; });
    (c.custom || []).slice(0, 10).forEach(v => { if (!v || !okMD(v.start) || !okMD(v.end) || v.start > v.end) return; const nom = String(v.nom || "").trim().slice(0, 40); if (!nom) return; o.custom.push({ nom, emoji: String(v.emoji || "🎉").slice(0, 8), start: v.start, end: v.end, desc: String(v.desc || "").slice(0, 200), reward: String(v.reward || nom).slice(0, 60) }); });
    const m = c.maint; if (m && typeof m === "object") { const x = { on: !!m.on, msg: String(m.msg || "").slice(0, 200), banner: String(m.banner || "").slice(0, 200) }; if (x.on || x.msg || x.banner) o.maint = x; }
    if (/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(String(c.minv || ""))) o.minv = String(c.minv);
    if (c.flags && typeof c.flags === "object") { const f = {}; ["boutique", "soiree", "codes"].forEach(k => { if (c.flags[k] === false) f[k] = false; }); if (Object.keys(f).length) o.flags = f; }
    if (Array.isArray(c.packs)) { const l = []; c.packs.slice(0, 6).forEach(x => { if (x && /^https:\/\/(buy\.stripe\.com|checkout\.stripe\.com|donate\.stripe\.com|www\.paypal\.com|paypal\.me|pay\.sumup\.com|checkout\.revolut\.com)\/[\w\-./?=&%]{1,300}$/.test(String(x.url)) && Number.isFinite(+x.p) && +x.p >= 10 && +x.p <= 50000) l.push({ n: String(x.n || "Pack").slice(0, 30), p: Math.round(+x.p), prix: String(x.prix || "").slice(0, 12), url: String(x.url) }); }); if (l.length) o.packs = l; }
    if (Array.isArray(c.codes)) { const l = []; c.codes.slice(0, 30).forEach(x => { if (x && /^[a-f0-9]{64}$/.test(String(x.h)) && Number.isFinite(+x.p) && +x.p >= 1 && +x.p <= 500) l.push({ h: x.h, p: Math.round(+x.p), n: String(x.n || "Code promo").slice(0, 30), until: /^\d{4}-\d{2}-\d{2}$/.test(String(x.until || "")) ? x.until : "" }); }); if (l.length) o.codes = l; }
    if (c.gift && /^\w{1,16}$/.test(String(c.gift.id || "")) && Number.isFinite(+c.gift.p) && +c.gift.p >= 1 && +c.gift.p <= 100000) { o.gift = { id: String(c.gift.id), p: Math.round(+c.gift.p), n: String(c.gift.n || "Cadeau").slice(0, 30) }; if (okMD(c.gift.from)) o.gift.from = c.gift.from; }
    if (Array.isArray(c.promos)) { const l = []; c.promos.slice(0, 20).forEach(x => { if (x && /^[a-z]:.{1,55}$/.test(String(x.k)) && Number.isFinite(+x.pct) && +x.pct >= 5 && +x.pct <= 90 && /^\d{4}-\d{2}-\d{2}$/.test(String(x.until || ""))) l.push({ k: String(x.k), pct: Math.round(+x.pct), from: /^\d{4}-\d{2}-\d{2}$/.test(String(x.from || "")) ? x.from : "", until: x.until }); }); if (l.length) o.promos = l; }
    if (Array.isArray(c.prog)) { const l = []; c.prog.slice(0, 12).forEach(x => { if (x && /^\w{1,16}$/.test(String(x.id || "")) && /^\d{4}-\d{2}-\d{2}$/.test(String(x.date || "")) && String(x.nom || "").trim() && Number.isFinite(+x.p) && +x.p >= 0 && +x.p <= 100000) l.push({ id: String(x.id), date: x.date, nom: String(x.nom).trim().slice(0, 40), emoji: String(x.emoji || "🎁").slice(0, 8), p: Math.round(+x.p), msg: String(x.msg || "").slice(0, 80) }); }); if (l.length) o.prog = l; }
    if (c.eco && typeof c.eco === "object") { const e = {}, MS = ["serie", "ligue", "troph", "album", "defis", "defsem", "niveaux"];
      if (c.eco.mult && typeof c.eco.mult === "object") { const mm = {}; MS.forEach(k => { const v = +c.eco.mult[k]; if (Number.isFinite(v) && v >= 0 && v <= 4 && v !== 1) mm[k] = Math.round(v * 100) / 100; }); if (Object.keys(mm).length) e.mult = mm; }
      if (c.eco.prix && typeof c.eco.prix === "object") { const pr = {}; Object.entries(c.eco.prix).slice(0, 60).forEach(([k, v]) => { if (/^[a-z]:.{1,55}$/.test(k) && Number.isFinite(+v) && +v >= 1 && +v <= 100000) pr[k] = Math.round(+v); }); if (Object.keys(pr).length) e.prix = pr; }
      if (Array.isArray(c.eco.ab)) { const l = []; c.eco.ab.slice(0, 5).forEach(x => { if (x && /^[a-z]:.{1,55}$/.test(String(x.k)) && +x.a >= 1 && +x.b >= 1 && +x.a <= 100000 && +x.b <= 100000) l.push({ k: String(x.k), a: Math.round(+x.a), b: Math.round(+x.b), until: /^\d{4}-\d{2}-\d{2}$/.test(String(x.until || "")) ? x.until : "" }); }); if (l.length) e.ab = l; }
      if (Object.keys(e).length) o.eco = e; }
    if (Array.isArray(c.news)) { const l = []; c.news.slice(0, 20).forEach(n => { if (n && /^\d{4}-\d{2}-\d{2}$/.test(String(n.d)) && String(n.t || "").trim() && String(n.x || "").trim()) l.push({ d: String(n.d), t: String(n.t).trim().slice(0, 60), x: String(n.x).trim().slice(0, 400) }); }); if (l.length) o.news = l; }
    if (Array.isArray(c.faq)) { const l = []; c.faq.slice(0, 20).forEach(f => { if (f && String(f.q || "").trim() && String(f.a || "").trim()) l.push({ q: String(f.q).trim().slice(0, 100), a: String(f.a).trim().slice(0, 500) }); }); if (l.length) o.faq = l; }
    if (c.lig && typeof c.lig === "object") { const g = {}, th = c.lig.th, rec = c.lig.rec;
      if (Array.isArray(th) && th.length === 4 && th.every((v, i) => Number.isFinite(+v) && +v >= 1 && +v <= 100000 && (i === 0 || +v > +th[i - 1]))) g.th = th.map(v => Math.round(+v));
      if (Array.isArray(rec) && rec.length === 5 && rec.every(v => Number.isFinite(+v) && +v >= 0 && +v <= 100000)) g.rec = rec.map(v => Math.round(+v));
      if (Array.isArray(c.lig.s)) { const l = []; c.lig.s.slice(0, 12).forEach(x => { if (x && /^\d{4}-\d{2}-\d{2}$/.test(String(x.a)) && (x.b === "" || x.b == null || /^\d{4}-\d{2}-\d{2}$/.test(String(x.b))) && String(x.n || "").trim() && (!x.b || x.a <= x.b)) l.push({ n: String(x.n).trim().slice(0, 30), a: String(x.a), b: x.b ? String(x.b) : "" }); }); l.sort((p, q) => p.a < q.a ? -1 : 1); if (l.length) g.s = l; }
      if (Object.keys(g).length) o.lig = g; }
    return o; };
  let CF = (() => { try { return cfgClean(JSON.parse(localStorage.getItem(CFGK))); } catch (e) { return cfgClean({}); } })();
  const appliquerCfg = () => {
    EV.forEach((e, i) => { const o = CF.over[e[0]]; e[3] = EVDEF[i][0]; e[4] = EVDEF[i][1]; if (o) { if (o.off) { e[3] = 0; e[4] = 0; } else if (o.start) { e[3] = o.start; e[4] = o.end; } } });
    BONUS.length = NB0; BONUS.forEach((b, i) => { const o = CF.over[b[0]]; b[3] = BDEF[i][0]; b[4] = BDEF[i][1]; if (o) { if (o.off) { b[3] = 0; b[4] = 0; } else if (o.start) { b[3] = o.start; b[4] = o.end; } } });
    CF.custom.forEach((c, i) => BONUS.push(["perso" + i, c.emoji, c.nom, c.start, c.end, () => { const pris = badges().some(b => b === c.reward + " " + NOW().getFullYear()); return `<p>${E(c.desc)}</p><button data-x="cclaim" data-i="${i}" ${pris ? "disabled" : ""}>${pris ? "Récompense récupérée ✅" : "🎁 Récupérer ma récompense"}</button>`; }]));
  };
  appliquerCfg(); { const c = EV.find(e => md(NOW()) >= e[3] && md(NOW()) <= e[4]); if (!c) chip.textContent = "🏆 Événement"; }
  onClick(ev => { const b = ev.target.closest('[data-x="cclaim"]'); if (!b) return; const c = CF.custom[Number(b.dataset.i)]; if (!c || !(md(NOW()) >= c.start && md(NOW()) <= c.end)) return; win(c.reward + " " + NOW().getFullYear()); show("bonus"); });
  async function chargerCfg() { try { if (typeof Cloud === "undefined" || !Cloud.cfg || !(Cloud.cfg() || {}).url) return; const r = await Cloud.rest("GET", "event_config?id=eq.main&select=data"); if (r && r[0] && r[0].data) { CF = cfgClean(r[0].data); localStorage.setItem(CFGK, JSON.stringify(CF)); appliquerCfg(); verrou(); } } catch (e) { } }
  setTimeout(chargerCfg, 800);
  // --- état des pages admin ---
  const ST = { dg: null, au: null, db: null, ec: null, msg: "", busy: false };
  const charger = async (cle, fn, args) => { ST.busy = true; ST.msg = ""; try { ST[cle] = await rpcA(fn, args); } catch (e) { ST[cle] = null; ST.msg = errA(e); } ST.busy = false; redrawAdm(); };
  const bar2 = (n, max) => `<div style="background:#4f46e5;height:10px;border-radius:5px;width:${Math.max(2, Math.round(100 * n / (max || 1)))}%"></div>`;
  const dbPage = () => { if (!ST.db && !ST.busy) setTimeout(() => charger("db", "admin_dashboard")); const d = ST.db;
    const card = (e, v, t) => `<div style="flex:1 1 44%;padding:12px;border-radius:14px;background:#4f46e522;text-align:center"><div style="font-size:26px">${e}</div><b style="font-size:22px">${E(v)}</b><br><small>${t}</small></div>`;
    return backA + `<section class="card"><h1>📈 Comptes et activité</h1>${ST.msg ? `<p>⚠️ ${E(ST.msg)}</p>` : ""}${!d ? "<p>⏳ Chargement…</p>" : `<div style="display:flex;flex-wrap:wrap;gap:8px">${card("👥", d.comptes, "comptes")}${card("🆕", d.nouveaux7, "nouveaux (7 j)")}${card("🟢", d.actifs24, "actifs (24 h)")}${card("📅", d.actifs7, "actifs (7 j)")}${card("😴", d.inactifs, "inactifs (30 j)")}${card("⏳", d.attente, "en attente")}${card("🎲", d.parties, "parties en ligne")}${card("🔥", d.parties7, "parties (7 j)")}</div>
      <h2>Inscriptions (14 jours)</h2>${(d.inscriptions || []).map(x => `<p style="margin:3px 0"><small>${E(String(x.d).slice(5))} · ${x.n}</small>${bar2(x.n, Math.max(...d.inscriptions.map(y => y.n)))}</p>`).join("")}
      <h2>Jeux les plus joués</h2>${(d.jeux || []).map(x => `<p style="margin:3px 0"><small>${E(x.jeu)} · ${x.n}</small>${bar2(x.n, d.jeux[0].n)}</p>`).join("") || "<p>—</p>"}`}<button class="btn" data-x="dbref">🔄 Actualiser</button></section><section class="card">${sqlBox()}</section>`; };
  const auPage = () => { if (!ST.au && !ST.busy) setTimeout(() => charger("au", "admin_audit_list", { p_limit: 100 }));
    return backA + `<section class="card"><h1>🛡️ Journal d’audit</h1><p class="hint">Chaque action sensible faite par un administrateur (mot de passe, e-mail, modifications, activations, réglages d’événements) est enregistrée côté serveur.</p>${ST.msg ? `<p>⚠️ ${E(ST.msg)}</p>` : ""}${!ST.au ? "<p>⏳ Chargement…</p>" : (ST.au.map(a => `<p style="margin:6px 0"><b>${E(a.action)}</b> ${E(a.detail || "")}<br><small>${E(dt(a.at))} · admin ${E(String(a.admin || "").slice(0, 8))}${a.target ? " · cible " + E(String(a.target).slice(0, 8)) : ""}</small></p>`).join("") || "<p>Aucune action enregistrée.</p>")}<button class="btn" data-x="auref">🔄 Actualiser</button></section><section class="card">${sqlBox()}</section>`; };
  const ecPage = () => { const c = ST.ec || (ST.ec = JSON.parse(JSON.stringify(CF))), md2 = n => n ? "2000-" + String(Math.floor(n / 100)).padStart(2, "0") + "-" + String(n % 100).padStart(2, "0") : "";
    const row = (id, nom, em, s, e) => { const o = c.over[id] || {}; return `<p style="margin:8px 0"><label><input type="checkbox" id="ec_${id}_on" ${o.off ? "" : "checked"}> ${em} <b>${E(nom)}</b></label><br><input type="date" id="ec_${id}_s" value="${md2(o.start || s)}" style="width:46%"> → <input type="date" id="ec_${id}_e" value="${md2(o.end || e)}" style="width:46%"></p>`; };
    return backA + `<section class="card"><h1>🗓️ Réglage des événements</h1><p class="hint">Change les dates, désactive un événement ou crée le tien. Ce que tu publies s’applique à tous les joueurs (l’année est ignorée).</p>${ST.msg ? `<p>${E(ST.msg)}</p>` : ""}
      <h2>Événements principaux</h2>${EV.map((e, i) => row(e[0], e[2], e[1], EVDEF[i][0], EVDEF[i][1])).join("")}
      <h2>Événements éclair</h2>${BONUS.slice(0, NB0).map((b, i) => row(b[0], b[2], b[1], BDEF[i][0], BDEF[i][1])).join("")}
      <h2>Mes événements personnalisés (${c.custom.length}/10)</h2>${c.custom.map((x, i) => `<p>${E(x.emoji)} <b>${E(x.nom)}</b> · ${x.start % 100}/${Math.floor(x.start / 100)} → ${x.end % 100}/${Math.floor(x.end / 100)}<br><small>${E(x.desc)} · 🎁 ${E(x.reward)}</small> <button class="btn danger" data-x="ecdel" data-i="${i}">🗑️</button></p>`).join("")}
      <input id="ecn" placeholder="Nom (ex : Soirée de l’an 2)" maxlength="40"><input id="ece" placeholder="Emoji (ex : 🥳)" maxlength="8"><input id="ecs" type="date"><input id="ecf" type="date"><input id="ecd" placeholder="Description pour les joueurs" maxlength="200"><input id="ecr" placeholder="Nom de la récompense (ex : 🥳 Fêtard)" maxlength="60"><button class="btn" data-x="ecadd">➕ Ajouter</button>
      <p><button class="btn main" data-x="ecpub">💾 Publier pour tous</button> <button class="btn danger" data-x="ecraz">↩️ Dates d’origine</button></p></section><section class="card">${sqlBox()}</section>`; };
  const diagLines = async () => { const L = [], T = (ok, t, d) => L.push([ok, t, d || ""]);
    const ids = [...new Set(GROUPES.flatMap(g => g[1].map(x => x[0])).concat(["evenements", "bonus"]))];
    ids.forEach(id => { try { const h = PAGES[id](); T(typeof h === "string" && h.length > 20, "Page « " + id + " »"); } catch (e) { T(false, "Page « " + id + " »", e.message); } });
    try { localStorage.setItem("sm_t", "1"); T(localStorage.getItem("sm_t") === "1", "Stockage local"); localStorage.removeItem("sm_t"); } catch (e) { T(false, "Stockage local", e.message); }
    const v = verif(); T(!v.bad.length, "Données d’événements", v.bad.length ? v.bad.join(", ") : v.ok + " éléments");
    try { const r = await fetch("sw.js", { cache: "no-store" }), t = await r.text(), m = t.match(/VERSION = "([^"]+)"/); T(!!m && m[1].startsWith(Core.VERSION), "Version à jour", m ? "fichiers : " + m[1] + " · appli : " + Core.VERSION : "sw.js illisible"); } catch (e) { T(false, "Version à jour", "sw.js injoignable"); }
    try { if (typeof Cloud === "undefined" || !(Cloud.cfg() || {}).url) T(true, "Cloud", "non configuré (mode local)"); else { await Cloud.rest("GET", "event_config?select=id&limit=1"); T(true, "Cloud et réglages d’événements"); } } catch (e) { T(false, "Cloud et réglages d’événements", errA(e)); }
    const cs = errRead().filter(x => /^CSP/.test(x.m)); T(!cs.length, "Blocages de sécurité (CSP)", cs.length ? cs.length + " blocage(s) : voir le journal" : "aucun");
    return L; };
  const rapport = () => { const L = ST.dg || []; return ["ScoreMaster " + Core.VERSION + " · " + new Date().toLocaleString("fr-FR"), navigator.userAgent, location.hash, "", ...L.map(l => (l[0] ? "OK  " : "ÉCHEC ") + l[1] + (l[2] ? " : " + l[2] : "")), "", "Dernières erreurs :", ...errRead().slice(-10).map(x => new Date(x.t).toLocaleTimeString("fr-FR") + " " + x.m + " " + x.s)].join("\n"); };
  const dgPage = () => { const L = ST.dg, er = errRead().slice().reverse().slice(0, 20);
    return backA + `<section class="card"><h1>🧪 Diagnostic</h1><p class="hint">Vérifie que les pages, les données, la version et le cloud fonctionnent. Aucune donnée n’est modifiée.</p><button class="btn main" data-x="dgrun">▶ Lancer l’auto-test</button> ${L ? '<button class="btn" data-x="dgcopy">📋 Copier le rapport</button>' : ""}<p id="evsm" class="hint">${ST.busy ? "⏳ Test en cours…" : ""}</p>
      ${L ? `<p><b>${L.filter(l => l[0]).length}/${L.length} réussis</b></p>${L.map(l => `<p style="margin:4px 0">${l[0] ? "✅" : "❌"} ${E(l[1])}${l[2] ? `<br><small>${E(l[2])}</small>` : ""}</p>`).join("")}` : ""}</section>
      <section class="card"><h2>🐞 Journal d’erreurs (${errRead().length})</h2>${er.map(x => `<p style="margin:5px 0"><small>${E(new Date(x.t).toLocaleString("fr-FR"))}</small><br>${E(x.m)} <small>${E(x.s)}</small></p>`).join("") || "<p>Aucune erreur enregistrée. 🎉</p>"}${er.length ? '<button class="btn danger" data-x="dgclear">🗑️ Vider</button>' : ""}</section>`; };
  onClick(async ev => {
    const b = ev.target.closest("[data-x]");
    if (!b || !["dgrun", "dgcopy", "dgclear", "dbref", "auref", "ecadd", "ecdel", "ecpub", "ecraz", "copysqlv2"].includes(b.dataset.x) || !admin()) return;
    const x = b.dataset.x, v = id => { const o = document.getElementById(id); return o ? String(o.value || "").trim() : ""; };
    try {
      if (x === "dgrun") { ST.busy = true; ST.dg = null; redrawAdm(); ST.dg = await diagLines(); ST.busy = false; jrn("🧪 Auto-test : " + ST.dg.filter(l => !l[0]).length + " échec(s)"); redrawAdm(); }
      if (x === "dgcopy") { await navigator.clipboard.writeText(rapport()); const o = document.getElementById("evsm"); if (o) o.textContent = "✅ Rapport copié. Envoie-le moi."; }
      if (x === "dgclear") { localStorage.removeItem("sm_errlog"); redrawAdm(); }
      if (x === "copysqlv2") { await navigator.clipboard.writeText(SQLV2); b.textContent = "✅ Copié"; }
      if (x === "dbref") { ST.db = null; redrawAdm(); }
      if (x === "auref") { ST.au = null; redrawAdm(); }
      if (x.startsWith("ec")) { const c = ST.ec || (ST.ec = JSON.parse(JSON.stringify(CF))), mmdd = s => /^\d{4}-\d{2}-\d{2}$/.test(s) ? Number(s.slice(5, 7) + s.slice(8, 10)) : 0;
        const lire = () => { c.over = {}; [...EV, ...BONUS.slice(0, NB0)].forEach(e => { const on = document.getElementById("ec_" + e[0] + "_on"); if (!on) return; const s = mmdd(v("ec_" + e[0] + "_s")), f = mmdd(v("ec_" + e[0] + "_e")); const o = { off: !on.checked }; if (s && f && s <= f) { o.start = s; o.end = f; } if (o.off || o.start) c.over[e[0]] = o; }); };
        if (x === "ecadd") { lire(); const s = mmdd(v("ecs")), f = mmdd(v("ecf")), nom = v("ecn"); if (!nom || !s || !f || s > f) { ST.msg = "⚠️ Nom, début et fin requis (début avant fin, dans la même année)."; redrawAdm(); return; } if (c.custom.length >= 10) return; c.custom.push({ nom, emoji: v("ece") || "🎉", start: s, end: f, desc: v("ecd"), reward: v("ecr") || nom }); ST.msg = ""; redrawAdm(); }
        if (x === "ecdel") { lire(); c.custom.splice(Number(b.dataset.i), 1); redrawAdm(); }
        if (x === "ecraz") { if (!confirm("Revenir aux dates d’origine et supprimer les événements personnalisés (après publication) ?")) return; ST.ec = { over: {}, custom: [] }; redrawAdm(); }
        if (x === "ecpub") { lire(); const clean = cfgClean(c); if (!confirm("Publier ces réglages pour tous les joueurs ?")) return; await rpcA("admin_set_event_config", { p_data: clean }); if (!testOn()) CF = clean; localStorage.setItem(CFGK, JSON.stringify(CF)); appliquerCfg(); ST.ec = JSON.parse(JSON.stringify(CF)); ST.msg = "✅ Publié. Les joueurs le verront à leur prochaine ouverture."; jrn("🗓️ Réglages d’événements publiés"); redrawAdm(); }
      }
    } catch (e) { ST.busy = false; ST.msg = "❌ " + errA(e); redrawAdm(); }
  });
  if (PAGES.admin) { const a5 = PAGES.admin; PAGES.admin = function () { const h = a5.apply(this, arguments);
    if (!admin()) return h;
    if (/^#\/admin\/diagnostic/.test(location.hash)) return dgPage();
    if (/^#\/admin\/tbcomptes/.test(location.hash)) return dbPage();
    if (/^#\/admin\/audit/.test(location.hash)) return auPage();
    if (/^#\/admin\/evconfig/.test(location.hash)) return ecPage();
    if (/^#\/admin\/?$/.test(location.hash)) return h.replace('<section class="card nav"><h2>Que veux-tu faire ?</h2>', '<section class="card nav"><h2>Que veux-tu faire ?</h2>' + [["diagnostic", "🧪", "Diagnostic", "Auto-test et journal d’erreurs"], ["tbcomptes", "📈", "Comptes et activité", "Inscriptions, actifs, parties, jeux les plus joués"], ["audit", "🛡️", "Journal d’audit", "Actions sensibles des admins"], ["evconfig", "🗓️", "Réglage des événements", "Dates, activation, événements perso"]].map(x => `<a href="#/admin/${x[0]}"><i>${x[1]}</i><span>${x[2]}<small>${x[3]}</small></span><u>›</u></a>`).join(""));
    return h; }; }
  // ---------- v2.120.0 : bannissement, actions groupées, tableau de bord, signalements, sécurité, confort ----------
  const SQLR = String.raw`-- ScoreMaster v2.122.0 : règles de sécurité Supabase (à coller UNE fois : SQL Editor > Run). Relançable sans risque.
-- 1) Transfert de parties : une partie « récupérée » doit contenir TON pseudo (ou un surnom libre), jamais le pseudo d'un autre compte ; 60 par jour maximum.
create or replace function public.sm_norm(t text) returns text language sql immutable as $$ select lower(regexp_replace(coalesce(t, ''), '[^A-Za-z0-9]', '', 'g')) $$;
create or replace function public.parties_garde() returns trigger language plpgsql security definer set search_path = public as $$
declare me text; rec text; nm text; ok boolean := false; n integer;
begin
  if coalesce(new.data->>'recupere', '') <> 'true' then return new; end if;
  if tg_op = 'UPDATE' and coalesce(old.data->>'recupere', '') = 'true' then return new; end if;
  if coalesce(public.is_admin(), false) then return new; end if;
  select count(*) into n from public.parties where owner = new.owner and coalesce(data->>'recupere', '') = 'true' and updated_at > now() - interval '1 day';
  if n >= 60 then raise exception 'Limite de 60 parties récupérées par jour atteinte.' using errcode = 'P0001'; end if;
  select public.sm_norm(pseudo) into me from public.profiles where user_id = new.owner;
  rec := public.sm_norm(new.data->>'reclame');
  for nm in select public.sm_norm(x) from jsonb_array_elements_text(case when jsonb_typeof(new.data->'joueurs') = 'array' then new.data->'joueurs' else '[]'::jsonb end) x loop
    if nm <> '' and (nm = me or (nm = rec and not exists (select 1 from public.profiles p where p.user_id <> new.owner and public.sm_norm(p.pseudo) = nm))) then ok := true; end if;
  end loop;
  if not ok then raise exception 'Récupération refusée : cette partie ne contient pas ton pseudo (ou un surnom libre).' using errcode = '42501'; end if;
  return new;
end $$;
drop trigger if exists parties_garde on public.parties;
create trigger parties_garde before insert or update on public.parties for each row execute function public.parties_garde();
-- 2) Historique des changements de pseudo (lisible par l'admin seulement)
create table if not exists public.pseudo_hist (id bigserial primary key, user_id uuid, ancien text, nouveau text, at timestamptz not null default now());
alter table public.pseudo_hist enable row level security;
revoke all on table public.pseudo_hist from anon, authenticated;
grant select on table public.pseudo_hist to authenticated;
drop policy if exists pseudo_hist_admin on public.pseudo_hist;
create policy pseudo_hist_admin on public.pseudo_hist for select to authenticated using (public.is_admin());
create or replace function public.pseudo_log() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.pseudo is distinct from new.pseudo then insert into public.pseudo_hist(user_id, ancien, nouveau) values (new.user_id, old.pseudo, new.pseudo); end if;
  return new;
end $$;
drop trigger if exists pseudo_log on public.profiles;
create trigger pseudo_log after update of pseudo on public.profiles for each row execute function public.pseudo_log();
-- 3) Journal d'audit en lecture seule : personne ne peut le modifier ni l'effacer (pour purger : supprimer ce déclencheur d'abord)
create or replace function public.audit_immuable() returns trigger language plpgsql as $$ begin raise exception 'Le journal d''audit est en lecture seule.'; end $$;
do $$ begin
  if to_regclass('public.admin_audit') is not null then
    execute 'drop trigger if exists audit_immuable on public.admin_audit';
    execute 'create trigger audit_immuable before update or delete on public.admin_audit for each row execute function public.audit_immuable()';
  end if;
end $$;
revoke all on function public.sm_norm(text) from public;
grant execute on function public.sm_norm(text) to authenticated;
`;
  const SQLB = [
    "create or replace function public.admin_ban(p_uid uuid, p_hours integer, p_reason text) returns boolean " + G, "begin", CHK, PROT,
    "  update auth.users set banned_until = now() + (case when coalesce(p_hours, 0) <= 0 then 876000 else least(p_hours, 876000) end) * interval '1 hour' where id = p_uid;",
    "  perform public.sm_audit('ban', p_uid, left(coalesce(p_reason, '') || ' (' || coalesce(p_hours, 0) || ' h)', 140));", "  return true;", "end $$;",
    "create or replace function public.admin_unban(p_uid uuid) returns boolean " + G, "begin", CHK,
    "  update auth.users set banned_until = null where id = p_uid;", "  perform public.sm_audit('unban', p_uid, '');", "  return true;", "end $$;",
    "create or replace function public.admin_banned() returns jsonb " + G, "begin", CHK,
    "  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'until', banned_until)) from auth.users where banned_until is not null and banned_until > now()), '[]'::jsonb);", "end $$;",
    "create or replace function public.admin_activate_users(p_uids uuid[]) returns integer " + G, "declare n integer;", "begin", CHK,
    "  update auth.users set email_confirmed_at = now() where id = any(p_uids) and email_confirmed_at is null;", "  get diagnostics n = row_count;",
    "  perform public.sm_audit('activate_users', null, n::text || ' compte(s)');", "  return n;", "end $$;",
    "revoke all on function public.admin_ban(uuid, integer, text), public.admin_unban(uuid), public.admin_banned(), public.admin_activate_users(uuid[]) from public, anon;",
    "grant execute on function public.admin_ban(uuid, integer, text), public.admin_unban(uuid), public.admin_banned(), public.admin_activate_users(uuid[]) to authenticated;"
  ].join("\n");
  Object.assign(ACT, { ban: "🚫 Compte banni", unban: "✅ Bannissement levé", activate_users: "✅ Comptes activés", confirm_accounts: "✅ Tous les comptes activés", edit_pseudo: "✏️ Pseudo modifié", event_config: "🗓️ Réglages d’événements / annonce publiés", rename: "✏️ Pseudo modifié" });
  const BAN = { map: null, rep: null };
  const sqlBBox = () => `<details class="evdet"><summary>🛠️ SQL du bannissement et des actions groupées (à coller une fois)</summary><p class="hint">Fichier supabase-admin-securite.sql : Supabase › SQL Editor › colle › Run. Sans lui, le reste de la page fonctionne, seuls bannir et « Activer la sélection » seront indisponibles.</p><textarea class="admta" rows="6" readonly>${E(SQLB)}</textarea><button class="btn main" data-x="copysqlb">📋 Copier le SQL</button></details>`;
  const loadBan = async () => { BAN.map = {}; try { const r = await rpc("admin_banned"); (r || []).forEach(x => { BAN.map[x.id] = x.until; }); } catch (e) { }
    try { await Cloud.loadBans(); (Cloud.bans || []).forEach(b => { if (b.user_id && !BAN.map[b.user_id]) BAN.map[b.user_id] = b.until || "2999-01-01T00:00:00Z"; }); } catch (e) { } };
  // bannit à la fois dans l'appli (table « bans », comme la page Bannis) et côté connexion Supabase (si le SQL de sécurité est installé)
  const banOne = async (uid, pseudo, h, why) => { let ok = false, er = null;
    try { await rpc("admin_ban", { p_uid: uid, p_hours: h, p_reason: why }); ok = true; } catch (e) { if (/prot[ée]g/i.test(String((e && e.message) || e))) throw e; er = e; }
    try { await Cloud.rest("POST", "bans?on_conflict=user_id", { user_id: uid, pseudo: pseudo || null, reason: why || null, until: h ? new Date(Date.now() + h * 3600000).toISOString() : null }, { Prefer: "resolution=merge-duplicates,return=minimal" }); ok = true; } catch (e) { er = er || e; }
    if (!ok) throw er || new Error("Échec du bannissement"); };
  const unbanOne = async uid => { let ok = false, er = null;
    try { await rpc("admin_unban", { p_uid: uid }); ok = true; } catch (e) { er = e; }
    try { await Cloud.rest("DELETE", "bans?user_id=eq." + encodeURIComponent(uid)); ok = true; } catch (e) { er = er || e; }
    if (!ok) throw er || new Error("Échec"); };
  const loadRep = async () => { try { const r = await Cloud.rest("GET", "signalements?select=id&traite=eq.false&limit=200"); BAN.rep = Array.isArray(r) ? r.length : 0; } catch (e) { BAN.rep = 0; } redrawAdm(); };
  const banned = id => BAN.map && BAN.map[id] && new Date(BAN.map[id]).getTime() > Date.now();
  // --- sélection groupée sur la liste ---
  FI.sel = new Set();
  const shown = () => (FI.list || []).filter(fOk);
  const bulkBar = () => { const n = FI.sel.size; return `<p style="margin:10px 0 0"><button class="btn" data-x="ball" style="display:inline-block;width:auto;padding:8px 13px;font-size:13px">☑️ Tout sélectionner (${shown().length})</button> ${n ? `<button class="btn" data-x="bclr" style="display:inline-block;width:auto;padding:8px 13px;font-size:13px">✖️ Aucun</button> <button class="btn main" data-x="bact" style="display:inline-block;width:auto;padding:8px 13px;font-size:13px">✅ Activer la sélection (${n})</button> <button class="btn" data-x="bmail" style="display:inline-block;width:auto;padding:8px 13px;font-size:13px">📋 Copier les e-mails</button> <button class="btn danger" data-x="bban" style="display:inline-block;width:auto;padding:8px 13px;font-size:13px">🚫 Bannir la sélection</button>` : ""} <button class="btn" data-x="bcsv" style="display:inline-block;width:auto;padding:8px 13px;font-size:13px">📄 Exporter en CSV (${n || shown().length})</button></p>`; };
  const csvCell = v => { let s = String(v == null ? "" : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const csv = () => { const l = FI.sel.size ? (FI.list || []).filter(u => FI.sel.has(u.id)) : shown(); return "\ufeff" + [["Pseudo", "E-mail", "Dernière connexion", "Parties", "Créé le", "Activé", "Banni"].map(csvCell).join(";")].concat(l.map(u => [u.pseudo || "", u.email || "", u.last || "", u.parties || 0, u.created_at || "", u.confirmed ? "oui" : "non", banned(u.id) ? "oui" : "non"].map(csvCell).join(";"))).join("\r\n"); };
  // --- confirmation forte : il faut taper un mot ---
  const sure = (txt, mot) => (prompt(txt + "\n\nPour confirmer, tape : " + mot) || "").trim().toUpperCase() === mot;
  // --- page signalements / accueil / fiche : retouches de l'affichage ---
  const SECN = ["compte", "profil", "reglages", "parties", "histo"];
  const secOrder = () => { try { const o = JSON.parse(localStorage.getItem("sm_fiche_order")); if (Array.isArray(o) && o.length === 4 && [1, 2, 3, 4].every(k => o.includes(k))) return o; } catch (e) { } return [1, 2, 3, 4]; };
  const fiche2 = h => {
    const c = FI.card; if (!c) return h; const a = c.auth || {}, uid = FI.uid;
    h = h.replace('<button class="btn" data-x="fname">', `<button class="btn" data-x="fcopy" data-v="${E(a.email || "")}">📋 Copier l’e-mail</button><button class="btn" data-x="fcopy" data-v="${E(a.id || uid)}">📋 Copier l’identifiant</button><button class="btn" data-x="fname">`);
    const bn = banned(uid) || (a.banned_until && new Date(a.banned_until).getTime() > Date.now());
    const san = `<section class="card"><h2>🚫 Sanction</h2>${bn ? `<p>🚫 Banni jusqu’au <b>${E(dt(a.banned_until || BAN.map[uid]))}</b>. La personne ne peut plus se connecter.</p><button class="btn main" data-x="funban">✅ Lever le bannissement</button>` : `<p>Empêche la personne de se connecter pour une durée choisie. Les comptes administrateurs sont protégés.</p><button class="btn danger" data-x="fban">🚫 Bannir ce compte…</button>`}<button class="btn" data-x="fvue">${FI.vue ? "↩️ Quitter la vue joueur" : "👁️ Voir comme le joueur (lecture seule)"}</button></section>`;
    const parts = h.split('<section class="card">'), ci = parts.findIndex(p => p.startsWith("<h1>"));
    if (ci < 0 || parts.length < ci + 5) return h.replace('<section class="card"><h2>🧾 Profil public</h2>', san + '<section class="card"><h2>🧾 Profil public</h2>');
    const pre = parts.slice(0, ci).join('<section class="card">'), sec = i => '<section class="card">' + parts[ci + i];
    if (FI.vue) { const pr = sec(1).replace(/<button[\s\S]*?<\/button>/g, "").replace(/<details[\s\S]*?<\/details>/g, "").replace(/<p class="hint">[\s\S]*?<\/p>/g, ""); return pre + `<section class="card"><h1>👁️ Vue joueur : ${E(((c.profile || {}).pseudo) || "(sans pseudo)")}</h1></section>` + san + `<p class="hint" style="margin:10px 16px">👁️ Voici ce que voient les autres joueurs (profil public).</p>` + pr; }
    const ord = secOrder(), mv = (i, k) => sec(i).replace(/<h2>/, `<h2><button class="btn" data-x="fup" data-i="${k}" style="float:right;width:auto;padding:2px 10px;font-size:13px" title="Monter">⬆️</button>`);
    return pre + sec(0) + san + ord.map(i => mv(i, i)).join("") + (parts[ci + 5] ? sec(5).replace("</section>", sqlBBox() + "</section>") : "");
  };
  // --- tableau de bord lisible ---
  const dash2 = () => { if (!ST.db && !ST.busy) setTimeout(() => charger("db", "admin_dashboard")); if (BAN.rep == null) { BAN.rep = 0; setTimeout(loadRep); } const d = ST.db;
    const card = (e, v, t, href) => `<${href ? `a href="${href}"` : "div"} style="flex:1 1 44%;padding:12px;border-radius:14px;background:#4f46e522;text-align:center;text-decoration:none;color:inherit;display:block"><div style="font-size:24px">${e}</div><b style="font-size:24px">${E(v)}</b><br><small>${t}</small></${href ? "a" : "div"}>`;
    let h = backA + `<section class="card"><h1>📈 Comptes et activité</h1>${ST.msg ? `<p>⚠️ ${E(ST.msg)}</p>` : ""}${!d ? "<p>⏳ Chargement…</p>" : ""}`;
    if (d) { const ins = d.inscriptions || [], mx = Math.max(1, ...ins.map(y => y.n)), jx = d.jeux || [];
      const alertes = [(d.attente > 0 ? `⏳ ${d.attente} compte(s) non activé(s) → <a href="#/admin/fiches" data-x="gowait">voir</a>` : ""), (BAN.rep > 0 ? `🚩 ${BAN.rep} signalement(s) à traiter → <a href="#/admin/signalements">ouvrir</a>` : "")].filter(Boolean);
      h += (alertes.length ? `<p style="padding:10px;border-radius:12px;background:#f59e0b22">${alertes.join("<br>")}</p>` : `<p class="hint">✅ Rien à traiter.</p>`) +
        `<div style="display:flex;flex-wrap:wrap;gap:8px">${card("👥", d.comptes, "comptes", "#/admin/fiches")}${card("🆕", d.nouveaux7, "nouveaux (7 j)")}${card("🟢", d.actifs24, "actifs (24 h)")}${card("📅", d.actifs7, "actifs (7 j)")}${card("⏳", d.attente, "non activés")}${card("🎲", d.parties, "parties en ligne")}</div>
        <h2>Inscriptions (14 jours)</h2><div style="display:flex;align-items:flex-end;gap:3px;height:110px">${ins.map(y => `<div title="${E(String(y.d))} : ${y.n}" style="flex:1;text-align:center"><small>${y.n || ""}</small><div style="background:#4f46e5;border-radius:4px 4px 0 0;height:${Math.round(80 * y.n / mx) + 2}px"></div></div>`).join("")}</div><p class="hint" style="display:flex;justify-content:space-between;margin:2px 0"><span>${ins.length ? E(String(ins[0].d).slice(5)) : ""}</span><span>${ins.length ? E(String(ins[ins.length - 1].d).slice(5)) : ""}</span></p>
        <h2>🏆 Jeux les plus joués</h2>${jx.slice(0, 5).map((x, i) => `<p style="margin:5px 0"><b>${i + 1}.</b> ${E(x.jeu)} <small>· ${x.n} partie(s)</small>${bar2(x.n, jx[0].n)}</p>`).join("") || "<p>—</p>"}`; }
    return h + `<button class="btn" data-x="dbref">🔄 Actualiser</button></section><section class="card">${sqlBox()}</section>`; };
  // --- journal complet avec filtres ---
  const AU = { act: "", q: "" };
  const au2 = () => { if (!ST.au && !ST.busy) setTimeout(() => charger("au", "admin_audit_list", { p_limit: 300 })); const l = ST.au || [], acts = [...new Set(l.map(x => x.action))].sort(), q = Core.norm(AU.q);
    const f = l.filter(x => (!AU.act || x.action === AU.act) && (!q || Core.norm((x.detail || "") + " " + (x.target || "") + " " + (x.admin || "")).includes(q)));
    return backA + `<section class="card"><h1>🛡️ Journal d’audit</h1><p class="hint">Chaque action sensible faite par un administrateur est enregistrée côté serveur. ${l.length} entrée(s).</p>${ST.msg ? `<p>⚠️ ${E(ST.msg)}</p>` : ""}
      <p><select id="evau">${'<option value="">Toutes les actions</option>' + acts.map(a => `<option value="${E(a)}" ${AU.act === a ? "selected" : ""}>${E(ACT[a] || a)}</option>`).join("")}</select></p><input id="evauq" value="${E(AU.q)}" placeholder="🔍 Identifiant de compte ou texte" autocomplete="off">
      <div id="evaul">${auRows(f)}</div><button class="btn" data-x="auref">🔄 Actualiser</button><button class="btn" data-x="aucsv">📄 Exporter en CSV</button></section><section class="card">${sqlBox()}</section>`; };
  const auFilt = () => { const l = ST.au || [], q = Core.norm(AU.q); return l.filter(x => (!AU.act || x.action === AU.act) && (!q || Core.norm((x.detail || "") + " " + (x.target || "") + " " + (x.admin || "")).includes(q))); };
  const auRows = f => !ST.au ? "<p>⏳ Chargement…</p>" : f.map(a => `<p style="margin:6px 0"><b>${E(ACT[a.action] || a.action)}</b> ${E(a.detail || "")}<br><small>${E(dt(a.at))} · admin ${E(String(a.admin || "").slice(0, 8))}${a.target ? ` · cible <a href="#/admin/fiche/${E(a.target)}">${E(String(a.target).slice(0, 8))}</a>` : ""}</small></p>`).join("") || "<p>Aucune action ne correspond.</p>";
  document.addEventListener("input", ev => { if (ev.target.id === "evauq") { AU.q = ev.target.value; const o = document.getElementById("evaul"); if (o) o.innerHTML = auRows(auFilt()); } });
  document.addEventListener("change", ev => { if (ev.target.id === "evau") { AU.act = ev.target.value; const o = document.getElementById("evaul"); if (o) o.innerHTML = auRows(auFilt()); } });
  document.addEventListener("change", ev => { const t = ev.target; if (t && t.dataset && t.dataset.sel) { if (t.checked) FI.sel.add(t.dataset.sel); else FI.sel.delete(t.dataset.sel); const b = document.getElementById("evbulk"); if (b) b.innerHTML = bulkBar(); } });
  onClick(async ev => {
    const b = ev.target.closest("[data-x]");
    if (!b || !["ball", "bclr", "bact", "bcsv", "fban", "funban", "fvue", "fup", "fcopy", "copysqlb", "aucsv"].includes(b.dataset.x) || !admin()) return;
    const x = b.dataset.x, uid = FI.uid, nom = (((FI.card || {}).profile) || {}).pseudo || "ce compte";
    const tel = (txt, name) => { const u = URL.createObjectURL(new Blob([txt], { type: "text/csv;charset=utf-8" })), a = document.createElement("a"); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
    try {
      if (x === "copysqlb") { await navigator.clipboard.writeText(SQLB); b.textContent = "✅ Copié"; return; }
      if (x === "fcopy") { await navigator.clipboard.writeText(b.dataset.v || ""); b.textContent = "✅ Copié"; return; }
      if (x === "ball") { shown().forEach(u => FI.sel.add(u.id)); fUp(); document.querySelectorAll("[data-sel]").forEach(i => { i.checked = FI.sel.has(i.dataset.sel); }); return; }
      if (x === "bclr") { FI.sel.clear(); fUp(); return; }
      if (x === "bcsv") { tel(csv(), "comptes-scoremaster.csv"); jrn("📄 Export CSV des comptes"); return; }
      if (x === "aucsv") { const l = auFilt(); tel("\ufeff" + [["Date", "Action", "Détail", "Admin", "Cible"].map(csvCell).join(";")].concat(l.map(a => [a.at, a.action, a.detail || "", a.admin || "", a.target || ""].map(csvCell).join(";"))).join("\r\n"), "journal-audit.csv"); return; }
      if (x === "bact") { const ids = [...FI.sel].filter(i => UUID.test(i)); if (!ids.length) return; if (!sure("Activer " + ids.length + " compte(s) sans attendre leur e-mail de confirmation ?", "ACTIVER")) return; const n = await rpc("admin_activate_users", { p_uids: ids }); FI.msg = "✅ " + n + " compte(s) activé(s)."; jrn("✅ Activation groupée : " + n); FI.sel.clear(); FI.list = null; loadList(); return; }
      if (x === "fvue") { FI.vue = !FI.vue; redrawF(); return; }
      if (x === "fup") { const k = Number(b.dataset.i), o = secOrder(), p = o.indexOf(k); if (p > 0) { o.splice(p, 1); o.splice(p - 1, 0, k); try { localStorage.setItem("sm_fiche_order", JSON.stringify(o)); } catch (e) { } redrawF(); } return; }
      if (!UUID.test(uid)) return;
      if (x === "funban") { if (!confirm("Lever le bannissement de « " + nom + " » ?")) return; await unbanOne(uid); jrn("✅ Bannissement levé : " + nom); await loadBan(); await loadCard(uid); return; }
      if (x === "fban") { const d = (prompt("Bannir « " + nom + " » pour combien de temps ?\n1 = 24 heures\n2 = 7 jours\n3 = 30 jours\n4 = définitivement") || "").trim(), h = { 1: 24, 2: 168, 3: 720, 4: 0 }[d]; if (h === undefined) return;
        const why = (prompt("Motif (visible dans le journal d’audit) :") || "").trim().slice(0, 100); if (!sure("Bannir « " + nom + " » " + (h ? "pour " + h / 24 + " jour(s)" : "définitivement") + (why ? " (" + why + ")" : "") + " ?", "BANNIR")) return;
        await banOne(uid, nom, h, why); jrn("🚫 Bannissement : " + nom); await loadBan(); await loadCard(uid); FI.msg = "🚫 Compte banni."; redrawF(); return; }
    } catch (e) { FI.msg = "❌ " + errF(e); redrawF(); }
  });
  // --- déconnexion automatique du mode admin après 30 min d'inactivité ---
  { let last = Date.now(); ["click", "keydown", "touchstart", "scroll"].forEach(e => document.addEventListener(e, () => { last = Date.now(); }, { passive: true }));
    setInterval(() => { if (!admin() || Date.now() - last < 30 * 60 * 1000) return; try { const o = JSON.parse(localStorage.getItem("sm_admin_v1")) || {}; o.on = false; localStorage.setItem("sm_admin_v1", JSON.stringify(o)); } catch (e) { } if (/^#\/admin/.test(location.hash)) location.hash = "#/admin"; last = Date.now(); jrn("⏱️ Mode admin verrouillé (inactivité)"); redrawAdm(); }, 30000); }
  if (PAGES.admin) { const a6 = PAGES.admin; PAGES.admin = function () { let h = a6.apply(this, arguments);
    if (!admin()) return h;
    if (/^#\/admin\/tbcomptes/.test(location.hash)) return dash2();
    if (/^#\/admin\/audit/.test(location.hash)) return au2();
    if (/^#\/admin\/fiche\//.test(location.hash)) { if (BAN.map == null) { BAN.map = {}; setTimeout(loadBan); } return fiche2(h); }
    if (/^#\/admin\/fiches/.test(location.hash)) { if (BAN.map == null) { BAN.map = {}; setTimeout(async () => { await loadBan(); fUp(); }); } return h; }
    if (/^#\/admin\/signalements/.test(location.hash)) return h.replace(/(<a[^>]*href="#\/joueur\/u:([0-9a-f-]{36})"[^>]*>[^<]*<\/a>)/gi, '$1 <a class="btn" href="#/admin/fiche/$2" style="display:inline-block;width:auto;padding:6px 12px;font-size:13px">🛡️ Fiche admin · sanction</a> <a class="btn" href="#/admin/messages/$2" style="display:inline-block;width:auto;padding:6px 12px;font-size:13px">✉️ Répondre</a>');
    if (/^#\/admin\/?$/.test(location.hash)) { if (BAN.rep == null) { BAN.rep = 0; setTimeout(loadRep); } return h.replace('<section class="card nav"><h2>Que veux-tu faire ?</h2>', '<section class="card nav"><h2>Que veux-tu faire ?</h2>' + (BAN.rep > 0 ? `<a href="#/admin/signalements"><i>🚩</i><span>${BAN.rep} signalement(s) à traiter<small>Ouvre, puis « Fiche admin · sanction »</small></span><u>›</u></a>` : "")); }
    return h; }; }
  // ---------- v2.120.1 : réparation de l'affichage des variantes, gloire modifiable, mode test sur mon propre compte ----------
  try { const st = document.createElement("style"); st.textContent = ".vck{display:flex!important;flex-direction:row!important;justify-content:flex-start!important;align-items:flex-start!important;gap:10px!important}.vck input{width:22px!important;height:22px!important;min-width:22px!important;padding:0!important;margin:2px 0 0!important;flex:0 0 22px!important;box-sizing:border-box!important}.vck span{flex:1 1 auto!important;min-width:0!important;display:grid!important;writing-mode:horizontal-tb!important;text-align:left!important;word-break:normal!important}.vck b,.vck small{writing-mode:horizontal-tb!important}"; document.head.appendChild(st); } catch (e) { }
  const LV = () => (typeof Core !== "undefined" && Core.LEVELS) || [];
  const OVK = ["pg", "jouees", "victoires"];
  const getOv = () => { try { const o = Core.get("adm.ov"); return o && typeof o === "object" ? o : {}; } catch (e) { return {}; } };
  // affichage local (écrans de stats et classement) quand le mode admin est actif ; le profil public n'est touché que si « pub » est coché
  if (typeof Core !== "undefined" && Core.stats) { const s0 = Core.stats; Core.stats = function () { const out = s0.apply(this, arguments);
    try { const ov = getOv(), m = arguments[1]; if (!admin() || Core.__nostat || !ov[m] || !Array.isArray(out)) return out; const me = Core.norm((Core.me() || {}).nom || "");
      return out.map(r => { if (Core.norm(r.nom) !== me) return r; const o = ov[m], x = { ...r }; OVK.forEach(k => { if (Number.isFinite(o[k])) x[k] = o[k]; }); if (Number.isFinite(o.pg)) x.niveau = Core.level(o.pg); return x; }); } catch (e) { return out; } }; }
  const rangOpt = sel => '<option value="">Auto (réel)</option>' + LV().map((l, i) => `<option value="${i}" ${sel === i ? "selected" : ""}>${E(l[2] + " " + l[1] + " · " + l[0] + " pts")}</option>`).join("");
  const ptsToIdx = p => { let i = -1; LV().forEach((l, k) => { if (p === l[0]) i = k; }); return i; };
  const TS = { msg: "" };
  const moiPage = () => { const ov = getOv(), row = (m, t) => { const o = ov[m] || {}; return `<h2>${t}</h2><label class="admlab">⭐ Rang de gloire <select id="tm_${m}_r">${rangOpt(ptsToIdx(o.pg))}</select></label><label class="admlab">🎲 Parties jouées <input type="number" id="tm_${m}_j" min="0" max="99999" value="${Number.isFinite(o.jouees) ? o.jouees : ""}" placeholder="Auto"></label><label class="admlab">🏆 Victoires <input type="number" id="tm_${m}_v" min="0" max="99999" value="${Number.isFinite(o.victoires) ? o.victoires : ""}" placeholder="Auto"></label>`; };
    return backA + `<section class="card"><h1>🧪 Mon compte — mode test</h1><p class="hint">Change ici l’affichage de TES statistiques pour tester l’appli. Rien n’est effacé : tes vraies parties restent intactes, et « Tout remettre à zéro » rétablit tout. Réservé au mode admin.</p>${TS.msg ? `<p>${E(TS.msg)}</p>` : ""}
      ${row("cartes", "🃏 Cartes")}${row("autres", "🎲 Autres jeux")}<h2>🧬 Niveau d’aventure</h2><label class="admlab"><input type="number" id="tm_lvl" min="0" max="999" value="${Number.isFinite(ov.lvl) ? ov.lvl : ""}" placeholder="Auto"></label>
      <p><label><input type="checkbox" id="tm_pub" ${ov.pub ? "checked" : ""} style="width:auto"> Publier aussi sur mon profil public (visible par les autres joueurs)</label></p>
      <button class="btn main" data-x="tsave">💾 Enregistrer</button><button class="btn danger" data-x="treset">↩️ Tout remettre à zéro</button><p class="hint">Sécurité : il faut être en mode admin pour voir cette page, et taper TEST pour valider. Les statistiques d’un compte sont calculées sur l’appareil : c’est la même protection que le reste du mode admin.</p></section>`; };
  onClick(async ev => {
    const b = ev.target.closest("[data-x]"); if (!b || !["tsave", "treset", "fglo"].includes(b.dataset.x) || !admin()) return;
    const x = b.dataset.x, v = id => { const o = document.getElementById(id); return o ? o.value : ""; };
    try {
      if (x === "treset") { if (!sure("Remettre tes statistiques réelles ?", "TEST")) return; Core.set("adm.ov", {}); try { Cloud.pushProfile(true); } catch (e) { } TS.msg = "✅ Remis à zéro."; jrn("🧪 Mode test : remis à zéro"); redrawAdm(); return; }
      if (x === "tsave") { const ov = { pub: !!(document.getElementById("tm_pub") || {}).checked }, num = s => { s = String(s).trim(); const n = Number(s); return s !== "" && Number.isFinite(n) && n >= 0 && n <= 99999 ? Math.floor(n) : undefined; };
        ["cartes", "autres"].forEach(m => { const r = v("tm_" + m + "_r"), o = {}; if (r !== "" && LV()[Number(r)]) o.pg = LV()[Number(r)][0]; const j = num(v("tm_" + m + "_j")), w = num(v("tm_" + m + "_v")); if (j !== undefined) o.jouees = j; if (w !== undefined) o.victoires = w; if (Object.keys(o).length) ov[m] = o; });
        const l = num(v("tm_lvl")); if (l !== undefined) ov.lvl = l;
        if (!sure("Appliquer ces statistiques de test" + (ov.pub ? " ET les publier sur ton profil public" : "") + " ?", "TEST")) return;
        Core.set("adm.ov", ov); try { Cloud.pushProfile(true); } catch (e) { } TS.msg = "✅ Enregistré" + (ov.pub ? " (profil public mis à jour dans quelques secondes)." : " (affichage local seulement)."); jrn("🧪 Mode test appliqué"); redrawAdm(); return; }
      if (x === "fglo") { const uid = FI.uid, c = FI.card || {}, nom = ((c.profile || {}).pseudo) || "ce compte"; if (!UUID.test(uid)) return;
        if (!c.reglages) { FI.msg = "Cette personne n’a encore aucun réglage synchronisé : impossible de rendre le changement durable."; redrawF(); return; }
        const L = LV(); if (!L.length) { FI.msg = "Rangs indisponibles."; redrawF(); return; }
        const mo = (prompt("Modifier la gloire de « " + nom + " »\n1 = Cartes\n2 = Autres jeux") || "").trim(), m = { 1: "cartes", 2: "autres" }[mo]; if (!m) return;
        const ch = (prompt("Rang pour " + (m === "cartes" ? "les Cartes" : "les Autres jeux") + " (numéro) :\n" + L.map((l, i) => i + " = " + l[2] + " " + l[1] + " (" + l[0] + " pts)").join("\n") + "\n\nÉcris « auto » pour revenir au rang réel.") || "").trim().toLowerCase();
        const ov = { ...((entriesOf(c)["adm.ov"] || {}).v || {}), pub: true }, p = c.profile || {}, st = JSON.parse(JSON.stringify(p.stats || {}));
        if (ch === "auto") { delete ov[m]; } else { const i = Number(ch); if (!Number.isInteger(i) || !L[i]) { FI.msg = "Numéro de rang invalide."; redrawF(); return; } if (!sure("Mettre « " + nom + " » au rang " + L[i][1] + " (" + (m === "cartes" ? "Cartes" : "Autres jeux") + ") ?", "GLOIRE")) return; ov[m] = { ...(ov[m] || {}), pg: L[i][0] }; st[m] = { ...(st[m] || {}), pg: L[i][0], niveau: Core.level(L[i][0]) }; }
        await putEntry(uid, c, "adm.ov", ov); if (ch !== "auto") await rpc("admin_edit", { p_kind: "stats", p_uid: uid, p_id: "", p_val: st });
        jrn("⭐ Gloire modifiée : " + nom); await loadCard(uid); FI.msg = ch === "auto" ? "✅ Retour au rang réel (pris en compte à sa prochaine ouverture de l’appli)." : "✅ Gloire modifiée. Elle est enregistrée dans son compte : son appareil la garde à chaque mise à jour."; redrawF(); return; }
    } catch (e) { FI.msg = "❌ " + errF(e); TS.msg = "❌ " + errF(e); redrawF(); redrawAdm(); }
  });
  if (PAGES.admin) { const a7 = PAGES.admin; PAGES.admin = function () { let h = a7.apply(this, arguments);
    if (!admin()) return h;
    if (/^#\/admin\/moi/.test(location.hash)) return moiPage();
    if (/^#\/admin\/fiche\//.test(location.hash)) return h.replace('<button class="btn" data-x="favatar">', '<button class="btn" data-x="fglo">⭐ Modifier la gloire (rang)</button><button class="btn" data-x="favatar">');
    if (/^#\/admin\/?$/.test(location.hash)) return h.replace('<section class="card nav"><h2>Que veux-tu faire ?</h2>', '<section class="card nav"><h2>Que veux-tu faire ?</h2><a href="#/admin/moi"><i>🧪</i><span>Mon compte — mode test<small>Changer mes propres stats, gloire, niveau</small></span><u>›</u></a>');
    return h; }; }
  // ---------- v2.120.2 : annuler une modification admin (réglages, statistiques, avatar), recherche par identifiant ----------
  const UNK = "sm_adm_undo";
  const unRd = () => { try { const l = JSON.parse(localStorage.getItem(UNK)); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
  const unWr = l => { try { while (l.length > 30) l.shift(); localStorage.setItem(UNK, JSON.stringify(l)); } catch (e) { try { localStorage.setItem(UNK, JSON.stringify(l.slice(-5))); } catch (e2) { } } };
  if (typeof Cloud !== "undefined" && Cloud.rest && !Cloud.__undoWrap) { Cloud.__undoWrap = 1; const r0 = Cloud.rest;
    Cloud.rest = function (m, p, body) {
      try { if (p === "rpc/admin_edit" && body && UUID.test(body.p_uid || "") && FI.card && FI.uid === body.p_uid && !body.__undo) { const c = FI.card, e = { t: Date.now(), id: Date.now() + "-" + Math.random().toString(36).slice(2, 7), uid: body.p_uid, nom: ((c.profile || {}).pseudo) || "compte", kind: body.p_kind };
          if (body.p_kind === "entries") { const old = entriesOf(c), nw = body.p_val || {}, ch = {}; Object.keys({ ...old, ...nw }).forEach(k => { if (JSON.stringify((old[k] || {}).v) !== JSON.stringify((nw[k] || {}).v)) ch[k] = old[k] ? { v: old[k].v } : null; }); if (Object.keys(ch).length) { e.old = ch; unWr(unRd().concat([e])); } }
          else if (body.p_kind === "stats") { e.old = (c.profile || {}).stats || {}; unWr(unRd().concat([e])); }
          else if (body.p_kind === "avatar") { e.old = (c.profile || {}).avatar || "🎲"; unWr(unRd().concat([e])); } } } catch (er) { }
      return r0.apply(this, arguments); }; }
  const unSec = () => { const l = unRd().filter(x => x.uid === FI.uid).slice(-8).reverse(); if (!l.length) return "";
    const lab = { entries: "Réglages", stats: "Statistiques", avatar: "Avatar" };
    return `<section class="card"><h2>↩️ Annuler une modification</h2><p class="hint">Garde les anciennes valeurs de ce compte sur cet appareil (8 dernières).</p>${l.map(x => `<p>${lab[x.kind] || x.kind}${x.kind === "entries" ? " <small>(" + E(Object.keys(x.old).map(lib).join(", ").slice(0, 80)) + ")</small>" : ""} <small>· ${E(ago(new Date(x.t)))}</small><br><button class="btn" data-x="fundo" data-t="${E(String(x.id || x.t))}">↩️ Remettre l’ancienne valeur</button></p>`).join("")}</section>`; };
  onClick(async ev => {
    const b = ev.target.closest('[data-x="fundo"]'); if (!b || !admin()) return;
    const uid = FI.uid, c = FI.card || {}, e = unRd().find(x => String(x.id || x.t) === b.dataset.t && x.uid === uid); if (!e || !UUID.test(uid)) return;
    try { if (!confirm("Remettre l’ancienne valeur (" + e.kind + ") pour « " + e.nom + " » ?")) return;
      if (e.kind === "entries") { if (!c.reglages) { FI.msg = "Aucun réglage synchronisé."; redrawF(); return; } const en = { ...entriesOf(c) }; Object.keys(e.old).forEach(k => { if (e.old[k]) en[k] = { v: e.old[k].v, t: Date.now() }; else delete en[k]; }); await rpc("admin_edit", { p_kind: "entries", p_uid: uid, p_id: "", p_val: en, __undo: 1 }); }
      else await rpc("admin_edit", { p_kind: e.kind, p_uid: uid, p_id: "", p_val: e.old, __undo: 1 });
      unWr(unRd().filter(x => String(x.id || x.t) !== b.dataset.t)); jrn("↩️ Modification annulée : " + e.nom); await loadCard(uid); FI.msg = "✅ Ancienne valeur rétablie."; redrawF();
    } catch (er) { FI.msg = "❌ " + errF(er); redrawF(); } });
  if (PAGES.admin) { const a8 = PAGES.admin; PAGES.admin = function () { let h = a8.apply(this, arguments);
    if (admin() && /^#\/admin\/fiche\//.test(location.hash) && FI.card && !FI.vue) { const u = unSec(); if (u) { const i = h.lastIndexOf('<section class="card">'); h = i < 0 ? h + u : h.slice(0, i) + u + h.slice(i); } }
    return h; }; }
  // ---------- v2.120.3 : vérification de l'installation (quelles fonctions Supabase manquent) ----------
  const SANTE = { res: null, busy: false };
  const PROBES = [
    ["admin_users", {}, "Liste des comptes", "F"], ["admin_user_card", { p_uid: "x" }, "Fiche d’un compte", "F"], ["admin_set_password", { p_uid: "x", p_pw: "x" }, "Nouveau mot de passe", "F"], ["admin_set_email", { p_uid: "x", p_email: "x" }, "Changer l’e-mail", "F"], ["admin_edit", { p_kind: "x", p_uid: "x", p_id: "", p_val: {} }, "Modifier profil, réglages, parties", "F"],
    ["admin_dashboard", {}, "Tableau de bord", "V"], ["admin_audit_list", { p_limit: 1 }, "Journal d’audit", "V"], ["admin_set_event_config", { p_data: null }, "Réglage des événements", "V"],
    ["admin_pending_accounts", {}, "Comptes non activés", "A"], ["admin_confirm_accounts_x", null, "", ""],
    ["admin_banned", {}, "Liste des bannis", "B"], ["admin_ban", { p_uid: "x", p_hours: 1, p_reason: "" }, "Bannir un compte", "B"], ["admin_unban", { p_uid: "x" }, "Lever un bannissement", "B"], ["admin_activate_users", { p_uids: ["x"] }, "Activer la sélection", "B"],
    ["sm_norm", { t: "x" }, "Verrou du transfert de parties", "C"]
  ].filter(p => p[1] !== null);
  const GRP = { F: ["supabase-admin-distance.sql (fiches)", () => SQLF], V: ["supabase-admin-distance.sql (tableau de bord, audit)", () => SQLV2], A: ["supabase-admin-distance.sql (comptes)", () => SQLAUTO], B: ["supabase-admin-securite.sql", () => SQLB], C: ["supabase-admin-securite2.sql (verrou du transfert de parties)", () => SQLR] };
  async function santeRun() { SANTE.busy = true; SANTE.res = null; redrawAdm(); const res = [];
    for (const [fn, args, nom, g] of PROBES) { let st = "ok", d = "";
      try { await Cloud.rest("POST", "rpc/" + fn, args); } catch (e) { const m = String((e && e.message) || e);
        if (/PGRST202|42883|Could not find|404/i.test(m)) { st = "ko"; d = "absente : à installer"; }
        else if (/42501|403|Réservé|not admin/i.test(m)) { st = "adm"; d = "ton compte n’est pas reconnu comme administrateur"; }
        else st = "ok"; } // toute autre erreur (argument volontairement invalide) prouve que la fonction existe
      res.push({ fn, nom, g, st, d }); }
    let sr = "ok"; try { await Cloud.rest("GET", "signalements?select=id&limit=1"); } catch (e) { sr = /42P01|does not exist/i.test(String(e.message)) ? "ko" : "adm"; }
    res.push({ fn: "signalements", nom: "Table des signalements", g: "", st: sr, d: sr === "ko" ? "absente (voir supabase.sql)" : sr === "adm" ? "accès refusé" : "" });
    SANTE.res = res; SANTE.busy = false; redrawAdm(); }
  const sante = () => { const r = SANTE.res, groups = r ? [...new Set(r.filter(x => x.st === "ko" && x.g).map(x => x.g))] : [];
    const connecte = (() => { try { return Cloud.active && Cloud.active(); } catch (e) { return false; } })();
    return backA + `<section class="card"><h1>🩺 Vérifier l’installation</h1><p class="hint">Teste, sans rien modifier, que chaque fonction du mode admin est bien installée dans Supabase et que ton compte est administrateur.</p>${connecte === false ? "<p>⚠️ Tu n’es pas connecté à ton compte en ligne : connecte-toi d’abord (Profil).</p>" : ""}
      <button class="btn main" data-x="srun">${SANTE.busy ? "⏳ Test en cours…" : "▶ Lancer la vérification"}</button>
      ${r ? `<p><b>${r.filter(x => x.st === "ok").length}/${r.length} fonctions prêtes</b></p>${r.map(x => `<p style="margin:5px 0">${x.st === "ok" ? "✅" : x.st === "ko" ? "❌" : "⚠️"} ${E(x.nom)}${x.d ? `<br><small>${E(x.d)}</small>` : ""}</p>`).join("")}
      ${r.some(x => x.st === "adm") ? `<p>⚠️ Ton compte n’est pas administrateur côté serveur : dans Supabase › SQL Editor, ajoute ton identifiant dans la table <code>admins</code>.</p>` : ""}
      ${groups.length ? `<h2>À installer</h2>${groups.map(g => `<p>${E(GRP[g][0])}<br><button class="btn" data-x="scopy" data-g="${g}">📋 Copier ce SQL</button></p>`).join("")}<p class="hint">Colle chaque bloc dans Supabase › SQL Editor › Run, puis relance la vérification.</p>` : (r.every(x => x.st === "ok") ? "<p>🎉 Tout est installé.</p>" : "")}` : ""}</section>`; };
  onClick(async ev => { const b = ev.target.closest("[data-x]"); if (!b || !["srun", "scopy"].includes(b.dataset.x) || !admin()) return;
    try { if (b.dataset.x === "srun") { if (!SANTE.busy) await santeRun(); } else { const g = GRP[b.dataset.g]; if (g) { await navigator.clipboard.writeText(g[1]()); b.textContent = "✅ Copié"; } } } catch (e) { SANTE.busy = false; SANTE.res = null; redrawAdm(); } });
  if (PAGES.admin) { const a9 = PAGES.admin; PAGES.admin = function () { let h = a9.apply(this, arguments);
    if (!admin()) return h;
    if (/^#\/admin\/sante/.test(location.hash)) return sante();
    if (/^#\/admin\/?$/.test(location.hash)) return h.replace('<section class="card nav"><h2>Que veux-tu faire ?</h2>', '<section class="card nav"><h2>Que veux-tu faire ?</h2><a href="#/admin/sante"><i>🩺</i><span>Vérifier l’installation<small>Une fonction ne marche pas ? Vois ce qui manque</small></span><u>›</u></a>');
    return h; }; }
  // ---------- v2.120.4 : bannir / copier les e-mails de la sélection, fiche précédente / suivante ----------
  const sortedShown = () => { const T = x => (x ? new Date(x).getTime() : 0) || 0, l = shown();
    l.sort((x, y) => FI.s === "created" ? T(y.created_at) - T(x.created_at) : FI.s === "name" ? (!x.pseudo - !y.pseudo) || String(x.pseudo || "").localeCompare(String(y.pseudo || ""), "fr") : FI.s === "parties" ? (y.parties || 0) - (x.parties || 0) : T(y.last) - T(x.last)); return l; };
  onClick(async ev => { const b = ev.target.closest("[data-x]"); if (!b || !["bban", "bmail"].includes(b.dataset.x) || !admin()) return;
    const ids = [...FI.sel].filter(i => UUID.test(i)); if (!ids.length) return;
    try {
      if (b.dataset.x === "bmail") { const m = (FI.list || []).filter(u => FI.sel.has(u.id) && u.email).map(u => u.email).join("; "); await navigator.clipboard.writeText(m); b.textContent = "✅ Copié"; return; }
      const d = (prompt("Bannir " + ids.length + " compte(s) pour combien de temps ?\n1 = 24 heures\n2 = 7 jours\n3 = 30 jours\n4 = définitivement") || "").trim(), h = { 1: 24, 2: 168, 3: 720, 4: 0 }[d]; if (h === undefined) return;
      const why = (prompt("Motif (visible dans le journal d’audit) :") || "").trim().slice(0, 100);
      if (!sure("Bannir " + ids.length + " compte(s) " + (h ? "pour " + h / 24 + " jour(s)" : "définitivement") + " ?", "BANNIR")) return;
      let ok = 0, ko = 0; for (const id of ids) { try { const u0 = (FI.list || []).find(u => u.id === id); await banOne(id, u0 && u0.pseudo, h, why); ok++; } catch (e) { ko++; } }
      jrn("🚫 Bannissement groupé : " + ok); FI.sel.clear(); await loadBan(); FI.msg = "🚫 " + ok + " compte(s) banni(s)" + (ko ? " · " + ko + " refusé(s) (comptes administrateurs protégés ou erreur)" : "") + "."; FI.list = null; loadList();
    } catch (e) { FI.msg = "❌ " + errF(e); redrawF(); } });
  if (PAGES.admin) { const a10 = PAGES.admin; PAGES.admin = function () { let h = a10.apply(this, arguments);
    if (admin() && /^#\/admin\/fiche\//.test(location.hash) && FI.list && !FI.vue) { const l = sortedShown(), i = l.findIndex(u => u.id === FI.uid);
      if (i >= 0 && l.length > 1) { const pv = l[(i - 1 + l.length) % l.length], nx = l[(i + 1) % l.length], nav = `<p style="display:flex;justify-content:space-between;gap:8px;margin:6px 16px"><a href="#/admin/fiche/${E(pv.id)}">← ${E(pv.pseudo || "(sans pseudo)")}</a><small>${i + 1}/${l.length}</small><a href="#/admin/fiche/${E(nx.id)}">${E(nx.pseudo || "(sans pseudo)")} →</a></p>`; h = h.replace(/(<a class="back"[^>]*>[^<]*<\/a>)/, "$1" + nav); } }
    return h; }; }
  // ---------- v2.120.5 : comptes suivis (⭐), export du journal d'un compte ----------
  const PINK = "sm_adm_pins";
  const pinsGet = () => { try { const l = JSON.parse(localStorage.getItem(PINK)); return new Set(Array.isArray(l) ? l.filter(x => UUID.test(x)).slice(0, 200) : []); } catch (e) { return new Set(); } };
  const pinsSet = s => { try { localStorage.setItem(PINK, JSON.stringify([...s].slice(0, 200))); } catch (e) { } };
  if (!FILT.some(f => f[0] === "pin")) FILT.push(["pin", "⭐ Suivis"]);
  onClick(async ev => { const b = ev.target.closest("[data-x]"); if (!b || !["fpin", "fauditcsv"].includes(b.dataset.x) || !admin()) return;
    if (b.dataset.x === "fpin") { ev.preventDefault(); const id = b.dataset.id || FI.uid; if (!UUID.test(id)) return; const s = pinsGet(); if (s.has(id)) s.delete(id); else s.add(id); pinsSet(s); if (/#\/admin\/fiches/.test(location.hash)) fUp(); else redrawF(); return; }
    const l = FI.audit || []; const csvc = v => '"' + String(v == null ? "" : v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"';
    const txt = "\ufeff" + [["Date", "Action", "Détail"].map(csvc).join(";")].concat(l.map(a => [a.at, a.action, a.detail || ""].map(csvc).join(";"))).join("\r\n");
    const u = URL.createObjectURL(new Blob([txt], { type: "text/csv;charset=utf-8" })), a = document.createElement("a"); a.href = u; a.download = "journal-compte.csv"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); });
  if (PAGES.admin) { const a11 = PAGES.admin; PAGES.admin = function () { let h = a11.apply(this, arguments);
    if (admin() && /^#\/admin\/fiche\//.test(location.hash) && FI.card && !FI.vue) { const p = pinsGet().has(FI.uid);
      h = h.replace('<button class="btn" data-x="fname">', `<button class="btn" data-x="fpin" data-id="${E(FI.uid)}">${p ? "⭐ Compte suivi (retirer)" : "☆ Suivre ce compte"}</button><button class="btn" data-x="fname">`);
      if ((FI.audit || []).length) h = h.replace(/(<h2>(?:<button[^>]*>[^<]*<\/button>)?🧾 Historique des actions admin<\/h2>)/, '$1<button class="btn" data-x="fauditcsv">📄 Exporter ce journal (CSV)</button>'); }
    return h; }; }
  // ---------- v2.120.6 : notes privées par compte (gardées sur cet appareil) ----------
  const NTK = "sm_adm_notes";
  const notesGet = () => { try { const o = JSON.parse(localStorage.getItem(NTK)); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } };
  const noteOf = id => String(notesGet()[id] || "");
  const noteSave = (id, t) => { try { const o = notesGet(); t = String(t || "").slice(0, 1000); if (t.trim()) o[id] = t; else delete o[id]; localStorage.setItem(NTK, JSON.stringify(o)); return true; } catch (e) { return false; } };
  onClick(ev => { const b = ev.target.closest('[data-x="fnote"]'); if (!b || !admin() || !UUID.test(FI.uid)) return; const t = (document.getElementById("evnote") || {}).value || "";
    const ok = noteSave(FI.uid, t); b.textContent = ok ? "✅ Note enregistrée" : "❌ Stockage plein"; if (ok) jrn("📝 Note modifiée"); });
  if (PAGES.admin) { const a12 = PAGES.admin; PAGES.admin = function () { let h = a12.apply(this, arguments);
    if (admin() && /^#\/admin\/fiche\//.test(location.hash) && FI.card && !FI.vue) { const sec = `<section class="card"><h2>📝 Note privée</h2><textarea id="evnote" rows="3" maxlength="1000" placeholder="Ex : prévenu le 12/12, doublon de tel compte…">${E(noteOf(FI.uid))}</textarea><button class="btn" data-x="fnote">💾 Enregistrer la note</button><p class="hint">Visible seulement sur cet appareil, jamais envoyée à la personne ni au serveur.</p></section>`;
      const i = h.indexOf('<section class="card"><h2>🧾 Profil public</h2>') >= 0 ? h.indexOf('<section class="card"><h2>🧾 Profil public</h2>') : h.indexOf('<section class="card"><h2>🚫 Sanction</h2>'); h = i < 0 ? h : h.slice(0, i) + sec + h.slice(i); }
    return h; }; }
  // ---------- v2.120.7 : sauvegarde / transfert des données admin locales (suivis, notes) ----------
  const SV = { msg: "" };
  const svData = () => ({ v: 1, pins: [...pinsGet()], notes: notesGet() });
  const svPage = () => backA + `<section class="card"><h1>💾 Sauvegarde admin</h1><p class="hint">Tes comptes suivis ⭐ et tes notes 📝 sont gardés sur cet appareil. Copie-les ici pour les mettre sur un autre appareil ou les garder en sécurité.</p>${SV.msg ? `<p>${E(SV.msg)}</p>` : ""}
    <p>${pinsGet().size} compte(s) suivi(s) · ${Object.keys(notesGet()).length} note(s)</p><button class="btn main" data-x="svcopy">📋 Copier ma sauvegarde</button>
    <h2>Restaurer</h2><textarea id="evsv" rows="5" placeholder="Colle ici une sauvegarde copiée plus tôt"></textarea><button class="btn" data-x="svload">⬇️ Fusionner avec cet appareil</button><p class="hint">La fusion ajoute les suivis et les notes manquants ; en cas de note sur le même compte, celle collée remplace l’actuelle.</p></section>`;
  onClick(async ev => { const b = ev.target.closest("[data-x]"); if (!b || !["svcopy", "svload"].includes(b.dataset.x) || !admin()) return;
    try { if (b.dataset.x === "svcopy") { await navigator.clipboard.writeText(JSON.stringify(svData())); b.textContent = "✅ Copié"; return; }
      let d; try { d = JSON.parse((document.getElementById("evsv") || {}).value || ""); } catch (e) { SV.msg = "❌ Ce texte n’est pas une sauvegarde valide."; redrawAdm(); return; }
      if (!d || d.v !== 1) { SV.msg = "❌ Sauvegarde non reconnue."; redrawAdm(); return; }
      const s = pinsGet(); (Array.isArray(d.pins) ? d.pins : []).forEach(x => { if (UUID.test(x)) s.add(x); }); pinsSet(s);
      let n = 0; Object.entries(d.notes && typeof d.notes === "object" ? d.notes : {}).forEach(([k, t]) => { if (UUID.test(k) && typeof t === "string") { noteSave(k, t); n++; } });
      jrn("💾 Sauvegarde admin fusionnée"); SV.msg = "✅ Fusionné : " + s.size + " suivi(s), " + n + " note(s) reçue(s)."; redrawAdm();
    } catch (e) { SV.msg = "❌ " + String((e && e.message) || e).slice(0, 100); redrawAdm(); } });
  if (PAGES.admin) { const a13 = PAGES.admin; PAGES.admin = function () { let h = a13.apply(this, arguments);
    if (!admin()) return h;
    if (/^#\/admin\/sauve/.test(location.hash)) return svPage();
    if (/^#\/admin\/?$/.test(location.hash)) return h.replace('<section class="card nav"><h2>Que veux-tu faire ?</h2>', '<section class="card nav"><h2>Que veux-tu faire ?</h2><a href="#/admin/sauve"><i>💾</i><span>Sauvegarde admin<small>Suivis et notes : copier / restaurer</small></span><u>›</u></a>');
    return h; }; }
  // ---------- v2.120.10 : menu admin rangé par thèmes, recherche, récents, verrouillage immédiat ----------
  const RCK = "sm_adm_recent";
  const rcGet = () => { try { const l = JSON.parse(localStorage.getItem(RCK)); return Array.isArray(l) ? l.filter(x => /^[a-z0-9]{2,20}$/i.test(x)).slice(0, 4) : []; } catch (e) { return []; } };
  window.addEventListener("hashchange", () => { try { const m = location.hash.match(/^#\/admin\/([a-z0-9]{2,20})/i); if (m && admin()) { const l = [m[1]].concat(rcGet().filter(x => x !== m[1])).slice(0, 4); localStorage.setItem(RCK, JSON.stringify(l)); } } catch (e) { } });
  const MENUG = [["👥 Comptes et joueurs", ["aujourdhui", "fiches", "comptes", "visiteurs", "bans", "noirs", "signalements", "moderation", "mots", "historique", "retours", "depannage", "joueurs", "joueur", "doublons", "comparer", "moi"]], ["📊 Suivi et sécurité", ["tableau", "tbcomptes", "stats", "suspects", "audit", "securite", "connexion", "sante", "retention", "produit", "csv", "alertes", "graphes", "journal", "auto", "test", "ecosuivi", "recomp", "ventes", "corrections", "saisons", "newsletter", "calendrier", "appsante", "confsave", "recherche", "taches", "retcomptes", "aide"]], ["🎉 Événements et annonces", ["evenements", "evconfig", "annonce", "bonus", "tournois", "programme", "promos"]], ["🎲 Mes données", ["parties", "donnees", "cadres", "titres", "export"]], ["🧰 Outils", ["diagnostic", "sauve", "simu", "maintenance", "modules", "codes", "import", "cadeaux", "uniques", "messages", "sanctions", "sondages", "triche", "economie", "planning", "activite"]], ["⚠️ Zone sensible", ["danger"]]];
  onClick(ev => { const b = ev.target.closest('[data-x="alock"]'); if (!b || !admin()) return; try { const o = JSON.parse(localStorage.getItem("sm_admin_v1")) || {}; o.on = false; localStorage.setItem("sm_admin_v1", JSON.stringify(o)); } catch (e) { } jrn("🔒 Mode admin verrouillé"); location.hash = "#/admin"; redrawAdm(); });
  document.addEventListener("input", ev => { if (ev.target.id !== "evadq") return; const q = Core.norm(ev.target.value || ""); document.querySelectorAll("#evadmenu .evmg").forEach(g => { let n = 0; g.querySelectorAll("a").forEach(a => { const ok = !q || Core.norm(a.textContent).includes(q); a.style.display = ok ? "" : "none"; if (ok) n++; }); g.style.display = n ? "" : "none"; }); });
  if (PAGES.admin) { const a15 = PAGES.admin; PAGES.admin = function () { let h = a15.apply(this, arguments);
    if (!admin() || !/^#\/admin\/?$/.test(location.hash)) return h;
    [["tournois", "🏆", "Tournois", "Créer, lancer et trancher les litiges"], ["programme", "🗓️", "Événements programmés", "Surprises à date fixe"], ["promos", "🏷️", "Promos et stock limité", "Soldes et séries limitées"], ["joueur", "🧾", "Fiche joueur", "Tout sur un joueur + notes privées"], ["doublons", "👯", "Comptes en double", "Même appareil, même IP, pseudos proches"], ["comparer", "⚖️", "Comparer deux joueurs", "Statistiques côte à côte"], ["ecosuivi", "🪙", "Suivi de l’économie", "Pièces créées, dépensées, inflation"], ["recomp", "🎛️", "Récompenses et prix", "Multiplicateurs et prix de la boutique"], ["ventes", "🛍️", "Ventes et tests A/B", "Objets les plus achetés, prix A/B"], ["corrections", "🧾", "Corrections de solde", "Remboursements avec journal"], ["saisons", "🏟️", "Saisons de ligue", "Seuils, récompenses, remise à zéro"], ["newsletter", "📰", "Newsletter", "Messages groupés avec modèles"], ["calendrier", "🗓️", "Calendrier visuel", "Événements, surprises, promos, saisons"], ["aujourdhui", "☀️", "Aujourd’hui", "Alertes, chiffres du jour, raccourcis"], ["taches", "✅", "Tâches admin", "Check-list du jour et de la semaine"], ["retcomptes", "📈", "Rétention des comptes", "Retour à J1, J7, J30 par semaine"], ["aide", "❓", "Aide et nouveautés", "FAQ et journal des changements des joueurs"], ["appsante", "🩺", "Santé de l’appli", "Erreurs, versions des appareils, lenteurs"], ["confsave", "💾", "Sauvegarde de la configuration", "Exporter, restaurer, instantanés"], ["recherche", "🔎", "Recherche globale", "Joueur, objet, partie, message"], ["moderation", "🛡️", "File de modération", "Signalements, pseudos suspects, comptes à activer"], ["mots", "🔤", "Mots interdits", "Filtre pour pseudos et profils"], ["historique", "📚", "Historique des sanctions", "Avertissements, sourdines, bans d’un joueur"], ["graphes", "📊", "Tableau de bord graphique", "Courbes : actifs, inscriptions, parties"], ["journal", "📜", "Journal d’activité", "Filtrer par source, période, texte"], ["auto", "🚨", "Alertes automatiques", "Seuils et prévention à l’ouverture"], ["test", "🧪", "Mode test sans risque", "Essayer sans rien envoyer"], ["csv", "💾", "CSV et sauvegardes auto", "CSV des parties et joueurs, copies quotidiennes"], ["simu", "🤖", "Simulateur de parties", "Parties en boucle sur mon compte"], ["retention", "📈", "Rétention", "Visiteurs qui reviennent, nouveaux par semaine"], ["produit", "📊", "Statistiques produit", "Jeux les plus joués, parties par jour"], ["maintenance", "🛠️", "Maintenance et version", "Bannière, blocage, version minimale"], ["modules", "🎚️", "Modules", "Couper ou activer boutique, soirée, codes"], ["codes", "🎟️", "Codes promo", "Pièces offertes via un code"], ["alertes", "🔔", "Centre d’alertes", "Ce qui demande ton attention"], ["import", "📥", "Import CSV", "Événements personnalisés en masse"], ["cadeaux", "🎁", "Cadeaux", "Pièces et objets illimités pour moi, cadeau pour tous"], ["uniques", "💎", "Objets uniques", "Créer, offrir, retirer, journal des échanges"], ["messages", "✉️", "Messages aux joueurs", "Réponses types, annonces ciblées"], ["sanctions", "🔇", "Sourdine et avertissements", "Sanctions sans bannir, ban au 3e avertissement"], ["sondages", "📊", "Sondages", "Questions aux joueurs et résultats"], ["triche", "🕵️", "Détection de triche", "Profils et duels suspects"], ["economie", "⚖️", "Équilibrage économie", "Pièces en circulation, objets populaires"], ["planning", "🗓️", "Planning", "Événements et cadeaux à venir"], ["activite", "📈", "Activité", "Joueurs actifs, tendances"]].forEach(([k, i, t, d]) => { if (!h.includes('href="#/admin/' + k + '"')) h = h.replace('<section class="card nav"><h2>Que veux-tu faire ?</h2>', '<section class="card nav"><h2>Que veux-tu faire ?</h2><a href="#/admin/' + k + '"><i>' + i + '</i><span>' + t + '<small>' + d + '</small></span><u>›</u></a>'); });
    try { const m = h.match(/<section class="card nav">([\s\S]*?)<\/section>/); if (!m) return h;
      const items = [], rest = m[1].replace(/<a [^>]*href="#\/(?:admin\/)?([^"/?#]*)[^"]*"[\s\S]*?<\/a>/g, (all, k) => { items.push([k, all]); return ""; }).replace(/<h2>[\s\S]*?<\/h2>/, "");
      if (items.length < 4) return h;
      const used = new Set(), by = k => items.filter(x => x[0] === k).map(x => (used.add(x[1]), x[1])), seen = new Set();
      const grp = MENUG.map(([t, ks]) => { const a = ks.flatMap(by); return a.length ? `<section class="card nav evmg"><h2>${t}</h2>${a.join("")}</section>` : ""; }).join("");
      const other = items.filter(x => !used.has(x[1])).map(x => x[1]).join("");
      const rec = rcGet().map(k => { const f = items.find(x => x[0] === k && !seen.has(k)); seen.add(k); return f ? f[1] : ""; }).join("");
      const nav = `<div id="evadmenu"><section class="card"><input id="evadq" placeholder="🔍 Chercher dans le menu admin" autocomplete="off"></section>${rec ? `<section class="card nav evmg"><h2>🕘 Récents</h2>${rec}</section>` : ""}${grp}${other ? `<section class="card nav evmg"><h2>Autres</h2>${other}</section>` : ""}${rest.trim() ? `<section class="card nav">${rest}</section>` : ""}<section class="card"><button class="btn" data-x="alock">🔒 Verrouiller le mode admin maintenant</button></section></div>`;
      return h.replace(m[0], nav); } catch (e) { return h; } }; }
  // ---------- v2.120.11 : mot de passe temporaire généré, activation d'un compte depuis sa fiche ----------
  const genPw = () => { const A = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789", r = new Uint32Array(12); (window.crypto || window.msCrypto).getRandomValues(r); return [...r].map(x => A[x % A.length]).join(""); };
  onClick(async ev => { const b = ev.target.closest("[data-x]"); if (!b || !["ftemp", "ftempcopy", "ftempok", "fact1"].includes(b.dataset.x) || !admin()) return;
    const x = b.dataset.x, uid = FI.uid, c = FI.card || {}, nom = ((c.profile || {}).pseudo) || "ce compte";
    try {
      if (x === "ftempcopy") { await navigator.clipboard.writeText((FI.tmp || {}).pw || ""); b.textContent = "✅ Copié"; return; }
      if (x === "ftempok") { FI.tmp = null; redrawF(); return; }
      if (!UUID.test(uid)) return;
      if (x === "fact1") { if (!confirm("Activer le compte « " + nom + " » sans attendre sa confirmation e-mail ?")) return; await rpc("admin_activate_users", { p_uids: [uid] }); jrn("✅ Compte activé : " + nom); await loadCard(uid); FI.msg = "✅ Compte activé."; redrawF(); return; }
      if (!sure("Générer un NOUVEAU mot de passe pour « " + nom + " » ? L’ancien ne marchera plus.", "RESET")) return;
      const pw = genPw(); await rpc("admin_set_password", { p_uid: uid, p_pw: pw }); FI.tmp = { uid, pw }; jrn("🔑 Mot de passe temporaire généré : " + nom); FI.msg = ""; redrawF(); window.scrollTo && window.scrollTo(0, 0);
    } catch (e) { FI.msg = "❌ " + errF(e); redrawF(); } });
  if (PAGES.admin) { const a16 = PAGES.admin; PAGES.admin = function () { let h = a16.apply(this, arguments);
    if (admin() && /^#\/admin\/fiche\//.test(location.hash) && FI.card && !FI.vue) { const a = FI.card.auth || {};
      h = h.replace('<button class="btn main" data-x="fpw">', '<button class="btn" data-x="ftemp">🎲 Générer un mot de passe temporaire</button>' + (a.confirmed ? "" : '<button class="btn main" data-x="fact1">✅ Activer ce compte</button>') + '<button class="btn main" data-x="fpw">');
      if (FI.tmp && FI.tmp.uid === FI.uid) h = h.replace(/(<a class="back"[^>]*>[^<]*<\/a>)/, `$1<section class="card"><h2>🔑 Mot de passe temporaire</h2><p style="font-size:24px;letter-spacing:1px;font-family:monospace;word-break:break-all;margin:8px 0"><b>${E(FI.tmp.pw)}</b></p><p class="hint">Affiché une seule fois : copie-le maintenant et donne-le à la personne, qui pourra le changer depuis son profil. Il n’est enregistré nulle part (même pas ici) ; le serveur n’en garde que l’empreinte chiffrée.</p><button class="btn main" data-x="ftempcopy">📋 Copier</button><button class="btn" data-x="ftempok">J’ai noté, masquer</button></section>`); }
    return h; }; }
  // ---------- v2.121.0 : page Visiteurs améliorée (nouveau / déjà venu / IP partagée / appareils), lecture de la table « visiteurs » ----------
  const VSX = { list: null, busy: false, err: "", f: "all", q: "", ip: "" };
  const VSF = [["all", "Tous"], ["new", "🆕 Nouveaux (24 h)"], ["back", "🔁 Déjà venus"], ["ip", "⚠️ IP partagée"], ["mc", "👥 Plusieurs comptes (même IP)"], ["acc", "👤 Avec compte"], ["anon", "👻 Sans compte"], ["ban", "🚫 Bannis"]];
  const TT = x => { const n = new Date(x).getTime(); return Number.isFinite(n) ? n : 0; };
  const vsLoad = async () => { if (VSX.busy) return; VSX.busy = true; VSX.err = "";
    try { VSX.list = (await Cloud.rest("GET", "visiteurs?select=vid,user_id,pseudo,dev,ua,ip,first,last,n,banned,reason&order=last.desc&limit=1000")) || []; await loadBan(); }
    catch (e) { VSX.list = null; VSX.err = /relation|visiteurs|42P01|404/i.test(String((e && e.message) || e)) ? "La table « visiteurs » n’existe pas encore : relance supabase.sql dans Supabase." : /42501|403|permission|row-level/i.test(String((e && e.message) || e)) ? "Accès refusé : connecte-toi avec ton compte administrateur (Plus › Mon compte)." : String((e && e.message) || e).slice(0, 140); }
    VSX.busy = false; if (/^#\/admin\/visiteurs\/?$/.test(location.hash)) redrawAdm(); };
  const vsData = () => { const L = VSX.list || [], byIp = {}, byUid = {};
    L.forEach(v => { if (v.ip) (byIp[v.ip] = byIp[v.ip] || []).push(v); if (v.user_id) (byUid[v.user_id] = byUid[v.user_id] || []).push(v); });
    const now = Date.now(), nom = v => v.pseudo || ("visiteur sans compte" + (v.dev ? " (" + v.dev + ")" : ""));
    return L.map(v => { const same = (byIp[v.ip] || []).filter(o => o.vid !== v.vid && !(v.user_id && o.user_id === v.user_id)), dev = v.user_id ? (byUid[v.user_id] || []).length : 0;
      return { v, mc: !!v.user_id && same.some(o => o.user_id && o.user_id !== v.user_id), nouveau: now - TT(v.first) < 864e5, revenant: (v.n || 1) > 1, same, multi: dev > 1 ? dev : 0, ban: !!v.banned || !!(v.user_id && banned(v.user_id)), nom: nom(v), sameNames: [...new Set(same.map(nom))].slice(0, 4) }; }); };
  const vsOk = x => { const q = Core.norm(VSX.q || ""); if (VSX.ip && x.v.ip !== VSX.ip) return false;
    if (q && !Core.norm(x.nom + " " + (x.v.ip || "") + " " + (x.v.dev || "")).includes(q)) return false;
    return { all: true, new: x.nouveau, back: x.revenant, ip: x.same.length > 0, mc: x.mc, acc: !!x.v.user_id, anon: !x.v.user_id, ban: x.ban }[VSX.f] !== false; };
  const vsRow = x => { const v = x.v, b = [];
    b.push(x.nouveau ? `🆕 <b>Nouveau</b> : 1ʳᵉ visite ${E(ago(new Date(v.first)))}` : x.revenant ? `🔁 <b>Déjà venu</b> : ${v.n} visites, la 1ʳᵉ le ${E(dt(v.first))}` : `👁️ Déjà vu une fois (${E(dt(v.first))})`);
    if (x.same.length) b.push(`⚠️ <b>Même IP</b> que ${x.same.length} autre(s) : ${E(x.sameNames.join(", "))}`);
    if (x.multi) b.push(`📱 Ce compte est utilisé sur ${x.multi} appareils`);
    if (x.ban) b.push(`🚫 <b>Banni</b>${v.reason ? " : " + E(v.reason) : ""}`);
    const bt = "display:inline-block;width:auto;padding:6px 11px;font-size:13px;margin:4px 6px 0 0";
    return `<div class="evvrow" style="padding:10px 0;border-bottom:1px solid rgba(136,136,136,.25)"><b>${E(x.nom)}</b>${v.pseudo && v.dev ? ` <small>${E(v.dev)}</small>` : ""}<br><small>${b.join("<br>")}</small><br><small>Dernière visite ${E(ago(new Date(v.last)))}${v.ip ? " · IP " + E(v.ip) : ""}</small><br>
      ${UUID.test(v.user_id || "") ? `<a class="btn" style="${bt}" href="#/admin/fiche/${E(v.user_id)}">🛡️ Fiche du compte</a>` : ""}${x.same.length && v.ip ? `<button class="btn" style="${bt}" data-x="vsip" data-ip="${E(v.ip)}">🌐 Voir cette IP</button>` : ""}${x.ban ? `<button class="btn" style="${bt}" data-x="vsunban" data-vid="${E(v.vid)}">✅ Débannir</button>` : `<button class="btn danger" style="${bt}" data-x="vsban" data-vid="${E(v.vid)}">🚫 Bannir</button>`}</div>`; };
  const vsList = () => { const d = vsData().filter(vsOk); return d.length ? d.slice(0, 150).map(vsRow).join("") + (d.length > 150 ? `<p class="hint">${d.length - 150} autre(s) : précise la recherche.</p>` : "") : "<p>Aucun visiteur ne correspond.</p>"; };
  const vsBar = () => { const all = vsData(); return `<p style="display:flex;flex-wrap:wrap;gap:6px">${VSF.map(([k, t]) => `<button class="btn ${VSX.f === k ? "main" : ""}" data-x="vsf" data-v="${k}" style="display:inline-block;width:auto;padding:7px 12px;font-size:13px">${t} (${all.filter(x => ({ all: true, new: x.nouveau, back: x.revenant, ip: x.same.length > 0, mc: x.mc, acc: !!x.v.user_id, anon: !x.v.user_id, ban: x.ban })[k]).length})</button>`).join("")}</p>${VSX.ip ? `<p>Filtré sur l’IP <b>${E(VSX.ip)}</b> <button class="btn" data-x="vsip" data-ip="" style="display:inline-block;width:auto;padding:4px 10px;font-size:13px">✖️ Enlever</button></p>` : ""}`; };
  const vsPage = () => { if (VSX.list === null && !VSX.busy && !VSX.err) setTimeout(vsLoad);
    const all = VSX.list ? vsData() : [], conn = (() => { try { return Cloud.active && Cloud.active(); } catch (e) { return true; } })();
    return backA + `<section class="card"><h1>🌐 Visiteurs</h1><p class="hint">Chaque appareil qui ouvre l’appli est compté une fois. « Nouveau » = première visite il y a moins de 24 h ; « Déjà venu » = plusieurs visites. Une IP partagée peut être une famille ou un même réseau, ou une personne avec plusieurs comptes : à toi de juger.</p>${conn === false ? "<p>⚠️ Connecte-toi à ton compte administrateur (Plus › Mon compte).</p>" : ""}${VSX.err ? `<p>⚠️ ${E(VSX.err)}</p>` : ""}${VSX.busy && !VSX.list ? "<p>⏳ Chargement…</p>" : ""}
      ${VSX.list ? `<p><b>${all.length}</b> appareil(s) · <b>${all.filter(x => x.nouveau).length}</b> nouveau(x) · <b>${all.filter(x => TT(x.v.last) > Date.now() - 864e5).length}</b> vu(s) aujourd’hui · <b>${new Set(all.filter(x => x.same.length).map(x => x.v.ip)).size}</b> IP partagée(s)</p>${(() => { const n = new Set(all.filter(x => x.mc).map(x => x.v.ip)).size; return n ? `<p style="color:#d9534f"><b>⚠️ ${n} IP avec plusieurs comptes</b> (${all.filter(x => x.mc).length} appareils) : possible multi-compte. <button class="btn" style="display:inline-block;width:auto;padding:6px 10px" data-x="vsf" data-v="mc">Voir</button></p>` : ""; })()}
      <div id="evvbar">${vsBar()}</div><input id="evvq" value="${E(VSX.q)}" placeholder="🔍 Pseudo, appareil ou IP" autocomplete="off"><div id="evvl">${vsList()}</div>` : ""}
      <button class="btn" data-x="vsref">🔄 Actualiser</button>${VSX.list ? `<button class="btn" data-x="vscsv">📄 Exporter en CSV</button>` : ""}<p class="hint"><a href="#/admin/visiteurs/ancien">Ancienne vue des visiteurs</a></p></section>`; };
  document.addEventListener("input", ev => { if (ev.target.id !== "evvq") return; VSX.q = ev.target.value; const l = document.getElementById("evvl"); if (l) l.innerHTML = vsList(); });
  onClick(async ev => { const b = ev.target.closest("[data-x]"); if (!b || !["vsf", "vsip", "vsref", "vscsv", "vsban", "vsunban"].includes(b.dataset.x) || !admin()) return; const x = b.dataset.x;
    const upd = () => { const bar = document.getElementById("evvbar"), l = document.getElementById("evvl"); if (bar) bar.innerHTML = vsBar(); if (l) l.innerHTML = vsList(); };
    try {
      if (x === "vsf") { VSX.f = b.dataset.v; upd(); return; }
      if (x === "vsip") { VSX.ip = b.dataset.ip || ""; VSX.f = "all"; upd(); return; }
      if (x === "vsref") { VSX.list = null; VSX.err = ""; redrawAdm(); return; }
      if (x === "vscsv") { const csvc = v => '"' + String(v == null ? "" : v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"', t = "\ufeff" + [["Pseudo", "Appareil", "IP", "1re visite", "Dernière visite", "Visites", "Banni"].map(csvc).join(";")].concat(vsData().map(x => [x.v.pseudo || "", x.v.dev || "", x.v.ip || "", x.v.first, x.v.last, x.v.n, x.ban ? "oui" : "non"].map(csvc).join(";"))).join("\r\n"), u = URL.createObjectURL(new Blob([t], { type: "text/csv;charset=utf-8" })), a = document.createElement("a"); a.href = u; a.download = "visiteurs.csv"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); jrn("📄 Export CSV des visiteurs"); return; }
      const v = (VSX.list || []).find(o => o.vid === b.dataset.vid); if (!v) return; const nom = v.pseudo || v.dev || "ce visiteur";
      if (x === "vsban") { const why = (prompt("Motif du bannissement (facultatif) :") || "").trim().slice(0, 100); if (!sure("Bannir « " + nom + " » ? L’appareil ne pourra plus utiliser l’appli" + (v.user_id ? " et son compte sera banni aussi" : "") + ".", "BANNIR")) return;
        if (v.user_id && UUID.test(v.user_id)) await banOne(v.user_id, v.pseudo, 0, why);
        await Cloud.rest("PATCH", "visiteurs?vid=eq." + encodeURIComponent(v.vid), { banned: true, reason: why || null }, { Prefer: "return=minimal" }); v.banned = true; v.reason = why || null; jrn("🚫 Visiteur banni : " + nom); await loadBan(); upd(); return; }
      if (x === "vsunban") { if (!confirm("Débannir « " + nom + " » ?")) return; if (v.user_id && UUID.test(v.user_id)) { try { await unbanOne(v.user_id); } catch (e) { } }
        await Cloud.rest("PATCH", "visiteurs?vid=eq." + encodeURIComponent(v.vid), { banned: false, reason: null }, { Prefer: "return=minimal" }); v.banned = false; v.reason = null; jrn("✅ Visiteur débanni : " + nom); await loadBan(); upd(); return; }
    } catch (e) { VSX.err = errF(e); redrawAdm(); } });
  if (PAGES.admin) { const a17 = PAGES.admin; PAGES.admin = function () { if (admin() && /^#\/admin\/visiteurs\/?$/.test(location.hash)) return vsPage(); return a17.apply(this, arguments); }; }
  // ---------- v2.121.0 : sécurité de « Retrouver mes parties » et « Changer un nom dans mes parties » ----------
  // Règle : on ne peut pas s'approprier des parties au nom d'un AUTRE joueur qui a un compte (même écrit avec une autre casse, des accents ou des tirets).
  const cle = s => Core.norm(String(s || "").trim()).replace(/[^a-z0-9]/g, "");
  const autreCompte = nom => { const k = cle(nom); if (!k) return null; let uid = ""; try { uid = (Cloud.session() || {}).uid || ""; } catch (e) { } return (Cloud.board || []).find(p => p.user_id !== uid && cle(p.pseudo) === k) || null; };
  const boardOk = async () => { if (!Cloud.board) { try { await Cloud.loadBoard(); } catch (e) { } } return !!Cloud.board; };
  const CLQ = "sm_claims_day";
  const claimsDuJour = () => { try { const o = JSON.parse(localStorage.getItem(CLQ)) || {}, j = new Date().toISOString().slice(0, 10); return o.j === j ? o.n || 0 : 0; } catch (e) { return 0; } };
  const claimsAjoute = n => { try { const j = new Date().toISOString().slice(0, 10), c = claimsDuJour() + n; localStorage.setItem(CLQ, JSON.stringify({ j, n: c })); } catch (e) { } };
  const toastF = t => { try { FX.toast(t); } catch (e) { alert(t); } };
  let gardes = false;
  const poserGardes = () => { if (gardes || typeof ACTIONS === "undefined" || !ACTIONS.renameplayer) return; gardes = true;
    const rn = ACTIONS.renameplayer, cs = ACTIONS.claimsearch, ct = ACTIONS.claimtake, val = id => ((document.getElementById(id) || {}).value || "").trim();
    ACTIONS.renameplayer = async function () { if (!(await boardOk())) return toastF("Vérification impossible : réessaie avec une connexion Internet.");
      const nw = val("rnnew"), a = autreCompte(nw); if (a) return toastF("🔒 « " + a.pseudo + " » est le pseudo d’un autre joueur : tu ne peux pas mettre tes parties à son nom.");
      return rn.apply(this, arguments); };
    if (cs) ACTIONS.claimsearch = async function () { if (!(await boardOk())) return toastF("Vérification impossible : réessaie avec une connexion Internet.");
      const nm = val("clname"), a = autreCompte(nm) || autreCompte((Core.me() || {}).nom); if (a) return toastF("🔒 « " + a.pseudo + " » est le pseudo d’un autre joueur : tu ne peux récupérer que TES parties (ton pseudo ou un surnom libre).");
      return cs.apply(this, arguments); };
    if (ct) ACTIONS.claimtake = async function () { if (!(await boardOk())) return toastF("Vérification impossible : réessaie avec une connexion Internet.");
      const C = window.Claims && window.Claims.ST, a = autreCompte(C && C.name) || autreCompte((Core.me() || {}).nom); if (a) return toastF("🔒 « " + a.pseudo + " » est le pseudo d’un autre joueur : récupération refusée.");
      const n = C && C.sel ? C.sel.size : 0; if (n > 30) return toastF("🔒 Maximum 30 parties à la fois : décoche celles qui ne sont pas à toi.");
      if (claimsDuJour() + n > 60) return toastF("🔒 Limite de 60 parties récupérées par jour atteinte : reviens demain.");
      if (!confirm("Récupérer " + n + " partie(s) notées par d’autres comptes ?\nElles seront ajoutées à ton historique et à tes statistiques. Ne coche que les parties où tu as vraiment joué.")) return;
      claimsAjoute(n);
      const sv0 = Core.save, nom = String((C && C.name) || Cloud.pseudo() || "").slice(0, 30); let refus = 0;
      Core.save = async function (p) { if (p && p.recupere && !p.reclame) p = { ...p, reclame: nom }; return sv0.call(this, p); };
      try { return await ct.apply(this, arguments); } finally { Core.save = sv0; } };
  };
  poserGardes(); setTimeout(poserGardes, 0); setTimeout(poserGardes, 1500); addEventListener("hashchange", poserGardes);
  // ---------- v2.121.2 : simulateur de parties (mode admin, parties marquées « simulées ») ----------
  const SIM = { q: "", wins: 0, run: false, stop: false, done: 0, total: 0, msg: "" };
  const simJeux = () => [...(window.CAT_CARTES || []).map(g => ({ ...g, mode: "cartes" })), ...(window.CAT_AUTRES || []).map(g => ({ ...g, mode: "autres" }))].filter(g => g && g.name);
  const simMatch = g => { const q = Core.norm(SIM.q || ""); return !q || Core.norm(g.name || "").includes(q); };
  const simOpts = () => { const js = simJeux(), l = js.map((g, i) => [g, i]).filter(([g]) => simMatch(g)); return `<option value="">🎲 Au hasard${SIM.q ? " (parmi " + l.length + ")" : ""}</option><option value="all">🔁 Tous les jeux à tour de rôle${SIM.q ? " (parmi " + l.length + ")" : ""}</option>` + l.map(([g, i]) => `<option value="${i}">${E((g.emoji || "") + " " + g.name)}</option>`).join(""); };
  document.addEventListener("input", ev => { if (ev.target.id !== "simq") return; SIM.q = ev.target.value.slice(0, 40); const sel = document.getElementById("simj"); if (sel) { const cur = sel.value; sel.innerHTML = simOpts(); if ([...sel.options].some(o => o.value === cur)) sel.value = cur; } });
  // partie « jouée pour de vrai » : manches une à une, règles du jeu (objectif, plus petit score gagnant, coopératif), fin quand l'objectif est atteint
  const simPlay = (g, names, iv, meIdx) => { const q = (Array.isArray(g.quick) ? g.quick : []).map(Number).filter(x => Number.isFinite(x) && Math.abs(x) <= 300), tgt = Number(g.target) || 0, low = !!g.low, tot = names.map(() => 0), M = [];
    const draw = best => { let x = null; for (let t = 0; t < best; t++) { const c = q.length ? q[Math.floor(Math.random() * q.length)] * (Math.random() < .5 ? 1 : 1 + Math.floor(Math.random() * 2)) : Math.floor(Math.random() * 21); if (x === null || (low ? c < x : c > x)) x = c; } return x; };
    const lead = () => { const b = low ? Math.min(...tot) : Math.max(...tot); const w = tot.map((t, i) => t === b ? i : -1).filter(i => i >= 0); return w.length === 1 ? w[0] : -1; };
    const round = k => { const r = names.map((_, i) => draw(i === iv ? k : 1)); M.push(r); r.forEach((x, i) => tot[i] += x); };
    const fin = () => tgt ? (low ? tot.some(t => t >= tgt) : tot.some(t => t >= tgt)) : M.length >= 3 + Math.floor(Math.random() * 5);
    let guard = 0; while ((!fin() || M.length < 2) && guard++ < 40) round(3);
    guard = 0; while (lead() !== iv && guard++ < 12) round(8);
    return M; };
  const simPage = () => { const js = simJeux(), me = (Core.me() || {}).nom || "";
    const nSim = (Core.hist || []).filter(p => p.sim).length;
    return simFill(backA + `<section class="card"><h1>🤖 Simulateur de parties</h1><p class="hint">Crée des parties complètes en boucle sur ton compte (${E(me || "⚠️ aucun pseudo défini")}). Chaque partie est marquée « simulée » pour pouvoir toutes les supprimer d’un coup. Réservé au mode admin.</p>${simOv() ? `<p style="color:#d9534f"><b>⚠️ Statistiques forcées (mode test) actives</b> : elles bloquent le comptage réel. Elles seront désactivées au lancement (ou va dans « Mon compte — mode test » → Remettre à zéro).</p>` : ""}${SIM.msg ? `<p>${E(SIM.msg)}</p>` : ""}
    <label>🔍 Chercher un jeu <input id="simq" value="${E(SIM.q)}" placeholder="Nom du jeu (ex. tarot, belote…)" autocomplete="off"></label>
    <label>Jeu <select id="simj">${simOpts()}</select></label>
    <label>Nombre de parties <input id="simn" type="number" min="1" max="500" value="10"></label>
    <label>Adversaires (séparés par des virgules) <input id="simo" value="Bot A, Bot B"></label>
    <label>Étaler les dates <select id="simd"><option value="0">Maintenant</option><option value="7">Sur 7 jours</option><option value="30">Sur 30 jours</option></select></label>
    <label>Vitesse <select id="simv"><option value="400">Normale</option><option value="100">Rapide</option><option value="1200">Lente</option></select></label>
    <label>Je gagne environ <input id="simw" type="number" min="0" max="100" value="50"> % des parties</label>
    <p>${SIM.run ? `⏳ ${SIM.done} / ${SIM.total}…<br><progress max="${SIM.total}" value="${SIM.done}" style="width:100%"></progress><br><button class="btn danger" data-x="simstop">⏹️ Arrêter</button>` : `<button class="btn main" data-x="simgo">▶️ Lancer la boucle</button>`}</p>
    <p><button class="btn danger" data-x="simdel">🗑️ Supprimer les parties simulées (${nSim})</button></p>${simDiag()}</section>`); };
  const simOv = () => { const o = getOv(); return !!(o.cartes || o.autres || Number.isFinite(o.lvl)); };
  const simPg = () => { Core.__nostat = true; try { const k = Core.norm((Core.me() || {}).nom || ""); return ["cartes", "autres"].reduce((t, m) => t + ((Core.stats(Core.hist || [], m).find(x => Core.norm(x.nom) === k) || {}).pg || 0), 0); } catch (e) { return 0; } finally { Core.__nostat = false; } };
  const SIMK = "sm_sim_cfg", simCfg = () => { try { const c = JSON.parse(localStorage.getItem(SIMK)); return c && typeof c === "object" ? c : {}; } catch (e) { return {}; } };
  const simFill = h => { const c = simCfg(); Object.entries(c).forEach(([id, val]) => { if (!/^sim[a-z]$/.test(id)) return; const q = String(val).replace(/[^\wÀ-ÿ ,.\-]/g, "");
    h = h.replace(new RegExp('(id="' + id + '"[^>]*?)value="[^"]*"'), (m0, a) => /<select/.test(m0) ? m0 : a + 'value="' + E(q) + '"'); h = h.replace(new RegExp('(id="' + id + '"[^>]*>(?:(?!</select>)[\\s\\S])*?)<option value="' + q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + '"'), '$1<option selected value="' + q + '"'); }); return h; };
  const simDiag = () => { try { return simDiag0(); } catch (e) { return ""; } };
  const simDiag0 = () => { const k = Core.norm((Core.me() || {}).nom || ""), H = Core.hist || [], sims = H.filter(p => p.sim), pick = (m, raw) => { if (raw) Core.__nostat = true; try { const r = Core.stats(H, m).find(x => Core.norm(x.nom) === k); return r ? r.pg + " ⭐ · " + r.jouees + " parties" : "0"; } finally { Core.__nostat = false; } };
    let pub = "—"; try { const o = Cloud._mine(); pub = ["cartes", "autres"].map(m => m + " " + ((o[m] || {}).pg || 0)).join(" · "); } catch (e) { }
    const sansMode = H.filter(p => p.fini && p.mode !== "cartes" && p.mode !== "autres").length;
    return `<p class="hint"><b>🔎 Diagnostic</b><br>Parties simulées : ${sims.length} (${sims.filter(p => p.fini).length} terminées) · sans mode : ${sansMode}<br>Gloire réelle — Cartes : ${pick("cartes", 1)} · Autres : ${pick("autres", 1)}<br>Gloire affichée — Cartes : ${pick("cartes")} · Autres : ${pick("autres")}<br>Profil public envoyé : ${E(pub)}<br>Stats forcées : ${simOv() ? "OUI ⚠️" : "non"}</p><button class="btn" data-x="simfix">🔧 Réparer et resynchroniser</button>`; };
  const simFix = async () => { const js = simJeux(); let n = 0, H = Core.hist || [];
    for (const p of H.filter(p => p.fini && p.mode !== "cartes" && p.mode !== "autres")) { const g = js.find(x => x.name === p.jeu); p.mode = g ? g.mode : "cartes"; if (await Core.save({ ...p })) n++; }
    if (simOv()) Core.set("adm.ov", {});
    try { await Core.list(); } catch (e) { }
    let pub = ""; try { Cloud._pe = ""; Cloud._last = null; await Cloud.pushProfile(true); pub = Cloud._pe ? " · ❌ profil : " + Cloud._pe : " · ✅ profil public mis à jour"; } catch (e) { }
    jrn("🤖 Simulateur : réparation (" + n + " parties)"); SIM.msg = "🔧 " + n + " partie(s) réparée(s)" + pub; };
  const simDelay = ms => new Promise(r => setTimeout(r, ms));
  onClick(async ev => { const b = ev.target.closest("[data-x]"); if (!b || !["simgo", "simstop", "simdel", "simfix"].includes(b.dataset.x) || !admin()) return;
    if (b.dataset.x === "simstop") { SIM.stop = true; return; }
    if (b.dataset.x === "simfix") { await simFix(); redrawAdm(); return; }
    if (b.dataset.x === "simdel") { const l = (Core.hist || []).filter(p => p.sim); if (!l.length || !confirm("Supprimer " + l.length + " partie(s) simulée(s) ?")) return;
      for (const p of l) await Core.remove(p.id); jrn("🤖 Parties simulées supprimées : " + l.length); SIM.msg = "🗑️ " + l.length + " supprimée(s)."; redrawAdm(); return; }
    if (SIM.run) return;
    const me = ((Core.me() || {}).nom || "").trim(); if (!me) { SIM.msg = "❌ Définis d’abord ton pseudo."; redrawAdm(); return; }
    const js = simJeux(); if (!js.length || !js.some(simMatch)) { SIM.msg = "❌ Aucun jeu ne correspond à la recherche."; redrawAdm(); return; }
    const v = id => (document.getElementById(id) || {}).value || "";
    const SPR = [0, 7, 30].includes(+v("simd")) ? +v("simd") : 0, DLY = Math.max(50, Math.min(3000, +v("simv") || 400)), n = Math.max(1, Math.min(500, parseInt(v("simn"), 10) || 1)), win = Math.max(0, Math.min(100, parseInt(v("simw"), 10) || 0)) / 100;
    const opp = [...new Set(v("simo").split(",").map(x => x.trim().slice(0, 20)).filter(x => x && Core.norm(x) !== Core.norm(me)))].slice(0, 5); if (!opp.length) opp.push("Bot A");
    if (n > 20 && !confirm(n + " parties vont s’ajouter à ton compte et au classement. Continuer ?")) return;
    try { const c = {}; ["simj", "simn", "simo", "simd", "simv", "simw"].forEach(id => c[id] = v(id)); localStorage.setItem(SIMK, JSON.stringify(c)); } catch (e) { }
    if (simOv()) { if (!confirm("Des statistiques forcées (mode test) bloquent le comptage réel de tes parties.\n\nLes désactiver pour que les parties simulées comptent ?")) return; Core.set("adm.ov", {}); jrn("🤖 Simulateur : statistiques forcées désactivées"); }
    try { await Core.list(); } catch (e) { }
    SIM.run = true; SIM.stop = false; SIM.done = 0; SIM.wins = 0; SIM.total = n; const pg0 = simPg(); SIM.msg = ""; redrawAdm();
    try { for (let k = 0; k < n && !SIM.stop; k++) {
      const pool = js.filter(simMatch), g = v("simj") === "all" ? pool[k % pool.length] : v("simj") !== "" ? js[+v("simj")] : pool[Math.floor(Math.random() * pool.length)], names = [me, ...opp].sort(() => Math.random() - .5);
      const p = Core.create(g, names, g.target || 0, 0, 0), rounds = 3 + Math.floor(Math.random() * 5), iw = names.indexOf(me), meWins = Math.random() < win, others = names.map((_, i) => i).filter(i => i !== iw), iv = meWins ? iw : others[Math.floor(Math.random() * others.length)];
      p.manches = simPlay(g, names, iv, iw); if (g.coop) p.victoire = meWins;
      p.fini = true; p.sim = true; p.date = new Date(Date.now() - Math.floor(Math.random() * (SPR ? SPR * 864e5 : 3e5))).toISOString();
      if (!(await Core.save(p))) { SIM.msg = "❌ Stockage plein, boucle arrêtée."; break; }
      SIM.done++; if (meWins) SIM.wins++; if (location.hash.startsWith("#/admin/simu")) redrawAdm(); await simDelay(DLY); }
    } catch (e) { SIM.msg = "❌ " + String((e && e.message) || e).slice(0, 100); }
    let pub = ""; try { if (typeof Cloud === "undefined" || !Cloud.active()) pub = "non connecté à un compte : seules tes stats locales ont changé"; else { Cloud._pe = ""; Cloud._last = null; await Cloud.pushProfile(true); pub = Cloud._pe ? "❌ refusé : " + Cloud._pe : "✅ mis à jour"; } } catch (e) { pub = "❌ " + String((e && e.message) || e).slice(0, 100); }
    jrn("🤖 Simulateur : " + SIM.done + " partie(s)"); if (!SIM.msg) SIM.msg = "✅ " + SIM.done + " partie(s) créée(s) : " + SIM.wins + " victoire(s), " + (SIM.done - SIM.wins) + " défaite(s). Gloire réelle : " + pg0 + " → " + simPg() + " · " + ((Core.hist || []).filter(p => p.sim && p.fini).length) + " partie(s) simulée(s) comptées" + " · Profil public : " + pub + (SIM.stop ? " (arrêt demandé)." : "."); SIM.run = false; redrawAdm(); });
  if (PAGES.admin) { const a14 = PAGES.admin; PAGES.admin = function () { let h = a14.apply(this, arguments);
    if (!admin()) return h;
    if (/^#\/admin\/simu/.test(location.hash)) return simPage();
    if (/^#\/admin\/?$/.test(location.hash)) return h.replace('<section class="card nav"><h2>Que veux-tu faire ?</h2>', '<section class="card nav"><h2>Que veux-tu faire ?</h2><a href="#/admin/simu"><i>🤖</i><span>Simulateur de parties<small>Parties en boucle sur mon compte</small></span><u>›</u></a>');
    return h; }; }
  // ---------- v2.121.2 : rétention (approximation depuis la table visiteurs) ----------
  const retPage = () => { if (VSX.list === null && !VSX.busy && !VSX.err) setTimeout(vsLoad);
    const L = VSX.list || [], now = Date.now(), D = 864e5;
    const taux = j => { const el = L.filter(v => now - TT(v.first) >= j * D); if (!el.length) return "—"; const back = el.filter(v => TT(v.last) - TT(v.first) >= j * D).length; return Math.round(100 * back / el.length) + " % (" + back + "/" + el.length + ")"; };
    const sem = [...Array(8)].map((_, k) => { const a = now - (k + 1) * 7 * D, b = now - k * 7 * D; return [k === 0 ? "Cette semaine" : "Il y a " + k + " sem.", L.filter(v => TT(v.first) >= a && TT(v.first) < b).length]; });
    const mx = Math.max(1, ...sem.map(x => x[1]));
    return backA + `<section class="card"><h1>📈 Rétention</h1><p class="hint">Estimation depuis les visites enregistrées : un visiteur « revient à J+n » si sa dernière visite a lieu au moins n jours après sa première.</p>${VSX.err ? `<p>${E(VSX.err)}</p>` : ""}${VSX.list ? `<p>Revenus à J+1 : <b>${taux(1)}</b><br>Revenus à J+7 : <b>${taux(7)}</b><br>Revenus à J+30 : <b>${taux(30)}</b></p><h2>Nouveaux visiteurs par semaine</h2>${sem.map(([t, n]) => `<p style="margin:4px 0">${E(t)} <b>${n}</b><br><span style="display:block;height:8px;border-radius:4px;background:var(--accent,#4a7);width:${Math.round(100 * n / mx)}%"></span></p>`).join("")}` : "<p>⏳ Chargement…</p>"}<button class="btn" data-x="vsref">🔄 Actualiser</button></section>`; };
  if (PAGES.admin) { const a18 = PAGES.admin; PAGES.admin = function () { if (!admin()) return a18.apply(this, arguments); if (/^#\/admin\/retention\/?$/.test(location.hash)) return retPage(); const h = a18.apply(this, arguments);
    return /^#\/admin\/?$/.test(location.hash) ? h.replace('<section class="card nav"><h2>Que veux-tu faire ?</h2>', '<section class="card nav"><h2>Que veux-tu faire ?</h2><a href="#/admin/retention"><i>📈</i><span>Rétention<small>Visiteurs qui reviennent, nouveaux par semaine</small></span><u>›</u></a>') : h; }; }
  // ---------- v2.123.0 : maintenance, version minimale, bannière, statistiques produit ----------
  const vcmp = (a, b) => { const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); } return 0; };
  var verrou = function () { try { const old = document.getElementById("evlock"), ban = document.getElementById("evbanner");
      const libre = admin() || /^#\/admin/.test(location.hash);
      const mv = CF.minv, m = CF.maint || {}; let html = "";
      if (!libre && mv && Core.VERSION && vcmp(Core.VERSION, mv) < 0) html = `<h2>⬆️ Mise à jour requise</h2><p>Une version plus récente (${E(mv)}) est nécessaire pour continuer.</p><button class="btn main" data-x="evupd">🔄 Mettre à jour maintenant</button>`;
      else if (!libre && m.on) html = `<h2>🛠️ Maintenance</h2><p>${E(m.msg || "L’application est en maintenance. Reviens dans quelques instants.")}</p><button class="btn main" onclick="location.reload()">🔄 Réessayer</button>`;
      if (html) { if (!old) { const d = document.createElement("div"); d.id = "evlock"; d.style.cssText = "position:fixed;inset:0;z-index:99999;background:#0b1020;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;gap:10px"; d.innerHTML = html; document.body.appendChild(d); } else if (old.innerHTML !== html) old.innerHTML = html; } else if (old) old.remove();
      if (m.banner && !libre && !sessionStorage.getItem("sm_ban_off")) { if (!ban) { const d = document.createElement("div"); d.id = "evbanner"; d.style.cssText = "position:fixed;top:0;left:0;right:0;z-index:9998;background:#d97706;color:#fff;padding:8px 12px;font-size:14px;text-align:center"; d.innerHTML = `<span></span> <button data-x="evbanx" style="background:none;border:0;color:#fff;font-size:16px">✕</button>`; d.firstChild.textContent = "📢 " + m.banner; document.body.appendChild(d); } } else if (ban) ban.remove();
    } catch (e) { } }
  document.addEventListener("click", async ev => { const b = ev.target.closest && ev.target.closest("[data-x]"); if (!b) return;
    if (b.dataset.x === "evbanx") { try { sessionStorage.setItem("sm_ban_off", "1"); } catch (e) { } verrou(); return; }
    if (b.dataset.x === "evupd") { try { if (window.caches) for (const k of await caches.keys()) await caches.delete(k); if (navigator.serviceWorker) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch (e) { } location.reload(); } });
  verrou(); window.addEventListener("hashchange", verrou);
  const MT = { msg: "" };
  const mtPage = () => { const m = CF.maint || {}; return backA + `<section class="card"><h1>🛠️ Maintenance et version</h1><p class="hint">Version de cet appareil : <b>${E(Core.VERSION || "?")}</b>. Ces réglages sont publiés pour tous les joueurs (ils les voient à leur prochaine ouverture). Toi, en mode admin, tu n’es jamais bloqué.</p>${MT.msg ? `<p>${E(MT.msg)}</p>` : ""}
    <h2>📢 Bannière d’information</h2><input id="mtban" value="${E(m.banner || "")}" maxlength="200" placeholder="Ex. Nouveau jeu disponible ce soir !"><p class="hint">Bandeau orange en haut de l’écran, que le joueur peut fermer. Vide = pas de bannière.</p>
    <h2>🚧 Mode maintenance (bloque l’appli)</h2><label><input type="checkbox" id="mton" ${m.on ? "checked" : ""}> Bloquer l’accès pour tous les joueurs</label><input id="mtmsg" value="${E(m.msg || "")}" maxlength="200" placeholder="Message affiché (facultatif)">
    <h2>⬆️ Version minimale</h2><input id="mtmin" value="${E(CF.minv || "")}" placeholder="Ex. ${E(Core.VERSION || "2.123.0")}" maxlength="12"><p class="hint">Les appareils avec une version plus ancienne voient « Mise à jour requise ». Ne mets que des versions déjà en ligne : tu ne peux pas dépasser ${E(Core.VERSION || "ta version")}. Vide = aucune exigence.</p>
    <button class="btn main" data-x="mtpub">📤 Publier pour tous</button> <button class="btn" data-x="mtoff">♻️ Tout désactiver</button></section>`; };
  onClick(async ev => { const b = ev.target.closest("[data-x]"); if (!b || !["mtpub", "mtoff"].includes(b.dataset.x) || !admin()) return; const v = id => ((document.getElementById(id) || {}).value || "").trim();
    try { const c = JSON.parse(JSON.stringify(CF)); delete c.maint; delete c.minv;
      if (b.dataset.x === "mtpub") { const on = !!(document.getElementById("mton") || {}).checked, minv = v("mtmin");
        if (minv && (!/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(minv) || vcmp(minv, Core.VERSION) > 0)) { MT.msg = "❌ Version minimale invalide ou supérieure à celle de cet appareil (" + Core.VERSION + ")."; redrawAdm(); return; }
        if (on && !sure("Le mode maintenance BLOQUE l’appli pour tous les joueurs.", "BLOQUER")) return;
        c.maint = { on, msg: v("mtmsg"), banner: v("mtban") }; if (minv) c.minv = minv; }
      const clean = cfgClean(c); await rpcA("admin_set_event_config", { p_data: clean }); if (!testOn()) CF = clean; try { localStorage.setItem(CFGK, JSON.stringify(CF)); } catch (e) { }
      jrn(b.dataset.x === "mtoff" ? "🛠️ Maintenance : tout désactivé" : "🛠️ Maintenance publiée" + (clean.maint && clean.maint.on ? " (BLOQUÉE)" : "") + (clean.minv ? " · min " + clean.minv : "")); MT.msg = "✅ Publié."; verrou(); redrawAdm();
    } catch (e) { MT.msg = errA(e); redrawAdm(); } });
  const PR = { sim: false };
  const prPage = () => { const sh = (typeof Cloud !== "undefined" && Cloud.sh && Array.isArray(Cloud.sh.parties)) ? Cloud.sh.parties : [], seen = new Set(), all = [...(Core.hist || []), ...sh].filter(p => p && p.id && Array.isArray(p.joueurs) && !seen.has(p.id) && seen.add(p.id)).filter(p => PR.sim || !p.sim);
    const fin = all.filter(p => p.fini), enc = all.filter(p => !p.fini), now = Date.now(), D = 864e5, t = p => new Date(p.date).getTime();
    const cnt = {}; fin.forEach(p => cnt[p.jeu || "?"] = (cnt[p.jeu || "?"] || 0) + 1); const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 8), mx = top.length ? top[0][1] : 1;
    const days = [...Array(14)].map((_, k) => { const a = now - (13 - k) * D; return [new Date(a).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric" }), fin.filter(p => { const d = new Date(a); return new Date(t(p)).toDateString() === d.toDateString(); }).length]; }), md = Math.max(1, ...days.map(x => x[1]));
    const avg = f => fin.length ? (fin.reduce((s, p) => s + f(p), 0) / fin.length).toFixed(1) : "—", rec = all.filter(p => now - t(p) < 30 * D), taux = rec.length ? Math.round(100 * rec.filter(p => p.fini).length / rec.length) + " %" : "—";
    const bar = (n, m) => `<span style="display:block;height:8px;border-radius:4px;background:var(--accent,#4a7);width:${Math.max(3, Math.round(100 * n / m))}%"></span>`;
    return backA + `<section class="card"><h1>📊 Statistiques produit</h1><p class="hint">Calculées sur les parties connues de cet appareil (les tiennes et celles partagées avec toi), pas sur tout le serveur.</p>
    <p><b>${fin.length}</b> parties terminées · <b>${enc.length}</b> non terminées · taux de parties menées au bout (30 j) : <b>${taux}</b><br>Joueurs par partie : <b>${avg(p => p.joueurs.length)}</b> · manches par partie : <b>${avg(p => (p.manches || []).length)}</b></p>
    <h2>🎮 Jeux les plus joués</h2>${top.length ? top.map(([n, c]) => `<p style="margin:4px 0">${E(n)} <b>${c}</b>${bar(c, mx)}</p>`).join("") : "<p>Aucune partie.</p>"}
    <h2>📅 Parties par jour (14 j)</h2>${days.map(([d, c]) => `<p style="margin:3px 0"><small>${E(d)}</small> <b>${c}</b>${bar(c, md)}</p>`).join("")}
    <label><input type="checkbox" id="prsim" ${PR.sim ? "checked" : ""}> Inclure les parties simulées</label></section>`; };
  document.addEventListener("change", ev => { if (ev.target.id === "prsim") { PR.sim = ev.target.checked; redrawAdm(); } });
  if (PAGES.admin) { const a19 = PAGES.admin; PAGES.admin = function () { if (!admin()) return a19.apply(this, arguments);
    if (/^#\/admin\/maintenance\/?$/.test(location.hash)) return mtPage(); if (/^#\/admin\/produit\/?$/.test(location.hash)) return prPage(); return a19.apply(this, arguments); }; }
  // ---------- Boutique de pièces + Mode soirée ----------
  function owned(id) { return (Core.get("event.achats") || []).includes(id); }
  const pieces = () => Math.max(0, badges().length * 5 + (Core.get("event.gain") || 0) - (Core.get("event.depense") || 0));
  const gagner = n => Core.set("event.gain", (Core.get("event.gain") || 0) + n);
  const enrobe = id => { const o = PAGES[id]; PAGES[id] = () => { try { return '<a class="evback" href="#/evenements">← Événement</a>' + o(); } catch (e) { return '<a class="evback" href="#/evenements">← Événement</a><p>Oups, réessaie dans un instant.</p>'; } }; };
  const SHOP = [
    ["c", "pieces", "🪙", "Cadre Pièces d’or", 60, "#fde047,#b45309,#fde047,#fef08a"], ["c", "velours", "🟥", "Cadre Velours", 90, "#7f1d1d,#f43f5e,#7f1d1d"], ["c", "cristal", "💠", "Cadre Cristal", 120, "#a5f3fc,#fff,#67e8f9,#a5f3fc"],
    ["c", "cyber", "🤖", "Cadre Cyber", 150, "#22d3ee,#a855f7,#22d3ee,#4ade80"], ["c", "forteresse", "🏰", "Cadre Forteresse", 200, "#475569,#cbd5e1,#475569"], ["c", "etoile", "🌟", "Cadre Étoilé", 250, "#1e1b4b,#fde047,#1e1b4b,#fde047"],
    ["a", "or", "🪙", "Ambiance Pluie d’or", 80], ["a", "diamants", "💎", "Ambiance Diamants", 120], ["a", "etincelles", "🎇", "Ambiance Étincelles", 100], ["a", "lanternes", "🏮", "Ambiance Lanternes", 150], ["a", "trefles", "🍀", "Ambiance Trèfles", 70],
    ["t", "Chasseur de pièces", "🪙", "Titre Chasseur de pièces", 50], ["t", "Collectionneur fou", "🤪", "Titre Collectionneur fou", 100], ["t", "Seigneur de la soirée", "🌙", "Titre Seigneur de la soirée", 150], ["t", "Millionnaire", "💰", "Titre Millionnaire", 300],
    ["b", "booster", "🎴", "Booster en plus (aujourd’hui)", 25], ["b", "coffre", "🧰", "Coffre surprise en plus", 40], ["b", "defi", "⭐", "Défi du jour de rechange", 15], ["b", "roue", "🎡", "Tour de roue en plus", 20]
  ];
  SHOP.filter(x => x[0] === "c").forEach(x => CADRES.push([x[1], x[2] + " " + x[3].replace("Cadre ", ""), "boutique", () => owned("c:" + x[1]), x[5]]));
  SHOP.filter(x => x[0] === "a").forEach(x => AMBS.push([x[1], x[2], x[3].replace("Ambiance ", ""), 999]));
  SHOP.filter(x => x[0] === "t").forEach(x => TITRES.push([x[1], 999]));
  TITRES.sort((a, b) => a[1] - b[1]);
  const offre = () => Math.floor(NOWMS() / 864e5) % SHOP.length;
  const prix = (x, i) => promoPrix(x, i === offre() ? Math.round(x[4] * 0.7) : x[4]);
  const aDeja = x => x[0] !== "b" && owned(x[0] + ":" + x[1]);
  PAGES.boutique = () => `<section class="card"><h2>🪙 Boutique</h2><p style="font-size:22px;text-align:center"><b>${pieces()}</b> pièces</p><p class="hint" style="text-align:center">Tu gagnes 5 pièces par récompense, et des bonus en finissant une soirée.</p></section>
    <section class="card"><h2>⭐ Offre du jour −30 %</h2><p>${SHOP[offre()][2]} <b>${E(SHOP[offre()][3])}</b> : ${prix(SHOP[offre()], offre())} pièces</p></section>
    ${[["c", "🖼️ Bordures exclusives"], ["a", "🎨 Ambiances exclusives"], ["t", "🎖️ Titres exclusifs"], ["b", "🎁 Bonus du jour"]].map(([k, t]) => `<section class="card"><h2>${t}</h2>${SHOP.map((x, i) => [x, i]).filter(([x]) => x[0] === k).map(([x, i]) => `<p style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span>${x[2]} ${E(x[3])}</span>${aDeja(x) ? "<b>✅ Acheté</b>" : `<button data-x="buy" data-i="${i}" ${pieces() < prix(x, i) ? "disabled" : ""}>🪙 ${prix(x, i)}</button>`}</p>`).join("")}</section>`).join("")}`;
  onClick(ev => {
    const b = ev.target.closest('[data-x="buy"]'); if (!b) return;
    const i = Number(b.dataset.i), x = SHOP[i]; if (!x || aDeja(x)) return; if (x[0] !== "b" && stkRow(x)) return; const p = prix(x, i); if (pieces() < p) return;
    Core.set("event.depense", (Core.get("event.depense") || 0) + p);
    if (x[0] === "b") { if (x[1] === "booster") Core.set("event.pack", null); else if (x[1] === "coffre") Core.set("event.coffres", (Core.get("event.coffres") || 0) - 1); else if (x[1] === "defi") { const d = Core.get("event.defi") || {}; Core.set("event.defi", { ...d, day: null }); } else if (x[1] === "roue") { const r = Core.get("event.roue") || {}; Core.set("event.roue", { ...r, day: null }); } }
    else Core.set("event.achats", [...(Core.get("event.achats") || []), x[0] + ":" + x[1]]);
    confetti(); show("boutique"); });
  // ---- Mode soirée ----
  const SO = () => Core.get("event.soiree");
  const PTS = [3, 2, 1];
  const score = s => { const t = {}; s.players.forEach(p => { t[p] = 0; }); s.jeux.forEach(j => j.r.forEach((p, k) => { if (p in t) t[p] += PTS[k] || 0; })); return Object.entries(t).sort((a, b) => b[1] - a[1]); };
  PAGES.soiree = () => { const s = SO(), old = Core.get("event.soirees") || [];
    if (!s) return `<section class="card"><h2>🌙 Mode soirée</h2><p>Enchaîne plusieurs jeux : chaque jeu rapporte des points au podium (3-2-1), et le total désigne le roi de la soirée.</p><textarea id="evso" rows="5" placeholder="Un prénom par ligne (2 à 8 joueurs)"></textarea><button class="btn main" data-x="so_start">🌙 Commencer la soirée</button></section>${old.length ? `<section class="card"><h2>📜 Dernières soirées</h2>${old.map(o => `<p><small>${E(o.d)}</small><br>${E(o.t)}</p>`).join("")}</section>` : ""}`;
    const sc = score(s), opts = (n) => `<select id="evso${n}"><option value="">${n === 0 ? "1er…" : n === 1 ? "2e…" : "3e…"}</option>${s.players.map(p => `<option>${E(p)}</option>`).join("")}</select>`;
    return `<section class="card"><h2>🌙 Soirée en cours (${s.jeux.length} jeu${s.jeux.length > 1 ? "x" : ""})</h2>${sc.map(([p, n], i) => `<p>${["🥇", "🥈", "🥉"][i] || "▫️"} <b>${E(p)}</b> · ${n} pts</p>`).join("")}</section>
      <section class="card"><h2>➕ Jeu terminé</h2><input id="evsoj" list="evsol" placeholder="Quel jeu ? (ex : Belote)"><datalist id="evsol">${JEUX.map(j => `<option>${E(j[0])}</option>`).join("")}</datalist>${opts(0)} ${opts(1)} ${opts(2)}<button class="btn main" data-x="so_add">Enregistrer le résultat</button><p id="evsm" class="hint"></p></section>
      ${s.jeux.length ? `<section class="card"><h2>Historique</h2>${s.jeux.map(j => `<p>🎲 <b>${E(j.n)}</b> : ${j.r.map((p, k) => ["🥇", "🥈", "🥉"][k] + " " + E(p)).join(" · ")}</p>`).join("")}</section>` : ""}
      <section class="card"><button class="btn main" data-x="so_end">🏁 Terminer la soirée</button> <button class="btn danger" data-x="so_cancel">Annuler</button></section>`; };
  onClick(ev => {
    const b = ev.target.closest("[data-x]"); if (!b || !/^so_/.test(b.dataset.x)) return;
    const x = b.dataset.x, v = id => { const o = document.getElementById(id); return o ? String(o.value || "").trim() : ""; }, s = SO();
    if (x === "so_start") { const p = [...new Set(v("evso").split("\n").map(n => n.trim().slice(0, 20)).filter(Boolean))].slice(0, 8); if (p.length < 2) return; Core.set("event.soiree", { players: p, jeux: [], d: NOW().toLocaleDateString("fr-FR") }); show("soiree"); return; }
    if (!s) return;
    if (x === "so_add") { const r = [v("evso0"), v("evso1"), v("evso2")].filter(Boolean), nom = v("evsoj").slice(0, 40), m = document.getElementById("evsm");
      if (!nom || r.length < 1 || new Set(r).size !== r.length || r.some(p => !s.players.includes(p))) { if (m) m.textContent = "Indique le jeu et au moins le 1er, sans doublon."; return; }
      s.jeux.push({ n: nom, r }); Core.set("event.soiree", s); show("soiree"); return; }
    if (x === "so_cancel") { if (confirm("Annuler cette soirée ? Les résultats seront perdus.")) { Core.set("event.soiree", null); show("soiree"); } return; }
    if (x === "so_end") { if (!s.jeux.length) { const m = document.getElementById("evsm"); if (m) m.textContent = "Enregistre au moins un jeu."; return; }
      const sc = score(s), top = sc[0], texte = "🌙 " + sc.map(([p, n], i) => (["🥇", "🥈", "🥉"][i] || "▫️") + " " + p + " " + n).join(" · ") + " (" + s.jeux.length + " jeux)";
      const old = [{ d: s.d, t: texte }, ...(Core.get("event.soirees") || [])].slice(0, 10); Core.set("event.soirees", old); Core.set("event.soiree", null); gagner(20);
      win("🌙 Soirée du " + s.d); const moi = Core.norm((Core.me() || {}).nom || ""); if (moi && Core.norm(top[0]) === moi && sc.length > 1 && sc[1][1] < top[1]) win("👑 Roi de la soirée " + s.d);
      show("soiree"); document.getElementById("root").insertAdjacentHTML("afterbegin", `<section class="card"><h2>🏆 Soirée terminée !</h2><p style="font-size:18px">${E(texte)}</p><p>+20 🪙</p><button class="btn main" data-x="so_share">📤 Partager</button></section>`); Core.set("event.dernier", texte); return; }
    if (x === "so_share") { const t = Core.get("event.dernier") || ""; try { navigator.share ? navigator.share({ text: t + " — ScoreMaster" }) : navigator.clipboard.writeText(t); } catch (e) { } }
  });
  CLES.push("achats", "depense", "gain", "soiree", "soirees", "dernier");
  ["boutique", "soiree"].forEach(enrobe);
  GROUPES[1][1].push(["boutique", "🪙", "Boutique"]); GROUPES[2][1].push(["soiree", "🌙", "Mode soirée"]);
  if (["#/boutique", "#/soiree"].includes(location.hash)) show(location.hash.slice(2));
  // ---------- v2.124.0 : interrupteurs de modules, codes promo, centre d'alertes, import CSV, export des données ----------
  const FLG = [["boutique", "🪙", "Boutique de pièces", 1, "Boutique"], ["soiree", "🌙", "Mode soirée", 2, "Mode soirée"], ["codes", "🎟️", "Codes promo (saisie)", 0, ""]];
  const flagOn = k => !(CF.flags && CF.flags[k] === false);
  function flagsApply() { try { FLG.forEach(([k, ic, nom, gi, lab]) => { if (!gi) return; const arr = GROUPES[gi][1], i = arr.findIndex(e => e[0] === k), off = !flagOn(k) && !admin(); if (off && i >= 0) arr.splice(i, 1); else if (!off && i < 0) arr.push([k, ic, lab]); }); } catch (e) { } }
  ["boutique", "soiree"].forEach(k => { const o = PAGES[k]; PAGES[k] = function () { if (!flagOn(k) && !admin()) return '<a class="evback" href="#/evenements">← Événement</a><section class="card"><h2>⏸️ Indisponible</h2><p>Cette fonction est désactivée pour le moment. Reviens plus tard.</p></section>'; return o.apply(this, arguments); }; });
  const verrou0 = verrou; verrou = function () { verrou0(); flagsApply(); };
  flagsApply();
  // codes promo : on ne publie que l'empreinte SHA-256 (le code lui-même n'est jamais visible dans la base)
  const sha = async t => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("sm-promo:" + String(t).trim().toUpperCase())))].map(b => b.toString(16).padStart(2, "0")).join("");
  const PK = "sm_adm_codes", pkGet = () => { try { const o = JSON.parse(localStorage.getItem(PK)); return o && typeof o === "object" ? o : {}; } catch (e) { return {}; } };
  const CD = { msg: "" };
  const cdPage = () => { const l = CF.codes || [], mem = pkGet(), today = new Date().toISOString().slice(0, 10);
    return backA + `<section class="card"><h1>🎟️ Codes promo</h1><p class="hint">Un joueur saisit le code dans la Boutique et reçoit les pièces, <b>une seule fois par compte/appareil</b>. Le nombre total d’utilisations n’est pas limité : mets une date de fin pour les codes partagés largement.</p>${CD.msg ? `<p>${E(CD.msg)}</p>` : ""}
    ${l.length ? l.map((x, i) => `<p>🎟️ <b>${E(mem[x.h] || "(code inconnu sur cet appareil)")}</b> · ${x.p} 🪙 · ${E(x.n)}${x.until ? " · jusqu’au " + E(x.until) + (x.until < today ? " ⌛ expiré" : "") : ""} <button class="btn danger" style="display:inline-block;width:auto;padding:4px 10px" data-x="cddel" data-i="${i}">🗑️</button></p>`).join("") : "<p>Aucun code actif.</p>"}
    <h2>➕ Nouveau code</h2><input id="cdc" placeholder="Code (ex. NOEL2026)" maxlength="24"><input id="cdp" type="number" min="1" max="500" value="50"><input id="cdn" placeholder="Nom (ex. Cadeau de Noël)" maxlength="30"><label>Valable jusqu’au <input id="cdu" type="date"></label>
    <button class="btn main" data-x="cdadd">➕ Ajouter et publier</button></section>`; };
  onClick(async ev => { const b = ev.target.closest("[data-x]"); if (!b || !["cdadd", "cddel"].includes(b.dataset.x) || !admin()) return; const v = id => ((document.getElementById(id) || {}).value || "").trim();
    try { const c = JSON.parse(JSON.stringify(CF)); c.codes = c.codes || [];
      if (b.dataset.x === "cddel") { const x = c.codes[+b.dataset.i]; if (!x || !confirm("Supprimer ce code ?")) return; c.codes.splice(+b.dataset.i, 1); jrn("🎟️ Code promo supprimé"); }
      else { const code = v("cdc").toUpperCase().replace(/[^A-Z0-9_-]/g, ""), p = Math.round(+v("cdp"));
        if (code.length < 4) { CD.msg = "❌ Code trop court (4 caractères minimum : lettres, chiffres, - ou _)."; redrawAdm(); return; }
        if (!(p >= 1 && p <= 500)) { CD.msg = "❌ Montant entre 1 et 500 pièces."; redrawAdm(); return; }
        const h = await sha(code); if (c.codes.some(x => x.h === h)) { CD.msg = "❌ Ce code existe déjà."; redrawAdm(); return; }
        c.codes.push({ h, p, n: v("cdn") || "Code promo", until: v("cdu") }); const m = pkGet(); m[h] = code; try { localStorage.setItem(PK, JSON.stringify(m)); } catch (e) { } jrn("🎟️ Code promo créé (" + p + " pièces)"); }
      const clean = cfgClean(c); await rpcA("admin_set_event_config", { p_data: clean }); if (!testOn()) CF = clean; try { localStorage.setItem(CFGK, JSON.stringify(CF)); } catch (e) { } CD.msg = "✅ Publié."; redrawAdm();
    } catch (e) { CD.msg = errA(e); redrawAdm(); } });
  { const ob = PAGES.boutique; PAGES.boutique = function () { const h = ob.apply(this, arguments); if (!flagOn("codes") && !admin()) return h;
    return h + `<section class="card"><h2>🎟️ Code promo</h2><input id="evcode" placeholder="Saisis ton code" maxlength="24" autocomplete="off"><button class="btn main" data-x="evredeem">Valider</button><p id="evcm" class="hint"></p></section>`; }; }
  CLES.push("codes");
  document.addEventListener("click", async ev => { const b = ev.target.closest && ev.target.closest('[data-x="evredeem"]'); if (!b) return; const m = document.getElementById("evcm"), say = t => { if (m) m.textContent = t; };
    try { const lock = +sessionStorage.getItem("sm_code_lock") || 0; if (Date.now() < lock) return say("⏳ Trop d’essais : réessaie dans une minute.");
      const raw = ((document.getElementById("evcode") || {}).value || "").trim(); if (!raw) return say("Saisis un code.");
      const h = await sha(raw), x = (CF.codes || []).find(k => k.h === h), used = Core.get("event.codes") || [];
      if (!x) { const n = (+sessionStorage.getItem("sm_code_try") || 0) + 1; sessionStorage.setItem("sm_code_try", String(n)); if (n >= 5) { sessionStorage.setItem("sm_code_lock", String(Date.now() + 6e4)); sessionStorage.setItem("sm_code_try", "0"); } return say("❌ Code inconnu."); }
      if (x.until && x.until < new Date().toISOString().slice(0, 10)) return say("⌛ Ce code a expiré.");
      if (used.includes(h)) return say("Tu as déjà utilisé ce code.");
      Core.set("event.codes", [...used, h]); gagner(x.p); try { confetti(); } catch (e) { } show("boutique"); const m2 = document.getElementById("evcm"); if (m2) m2.textContent = "🎉 +" + x.p + " 🪙 (" + x.n + ")";
    } catch (e) { say("Impossible de vérifier le code."); } });
  // modules : interrupteurs + centre d'alertes + import CSV
  const FG = { msg: "" };
  const fgPage = () => backA + `<section class="card"><h1>🎚️ Modules</h1><p class="hint">Active ou coupe une fonction pour tous les joueurs, sans mise à jour. Toi (mode admin) tu la vois toujours.</p>${FG.msg ? `<p>${E(FG.msg)}</p>` : ""}
    ${FLG.map(([k, ic, nom]) => `<p>${ic} <b>${E(nom)}</b> : ${flagOn(k) ? "✅ actif" : "⏸️ coupé"} <button class="btn" style="display:inline-block;width:auto;padding:6px 12px" data-x="fgtog" data-k="${k}">${flagOn(k) ? "Couper" : "Réactiver"}</button></p>`).join("")}</section>`;
  onClick(async ev => { const b = ev.target.closest('[data-x="fgtog"]'); if (!b || !admin()) return; const k = b.dataset.k; if (!FLG.some(f => f[0] === k)) return;
    try { const c = JSON.parse(JSON.stringify(CF)); c.flags = c.flags || {}; if (flagOn(k)) c.flags[k] = false; else delete c.flags[k]; const clean = cfgClean(c); await rpcA("admin_set_event_config", { p_data: clean }); if (!testOn()) CF = clean; try { localStorage.setItem(CFGK, JSON.stringify(CF)); } catch (e) { } flagsApply(); jrn("🎚️ Module " + k + (flagOn(k) ? " réactivé" : " coupé")); FG.msg = "✅ Publié."; redrawAdm(); } catch (e) { FG.msg = errA(e); redrawAdm(); } });
  const AL = { rows: null, busy: false };
  async function alLoad() { if (AL.busy) return; AL.busy = true; const rows = [], g = async (f) => { try { return await f(); } catch (e) { return null; } };
    const sg = await g(() => Cloud.rest("GET", "signalements?traite=eq.false&select=id&limit=500")); rows.push(["🚩", "Signalements à traiter", sg ? sg.length : null, "#/admin/signalements"]);
    const pa = await g(() => rpcA("admin_pending_accounts")); rows.push(["⏳", "Comptes non activés", Array.isArray(pa) ? pa.length : (pa && Array.isArray(pa.users) ? pa.users.length : null), "#/admin/comptes"]);
    const vs = await g(() => Cloud.rest("GET", "visiteurs?select=vid,user_id,ip,banned&order=last.desc&limit=1000")); let mc = null; if (vs) { const by = {}; vs.forEach(v => { if (v.ip && v.user_id) (by[v.ip] = by[v.ip] || new Set()).add(v.user_id); }); mc = Object.values(by).filter(s => s.size > 1).length; } rows.push(["👥", "IP avec plusieurs comptes", mc, "#/admin/visiteurs"]);
    const rt = await g(() => Cloud.rest("GET", "retours?select=id&limit=500")); rows.push(["💬", "Retours reçus", rt ? rt.length : null, "#/admin/retours"]);
    AL.rows = rows; AL.busy = false; if (/^#\/admin\/alertes/.test(location.hash)) redrawAdm(); }
  const alPage = () => { if (!AL.rows && !AL.busy) setTimeout(alLoad); return backA + `<section class="card"><h1>🔔 Centre d’alertes</h1><p class="hint">Ce qui demande ton attention. « — » = information indisponible (table ou droits manquants).</p>${AL.rows ? AL.rows.map(([ic, t, n, h]) => `<a class="row" href="${h}" style="display:block;padding:8px 0"><span>${ic} ${E(t)}</span> <b style="float:right;${n ? "color:#d9534f" : ""}">${n === null ? "—" : n}</b></a>`).join("") : "<p>⏳ Chargement…</p>"}<button class="btn" data-x="alref">🔄 Actualiser</button></section>`; };
  onClick(ev => { if (ev.target.closest('[data-x="alref"]') && admin()) { AL.rows = null; redrawAdm(); } });
  // import CSV d'événements personnalisés : nom;emoji;début (JJ/MM);fin (JJ/MM);description;récompense
  const IM = { msg: "", prev: null };
  const parseCsv = t => String(t).split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => l.split(/[;\t]/).map(x => x.trim().replace(/^"|"$/g, ""))).filter(r => !/^nom$/i.test(r[0]));
  const mdOf = x => { const m = String(x || "").match(/^(\d{1,2})\/(\d{1,2})$/); return m && okMD(+m[2] * 100 + +m[1]) ? +m[2] * 100 + +m[1] : 0; }, mdTxt = n => String(n % 100).padStart(2, "0") + "/" + String(Math.floor(n / 100)).padStart(2, "0");
  const imPage = () => backA + `<section class="card"><h1>📥 Import CSV d’événements</h1><p class="hint">Une ligne par événement : <code>nom;emoji;début JJ/MM;fin JJ/MM;description;récompense</code> (10 événements personnalisés au maximum, en plus de ceux déjà publiés).</p>${IM.msg ? `<p>${E(IM.msg)}</p>` : ""}
    <textarea id="imt" rows="6" placeholder="Fête du jeu;🎲;15/03;17/03;Joue 3 parties ce week-end;Badge Fête du jeu"></textarea><button class="btn" data-x="imprev">👁️ Vérifier</button>${IM.prev ? `<p>${IM.prev.ok.length} valide(s), ${IM.prev.ko} ignorée(s).</p>${IM.prev.ok.map(x => `<p>${E(x.emoji)} <b>${E(x.nom)}</b> ${mdTxt(x.start)} → ${mdTxt(x.end)}</p>`).join("")}${IM.prev.ok.length ? `<button class="btn main" data-x="impub">📤 Ajouter et publier</button>` : ""}` : ""}</section>`;
  onClick(async ev => { const b = ev.target.closest("[data-x]"); if (!b || !["imprev", "impub"].includes(b.dataset.x) || !admin()) return;
    try { if (b.dataset.x === "imprev") { const ok = []; let ko = 0; parseCsv((document.getElementById("imt") || {}).value || "").forEach(r => { const st = mdOf(r[2]), en = mdOf(r[3]); if (!r[0] || !st || !en || st > en) { ko++; return; } ok.push({ nom: r[0].slice(0, 40), emoji: (r[1] || "🎉").slice(0, 8), start: st, end: en, desc: (r[4] || "").slice(0, 200), reward: (r[5] || r[0]).slice(0, 60) }); }); IM.prev = { ok, ko }; IM.msg = ""; redrawAdm(); return; }
      if (!IM.prev || !IM.prev.ok.length) return; const c = JSON.parse(JSON.stringify(CF)); c.custom = [...(c.custom || []), ...IM.prev.ok].slice(0, 10);
      if (!confirm("Publier " + IM.prev.ok.length + " événement(s) pour tous les joueurs ?")) return; const clean = cfgClean(c); await rpcA("admin_set_event_config", { p_data: clean }); if (!testOn()) CF = clean; try { localStorage.setItem(CFGK, JSON.stringify(CF)); } catch (e) { } appliquerCfg(); jrn("📥 Import CSV : " + IM.prev.ok.length + " événement(s)"); IM.msg = "✅ Publié (" + clean.custom.length + " événement(s) personnalisé(s) au total)."; IM.prev = null; redrawAdm();
    } catch (e) { IM.msg = errA(e); redrawAdm(); } });
  // export RGPD d'un compte (fiche)
  onClick(ev => { const b = ev.target.closest('[data-x="fexp"]'); if (!b || !admin() || !FI.card) return; const strip = (v, d = 0) => d > 8 ? null : Array.isArray(v) ? v.map(x => strip(x, d + 1)) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([k]) => !/pass|hash|token|secret|salt/i.test(k)).map(([k, x]) => [k, strip(x, d + 1)])) : v;
    const o = { exporte_le: new Date().toISOString(), compte: FI.uid, donnees: strip(FI.card) }, u = URL.createObjectURL(new Blob([JSON.stringify(o, null, 2)], { type: "application/json" })), a = document.createElement("a"); a.href = u; a.download = "donnees-compte-" + String(FI.uid).slice(0, 8) + ".json"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 3000); jrn("📦 Export des données du compte " + FI.uid); });
  // ---------- v2.125.0 : vraie boutique (partout dans l'appli, objets exclusifs liés aux événements) ----------
  const EXC = {};
  const EXI = { nouvel: ["Voyageur du Nouvel An", "#1e1b4b,#fde047,#a78bfa,#1e1b4b"], crepe: ["Maître crêpier", "#fde68a,#f59e0b,#fff7ed,#f59e0b"], oeufs: ["Chasseur d’œufs d’or", "#f9a8d4,#86efac,#fde047,#a5b4fc"], tresor: ["Capitaine du trésor", "#0ea5e9,#fde047,#0369a1,#fde047"], chaudron: ["Sorcier d’automne", "#7c2d12,#f97316,#111,#f97316"], noel: ["Elfe du Père Noël", "#166534,#dc2626,#fff,#dc2626,#166534"] };
  const NEWITEMS = [];
  EV.forEach(e => { const d = EXI[e[0]]; if (!d) return; NEWITEMS.push(["c", "ev_" + e[0], e[1], "Cadre " + e[2].replace(/^(La |Le |L’|Capsule du |Calendrier de l’)/, ""), 180, d[1]], ["a", "ev_" + e[0], e[1], "Ambiance " + e[2].replace(/^(La |Le |L’|Capsule du |Calendrier de l’)/, ""), 140], ["t", d[0], e[1], "Titre " + d[0], 100]); NEWITEMS.slice(-3).forEach(x => { EXC[x[0] + ":" + x[1]] = e[0]; }); });
  NEWITEMS.push(["a", "galaxie", "🌌", "Ambiance Galaxie", 130], ["a", "sakura", "🌸", "Ambiance Sakura", 110], ["t", "Stratège", "♟️", "Titre Stratège", 90], ["t", "Parieur fou", "🎰", "Titre Parieur fou", 120], ["c", "aurore", "🌈", "Cadre Aurore", 140, "#34d399,#60a5fa,#c084fc,#f472b6,#34d399"],
    ["c", "dragon", "🐉", "Cadre Dragon", 420, "#7f1d1d,#f97316,#fde047,#f97316,#7f1d1d"], ["c", "obsidienne", "🖤", "Cadre Obsidienne", 480, "#020617,#6366f1,#020617,#a78bfa,#020617"], ["c", "diamant", "💎", "Cadre Diamant", 650, "#e0f2fe,#fff,#7dd3fc,#fff,#e0f2fe"], ["c", "royal", "👑", "Cadre Royal", 900, "#78350f,#fde047,#fff7ed,#fde047,#78350f"],
    ["a", "cosmos", "🪐", "Ambiance Cosmos", 300], ["a", "feu", "🎆", "Ambiance Feu d’artifice", 260], ["a", "aurore_b", "🌠", "Ambiance Étoiles filantes", 350], ["a", "sakura2", "🌸", "Ambiance Pluie de sakura", 220], ["a", "phenix", "🔥", "Ambiance Phénix", 600],
    ["t", "Roi sans couronne", "🫅", "Titre Roi sans couronne", 300], ["t", "Légende du salon", "🏛️", "Titre Légende du salon", 450], ["t", "Maître des cartes", "🃏", "Titre Maître des cartes", 380], ["t", "Fantôme des classements", "👻", "Titre Fantôme des classements", 520], ["t", "Empereur", "🏯", "Titre Empereur", 800], ["t", "Immortel", "♾️", "Titre Immortel", 1000]);
  NEWITEMS.forEach(x => { if (SHOP.some(y => y[0] === x[0] && y[1] === x[1])) return; SHOP.push(x);
    if (x[0] === "c") CADRES.push([x[1], x[2] + " " + x[3].replace("Cadre ", ""), "boutique", () => owned("c:" + x[1]), x[5]]); else if (x[0] === "a") AMBS.push([x[1], x[2], x[3].replace("Ambiance ", ""), 999]); else if (x[0] === "t") { TITRES.push([x[1], 999]); TITRES.sort((a, b) => a[1] - b[1]); } });
  const evOf = x => EXC[x[0] + ":" + x[1]] ? EV.find(e => e[0] === EXC[x[0] + ":" + x[1]]) : null;
  const actif = e => { const n = md(NOW()); return e[3] <= e[4] ? n >= e[3] && n <= e[4] : (n >= e[3] || n <= e[4]); };
  const dispoX = x => { const e = evOf(x); return !e || actif(e); };
  const jMD = n => new Date(NOW().getFullYear(), Math.floor(n / 100) - 1, n % 100);
  const joursAvant = n => { const a = new Date(NOW().getFullYear(), NOW().getMonth(), NOW().getDate()); let b = jMD(n); if (b < a) b = new Date(b.getFullYear() + 1, b.getMonth(), b.getDate()); return Math.round((b - a) / 864e5); };
  const moisFr = n => ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"][Math.floor(n / 100) - 1];
  const offreI = () => { const l = SHOP.map((x, i) => i).filter(i => SHOP[i][0] !== "b" && dispoX(SHOP[i]) && !aDeja(SHOP[i])); return l.length ? l[Math.floor(NOWMS() / 864e5) % l.length] : -1; };
  const prixN = (x, i) => promoPrix(x, i === offreI() ? Math.round(x[4] * 0.7) : x[4]);
  const SH = { tab: "all", q: "" };
  const TABS = [["all", "🛍️ Tout"], ["ev", "⏳ Événement"], ["c", "🖼️ Cadres"], ["a", "🎨 Ambiances"], ["t", "🎖️ Titres"], ["b", "🎁 Bonus"]];
  const shRow = ([x, i]) => { const e = evOf(x), lock = !dispoX(x), got = aDeja(x), p = prixN(x, i), nom = x[3] + (x[4] >= 300 ? " 💎" : "");
    const tag = e ? (lock ? `<small>🔒 ${E(e[1])} ${E(e[2])} · revient en ${moisFr(e[3])} (dans ${joursAvant(e[3])} j)</small>` : `<small>⏳ ${E(e[1])} exclusif · encore ${Math.max(0, joursAvant(e[4]) )} j</small>`) : (i === offreI() ? "<small>⭐ Offre du jour −30 %</small>" : "") + (promoDe(x) ? "<small>🏷️ Promo −" + promoDe(x).pct + " %</small>" : "");
    const use = got ? `<small><a href="#/${x[0] === "a" ? "ambiances" : "vestiaire"}">Équiper ›</a></small>` : "";
    return `<p style="display:flex;justify-content:space-between;align-items:center;gap:8px;${lock ? "opacity:.55" : ""}"><span>${x[2]} <b>${E(nom)}</b><br>${tag}${use}</span>${got ? "<b>✅ Acheté</b>" : lock ? "<b>🔒</b>" : `<button data-x="buy" data-i="${i}" ${pieces() < p ? "disabled" : ""}>🪙 ${p}${i === offreI() ? " <s style=\"opacity:.6\">" + x[4] + "</s>" : ""}</button>`}</p>`; };
  const shList = () => { const q = Core.norm(SH.q || ""), all = SHOP.map((x, i) => [x, i]).filter(([x]) => (SH.tab === "all" || (SH.tab === "ev" ? !!evOf(x) : x[0] === SH.tab)) && (!q || Core.norm(x[3]).includes(q)));
    if (!all.length) return "<p>Aucun objet ne correspond.</p>";
    const dispo = all.filter(([x]) => dispoX(x)), verr = all.filter(([x]) => !dispoX(x)), sec = (t, l) => l.length ? `<section class="card"><h2>${t}</h2>${l.map(shRow).join("")}</section>` : "";
    const cat = [["c", "🖼️ Bordures"], ["a", "🎨 Ambiances"], ["t", "🎖️ Titres"], ["b", "🎁 Bonus du jour"]];
    return sec("⏳ Exclusivités de l’événement en cours", dispo.filter(([x]) => evOf(x))) + cat.map(([k, t]) => sec(t, dispo.filter(([x]) => !evOf(x) && x[0] === k))).join("") + sec("🔒 Prochainement (événements à venir)", verr); };
  const shopPage = () => { if (!flagOn("boutique") && !admin()) return `<section class="card"><h2>⏸️ Boutique indisponible</h2><p>Elle est fermée pour le moment. Reviens plus tard.</p></section>`;
    const cur = EV.find(actif), nxt = [...EV].filter(e => !actif(e)).sort((a, b) => joursAvant(a[3]) - joursAvant(b[3]))[0], today = new Date(NOW()).toDateString(), daily = Core.get("event.shopdaily") !== today;
    const o = offreI();
    return `<section class="card"><h1>🪙 Boutique</h1><p style="font-size:24px;text-align:center"><b>${pieces()}</b> pièces</p><p class="hint" style="text-align:center">+5 par récompense gagnée, +20 par soirée terminée, codes promo, bonus quotidien.</p>
      <p style="text-align:center">${daily ? `<button class="btn main" data-x="shdaily">🎁 Bonus du jour : +5 🪙</button>` : "✅ Bonus du jour déjà pris"}</p></section>
      <section class="card"><h2>${cur ? E(cur[1]) + " En ce moment : " + E(cur[2]) : "📅 Pas d’événement en cours"}</h2><p>${cur ? `Objets <b>exclusifs</b> disponibles jusqu’au ${jMD(cur[4]).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })} (encore ${joursAvant(cur[4])} j) : cadre, ambiance et titre à ne pas rater.` : "Les objets exclusifs reviennent avec le prochain événement."}${nxt ? `<br><small>Prochain : ${E(nxt[1])} ${E(nxt[2])} dans ${joursAvant(nxt[3])} j.</small>` : ""}</p></section>
      ${o >= 0 ? `<section class="card"><h2>⭐ Offre du jour −30 %</h2><p>${SHOP[o][2]} <b>${E(SHOP[o][3])}</b> : ${prixN(SHOP[o], o)} pièces <s style="opacity:.6">${SHOP[o][4]}</s></p></section>` : ""}
      <section class="card"><p style="display:flex;flex-wrap:wrap;gap:6px;margin:0">${TABS.map(([k, t]) => `<button class="btn ${SH.tab === k ? "main" : ""}" data-x="shtab" data-v="${k}" style="display:inline-block;width:auto;padding:7px 12px;font-size:13px">${t}</button>`).join("")}</p><input id="evshq" value="${E(SH.q)}" placeholder="🔍 Chercher un objet" autocomplete="off"></section>
      ${payHtml()}
      <div id="evshl">${shList()}</div>
      ${flagOn("codes") || admin() ? `<section class="card"><h2>🎟️ Code promo</h2><input id="evcode" placeholder="Saisis ton code" maxlength="24" autocomplete="off"><button class="btn main" data-x="evredeem">Valider</button><p id="evcm" class="hint"></p></section>` : ""}`; };
  PAGES.boutique = function () { return shopPage(); };
  document.addEventListener("input", ev => { if (ev.target.id !== "evshq") return; SH.q = ev.target.value.slice(0, 40); const l = document.getElementById("evshl"); if (l) l.innerHTML = shList(); });
  // achat : géré ici (prix de l'offre du jour, objets exclusifs disponibles seulement pendant l'événement)
  document.addEventListener("click", ev => { const t = ev.target.closest && ev.target.closest("[data-x]"); if (!t) return; const k = t.dataset.x;
    if (k === "buy") { ev.stopImmediatePropagation(); const i = Number(t.dataset.i), x = SHOP[i]; if (!x || aDeja(x) || !dispoX(x)) return; if (x[0] !== "b" && stkRow(x)) { stockBuy(x, i); return; } const p = prixN(x, i); if (pieces() < p) return;
      Core.set("event.depense", (Core.get("event.depense") || 0) + p);
      if (x[0] === "b") { if (x[1] === "booster") Core.set("event.pack", null); else if (x[1] === "coffre") Core.set("event.coffres", (Core.get("event.coffres") || 0) - 1); else if (x[1] === "defi") { const d = Core.get("event.defi") || {}; Core.set("event.defi", { ...d, day: null }); } else if (x[1] === "roue") { const r = Core.get("event.roue") || {}; Core.set("event.roue", { ...r, day: null }); } }
      else Core.set("event.achats", [...(Core.get("event.achats") || []), x[0] + ":" + x[1]]);
      try { confetti(); } catch (e) { } show("boutique"); majChip(); return; }
    if (k === "shtab") { SH.tab = t.dataset.v; show("boutique"); return; }
    if (k === "shdaily") { const today = new Date(NOW()).toDateString(); if (Core.get("event.shopdaily") === today) return; Core.set("event.shopdaily", today); gagner(5); show("boutique"); majChip(); } }, true);
  CLES.push("shopdaily");
  const PAY = { msg: "" };
  const uidMe = () => { try { return Cloud.active() ? Cloud.session().uid : ""; } catch (e) { return ""; } };
  const payHtml = () => { return ""; const l = CF.packs || [], u = uidMe();
    return `<section class="card"><h2>💳 Acheter des pièces</h2><p class="hint">Paiement sécurisé par un prestataire externe : aucun numéro de carte ne passe par l’appli. Les pièces sont créditées sur ton compte quelques instants après le paiement. Il s’agit de contenu numérique (cosmétique), non remboursable une fois les pièces créditées.</p>
      ${u ? `<p style="display:flex;flex-wrap:wrap;gap:8px">${l.map(x => `<a class="btn main" style="display:inline-block;width:auto" target="_blank" rel="noopener noreferrer" href="${E(x.url + (x.url.includes("?") ? "&" : "?") + "client_reference_id=" + u)}">🪙 ${x.p}${x.prix ? " · " + E(x.prix) : ""}</a>`).join("")}</p><button class="btn" data-x="payclaim">🔄 J’ai payé : récupérer mes pièces</button>` : `<p>Connecte-toi à ton compte pour acheter des pièces (elles sont rattachées à ton compte). <a href="#/compte">👥 Me connecter</a></p>`}${PAY.msg ? `<p>${E(PAY.msg)}</p>` : ""}</section>`; };
  async function payClaim(silent) { try { if (!uidMe()) return; const n = await Cloud.rest("POST", "rpc/claim_coins", {}); const v = Number(Array.isArray(n) ? n[0] : n) || 0; if (v > 0) { gagner(v); PAY.msg = "🎉 +" + v + " 🪙 ajoutées à ton compte."; try { confetti(); } catch (e) { } if (location.hash === "#/boutique") show("boutique"); majChip(); } else if (!silent) { PAY.msg = "Aucun paiement à récupérer pour l’instant (peut prendre une minute)."; if (location.hash === "#/boutique") show("boutique"); } } catch (e) { if (!silent) { PAY.msg = /claim_coins|PGRST202|404/.test(String(e.message || e)) ? "L’achat de pièces n’est pas encore activé sur le serveur." : "Vérification impossible : réessaie."; if (location.hash === "#/boutique") show("boutique"); } } }
    // la boutique partout : pastille en haut de chaque page, menu Plus, accueil
  const shopChip = document.createElement("a"); shopChip.id = "evshop"; shopChip.className = "evchip"; shopChip.href = "#/boutique"; shopChip.style.cssText = "margin-top:6px;background:linear-gradient(90deg,#f59e0b,#eab308);box-shadow:0 4px 14px #f59e0b66";
  function majChip() { try { if (!flagOn("boutique") && !admin()) { shopChip.style.display = "none"; return; } shopChip.style.display = ""; const e = EV.find(actif); shopChip.textContent = "🪙 " + pieces() + " · Boutique" + (e ? " " + e[1] : ""); } catch (er) { } }
  try { chip.after(shopChip); } catch (e) { document.querySelector("header") && document.querySelector("header").appendChild(shopChip); }
  majChip(); setInterval(majChip, 3000); window.addEventListener("hashchange", majChip);
  { const oh = PAGES[""]; if (oh) PAGES[""] = function () { const h = oh.apply(this, arguments); if (!flagOn("boutique") && !admin()) return h; const e = EV.find(actif);
      return h + `<section class="card nav"><a href="#/boutique"><i>🪙</i><span>Boutique · ${pieces()} pièces<small>${e ? E(e[1]) + " Objets exclusifs : " + E(e[2]) : "Offre du jour et nouveautés"}</small></span><u>›</u></a></section>`; }; }
  // paiement : configuration des packs (liens de paiement) + SQL + webhook
  const SQLP = String.raw`-- ScoreMaster v2.126.0 : achat de pièces (à coller UNE fois : SQL Editor > Run). Relançable sans risque.
-- Les crédits sont écrits uniquement par ton webhook de paiement (clé service_role) ; le joueur ne peut que les récupérer, une seule fois.
create table if not exists public.coin_credits (id bigserial primary key, user_id uuid not null, pieces integer not null check (pieces between 1 and 100000), ref text not null unique, claimed boolean not null default false, created_at timestamptz not null default now(), claimed_at timestamptz);
create index if not exists coin_credits_user on public.coin_credits (user_id) where not claimed;
alter table public.coin_credits enable row level security;
drop policy if exists coin_credits_lire on public.coin_credits;
create policy coin_credits_lire on public.coin_credits for select using (user_id = auth.uid() or coalesce(public.is_admin(), false));
create or replace function public.claim_coins() returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if auth.uid() is null then raise exception 'Connexion requise.' using errcode = '42501'; end if;
  with u as (update public.coin_credits set claimed = true, claimed_at = now() where user_id = auth.uid() and not claimed returning pieces)
  select coalesce(sum(pieces), 0)::integer into n from u;
  return n;
end $$;
revoke all on function public.claim_coins() from public;
grant execute on function public.claim_coins() to authenticated;
grant select on public.coin_credits to authenticated;
`;
  const PYA = { msg: "" };
  const pyPage = () => { const l = CF.packs || []; return backA + `<section class="card"><h1>💳 Achat de pièces</h1><p class="hint">Les joueurs paient chez un prestataire (ex. Stripe « Payment Link »). Ton serveur reçoit la confirmation (webhook) et crédite le compte ; l’appli ne voit jamais de numéro de carte. <b>Rien ne s’affiche aux joueurs tant qu’aucun pack n’est publié.</b></p>${PYA.msg ? `<p>${E(PYA.msg)}</p>` : ""}
    <h2>Mise en place (une fois)</h2><ol><li>Colle le SQL dans Supabase : <button class="btn" data-x="pycopy">📋 Copier le SQL</button></li><li>Déploie la fonction « stripe-webhook » (fichier fourni avec la mise à jour) et ajoute ses clés secrètes dans Supabase.</li><li>Crée un lien de paiement par pack chez Stripe, avec les métadonnées <code>pieces</code>, puis publie-le ci-dessous.</li></ol>
    <h2>Packs publiés</h2>${l.length ? l.map((x, i) => `<p>🪙 <b>${x.p}</b> · ${E(x.n)} ${x.prix ? "· " + E(x.prix) : ""}<br><small>${E(x.url.slice(0, 50))}…</small> <button class="btn danger" style="display:inline-block;width:auto;padding:4px 10px" data-x="pydel" data-i="${i}">🗑️</button></p>`).join("") : "<p>Aucun pack.</p>"}
    <h2>➕ Ajouter un pack</h2><input id="pyn" placeholder="Nom (ex. Pack Or)" maxlength="30"><input id="pyp" type="number" min="10" max="50000" placeholder="Pièces (ex. 500)"><input id="pyx" placeholder="Prix affiché (ex. 4,99 €)" maxlength="12"><input id="pyu" placeholder="Lien de paiement https://buy.stripe.com/…"><button class="btn main" data-x="pyadd">➕ Ajouter et publier</button></section>`; };
  onClick(async ev => { const b = ev.target.closest("[data-x]"); if (!b || !["pycopy", "pyadd", "pydel"].includes(b.dataset.x) || !admin()) return; const v = id => ((document.getElementById(id) || {}).value || "").trim();
    try { if (b.dataset.x === "pycopy") { await navigator.clipboard.writeText(SQLP); b.textContent = "✅ Copié"; return; }
      const c = JSON.parse(JSON.stringify(CF)); c.packs = c.packs || [];
      if (b.dataset.x === "pydel") { if (!confirm("Retirer ce pack ?")) return; c.packs.splice(+b.dataset.i, 1); }
      else { c.packs.push({ n: v("pyn") || "Pack", p: +v("pyp"), prix: v("pyx"), url: v("pyu") }); if ((cfgClean(c).packs || []).length !== c.packs.length) { PYA.msg = "❌ Pack refusé : lien https d’un prestataire reconnu (Stripe, PayPal, SumUp, Revolut) et 10 à 50 000 pièces."; redrawAdm(); return; } }
      const clean = cfgClean(c); await rpcA("admin_set_event_config", { p_data: clean }); if (!testOn()) CF = clean; try { localStorage.setItem(CFGK, JSON.stringify(CF)); } catch (e) { } jrn("💳 Packs de pièces : " + (clean.packs || []).length + " publié(s)"); PYA.msg = "✅ Publié."; redrawAdm();
    } catch (e) { PYA.msg = errA(e); redrawAdm(); } });
  // ---------- v2.127.0 : pièces gagnées en jouant, défis du jour, succès, stats par jeu, objets mythiques, cadeaux admin ----------
  { const MY = [
      ["c", "nebuleuse", "🌀", "Cadre Nébuleuse", 1200, "#0f172a,#7c3aed,#22d3ee,#f472b6,#0f172a"], ["c", "solaire", "☀️", "Cadre Solaire", 1800, "#7c2d12,#f59e0b,#fef08a,#f59e0b,#7c2d12"], ["c", "glacier", "🧊", "Cadre Glacier", 2200, "#e0f2fe,#38bdf8,#fff,#38bdf8,#e0f2fe"], ["c", "infini", "♾️", "Cadre Infini", 3500, "#020617,#22d3ee,#a855f7,#f43f5e,#fde047,#020617"], ["c", "divin", "😇", "Cadre Divin", 5000, "#fff,#fde047,#fff,#fef9c3,#fff"],
      ["a", "tempete", "⛈️", "Ambiance Tempête", 1000], ["a", "aurore_boreale", "🌌", "Ambiance Aurore boréale", 1500], ["a", "dragons", "🐉", "Ambiance Dragons", 2500], ["a", "multivers", "🪐", "Ambiance Multivers", 4000],
      ["t", "Seigneur des jeux", "🎲", "Titre Seigneur des jeux", 1200], ["t", "Inarrêtable", "🚀", "Titre Inarrêtable", 1600], ["t", "Légende absolue", "🏆", "Titre Légende absolue", 2500], ["t", "Maître de l’univers", "🌠", "Titre Maître de l’univers", 4000], ["t", "Dieu du salon", "⚡", "Titre Dieu du salon", 6000]];
    MY.forEach(x => { if (SHOP.some(y => y[0] === x[0] && y[1] === x[1])) return; SHOP.push(x);
      if (x[0] === "c") CADRES.push([x[1], x[2] + " " + x[3].replace("Cadre ", ""), "boutique", () => owned("c:" + x[1]), x[5]]); else if (x[0] === "a") AMBS.push([x[1], x[2], x[3].replace("Ambiance ", ""), 999]); else if (x[0] === "t") { TITRES.push([x[1], 999]); TITRES.sort((a, b) => a[1] - b[1]); } }); }
  const J2 = () => NOW().toLocaleDateString("fr-FR");
  let LST = [];
  const refList = async () => { try { LST = (await Core.list()) || []; } catch (e) { } };
  const finis = () => LST.filter(p => p && p.fini && !p.sim && !p.recupere);
  const dJ = p => { try { return new Date(p.date).toLocaleDateString("fr-FR"); } catch (e) { return ""; } };
  // pièces gagnées en jouant : 3 par partie terminée, plafond 60 par jour, jamais deux fois la même partie
  { const sv = Core.save; Core.save = async function (p) { const r = await sv.apply(this, arguments);
      try { if (r !== false && p && p.fini && !p.sim && !p.recupere && p.id) { const paid = Core.get("event.paid") || []; if (!paid.includes(p.id)) { const pj = Core.get("event.pj") || {}, d = J2(), n = pj.day === d ? pj.n : 0, g = Math.min(3, Math.max(0, 60 - n));
            Core.set("event.paid", [...paid, p.id].slice(-400)); if (g > 0) { gagner(g); Core.set("event.pj", { day: d, n: n + g }); try { majChip(); } catch (e) { } } }
          refList().then(() => { if (/^#\/defis/.test(location.hash)) show("defis"); }); } } catch (e) { }
      return r; }; }
  const DEFJ = [["g", 1, "Termine 1 partie", 10], ["g", 3, "Termine 3 parties", 20], ["g", 5, "Termine 5 parties", 35], ["d", 2, "Joue à 2 jeux différents", 20], ["d", 3, "Joue à 3 jeux différents", 30], ["m", 1, "Une partie à 3 joueurs ou plus", 15], ["m", 3, "Trois parties à 3 joueurs ou plus", 35], ["g", 2, "Termine 2 parties", 12], ["d", 4, "Joue à 4 jeux différents", 45], ["m", 2, "Deux parties à 3 joueurs ou plus", 25]];
  const defJ = () => { const n = Math.floor(NOWMS() / 864e5); return [n % DEFJ.length, (n * 3 + 1) % DEFJ.length, (n * 7 + 2) % DEFJ.length].filter((v, i, a) => a.indexOf(v) === i).map(i => DEFJ[i]); };
  const progD = d => { const t = J2(), L = finis().filter(p => dJ(p) === t); return d[0] === "g" ? L.length : d[0] === "d" ? new Set(L.map(p => p.jeu)).size : L.filter(p => (p.joueurs || []).length >= 3).length; };
  const SUCJ = [["p1", "🎬", "Première partie", p => p.length, 1, 10], ["p10", "🎯", "10 parties", p => p.length, 10, 25], ["p50", "🥉", "50 parties", p => p.length, 50, 80], ["p100", "🥈", "100 parties", p => p.length, 100, 150], ["p250", "🥇", "250 parties", p => p.length, 250, 300], ["p500", "🏅", "500 parties", p => p.length, 500, 600], ["p1000", "👑", "1000 parties", p => p.length, 1000, 1500],
    ["j5", "🎲", "5 jeux différents", p => new Set(p.map(x => x.jeu)).size, 5, 40], ["j15", "🃏", "15 jeux différents", p => new Set(p.map(x => x.jeu)).size, 15, 120], ["j30", "🌍", "30 jeux différents", p => new Set(p.map(x => x.jeu)).size, 30, 350],
    ["g10", "👥", "10 parties à 5 joueurs ou plus", p => p.filter(x => (x.joueurs || []).length >= 5).length, 10, 100], ["a5", "🛍️", "5 objets de boutique", () => (Core.get("event.achats") || []).length, 5, 60], ["a20", "💎", "20 objets de boutique", () => (Core.get("event.achats") || []).length, 20, 300]];
  const DF = { tab: "defis" };
  PAGES.defis = () => { const F = finis(), dj = Core.get("event.dj") || {}, d = J2(), fait = dj.day === d ? dj.done || [] : [], sc = Core.get("event.succ") || [], pj = Core.get("event.pj") || {}, gj = pj.day === d ? pj.n : 0;
    const tabs = `<p style="display:flex;gap:6px;flex-wrap:wrap">${[["defis", "🎯 Défis"], ["succ", "🏆 Succès"], ["stats", "📊 Par jeu"]].map(([k, t]) => `<button class="btn ${DF.tab === k ? "main" : ""}" data-x="dftab" data-k="${k}" style="width:auto">${t}</button>`).join("")}</p>`;
    let h = `<section class="card"><h2>🎯 Défis et succès</h2><p style="text-align:center;font-size:20px"><b>${pieces()}</b> 🪙</p><p class="hint" style="text-align:center">Chaque partie terminée rapporte 3 pièces (jusqu’à 60 par jour : ${gj}/60 aujourd’hui).</p>${tabs}</section>`;
    if (DF.tab === "defis") h += `<section class="card"><h2>Défis du jour</h2>${defJ().map((x, i) => { const v = progD(x), ok = v >= x[1], pris = fait.includes(DEFJ.indexOf(x)); return `<p style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span>${pris ? "✅" : "⬜"} ${E(x[2])}<br><small>${Math.min(v, x[1])}/${x[1]} · +${x[3]} 🪙</small></span><button class="btn ${ok && !pris ? "main" : ""}" style="width:auto" data-x="dfclaim" data-i="${DEFJ.indexOf(x)}" ${ok && !pris ? "" : "disabled"}>${pris ? "Reçu" : "Récupérer"}</button></p>`; }).join("")}<p class="hint">De nouveaux défis arrivent chaque jour.</p></section>`;
    else if (DF.tab === "succ") h += `<section class="card"><h2>Succès</h2><p class="hint">${sc.length}/${SUCJ.length} débloqués</p>${SUCJ.map(x => { const v = x[3](F), ok = v >= x[4], pris = sc.includes(x[0]); return `<p style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span>${x[1]} <b>${E(x[2])}</b><br><small>${Math.min(v, x[4])}/${x[4]} · +${x[5]} 🪙</small></span><button class="btn ${ok && !pris ? "main" : ""}" style="width:auto" data-x="dfsucc" data-k="${x[0]}" ${ok && !pris ? "" : "disabled"}>${pris ? "✅" : "Récupérer"}</button></p>`; }).join("")}</section>`;
    else { const m = {}; F.forEach(p => { const o = m[p.jeu] || (m[p.jeu] = { n: 0, j: 0, e: p.emoji || "🎲", last: 0 }); o.n++; o.j += (p.joueurs || []).length; o.last = Math.max(o.last, +new Date(p.date) || 0); });
      const L = Object.entries(m).sort((a, b) => b[1].n - a[1].n); h += `<section class="card"><h2>Statistiques par jeu</h2>${L.length ? L.map(([n, o]) => `<p>${E(o.e)} <b>${E(n)}</b> · ${o.n} partie${o.n > 1 ? "s" : ""} · ${(o.j / o.n).toFixed(1)} joueurs en moyenne<br><small>Dernière : ${o.last ? new Date(o.last).toLocaleDateString("fr-FR") : "—"}</small></p>`).join("") : "<p>Aucune partie terminée pour l’instant.</p>"}</section>`; }
    return h; };
  enrobe("defis"); GROUPES[0][1].push(["defis", "🎯", "Défis et succès"]);
  onClick(ev => { const b = ev.target.closest('[data-x^="df"]'); if (!b) return; const x = b.dataset.x;
    if (x === "dftab") { DF.tab = b.dataset.k; show("defis"); return; }
    if (x === "dfclaim") { const i = Number(b.dataset.i), df = DEFJ[i]; if (!df || progD(df) < df[1]) return; const dj = Core.get("event.dj") || {}, d = J2(), fait = dj.day === d ? dj.done || [] : []; if (fait.includes(i) || !defJ().includes(df)) return; Core.set("event.dj", { day: d, done: [...fait, i] }); gagner(ecoMul("defis", df[3])); try { confetti(); } catch (e) { } majChip(); show("defis"); return; }
    if (x === "dfsucc") { const s = SUCJ.find(y => y[0] === b.dataset.k), sc = Core.get("event.succ") || []; if (!s || sc.includes(s[0]) || s[3](finis()) < s[4]) return; Core.set("event.succ", [...sc, s[0]]); gagner(s[5]); try { confetti(); } catch (e) { } majChip(); show("defis"); } });
  refList();
  if (location.hash === "#/defis") show("defis");
  // cadeaux : offert à tous (publié) + cadeaux illimités sur mon compte (admin)
  const cadeauAuto = () => { try { const g = CF.gift; if (!g || !g.id) return; if (g.from && md(NOW()) < g.from) return; const l = Core.get("event.gifts") || []; if (l.includes(g.id)) return; Core.set("event.gifts", [...l, g.id].slice(-50)); gagner(g.p); try { toast("🎁 " + (g.n || "Cadeau") + " : +" + g.p + " 🪙"); } catch (e) { } majChip(); } catch (e) { } };
  setTimeout(cadeauAuto, 1500);
  const CA = { msg: "" };
  const caPage = () => { const g = CF.gift; return backA + `<section class="card"><h1>🎁 Cadeaux</h1><p class="hint">Tu es admin : tu peux t’offrir autant de pièces ou d’objets que tu veux sur ton propre compte, et publier un cadeau que chaque joueur reçoit une seule fois à sa prochaine ouverture.</p>${CA.msg ? `<p>${E(CA.msg)}</p>` : ""}
    <h2>🪙 Pièces pour moi (sans limite)</h2><input id="can" type="number" min="1" max="1000000000" placeholder="Nombre de pièces"><button class="btn main" data-x="camoi">Ajouter à mon compte</button>
    <h2>🧺 Objet pour moi</h2><select id="cao">${SHOP.filter(x => x[0] !== "b").map((x, i) => `<option value="${x[0]}:${E(String(x[1]))}">${x[2]} ${E(x[3])}${aDeja(x) ? " (déjà à moi)" : ""}</option>`).join("")}</select><button class="btn main" data-x="caobj">Me l’offrir</button> <button class="btn" data-x="caall">Tout me débloquer</button>
    <h2>🎁 Cadeau pour tous les joueurs</h2>${g ? `<p>Cadeau en cours : <b>${E(g.n)}</b> · ${g.p} 🪙</p><button class="btn danger" data-x="cagstop">Retirer ce cadeau</button>` : `<input id="cagn" placeholder="Nom (ex. Joyeux Noël)" maxlength="30"><input id="cagp" type="number" min="1" max="100000" placeholder="Pièces par joueur (max 100 000)"><input id="cagd" placeholder="À partir du (JJ/MM, vide = tout de suite)" maxlength="5"><button class="btn main" data-x="cagpub">🎁 Publier pour tous</button>`}<p class="hint">Chaque compte ne le reçoit qu’une fois. Pour recommencer plus tard, retire-le puis publie-en un nouveau.</p></section>`; };
  onClick(async ev => { const b = ev.target.closest('[data-x^="ca"]'); if (!b || !admin() || !/^#\/admin\/cadeaux/.test(location.hash)) return; const x = b.dataset.x, v = id => { const o = document.getElementById(id); return o ? String(o.value || "").trim() : ""; };
    try {
      if (x === "camoi") { const n = Math.floor(+v("can")); if (!(n >= 1 && n <= 1e9)) { CA.msg = "Indique un nombre entre 1 et 1 000 000 000."; return redrawAdm(); } gagner(n); jrn("🎁 +" + n + " pièces sur mon compte"); CA.msg = "✅ +" + n + " 🪙 (total " + pieces() + ")."; majChip(); return redrawAdm(); }
      if (x === "caobj" || x === "caall") { const l = x === "caall" ? SHOP.filter(y => y[0] !== "b").map(y => y[0] + ":" + y[1]) : [v("cao")]; const a = Core.get("event.achats") || []; const n = l.filter(k => !a.includes(k)); Core.set("event.achats", [...a, ...n]); jrn("🎁 " + n.length + " objet(s) offerts à mon compte"); CA.msg = "✅ " + n.length + " objet(s) ajouté(s)."; return redrawAdm(); }
      const c = JSON.parse(JSON.stringify(CF));
      if (x === "cagpub") { const p = Math.floor(+v("cagp")); if (!(p >= 1 && p <= 1e5)) { CA.msg = "Pièces : entre 1 et 100 000."; return redrawAdm(); } c.gift = { id: "g" + Date.now().toString(36), p, n: v("cagn") || "Cadeau" }; if (v("cagd")) { const f = mdOf(v("cagd")); if (!f) { CA.msg = "Date : JJ/MM."; return redrawAdm(); } c.gift.from = f; } }
      else if (x === "cagstop") delete c.gift; else return;
      const clean = cfgClean(c); await rpcA("admin_set_event_config", { p_data: clean }); if (!testOn()) CF = clean; try { localStorage.setItem(CFGK, JSON.stringify(CF)); } catch (e) { } jrn(x === "cagpub" ? "🎁 Cadeau publié pour tous : " + c.gift.p + " 🪙" : "🎁 Cadeau retiré"); if (x === "cagpub") cadeauAuto(); CA.msg = "✅ Fait."; redrawAdm();
    } catch (e) { CA.msg = errA(e); redrawAdm(); } });
  // ---------- v2.128.0 : collection, coffres mystère, pass de saison ----------
  const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  MOIS.forEach(m => { if (!TITRES.some(t => t[0] === "Champion de " + m)) TITRES.push(["Champion de " + m, 999]); }); TITRES.sort((a, b) => a[1] - b[1]);
  const objs = () => SHOP.filter(x => x[0] !== "b");
  const rnd = n => { try { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; } catch (e) { return Math.floor(Math.random() * n); } };
  const COLB = [[25, 50], [50, 150], [75, 400], [100, 1000]];
  const COF = [["bronze", "🟫", "Coffre Bronze", 60, x => x[4] <= 150], ["argent", "⬜", "Coffre Argent", 200, x => x[4] >= 100 && x[4] <= 600], ["or", "🟨", "Coffre Or", 600, x => x[4] >= 300]];
  const PASS = [[3, 15], [8, 25], [15, 40], [25, 60], [40, 90], [60, 130], [85, 180], [115, 250], [150, 350], [200, 500]];
  const seasonId = () => NOW().getFullYear() + "-" + (NOW().getMonth() + 1);
  const passXp = () => { const a = NOW().getFullYear(), m = NOW().getMonth(); return finis().filter(p => { const d = new Date(p.date); return d.getFullYear() === a && d.getMonth() === m; }).length; };
  const passEtat = () => { const p = Core.get("event.pass") || {}; return p.s === seasonId() ? p.done || [] : []; };
  const CL = { tab: "col", msg: "" };
  PAGES.collection = () => { const O = objs(), pos = O.filter(x => aDeja(x)), pc = O.length ? Math.round(pos.length * 100 / O.length) : 0, got = Core.get("event.colb") || [];
    const tabs = `<p style="display:flex;gap:6px;flex-wrap:wrap">${[["col", "🗂️ Collection"], ["cof", "🎁 Coffres"], ["pass", "🎫 Pass du mois"]].map(([k, t]) => `<button class="btn ${CL.tab === k ? "main" : ""}" style="width:auto" data-x="cltab" data-k="${k}">${t}</button>`).join("")}</p>`;
    let h = `<section class="card"><h2>🗂️ Collection et pass</h2><p style="text-align:center;font-size:20px"><b>${pieces()}</b> 🪙</p>${CL.msg ? `<p style="text-align:center"><b>${E(CL.msg)}</b></p>` : ""}${tabs}</section>`;
    const bar = (v, m) => `<div style="background:#0003;border-radius:8px;height:10px;overflow:hidden"><div style="width:${Math.min(100, Math.round(v * 100 / m))}%;height:10px;background:linear-gradient(90deg,#f59e0b,#eab308)"></div></div>`;
    if (CL.tab === "col") h += `<section class="card"><h2>Ma collection : ${pos.length}/${O.length} (${pc} %)</h2>${bar(pos.length, O.length)}${[["c", "🖼️ Cadres"], ["a", "🎨 Ambiances"], ["t", "🎖️ Titres"]].map(([k, t]) => { const L = O.filter(x => x[0] === k), n = L.filter(aDeja).length; return `<p>${t} : <b>${n}/${L.length}</b></p>${bar(n, L.length)}`; }).join("")}</section>
      <section class="card"><h2>Bonus de collection</h2>${COLB.map(([s, r]) => { const ok = pc >= s, pris = got.includes(s); return `<p style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span>${pris ? "✅" : ok ? "🎁" : "🔒"} ${s} % de la collection<br><small>+${r} 🪙</small></span><button class="btn ${ok && !pris ? "main" : ""}" style="width:auto" data-x="clbonus" data-s="${s}" ${ok && !pris ? "" : "disabled"}>${pris ? "Reçu" : "Récupérer"}</button></p>`; }).join("")}</section>`;
    else if (CL.tab === "cof") h += `<section class="card"><h2>Coffres mystère</h2><p class="hint">Chaque coffre contient un objet que tu n’as pas encore, tiré au hasard. S’il ne te reste plus rien à gagner dans ce coffre, tu es remboursé.</p>${COF.map((c, i) => { const n = O.filter(x => !aDeja(x) && dispoX(x) && c[4](x)).length; return `<p style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span>${c[1]} <b>${c[2]}</b><br><small>${n} objet${n > 1 ? "s" : ""} possible${n > 1 ? "s" : ""}</small></span><button class="btn main" style="width:auto" data-x="clcof" data-i="${i}" ${pieces() >= c[3] && n ? "" : "disabled"}>${c[3]} 🪙</button></p>`; }).join("")}</section>`;
    else { const xp = passXp(), done = passEtat(); h += `<section class="card"><h2>Pass de ${MOIS[NOW().getMonth()]}</h2><p>Parties terminées ce mois-ci : <b>${xp}</b></p>${bar(xp, PASS[PASS.length - 1][0])}<p class="hint">Chaque palier se débloque en terminant des parties. Le dernier offre aussi le titre « Champion de ${MOIS[NOW().getMonth()]} ».</p>${PASS.map(([s, r], i) => { const ok = xp >= s, pris = done.includes(i), fin = i === PASS.length - 1; return `<p style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span>${pris ? "✅" : ok ? "🎁" : "🔒"} Palier ${i + 1} · ${s} parties<br><small>+${r} 🪙${fin ? " + titre exclusif" : ""}</small></span><button class="btn ${ok && !pris ? "main" : ""}" style="width:auto" data-x="clpass" data-i="${i}" ${ok && !pris ? "" : "disabled"}>${pris ? "Reçu" : "Récupérer"}</button></p>`; }).join("")}</section>`; }
    return h; };
  enrobe("collection"); GROUPES[1][1].push(["collection", "🗂️", "Collection et pass"]);
  onClick(ev => { const b = ev.target.closest('[data-x^="cl"]'); if (!b) return; const x = b.dataset.x; CL.msg = "";
    if (x === "cltab") { CL.tab = b.dataset.k; show("collection"); return; }
    if (x === "clbonus") { const s = Number(b.dataset.s), c = COLB.find(y => y[0] === s), O = objs(), pc = O.length ? Math.round(O.filter(aDeja).length * 100 / O.length) : 0, got = Core.get("event.colb") || []; if (!c || got.includes(s) || pc < s) return; Core.set("event.colb", [...got, s]); gagner(c[1]); CL.msg = "🎉 +" + c[1] + " 🪙"; try { confetti(); } catch (e) { } majChip(); show("collection"); return; }
    if (x === "clpass") { const i = Number(b.dataset.i), p = PASS[i], done = passEtat(); if (!p || done.includes(i) || passXp() < p[0]) return; Core.set("event.pass", { s: seasonId(), done: [...done, i] }); gagner(p[1]); if (i === PASS.length - 1) { const k = "t:Champion de " + MOIS[NOW().getMonth()], a = Core.get("event.achats") || []; if (!a.includes(k)) Core.set("event.achats", [...a, k]); } CL.msg = "🎉 Palier " + (i + 1) + " : +" + p[1] + " 🪙"; try { confetti(); } catch (e) { } majChip(); show("collection"); return; }
    if (x === "clcof") { const c = COF[Number(b.dataset.i)]; if (!c || pieces() < c[3]) return; const L = objs().filter(y => !aDeja(y) && dispoX(y) && c[4](y)); if (!L.length) return;
      Core.set("event.depense", (Core.get("event.depense") || 0) + c[3]); const g = L[rnd(L.length)]; Core.set("event.achats", [...(Core.get("event.achats") || []), g[0] + ":" + g[1]]); CL.msg = "🎁 Tu as gagné : " + g[2] + " " + g[3] + " !"; try { confetti(); } catch (e) { } majChip(); show("collection"); } });
  if (location.hash === "#/collection") show("collection");
  // ---------- v2.129.0 : amis, duels, classement semaine/mois, profil personnalisable ----------
  const SO3 = { tab: "amis", fr: [], du: [], err: "", msg: "", per: "w", sc: "tous", t: 0, sel: "" };
  const wsNow = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime(); };
  const msNow = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); };
  const brd = id => (Cloud.board || []).find(p => p.user_id === id);
  const nomDe = id => { const p = brd(id); return p && p.pseudo ? p.pseudo : "Joueur"; };
  const avDe = id => { const p = brd(id); return p && p.avatar ? p.avatar : "🎲"; };
  const totV = p => { const s = (p && p.stats) || {}; return ((s.cartes || {}).victoires || 0) + ((s.autres || {}).victoires || 0); };
  const soRedraw = () => { if (/^#\/amis/.test(location.hash)) show("amis"); };
  const soLoad = async () => { const me = uidMe(); if (!me) return; SO3.t = Date.now();
    try { SO3.fr = (await Cloud.rest("GET", "amis?select=a,b,ok,created_at")) || []; SO3.du = (await Cloud.rest("GET", "duels?select=id,de,vers,jeu,statut,rde,rvers,gagnant,created_at&order=created_at.desc&limit=40")) || []; if (!(Cloud.board || []).length) await Cloud.loadBoard(); SO3.err = ""; }
    catch (e) { SO3.err = /amis|duels|PGRST205|42P01|404/.test(String(e.message || e)) ? "Les amis et les duels ne sont pas encore activés sur le serveur." : "Chargement impossible : réessaie dans un instant."; }
    soRedraw(); };
  window.EvPub = () => { const bio = String(Core.get("profil.bio") || ""), v = (Core.get("profil.vitr") || []).map(k => { const x = SHOP.find(y => y[0] + ":" + y[1] === k); return x && aDeja(x) ? { e: x[2], n: x[3] } : null; }).filter(Boolean); return { bio, vitr: v }; };
  const amisOk = () => { const me = uidMe(); return SO3.fr.filter(f => f.ok).map(f => f.a === me ? f.b : f.a); };
  PAGES.amis = () => { const me = uidMe(), tabs = `<p style="display:flex;gap:6px;flex-wrap:wrap">${[["amis", "👥 Amis"], ["duels", "⚔️ Duels"], ["per", "🏆 Semaine / mois"], ["profil", "🪪 Mon profil"]].map(([k, t]) => `<button class="btn ${SO3.tab === k ? "main" : ""}" style="width:auto" data-x="sotab" data-k="${k}">${t}</button>`).join("")}</p>`;
    if (Date.now() - SO3.t > 20000 && me) soLoad();
    let h = `<section class="card"><h2>👥 Social</h2>${SO3.msg ? `<p><b>${E(SO3.msg)}</b></p>` : ""}${tabs}</section>`;
    if (!me) return h + `<section class="card"><p>Connecte-toi à ton compte pour ajouter des amis, lancer des duels et voir les classements. <a href="#/compte">👥 Me connecter</a></p></section>`;
    if (SO3.err && SO3.tab !== "profil" && SO3.tab !== "per") return h + `<section class="card"><p>${E(SO3.err)}</p></section>`;
    const amis = amisOk();
    if (SO3.tab === "amis") { const entrants = SO3.fr.filter(f => !f.ok && f.b === me), sortants = SO3.fr.filter(f => !f.ok && f.a === me), deja = new Set([me, ...SO3.fr.flatMap(f => [f.a, f.b])]);
      h += `<section class="card"><h2>➕ Ajouter un ami</h2><input id="soq" list="sol" placeholder="Pseudo du joueur" maxlength="30" autocomplete="off"><datalist id="sol">${(Cloud.board || []).filter(p => p.pseudo && !deja.has(p.user_id)).map(p => `<option>${E(p.pseudo)}</option>`).join("")}</datalist><button class="btn main" data-x="soadd">Envoyer la demande</button></section>`;
      if (entrants.length) h += `<section class="card"><h2>📨 Demandes reçues</h2>${entrants.map(f => `<p style="display:flex;justify-content:space-between;align-items:center;gap:6px"><span>${E(avDe(f.a))} <b>${E(nomDe(f.a))}</b></span><span><button class="btn main" style="width:auto" data-x="soacc" data-u="${E(f.a)}">Accepter</button> <button class="btn" style="width:auto" data-x="sodel" data-u="${E(f.a)}">Refuser</button></span></p>`).join("")}</section>`;
      h += `<section class="card"><h2>Mes amis (${amis.length})</h2>${amis.length ? amis.map(u => { const p = brd(u) || {}, s = p.stats || {}; return `<p>${E(avDe(u))} <b>${E(nomDe(u))}</b> · ${totV(p)} victoires${s.lvl ? " · niv. " + Number(s.lvl) : ""}${s.titre ? "<br><small>" + E(typeof s.titre === "string" ? s.titre : (s.titre.n || "")) + "</small>" : ""}${s.bio ? `<br><small>« ${E(s.bio)} »</small>` : ""}${s.pres ? `<br><small>${"⭐".repeat(Math.min(10, Number(s.pres)))} prestige ${Number(s.pres)}</small>` : ""}${Array.isArray(s.vitr) && s.vitr.length ? "<br>" + s.vitr.map(o => `<span title="${E(o.n)}">${E(o.e)}</span>`).join(" ") : ""}<br><button class="btn" style="width:auto" data-x="sodef" data-u="${E(u)}">⚔️ Défier</button> <button class="btn danger" style="width:auto" data-x="sodel" data-u="${E(u)}">Retirer</button></p>`; }).join("") : "<p>Pas encore d’amis. Ajoute-en avec leur pseudo.</p>"}</section>`;
      if (sortants.length) h += `<section class="card"><h2>⏳ Demandes envoyées</h2>${sortants.map(f => `<p style="display:flex;justify-content:space-between;align-items:center"><span>${E(avDe(f.b))} ${E(nomDe(f.b))}</span><button class="btn" style="width:auto" data-x="sodel" data-u="${E(f.b)}">Annuler</button></p>`).join("")}</section>`; }
    else if (SO3.tab === "duels") { const gagnes = SO3.du.filter(d => d.statut === "fini" && d.gagnant === me).length, joues = SO3.du.filter(d => d.statut === "fini").length;
      h += `<section class="card"><h2>⚔️ Défier un ami</h2>${amis.length ? `<select id="sod">${amis.map(u => `<option value="${E(u)}" ${SO3.sel === u ? "selected" : ""}>${E(nomDe(u))}</option>`).join("")}</select><input id="sog" placeholder="Jeu (ex. Belote)" maxlength="40"><button class="btn main" data-x="sonew">Lancer le défi</button>` : "<p>Ajoute d’abord un ami.</p>"}<p class="hint">Duels gagnés : <b>${gagnes}</b> sur ${joues}. Un duel est validé quand vous êtes d’accord tous les deux sur le gagnant.</p></section>
      <section class="card"><h2>Mes duels</h2>${SO3.du.length ? SO3.du.map(d => { const autre = d.de === me ? d.vers : d.de, moi = d.de === me ? d.rde : d.rvers; let a = ""; const st = { attente: "En attente de réponse", accepte: "En cours", refuse: "Refusé", fini: d.gagnant === me ? "🏆 Gagné" : "😅 Perdu", litige: "⚠️ Désaccord sur le gagnant" }[d.statut] || "";
        if (d.statut === "attente" && d.vers === me) a = `<button class="btn main" style="width:auto" data-x="sorep" data-i="${E(d.id)}" data-o="1">Accepter</button> <button class="btn" style="width:auto" data-x="sorep" data-i="${E(d.id)}" data-o="0">Refuser</button>`;
        else if (d.statut === "accepte" && !moi) a = `<button class="btn main" style="width:auto" data-x="sores" data-i="${E(d.id)}" data-g="${E(me)}">🏆 J’ai gagné</button> <button class="btn" style="width:auto" data-x="sores" data-i="${E(d.id)}" data-g="${E(autre)}">😅 Il a gagné</button>`;
        else if (d.statut === "accepte") a = "<small>Ton résultat est envoyé, en attente de ton adversaire.</small>";
        return `<p>${E(avDe(autre))} <b>${E(nomDe(autre))}</b> · ${E(d.jeu)}<br><small>${st}</small><br>${a}</p>`; }).join("") : "<p>Aucun duel pour l’instant.</p>"}</section>`; }
    else if (SO3.tab === "per") { const ws = wsNow(), ms = msNow(), cle = SO3.per === "w" ? "ws" : "ms", ref = SO3.per === "w" ? ws : ms, a = new Set([me, ...amis]);
      const L = (Cloud.board || []).filter(p => { const r = p.stats && p.stats.per; return r && r[cle] === ref && r[SO3.per] && (r[SO3.per].j || 0) > 0 && (SO3.sc === "tous" || a.has(p.user_id)); }).sort((x, y) => y.stats.per[SO3.per].v - x.stats.per[SO3.per].v || x.stats.per[SO3.per].j - y.stats.per[SO3.per].j);
      const rang = L.findIndex(p => p.user_id === me) + 1;
      if (SO3.per === "w" && SO3.sc === "tous") { const rk = Core.get("event.rk") || {}; if (rk.ws && rk.ws < ws && rk.rang >= 1 && rk.rang <= 3 && rk.n >= 3) { const cl = Core.get("event.rkc") || []; if (!cl.includes(rk.ws)) { const g = [50, 30, 20][rk.rang - 1]; Core.set("event.rkc", [...cl, rk.ws].slice(-20)); gagner(g); SO3.msg = "🏆 Podium de la semaine dernière (" + rk.rang + (rk.rang === 1 ? "er" : "e") + ") : +" + g + " 🪙"; try { confetti(); majChip(); } catch (e) { } } }
        if (rang) Core.set("event.rk", { ws, rang, n: L.length }); }
      h += `<section class="card"><h2>🏆 ${SO3.per === "w" ? "Classement de la semaine" : "Classement du mois"}</h2><p style="display:flex;gap:6px;flex-wrap:wrap">${[["w", "Semaine"], ["m", "Mois"]].map(([k, t]) => `<button class="btn ${SO3.per === k ? "main" : ""}" style="width:auto" data-x="soper" data-k="${k}">${t}</button>`).join("")}${[["tous", "Tous"], ["amis", "Mes amis"]].map(([k, t]) => `<button class="btn ${SO3.sc === k ? "main" : ""}" style="width:auto" data-x="sosc" data-k="${k}">${t}</button>`).join("")}</p>${L.length ? L.map((p, i) => { const r = p.stats.per[SO3.per]; return `<p>${["🥇", "🥈", "🥉"][i] || i + 1 + "."} ${E(p.avatar || "🎲")} <b>${E(p.pseudo || "Joueur")}</b>${p.user_id === me ? " (moi)" : ""} · ${r.v} victoire${r.v > 1 ? "s" : ""} / ${r.j} partie${r.j > 1 ? "s" : ""}</p>`; }).join("") : "<p>Personne n’a encore joué sur cette période.</p>"}<p class="hint">${SO3.per === "w" ? "Remise à zéro chaque lundi. Les 3 premiers de la semaine gagnent 50, 30 et 20 pièces s’ils ouvrent cette page la semaine suivante (il faut au moins 3 joueurs classés)." : "Remise à zéro le 1er du mois."} Les stats se mettent à jour quand chaque joueur ouvre l’appli.</p></section>`; }
    else { const bio = String(Core.get("profil.bio") || ""), vit = Core.get("profil.vitr") || [], poss = SHOP.filter(x => x[0] !== "b" && aDeja(x));
      h += `<section class="card"><h2>🪪 Mon profil public</h2><p class="hint">Ce que les autres joueurs voient sur ton profil.</p><input id="sob" value="${E(bio)}" maxlength="80" placeholder="Une phrase sur toi (80 caractères)"><h3>Vitrine (3 objets maximum)</h3>${poss.length ? poss.map(x => `<label style="display:block"><input type="checkbox" class="sov" value="${E(x[0] + ":" + x[1])}" ${vit.includes(x[0] + ":" + x[1]) ? "checked" : ""}> ${E(x[2])} ${E(x[3])}</label>`).join("") : "<p>Achète des objets à la boutique pour remplir ta vitrine.</p>"}<button class="btn main" data-x="sosave">Enregistrer</button></section>`; }
    return h; };
  enrobe("amis"); GROUPES[1][1].push(["amis", "👥", "Amis et duels"]);
  onClick(async ev => { const b = ev.target.closest('[data-x^="so"]'); if (!b || /^so_/.test(b.dataset.x)) return; const x = b.dataset.x, me = uidMe(), v = id => { const o = document.getElementById(id); return o ? String(o.value || "").trim() : ""; }; SO3.msg = "";
    try {
      if (x === "sotab") { SO3.tab = b.dataset.k; show("amis"); return; } if (x === "soper") { SO3.per = b.dataset.k; show("amis"); return; } if (x === "sosc") { SO3.sc = b.dataset.k; show("amis"); return; }
      if (x === "sodef") { SO3.sel = b.dataset.u; SO3.tab = "duels"; show("amis"); return; }
      if (x === "sosave") { const bio0 = v("sob").slice(0, 80); if (bio0 && Cloud.motInterdit && await Cloud.motInterdit(bio0)) { SO3.msg = "⚠️ Cette phrase contient un mot interdit."; show("amis"); return; } Core.set("profil.bio", bio0); Core.set("profil.vitr", [...document.querySelectorAll(".sov:checked")].map(i => i.value).slice(0, 3)); try { Cloud.pushProfile(true); } catch (e) { } SO3.msg = "✅ Profil enregistré."; show("amis"); return; }
      if (!me) return;
      if (x === "soadd") { const n = Core.norm(v("soq")), p = (Cloud.board || []).find(q => q.user_id !== me && Core.norm(q.pseudo) === n); if (!p) { SO3.msg = "Aucun joueur avec ce pseudo."; show("amis"); return; } if (SO3.fr.some(f => (f.a === me && f.b === p.user_id) || (f.b === me && f.a === p.user_id))) { SO3.msg = "Déjà ami ou demande en cours."; show("amis"); return; }
        await Cloud.rest("POST", "amis", { a: me, b: p.user_id }, { Prefer: "return=minimal" }); SO3.msg = "✅ Demande envoyée à " + p.pseudo + "."; await soLoad(); return; }
      if (x === "soacc") { await Cloud.rest("PATCH", "amis?a=eq." + encodeURIComponent(b.dataset.u) + "&b=eq." + me, { ok: true }, { Prefer: "return=minimal" }); await soLoad(); return; }
      if (x === "sodel") { const u = encodeURIComponent(b.dataset.u); if (!confirm("Retirer cette relation ?")) return; await Cloud.rest("DELETE", "amis?or=(and(a.eq." + me + ",b.eq." + u + "),and(a.eq." + u + ",b.eq." + me + "))", undefined, { Prefer: "return=minimal" }); await soLoad(); return; }
      if (x === "sonew") { const u = v("sod"), j = v("sog").slice(0, 40); if (!u || !j) { SO3.msg = "Choisis un ami et un jeu."; show("amis"); return; } await Cloud.rest("POST", "duels", { de: me, vers: u, jeu: j }, { Prefer: "return=minimal" }); SO3.msg = "⚔️ Défi envoyé !"; await soLoad(); return; }
      if (x === "sorep") { await Cloud.rest("POST", "rpc/duel_repondre", { p_id: b.dataset.i, p_ok: b.dataset.o === "1" }); await soLoad(); return; }
      if (x === "sores") { await Cloud.rest("POST", "rpc/duel_resultat", { p_id: b.dataset.i, p_gagnant: b.dataset.g }); await soLoad(); return; }
    } catch (e) { SO3.msg = "Action impossible : " + String((e && e.message) || e).slice(0, 100); show("amis"); } });
  if (location.hash === "#/amis") show("amis");
  // ---------- v2.130.0 : objets uniques et échanges ----------
  const RARU = { commun: ["⚪", "Commun"], atypique: ["🟢", "Atypique"], rare: ["💠", "Rare"], epique: ["🔮", "Épique"], legendaire: ["🌟", "Légendaire"], mythique: ["🔥", "Mythique"], divin: ["✨", "Divin"], cosmique: ["🌌", "Cosmique"] };
  const UQ = { all: [], ex: [], t: 0, err: "", msg: "", tab: "mes" };
  const uqRedraw = () => { if (/^#\/uniques/.test(location.hash)) show("uniques"); else if (/^#\/admin\/uniques/.test(location.hash)) redrawAdm(); };
  const uqLoad = async () => { if (!uidMe()) return; UQ.t = Date.now();
    try { UQ.all = (await Cloud.rest("GET", "uniques?select=id,serial,nom,emoji,rarete,owner&order=serial")) || []; UQ.ex = (await Cloud.rest("GET", "echanges?select=id,de,vers,offert,demande,statut,created_at&order=created_at.desc&limit=40")) || []; if (!(Cloud.board || []).length) await Cloud.loadBoard(); if (!SO3.fr.length) await soLoad(); UQ.err = ""; }
    catch (e) { UQ.err = /uniques|echanges|PGRST205|42P01|404/.test(String(e.message || e)) ? "Les objets uniques ne sont pas encore activés sur le serveur." : "Chargement impossible : réessaie dans un instant."; }
    uqRedraw(); };
  const uObj = id => UQ.all.find(u => u.id === id), uNom = u => u ? (RARU[u.rarete] || RARU.rare)[0] + " " + u.emoji + " " + u.nom + " #" + u.serial : "objet disparu";
  const uqErr = e => { const m = String((e && e.message) || e); const t = (m.match(/"message":"([^"]+)"/) || [])[1]; return (t || m).slice(0, 120); };
  PAGES.uniques = () => { const me = uidMe(); if (me && Date.now() - UQ.t > 20000) uqLoad();
    const tabs = `<p style="display:flex;gap:6px;flex-wrap:wrap">${[["mes", "💎 Mes objets"], ["ech", "🔁 Échanges"], ["cat", "📚 Catalogue"]].map(([k, t]) => `<button class="btn ${UQ.tab === k ? "main" : ""}" style="width:auto" data-x="uqtab" data-k="${k}">${t}</button>`).join("")}</p>`;
    let h = `<section class="card"><h2>💎 Objets uniques</h2><p class="hint">Chaque objet n’existe qu’en un seul exemplaire dans le monde. On les gagne par tirage du jour, par récompense de l’admin, ou par échange avec un ami.</p>${UQ.msg ? `<p><b>${E(UQ.msg)}</b></p>` : ""}${tabs}</section>`;
    if (!me) return h + `<section class="card"><p>Connecte-toi pour voir et échanger des objets uniques. <a href="#/compte">👥 Me connecter</a></p></section>`;
    if (UQ.err) return h + `<section class="card"><p>${E(UQ.err)}</p></section>`;
    const mine = UQ.all.filter(u => u.owner === me), amis = amisOk(), pris = t => UQ.ex.some(x => x.statut === "attente" && (x.offert === t || x.demande === t));
    if (UQ.tab === "mes") { const fait = Core.get("event.tir") === J2();
      h += `<section class="card"><h2>🎲 Tirage du jour</h2><p>Une chance par jour (environ 1 sur 20) de gagner un objet unique encore libre : ${UQ.all.filter(u => !u.owner).length} disponible${UQ.all.filter(u => !u.owner).length > 1 ? "s" : ""}.</p><button class="btn main" data-x="uqtir" ${fait ? "disabled" : ""}>${fait ? "Reviens demain" : "Tenter ma chance"}</button></section>
      <section class="card"><h2>Mes objets uniques (${mine.length})</h2>${mine.length ? mine.map(u => `<p style="font-size:18px">${E(uNom(u))}<br><small>${E(RARU[u.rarete] ? RARU[u.rarete][1] : "")}</small></p>`).join("") : "<p>Tu n’en as pas encore. Tente le tirage du jour !</p>"}</section>`; }
    else if (UQ.tab === "ech") { const dispoAmis = UQ.all.filter(u => amis.includes(u.owner));
      h += `<section class="card"><h2>🔁 Proposer un échange</h2>${mine.length && amis.length ? `<select id="uqo">${mine.map(u => `<option value="${E(u.id)}">${E(uNom(u))}</option>`).join("")}</select><select id="uqd"><option value="">Je veux seulement offrir (cadeau)</option>${dispoAmis.map(u => `<option value="${E(u.id)}">Contre : ${E(uNom(u))} (${E(nomDe(u.owner))})</option>`).join("")}</select><select id="uqf">${amis.map(u => `<option value="${E(u)}">${E(nomDe(u))}</option>`).join("")}</select><p class="hint">Si tu choisis un objet de ton ami, la proposition lui est envoyée. Pour un cadeau, choisis le destinataire dans la dernière liste.</p><button class="btn main" data-x="uqprop">Envoyer la proposition</button>` : "<p>Il te faut au moins un objet unique et un ami.</p>"}</section>`;
      const rec = UQ.ex.filter(x => x.statut === "attente" && x.vers === me), env = UQ.ex.filter(x => x.statut === "attente" && x.de === me), fin = UQ.ex.filter(x => x.statut !== "attente").slice(0, 8);
      if (rec.length) h += `<section class="card"><h2>📨 Propositions reçues</h2>${rec.map(x => `<p>${E(avDe(x.de))} <b>${E(nomDe(x.de))}</b> t’offre ${E(uNom(uObj(x.offert)))}${x.demande ? " contre " + E(uNom(uObj(x.demande))) : " en cadeau"}<br><button class="btn main" style="width:auto" data-x="uqrep" data-i="${E(x.id)}" data-o="1">Accepter</button> <button class="btn" style="width:auto" data-x="uqrep" data-i="${E(x.id)}" data-o="0">Refuser</button></p>`).join("")}</section>`;
      if (env.length) h += `<section class="card"><h2>⏳ Propositions envoyées</h2>${env.map(x => `<p>À <b>${E(nomDe(x.vers))}</b> : ${E(uNom(uObj(x.offert)))}${x.demande ? " contre " + E(uNom(uObj(x.demande))) : " (cadeau)"} <button class="btn" style="width:auto" data-x="uqann" data-i="${E(x.id)}">Annuler</button></p>`).join("")}</section>`;
      if (fin.length) h += `<section class="card"><h2>Historique</h2>${fin.map(x => `<p><small>${E(nomDe(x.de))} → ${E(nomDe(x.vers))} · ${E(uNom(uObj(x.offert)))} · ${{ accepte: "✅ accepté", refuse: "❌ refusé", annule: "🚫 annulé" }[x.statut] || ""}</small></p>`).join("")}</section>`; }
    else h += `<section class="card"><h2>📚 Catalogue (${UQ.all.length})</h2>${UQ.all.length ? UQ.all.map(u => `<p>${E(uNom(u))}<br><small>${u.owner ? (u.owner === me ? "👉 Chez toi" : "Chez " + E(nomDe(u.owner))) : "🟢 Libre"}</small></p>`).join("") : "<p>Aucun objet unique pour l’instant.</p>"}</section>`;
    return h; };
  enrobe("uniques"); GROUPES[1][1].push(["uniques", "💎", "Objets uniques"]);
  onClick(async ev => { const b = ev.target.closest('[data-x^="uq"]'); if (!b) return; const x = b.dataset.x, me = uidMe(), v = id => { const o = document.getElementById(id); return o ? String(o.value || "").trim() : ""; }; UQ.msg = "";
    if (/^uqa/.test(x) && x !== "uqann") return;
    try {
      if (x === "uqtab") { UQ.tab = b.dataset.k; show("uniques"); return; } if (!me) return;
      if (x === "uqtir") { Core.set("event.tir", J2()); const r = await Cloud.rest("POST", "rpc/tirer_unique", {}); const id = Array.isArray(r) ? r[0] : r; UQ.msg = id ? "🎉 Tu as gagné un objet unique !" : "Pas de chance aujourd’hui, reviens demain."; if (id) { try { confetti(); } catch (e) { } } await uqLoad(); return; }
      if (x === "uqprop") { const o = v("uqo"), d = v("uqd"), ob = uObj(d), vers = ob ? ob.owner : v("uqf"); if (!o || !vers) return; await Cloud.rest("POST", "rpc/proposer_echange", { p_vers: vers, p_offert: o, p_demande: d || null }); UQ.msg = "✅ Proposition envoyée."; await uqLoad(); return; }
      if (x === "uqrep") { const r = await Cloud.rest("POST", "rpc/repondre_echange", { p_id: b.dataset.i, p_ok: b.dataset.o === "1" }); const s = Array.isArray(r) ? r[0] : r; UQ.msg = s === "accepte" ? "✅ Échange réalisé !" : s === "refuse" ? "Proposition refusée." : "Échange impossible : un des objets a changé de propriétaire."; if (s === "accepte") { try { confetti(); } catch (e) { } } await uqLoad(); return; }
      if (x === "uqann") { await Cloud.rest("POST", "rpc/annuler_echange", { p_id: b.dataset.i }); await uqLoad(); return; }
    } catch (e) { UQ.msg = "Action impossible : " + uqErr(e); uqLoad(); } });
  if (location.hash === "#/uniques") show("uniques");
  // admin : créer, attribuer, retirer, journal
  const UA = { msg: "" };
  const uaPage = () => { if (!UQ.t || Date.now() - UQ.t > 30000) uqLoad();
    return backA + `<section class="card"><h1>💎 Objets uniques</h1><p class="hint">Chaque objet n’existe qu’une fois. Ajoute-en, offre-les à un joueur (récompense de classement, d’événement, de duel…), ou laisse-les libres pour le tirage du jour.${UQ.err ? " <b>" + E(UQ.err) + "</b> (colle d’abord le SQL « supabase-objets-uniques.sql » dans Supabase.)" : ""}</p>${UA.msg ? `<p>${E(UA.msg)}</p>` : ""}
    <h2>➕ Créer</h2><input id="uan" placeholder="Nom (ex. Épée du fondateur)" maxlength="30"><input id="uae" placeholder="Emoji (ex. ⚔️)" maxlength="4"><select id="uar">${Object.entries(RARU).map(([k, r]) => `<option value="${k}">${r[0]} ${r[1]}</option>`).join("")}</select><input id="uao" list="uaol" placeholder="Offrir à (pseudo, facultatif : sinon libre)"><datalist id="uaol">${(Cloud.board || []).filter(p => p.pseudo).map(p => `<option>${E(p.pseudo)}</option>`).join("")}</datalist><button class="btn main" data-x="uacre">Créer</button></section>
    <section class="card"><h2>Catalogue (${UQ.all.length})</h2>${UQ.all.map(u => `<p>${E(uNom(u))}<br><small>${u.owner ? "Chez " + E(nomDe(u.owner)) : "🟢 Libre"}</small><br><button class="btn" style="width:auto" data-x="uaatt" data-i="${E(u.id)}">Attribuer</button> ${u.owner ? `<button class="btn" style="width:auto" data-x="uaatt" data-i="${E(u.id)}" data-l="1">Libérer</button> ` : ""}<button class="btn danger" style="width:auto" data-x="uadel" data-i="${E(u.id)}">Supprimer</button></p>`).join("") || "<p>Aucun objet.</p>"}</section>
    <section class="card"><h2>📜 Journal des échanges</h2>${UQ.ex.length ? UQ.ex.slice(0, 30).map(x => `<p><small>${new Date(x.created_at).toLocaleDateString("fr-FR")} · ${E(nomDe(x.de))} → ${E(nomDe(x.vers))} · ${E(uNom(uObj(x.offert)))}${x.demande ? " ⇄ " + E(uNom(uObj(x.demande))) : ""} · ${E(x.statut)}</small></p>`).join("") : "<p>Aucun échange.</p>"}<p class="hint">Pour annuler un échange déjà fait, réattribue simplement les objets à leurs anciens propriétaires.</p></section>`; };
  onClick(async ev => { const b = ev.target.closest('[data-x^="ua"]'); if (!b || !admin() || !/^#\/admin\/uniques/.test(location.hash)) return; const x = b.dataset.x, v = id => { const o = document.getElementById(id); return o ? String(o.value || "").trim() : ""; }, uidDe = n => { const p = (Cloud.board || []).find(q => Core.norm(q.pseudo) === Core.norm(n)); return p ? p.user_id : null; };
    try {
      if (x === "uacre") { const nom = v("uan"), em = v("uae"), o = v("uao"), ow = o ? uidDe(o) : null; if (!nom || !em) { UA.msg = "Nom et emoji obligatoires."; return redrawAdm(); } if (o && !ow) { UA.msg = "Aucun joueur avec ce pseudo."; return redrawAdm(); } await rpcA("admin_creer_unique", { p_nom: nom, p_emoji: em, p_rarete: v("uar"), p_owner: ow }); jrn("💎 Objet unique créé : " + nom + (o ? " → " + o : "")); UA.msg = "✅ Créé."; await uqLoad(); return; }
      if (x === "uaatt") { let ow = null; if (!b.dataset.l) { const n = prompt("Pseudo du joueur qui reçoit cet objet :"); if (!n) return; ow = uidDe(n); if (!ow) { UA.msg = "Aucun joueur avec ce pseudo."; return redrawAdm(); } } await rpcA("admin_attribuer_unique", { p_id: b.dataset.i, p_owner: ow }); jrn("💎 Objet unique " + (ow ? "attribué à " + nomDe(ow) : "libéré")); UA.msg = "✅ Fait."; await uqLoad(); return; }
      if (x === "uadel") { if (!confirm("Supprimer définitivement cet objet unique ?")) return; await rpcA("admin_supprimer_unique", { p_id: b.dataset.i }); jrn("💎 Objet unique supprimé"); UA.msg = "✅ Supprimé."; await uqLoad(); }
    } catch (e) { UA.msg = errA(e); redrawAdm(); } });
  // ---------- v2.131.0 : thèmes, notifications, messages de l'administration ----------
  const THM = [["", "🌌", "Par défaut", ""], ["violet", "🔮", "Violet", "#7c3aed,#ec4899,#4c1d95,124,58,237,#ede9fe,#c4b5fd"], ["ocean", "🌊", "Océan", "#0284c7,#22d3ee,#0f766e,2,132,199,#cffafe,#67e8f9"], ["foret", "🌲", "Forêt", "#16a34a,#a3e635,#166534,22,163,74,#dcfce7,#86efac"], ["soleil", "🌅", "Coucher de soleil", "#ea580c,#facc15,#9a3412,234,88,12,#ffedd5,#fdba74"], ["rose", "🌸", "Rose", "#db2777,#fb7185,#9d174d,219,39,119,#fce7f3,#f9a8d4"], ["mono", "⚪", "Monochrome", "#94a3b8,#e2e8f0,#475569,148,163,184,#f1f5f9,#cbd5e1"], ["auto", "🔄", "Selon la saison", ""], ["noel", "🎄", "Noël", "#dc2626,#16a34a,#7f1d1d,220,38,38,#fee2e2,#fca5a5"], ["hiver", "❄️", "Hiver", "#38bdf8,#a5f3fc,#0c4a6e,56,189,248,#e0f2fe,#bae6fd"], ["printemps", "🌷", "Printemps", "#84cc16,#f9a8d4,#3f6212,132,204,22,#ecfccb,#d9f99d"], ["ete", "☀️", "Été", "#f59e0b,#38bdf8,#92400e,245,158,11,#fef3c7,#fde68a"], ["automne", "🍂", "Automne", "#c2410c,#ca8a04,#7c2d12,194,65,12,#ffedd5,#fed7aa"], ["halloween", "🎃", "Halloween", "#f97316,#7c3aed,#1c1917,249,115,22,#ffedd5,#c4b5fd"]];
  { let css = "body[data-tz=\"grand\"]{font-size:112%}body[data-tz=\"enorme\"]{font-size:125%}body[data-anim=\"off\"] *,body[data-anim=\"off\"] *::before,body[data-anim=\"off\"] *::after{animation:none!important;transition:none!important}";
    THM.forEach(t => { if (!t[0] || !t[3]) return; const [a1, a2, c3, r, g, b, soft, glow] = t[3].split(","); css += `body[data-tm="${t[0]}"]{--a1:${a1}!important;--a2:${a2}!important;--c1:${a1}!important;--c2:${a2}!important;--c3:${c3}!important;--rgb:${r},${g},${b}!important;--soft:${soft}!important;--glow:${glow}!important}`; });
    const st = document.createElement("style"); st.id = "evtheme"; st.textContent = css; document.head.appendChild(st); }
  const themeSaison = () => { const d = NOW(), m = d.getMonth() + 1, j = d.getDate(); if ((m === 10 && j >= 25) || (m === 11 && j <= 2)) return "halloween"; if (m === 12 || (m === 1 && j <= 5)) return "noel"; if (m <= 2 || (m === 1)) return "hiver"; if (m <= 5) return "printemps"; if (m <= 8) return "ete"; return "automne"; };
  const appliqueTheme = () => { try { const d = document.body.dataset, t = ((v) => v === "auto" ? themeSaison() : v)(Core.get("ui.tm") || ""), z = Core.get("ui.tz") || "", a = Core.get("ui.anim") || ""; t ? d.tm = t : delete d.tm; z ? d.tz = z : delete d.tz; a ? d.anim = a : delete d.anim; } catch (e) { } };
  appliqueTheme(); setInterval(appliqueTheme, 4000);
  const NTF = () => Core.get("ui.ntf") || {};
  const ntfOk = () => typeof Notification !== "undefined" && Notification.permission === "granted";
  const notifier = async (titre, texte) => { try { if (!ntfOk()) return; const r = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration()); if (r && r.showNotification) await r.showNotification(titre, { body: texte, icon: "icon-192.png", tag: "sm-" + titre }); else new Notification(titre, { body: texte }); } catch (e) { } };
  const ntfCheck = async () => { try { const n = NTF(); if (!ntfOk() || !n.on) return; const d = J2(), dj = Core.get("event.dj") || {}, fait = dj.day === d ? dj.done || [] : [], restants = defJ().filter(x => !fait.includes(DEFJ.indexOf(x)) ).length, e = EV.find(actif), l = [];
      if (n.defis !== false && restants > 0 && new Date().getHours() >= 17) l.push(restants + " défi" + (restants > 1 ? "s" : "") + " du jour t’attend" + (restants > 1 ? "ent" : "") + " 🎯");
      if (n.ev !== false && e) l.push(e[1] + " " + e[2] + " est en cours !");
      if (n.serie !== false) { const sr = srSt(); if (srN(sr) > 0 && sr.last !== iJ() && new Date().getHours() >= 18) l.push("ta série de " + srN(sr) + " jour" + (srN(sr) > 1 ? "s" : "") + " est en danger 🔥"); }
      if (n.ench !== false && uidMe()) { try { const r = await Cloud.rest("GET", "encheres?select=id,vendeur,meilleur,fin&statut=eq.ouverte"), me = uidMe(), soon = (r || []).filter(q => (q.vendeur === me || q.meilleur === me) && new Date(q.fin).getTime() > Date.now() && new Date(q.fin).getTime() - Date.now() < 3 * 36e5); if (soon.length) l.push(soon.length + " enchère" + (soon.length > 1 ? "s" : "") + " se termine" + (soon.length > 1 ? "nt" : "") + " bientôt 🔨"); } catch (e) { } }
      if (n.msg !== false && MSG.nonLus > 0) l.push(MSG.nonLus + " message" + (MSG.nonLus > 1 ? "s" : "") + " de l’équipe ✉️");
      if (l.length && n.last !== d) { Core.set("ui.ntf", { ...n, last: d }); notifier("ScoreMaster", l.join(" · ")); } } catch (e) { } };
  // messages de l'administration
  const MSG = { list: [], nonLus: 0, t: 0, err: "" };
  const msgChip = document.createElement("a"); msgChip.id = "evmsg"; msgChip.className = "evchip"; msgChip.href = "#/messages"; msgChip.style.cssText = "margin-top:6px;display:none;background:linear-gradient(90deg,#6366f1,#8b5cf6)";
  try { shopChip.after(msgChip); } catch (e) { }
  const msgLoad = async () => { const me = uidMe(); if (!me) { MSG.nonLus = 0; msgChip.style.display = "none"; return; } MSG.t = Date.now();
    try { MSG.list = (await Cloud.rest("GET", "messages_equipe?select=id,titre,texte,lu,created_at&user_id=eq." + me + "&order=created_at.desc&limit=50")) || []; MSG.nonLus = MSG.list.filter(m => !m.lu).length; MSG.err = ""; }
    catch (e) { MSG.err = /messages_equipe|PGRST205|42P01|404/.test(String(e.message || e)) ? "off" : "err"; MSG.nonLus = 0; }
    msgChip.style.display = MSG.nonLus > 0 ? "" : "none"; msgChip.textContent = "✉️ " + MSG.nonLus + " message" + (MSG.nonLus > 1 ? "s" : "");
    if (/^#\/messages/.test(location.hash)) show("messages"); ntfCheck(); };
  setTimeout(msgLoad, 2500); setInterval(msgLoad, 180000); document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - MSG.t > 30000) msgLoad(); });
  PAGES.messages = () => { if (uidMe() && Date.now() - MSG.t > 20000) msgLoad();
    if (!uidMe()) return `<section class="card"><h2>✉️ Messages</h2><p>Connecte-toi pour recevoir les messages de l’équipe. <a href="#/compte">👥 Me connecter</a></p></section>`;
    if (MSG.err === "off") return `<section class="card"><h2>✉️ Messages</h2><p>Les messages ne sont pas encore activés sur le serveur.</p></section>`;
    return `<section class="card"><h2>✉️ Messages de l’équipe</h2>${MSG.nonLus ? `<button class="btn" data-x="msgall">Tout marquer comme lu</button>` : ""}${MSG.list.length ? MSG.list.map(m => `<div style="border-left:3px solid ${m.lu ? "#64748b" : "#8b5cf6"};padding-left:10px;margin:12px 0"><b>${m.lu ? "" : "🔵 "}${E(m.titre)}</b><br><small>${new Date(m.created_at).toLocaleDateString("fr-FR")}</small><p>${E(m.texte)}</p><button class="btn" style="width:auto" data-x="msglu" data-i="${E(m.id)}">${m.lu ? "Supprimer" : "Marquer comme lu"}</button></div>`).join("") : "<p>Aucun message.</p>"}</section>`; };
  enrobe("messages"); GROUPES[1][1].push(["messages", "✉️", "Messages"]);
  onClick(async ev => { const b = ev.target.closest('[data-x="msglu"],[data-x="msgall"]'); if (!b || !uidMe()) return; const me = uidMe();
    try { if (b.dataset.x === "msgall") await Cloud.rest("PATCH", "messages_equipe?user_id=eq." + me + "&lu=eq.false", { lu: true }, { Prefer: "return=minimal" });
      else { const m = MSG.list.find(x => x.id === b.dataset.i); if (!m) return; if (m.lu) await Cloud.rest("DELETE", "messages_equipe?id=eq." + encodeURIComponent(m.id), undefined, { Prefer: "return=minimal" }); else await Cloud.rest("PATCH", "messages_equipe?id=eq." + encodeURIComponent(m.id), { lu: true }, { Prefer: "return=minimal" }); }
    } catch (e) { } await msgLoad(); });
  // page Thèmes et notifications
  const TH = { msg: "" };
  PAGES.themes = () => { const t = Core.get("ui.tm") || "", z = Core.get("ui.tz") || "", a = Core.get("ui.anim") || "", n = NTF(), perm = typeof Notification === "undefined" ? "non" : Notification.permission;
    return `<section class="card"><h2>🎨 Thèmes</h2>${TH.msg ? `<p><b>${E(TH.msg)}</b></p>` : ""}<p style="display:flex;flex-wrap:wrap;gap:6px">${THM.map(x => `<button class="btn ${t === x[0] ? "main" : ""}" style="width:auto" data-x="thset" data-k="${x[0]}">${x[1]} ${x[2]}</button>`).join("")}</p>
      <h3>Taille du texte</h3><p style="display:flex;gap:6px;flex-wrap:wrap">${[["", "Normale"], ["grand", "Grande"], ["enorme", "Très grande"]].map(([k, l]) => `<button class="btn ${z === k ? "main" : ""}" style="width:auto" data-x="thtz" data-k="${k}">${l}</button>`).join("")}</p>
      <h3>Animations</h3><p><button class="btn ${a === "off" ? "main" : ""}" style="width:auto" data-x="thanim">${a === "off" ? "✅ Animations réduites" : "Réduire les animations"}</button></p></section>
    <section class="card"><h2>🔔 Notifications</h2><p class="hint">Ces notifications s’affichent quand ScoreMaster est ouvert ou en arrière-plan sur ton appareil (pas quand l’appli est complètement fermée).</p>${perm === "non" ? "<p>Ton navigateur ne les gère pas.</p>" : perm === "denied" ? "<p>Elles sont bloquées : autorise-les dans les réglages du site de ton navigateur.</p>" : perm !== "granted" ? `<button class="btn main" data-x="thperm">🔔 Activer les notifications</button>` : `<p>${n.on ? "✅ Activées" : "⏸️ Désactivées"} <button class="btn" style="width:auto" data-x="thntf" data-k="on">${n.on ? "Désactiver" : "Activer"}</button></p>${n.on ? [["defis", "🎯 Défis du jour non faits (après 17 h)"], ["ev", "🎉 Événement en cours"], ["msg", "✉️ Messages de l’équipe"], ["serie", "🔥 Série en danger (après 18 h)"], ["ench", "🔨 Enchères qui se terminent"]].map(([k, l]) => `<p><button class="btn ${n[k] === false ? "" : "main"}" style="width:auto" data-x="thntf" data-k="${k}">${n[k] === false ? "☐" : "☑️"} ${l}</button></p>`).join("") + `<button class="btn" data-x="thtest">Envoyer un test</button>` : ""}`}</section>`; };
  enrobe("themes"); GROUPES[1][1].push(["themes", "🎨", "Thèmes et notifications"]);
  onClick(async ev => { const b = ev.target.closest('[data-x^="th"]'); if (!b) return; const x = b.dataset.x; TH.msg = "";
    if (x === "thset") Core.set("ui.tm", b.dataset.k); else if (x === "thtz") Core.set("ui.tz", b.dataset.k); else if (x === "thanim") Core.set("ui.anim", (Core.get("ui.anim") || "") === "off" ? "" : "off");
    else if (x === "thperm") { try { const r = await Notification.requestPermission(); if (r === "granted") Core.set("ui.ntf", { ...NTF(), on: true }); } catch (e) { } }
    else if (x === "thntf") { const n = NTF(), k = b.dataset.k; Core.set("ui.ntf", k === "on" ? { ...n, on: !n.on } : { ...n, [k]: n[k] === false }); }
    else if (x === "thtest") { notifier("ScoreMaster", "Les notifications fonctionnent ✅"); TH.msg = "Test envoyé."; }
    else return; appliqueTheme(); show("themes"); });
  if (location.hash === "#/themes") show("themes"); if (location.hash === "#/messages") show("messages");
  // admin : messages, réponses types, annonces ciblées
  const TPLK = "sm_adm_tpl", TPL0 = [["Merci pour ton signalement", "Merci d’avoir signalé ce problème. Nous l’avons bien reçu et nous nous en occupons."], ["Signalement traité", "Ton signalement a été examiné et une mesure a été prise. Merci de nous aider à garder ScoreMaster agréable."], ["Signalement non retenu", "Nous avons examiné ton signalement, mais nous n’avons pas constaté de comportement contraire aux règles. N’hésite pas à nous écrire si la situation continue."], ["Avertissement", "Ton comportement ne respecte pas les règles de ScoreMaster. Ceci est un avertissement : en cas de récidive, ton compte pourra être suspendu."], ["Réponse à ton retour", "Merci pour ton retour, il nous aide à améliorer l’appli. Nous le prenons en compte."], ["Bienvenue", "Bienvenue sur ScoreMaster ! Joue, collectionne et défie tes amis. Bon jeu !"]];
  const tplL = () => { try { const l = JSON.parse(localStorage.getItem(TPLK)); if (Array.isArray(l) && l.length) return l.filter(t => Array.isArray(t) && t[0] && t[1]).slice(0, 30); } catch (e) { } return TPL0; };
  const MA = { msg: "", dest: "un", uid: "", titre: "", texte: "" };
  const maTags = () => { if (typeof AJ !== "undefined" && !AJ.notes && Date.now() - AJ.nt > 30000) ajNotes().then(() => redrawAdm()); return [...new Set(((typeof AJ !== "undefined" && AJ.notes) || []).flatMap(n => n.tags || []))]; };
  const maGrp = k => (Cloud.board || []).filter(p => { const s = (p.stats || {}), j = ((s.cartes || {}).jouees || 0) + ((s.autres || {}).jouees || 0); return k === "debut" ? j < 10 : k === "gros" ? j >= 100 : ((typeof AJ !== "undefined" && AJ.notes) || []).some(n => n.user_id === p.user_id && (n.tags || []).includes(k.slice(4))); });
  const maPage = () => { const T = tplL(), jours = j => (Cloud.board || []).filter(p => Date.now() - new Date(p.updated_at).getTime() <= j * 864e5).length;
    const u = MA.uid ? (Cloud.board || []).find(p => p.user_id === MA.uid) : null;
    return backA + `<section class="card"><h1>✉️ Messages aux joueurs</h1><p class="hint">Réponds à un signalement ou envoie une annonce ciblée. Les joueurs la voient dans « Messages » (et reçoivent une notification s’ils l’ont activée).${MSG.err === "off" ? " <b>Colle d’abord le SQL « supabase-messages.sql » dans Supabase.</b>" : ""}</p>${MA.msg ? `<p>${E(MA.msg)}</p>` : ""}
    <h2>Destinataires</h2><select id="mad">${[["un", "Un joueur (pseudo)"], ["tous", "Tous les joueurs (" + (Cloud.board || []).length + ")"], ["actifs", "Joueurs actifs ces 7 jours (" + jours(7) + ")"], ["inactifs", "Joueurs absents depuis 30 jours (" + ((Cloud.board || []).length - jours(30)) + ")"], ["debut", "Débutants : moins de 10 parties (" + maGrp("debut").length + ")"], ["gros", "Gros joueurs : 100 parties ou plus (" + maGrp("gros").length + ")"], ...maTags().map(t => ["tag:" + t, "Étiquette « " + t + " » (" + maGrp("tag:" + t).length + ")"])].map(([k, l]) => `<option value="${k}" ${MA.dest === k ? "selected" : ""}>${l}</option>`).join("")}</select>
    <input id="mau" list="maul" placeholder="Pseudo du joueur" value="${E(u ? u.pseudo : "")}"><datalist id="maul">${(Cloud.board || []).filter(p => p.pseudo).map(p => `<option>${E(p.pseudo)}</option>`).join("")}</datalist>
    <h2>Réponses types</h2><select id="mat"><option value="">— choisir un modèle —</option>${T.map((t, i) => `<option value="${i}">${E(t[0])}</option>`).join("")}</select> <button class="btn" style="width:auto" data-x="matpl">Utiliser</button> <button class="btn" style="width:auto" data-x="matsave">💾 Enregistrer comme modèle</button> <button class="btn danger" style="width:auto" data-x="matdel">Supprimer le modèle</button>
    <h2>Message</h2><input id="mati" placeholder="Titre (60 caractères max)" maxlength="60" value="${E(MA.titre)}"><textarea id="matx" rows="5" maxlength="500" placeholder="Texte (500 caractères max)">${E(MA.texte)}</textarea><button class="btn main" data-x="masend">📨 Envoyer</button></section>`; };
  onClick(async ev => { const b = ev.target.closest('[data-x^="ma"]'); if (!b || !admin() || !/^#\/admin\/messages/.test(location.hash)) return; const x = b.dataset.x, v = id => { const o = document.getElementById(id); return o ? String(o.value || "").trim() : ""; };
    MA.dest = v("mad") || MA.dest; MA.titre = v("mati"); MA.texte = v("matx");
    try {
      if (x === "matpl") { const t = tplL()[Number(v("mat"))]; if (t) { MA.titre = t[0].slice(0, 60); MA.texte = t[1]; } return redrawAdm(); }
      if (x === "matsave") { if (!MA.titre || !MA.texte) { MA.msg = "Écris d’abord un titre et un texte."; return redrawAdm(); } const l = tplL().filter(t => t[0] !== MA.titre); l.push([MA.titre, MA.texte]); localStorage.setItem(TPLK, JSON.stringify(l.slice(-30))); MA.msg = "✅ Modèle enregistré."; return redrawAdm(); }
      if (x === "matdel") { const i = Number(v("mat")), l = tplL(); if (!(i >= 0 && l[i])) return; l.splice(i, 1); localStorage.setItem(TPLK, JSON.stringify(l.length ? l : TPL0)); MA.msg = "Modèle supprimé."; return redrawAdm(); }
      if (x === "masend") { if (!MA.titre || !MA.texte) { MA.msg = "Titre et texte obligatoires."; return redrawAdm(); } const B = Cloud.board || []; let ids;
        if (MA.dest === "un") { const p = B.find(q => Core.norm(q.pseudo) === Core.norm(v("mau"))); if (!p) { MA.msg = "Aucun joueur avec ce pseudo."; return redrawAdm(); } ids = [p.user_id]; }
        else { ids = /^(debut|gros|tag:)/.test(MA.dest) ? maGrp(MA.dest).map(p => p.user_id) : B.filter(p => MA.dest === "tous" || (MA.dest === "actifs" ? Date.now() - new Date(p.updated_at).getTime() <= 7 * 864e5 : Date.now() - new Date(p.updated_at).getTime() > 30 * 864e5)).map(p => p.user_id); if (!ids.length) { MA.msg = "Aucun destinataire."; return redrawAdm(); } if (!confirm("Envoyer ce message à " + ids.length + " joueur(s) ?")) return; }
        const n = await rpcA("admin_envoyer_message", { p_users: ids.slice(0, 1000), p_titre: MA.titre, p_texte: MA.texte }); jrn("✉️ Message « " + MA.titre + " » envoyé à " + ids.length + " joueur(s)"); MA.msg = "✅ Envoyé à " + (Number(Array.isArray(n) ? n[0] : n) || ids.length) + " joueur(s)."; MA.titre = ""; MA.texte = ""; MA.uid = ""; redrawAdm(); }
    } catch (e) { MA.msg = errA(e); redrawAdm(); } });
  // ---------- v2.132.0 : outils admin (sourdine, avertissements, sondages, triche, économie, planning, activité) + sondages joueurs ----------
  const ADM6 = { msg: "", sa: [], t: 0, tri: null, eco: null, son: [], res: {}, ts: 0 };
  const jou6 = id => { const p = (Cloud.board || []).find(q => q.user_id === id); return p ? p.pseudo : "Joueur"; };
  const idDe6 = n => { const p = (Cloud.board || []).find(q => Core.norm(q.pseudo) === Core.norm(n)); return p ? p.user_id : null; };
  const lisBoard6 = async () => { if (!(Cloud.board || []).length) { try { await Cloud.loadBoard(); } catch (e) { } } };
  const msg66 = e => { const m = String((e && e.message) || e), t = (m.match(/"message":"([^"]+)"/) || [])[1]; return /sanctions|sondages|admin_|PGRST20|42883|42P01/.test(m) && !t ? "Le SQL « supabase-admin-outils.sql » n’est pas encore installé dans Supabase." : (t || m).slice(0, 140); };
  // --- sanctions
  const saLoad6 = async () => { await lisBoard6(); try { ADM6.sa = (await Cloud.rest("GET", "sanctions?select=id,user_id,type,raison,until,created_at&order=created_at.desc&limit=60")) || []; ADM6.err = ""; } catch (e) { ADM6.err = msg66(e); } ADM6.t = Date.now(); redrawAdm(); };
  const saPage6 = () => { if (!ADM6.t || Date.now() - ADM6.t > 40000) saLoad6(); const now = Date.now(), act = ADM6.sa.filter(s => s.type === "mute" && s.until && new Date(s.until).getTime() > now);
    return backA + `<section class="card"><h1>🔇 Sourdine et avertissements</h1><p class="hint">Une <b>sourdine</b> empêche un joueur d’envoyer des demandes d’amis, des duels, des échanges et des signalements, sans le bannir. Au <b>3e avertissement en 90 jours</b>, le compte est banni 7 jours automatiquement. Le joueur reçoit un message.${ADM6.err ? " <b>" + E(ADM6.err) + "</b>" : ""}</p>${ADM6.msg ? `<p>${E(ADM6.msg)}</p>` : ""}
    <input id="sap" list="sapl" placeholder="Pseudo du joueur"><datalist id="sapl">${(Cloud.board || []).filter(p => p.pseudo).map(p => `<option>${E(p.pseudo)}</option>`).join("")}</datalist><select id="sat"><option value="avert">⚠️ Avertissement</option><option value="1">🔇 Sourdine 1 h</option><option value="6">🔇 Sourdine 6 h</option><option value="24">🔇 Sourdine 24 h</option><option value="72">🔇 Sourdine 3 jours</option><option value="168">🔇 Sourdine 7 jours</option><option value="720">🔇 Sourdine 30 jours</option></select><input id="sar" maxlength="200" placeholder="Raison (le joueur la verra)"><button class="btn main" data-x="sago">Appliquer</button></section>
    <section class="card"><h2>🔇 Sourdines en cours (${act.length})</h2>${act.length ? act.map(s => `<p>${E(jou6(s.user_id))} · jusqu’au ${E(dt(s.until))}<br><small>${E(s.raison)}</small><br><button class="btn" style="width:auto" data-x="saoff" data-u="${E(s.user_id)}">Lever</button></p>`).join("") : "<p>Aucune.</p>"}</section>
    <section class="card"><h2>Historique</h2>${ADM6.sa.slice(0, 30).map(s => `<p><small>${new Date(s.created_at).toLocaleDateString("fr-FR")} · ${s.type === "mute" ? "🔇" : "⚠️"} ${E(jou6(s.user_id))} · ${E(s.raison)}</small></p>`).join("") || "<p>Rien pour l’instant.</p>"}</section>`; };
  // --- sondages (admin)
  const snLoad6 = async () => { try { ADM6.son = (await Cloud.rest("GET", "sondages?select=id,question,options,ferme,created_at&order=created_at.desc&limit=30")) || []; for (const s of ADM6.son) { try { const r = await Cloud.rest("POST", "rpc/resultats_sondage", { p_id: s.id }); ADM6.res[s.id] = Array.isArray(r) ? r[0] : r; } catch (e) { } } ADM6.errS = ""; } catch (e) { ADM6.errS = msg66(e); } ADM6.ts = Date.now(); if (/^#\/admin\/sondages/.test(location.hash)) redrawAdm(); else if (/^#\/sondages/.test(location.hash)) show("sondages"); };
  const barres6 = (opts, r) => { const c = (r && r.counts) || [], tot = c.reduce((a, b) => a + b, 0) || 0; return opts.map((o, i) => { const n = c[i] || 0, p = tot ? Math.round(n * 100 / tot) : 0; return `<div style="margin:6px 0">${E(o)}${r && r.mon === i ? " ✅" : ""} · <b>${n}</b> (${p} %)<div style="background:#0003;border-radius:6px;height:8px"><div style="width:${p}%;height:8px;border-radius:6px;background:linear-gradient(90deg,#6366f1,#8b5cf6)"></div></div></div>`; }).join(""); };
  const snPage6 = () => { if (!ADM6.ts || Date.now() - ADM6.ts > 40000) snLoad6();
    return backA + `<section class="card"><h1>📊 Sondages</h1><p class="hint">Pose une question aux joueurs : un vote par compte. Ils la voient dans « Plus → Sondages ».${ADM6.errS ? " <b>" + E(ADM6.errS) + "</b>" : ""}</p>${ADM6.msg ? `<p>${E(ADM6.msg)}</p>` : ""}<input id="snq" maxlength="120" placeholder="Question"><textarea id="sno" rows="4" placeholder="Une réponse par ligne (2 à 6)"></textarea><button class="btn main" data-x="sncre">Publier le sondage</button></section>
    ${ADM6.son.map(s => `<section class="card"><h2>${s.ferme ? "🔒" : "🟢"} ${E(s.question)}</h2>${barres6(s.options || [], ADM6.res[s.id])}<button class="btn" style="width:auto" data-x="sngo" data-a="${s.ferme ? "ouvrir" : "fermer"}" data-i="${E(s.id)}">${s.ferme ? "Rouvrir" : "Clôturer"}</button> <button class="btn danger" style="width:auto" data-x="sngo" data-a="supprimer" data-i="${E(s.id)}">Supprimer</button></section>`).join("")}`; };
  // --- triche
  const trLoad6 = async () => { await lisBoard6(); const L = []; (Cloud.board || []).forEach(p => { const s = p.stats || {}, w = [];
      ["cartes", "autres"].forEach(m => { const o = s[m]; if (!o) return; if (o.victoires > o.jouees) w.push("victoires > parties (" + m + ")"); if (o.jouees > 3000) w.push(o.jouees + " parties (" + m + ")"); if (o.jouees >= 40 && o.taux >= 98) w.push("taux de victoire " + o.taux + " % sur " + o.jouees + " parties"); });
      const per = s.per; if (per && per.w && per.ws === wsNow() && per.w.j > 150) w.push(per.w.j + " parties cette semaine"); if (per && per.w && per.w.v > per.w.j) w.push("victoires de la semaine > parties");
      if (w.length) L.push({ id: p.user_id, nom: p.pseudo, w }); });
    let duo = []; try { const d = (await Cloud.rest("GET", "duels?select=de,vers,statut,gagnant,created_at&statut=eq.fini&order=created_at.desc&limit=300")) || [], m = {}, lim = Date.now() - 7 * 864e5; d.forEach(x => { if (new Date(x.created_at).getTime() < lim) return; const k = [x.de, x.vers].sort().join("|"); (m[k] || (m[k] = [])).push(x.gagnant); }); duo = Object.entries(m).filter(([k, g]) => g.length >= 5).map(([k, g]) => { const [a, b] = k.split("|"), wa = g.filter(x => x === a).length; return { a, b, n: g.length, wa }; }); } catch (e) { }
    ADM6.tri = { L, duo }; ADM6.tt = Date.now(); if (/^#\/admin\/triche/.test(location.hash)) redrawAdm(); };
  const trPage6 = () => { if (!ADM6.tri || Date.now() - ADM6.tt > 60000) trLoad6(); const t = ADM6.tri || { L: [], duo: [] };
    return backA + `<section class="card"><h1>🕵️ Détection de triche</h1><p class="hint">Signaux automatiques : ce sont des <b>indices</b>, pas des preuves. Ouvre la fiche avant de sanctionner. Les parties simulées de ton propre compte peuvent apparaître ici.</p>${ADM6.tri ? "" : "<p>Analyse en cours…</p>"}${t.L.length ? t.L.map(x => `<p><b>${E(x.nom || "Joueur")}</b><br><small>${x.w.map(E).join(" · ")}</small><br><a class="btn" style="display:inline-block;width:auto;padding:6px 12px;font-size:13px" href="#/admin/fiche/${E(x.id)}">🛡️ Fiche</a> <a class="btn" style="display:inline-block;width:auto;padding:6px 12px;font-size:13px" href="#/admin/messages/${E(x.id)}">✉️ Écrire</a></p>`).join("") : "<p>✅ Aucun profil suspect dans les statistiques.</p>"}</section>
    <section class="card"><h2>⚔️ Duels répétés entre les mêmes joueurs (7 jours)</h2>${t.duo.length ? t.duo.map(d => `<p><b>${E(jou6(d.a))}</b> et <b>${E(jou6(d.b))}</b> : ${d.n} duels terminés (${d.wa} / ${d.n - d.wa})<br><small>${d.wa === d.n || d.wa === 0 ? "⚠️ toujours le même gagnant : possible arrangement" : "résultats variés"}</small></p>`).join("") : "<p>Rien d’anormal (ou duels pas encore installés).</p>"}</section>`; };
  // --- économie
  const ecLoad6 = async () => { try { const r = await Cloud.rest("POST", "rpc/admin_economie", {}); ADM6.eco = Array.isArray(r) ? r[0] : r; ADM6.errE = ""; } catch (e) { ADM6.errE = msg66(e); } ADM6.te = Date.now(); if (/^#\/admin\/economie/.test(location.hash)) redrawAdm(); };
  const ecPage6 = () => { if (!ADM6.te || Date.now() - ADM6.te > 60000) ecLoad6(); const e = ADM6.eco, nomObj = k => { const x = SHOP.find(y => y[0] + ":" + y[1] === k); return x ? x[2] + " " + x[3] : k; };
    let h = backA + `<section class="card"><h1>⚖️ Équilibrage de l’économie</h1><p class="hint">Calculé sur les réglages synchronisés de tous les comptes connectés.${ADM6.errE ? " <b>" + E(ADM6.errE) + "</b>" : ""}</p>`;
    if (!e) return h + (ADM6.errE ? "" : "<p>Chargement…</p>") + "</section>";
    const circ = Math.round(e.gain - e.depense), moy = e.joueurs ? Math.round(circ / e.joueurs) : 0;
    h += `<p>👥 Comptes avec réglages : <b>${e.joueurs}</b><br>🪙 Pièces gagnées : <b>${Math.round(e.gain)}</b><br>🛍️ Pièces dépensées : <b>${Math.round(e.depense)}</b><br>💰 En circulation : <b>${circ}</b> (≈ ${moy} par joueur)<br>🏆 Plus gros solde : <b>${Math.round(e.max_solde)}</b></p><p>${moy > 1500 ? "⚠️ Beaucoup de pièces dorment : ajoute des objets chers, des coffres ou baisse les gains." : moy < 30 && e.joueurs > 5 ? "ℹ️ Les joueurs dépensent tout : tu peux augmenter un peu les gains." : "✅ L’économie semble équilibrée."}</p></section><section class="card"><h2>🛍️ Objets les plus possédés</h2>${(e.top || []).length ? e.top.map(t => `<p>${E(nomObj(t.k))} · <b>${t.n}</b> joueur${t.n > 1 ? "s" : ""}</p>`).join("") : "<p>Aucun achat pour l’instant.</p>"}</section>`;
    return h; };
  // --- planning
  const plPage6 = () => { const L = []; EV.forEach(e => { if (!e[3]) return; L.push([joursAvant(e[3]), e[1] + " " + e[2], mdTxt(e[3]) + " → " + mdTxt(e[4]), actif(e)]); }); (CF.custom || []).forEach(c => L.push([joursAvant(c.start), c.emoji + " " + c.nom + " (perso)", mdTxt(c.start) + " → " + mdTxt(c.end), md(NOW()) >= c.start && md(NOW()) <= c.end])); if (CF.gift && CF.gift.from) L.push([joursAvant(CF.gift.from), "🎁 Cadeau « " + CF.gift.n + " » (" + CF.gift.p + " 🪙)", "dès le " + mdTxt(CF.gift.from), md(NOW()) >= CF.gift.from]);
    L.sort((a, b) => (b[3] ? 1 : 0) - (a[3] ? 1 : 0) || a[0] - b[0]);
    return backA + `<section class="card"><h1>🗓️ Planning</h1><p class="hint">Tous les événements et cadeaux programmés, du plus proche au plus lointain. Pour modifier les dates : Admin → Événements ou Import CSV. Pour programmer un cadeau : Admin → Cadeaux.</p>${L.map(x => `<p>${x[3] ? "🟢 <b>En cours</b>" : "⏳ dans <b>" + x[0] + " j</b>"} · ${E(x[1])}<br><small>${E(x[2])}</small></p>`).join("") || "<p>Rien de prévu.</p>"}</section>`; };
  // --- activité
  const acPage6 = () => { lisBoard6().then(() => { if (!ADM6.ta) { ADM6.ta = 1; redrawAdm(); } }); const B = Cloud.board || [], j = d => Date.now() - d * 864e5, vu = d => B.filter(p => new Date(p.updated_at).getTime() >= j(d)).length, jours = [];
    for (let i = 13; i >= 0; i--) { const a = new Date(); a.setHours(0, 0, 0, 0); const t0 = a.getTime() - i * 864e5, t1 = t0 + 864e5; jours.push([new Date(t0).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }), B.filter(p => { const t = new Date(p.updated_at).getTime(); return t >= t0 && t < t1; }).length]); }
    const mx = Math.max(1, ...jours.map(x => x[1])), tot = B.reduce((n, p) => n + (((p.stats || {}).cartes || {}).jouees || 0) + (((p.stats || {}).autres || {}).jouees || 0), 0);
    const top = B.filter(p => p.stats && p.stats.per && p.stats.per.ws === wsNow() && p.stats.per.w).sort((a, b) => b.stats.per.w.j - a.stats.per.w.j).slice(0, 5);
    return backA + `<section class="card"><h1>📈 Activité</h1><p>👥 Comptes : <b>${B.length}</b><br>🟢 Vus aujourd’hui : <b>${vu(1)}</b> · 7 jours : <b>${vu(7)}</b> · 30 jours : <b>${vu(30)}</b><br>🎲 Parties jouées (total des profils) : <b>${tot}</b>${B.length ? " (≈ " + Math.round(tot / B.length) + " par joueur)" : ""}</p><p class="hint">« Vu » = dernière synchronisation du profil. Chaque joueur n’apparaît qu’au jour de sa dernière visite.</p></section>
    <section class="card"><h2>Dernière visite par jour (14 jours)</h2>${jours.map(x => `<div style="display:flex;align-items:center;gap:8px;font-size:13px"><span style="width:42px">${x[0]}</span><div style="flex:1;background:#0003;border-radius:5px;height:10px"><div style="width:${Math.round(x[1] * 100 / mx)}%;height:10px;border-radius:5px;background:linear-gradient(90deg,#f59e0b,#eab308)"></div></div><b>${x[1]}</b></div>`).join("")}</section>
    <section class="card"><h2>Les plus actifs cette semaine</h2>${top.length ? top.map(p => `<p>${E(p.avatar || "🎲")} <b>${E(p.pseudo || "Joueur")}</b> · ${p.stats.per.w.j} parties</p>`).join("") : "<p>Aucune donnée.</p>"}</section>`; };
  onClick(async ev => { const b = ev.target.closest('[data-x^="sa"],[data-x^="sn"]'); if (!b || !admin() || !/^#\/admin\/(sanctions|sondages)/.test(location.hash)) return; const x = b.dataset.x, v = id => { const o = document.getElementById(id); return o ? String(o.value || "").trim() : ""; }; ADM6.msg = "";
    try {
      if (x === "sago") { const u = idDe6(v("sap")), t = v("sat"), r = v("sar"); if (!u) { ADM6.msg = "Aucun joueur avec ce pseudo."; return redrawAdm(); } if (!r) { ADM6.msg = "Écris une raison."; return redrawAdm(); }
        const res = await rpcA("admin_sanctionner", { p_user: u, p_type: t === "avert" ? "avert" : "mute", p_raison: r, p_heures: t === "avert" ? 0 : Number(t) }), o = Array.isArray(res) ? res[0] : res;
        try { await rpcA("admin_envoyer_message", { p_users: [u], p_titre: t === "avert" ? "⚠️ Avertissement" : "🔇 Sourdine", p_texte: (t === "avert" ? "Tu as reçu un avertissement : " : "Ton compte est en sourdine pendant " + t + " h : ") + r }); } catch (e) { }
        jrn((t === "avert" ? "⚠️ Avertissement" : "🔇 Sourdine " + t + " h") + " : " + v("sap") + " (" + r + ")"); ADM6.msg = "✅ Appliqué." + (t === "avert" && o ? " Avertissements sur 90 jours : " + o.avert + (o.banni ? " → compte banni 7 jours." : ".") : ""); return saLoad6(); }
      if (x === "saoff") { await rpcA("admin_lever_mute", { p_user: b.dataset.u }); jrn("🔇 Sourdine levée"); ADM6.msg = "✅ Sourdine levée."; return saLoad6(); }
      if (x === "sncre") { const o = v("sno").split("\n").map(s => s.trim().slice(0, 60)).filter(Boolean).slice(0, 6); if (!v("snq") || o.length < 2) { ADM6.msg = "Une question et au moins 2 réponses."; return redrawAdm(); } await rpcA("admin_creer_sondage", { p_question: v("snq"), p_options: o }); jrn("📊 Sondage publié : " + v("snq")); ADM6.msg = "✅ Publié."; return snLoad6(); }
      if (x === "sngo") { if (b.dataset.a === "supprimer" && !confirm("Supprimer ce sondage et ses votes ?")) return; await rpcA("admin_gerer_sondage", { p_id: b.dataset.i, p_action: b.dataset.a }); jrn("📊 Sondage : " + b.dataset.a); return snLoad6(); }
    } catch (e) { ADM6.msg = msg66(e); redrawAdm(); } });
  // --- sondages côté joueur
  const SJ6 = { l: [], r: {}, t: 0, msg: "" };
  const sjLoad6 = async () => { if (!uidMe()) return; SJ6.t = Date.now(); try { SJ6.l = (await Cloud.rest("GET", "sondages?select=id,question,options,ferme,created_at&order=created_at.desc&limit=15")) || []; SJ6.err = ""; for (const s of SJ6.l) { try { const r = await Cloud.rest("POST", "rpc/resultats_sondage", { p_id: s.id }); SJ6.r[s.id] = Array.isArray(r) ? r[0] : r; } catch (e) { } } } catch (e) { SJ6.err = "off"; } if (/^#\/sondages/.test(location.hash)) show("sondages"); };
  PAGES.sondages = () => { if (!uidMe()) return `<section class="card"><h2>📊 Sondages</h2><p>Connecte-toi pour répondre aux sondages. <a href="#/compte">👥 Me connecter</a></p></section>`; if (Date.now() - SJ6.t > 20000) sjLoad6();
    if (SJ6.err === "off") return `<section class="card"><h2>📊 Sondages</h2><p>Les sondages ne sont pas encore activés.</p></section>`;
    return `<section class="card"><h2>📊 Sondages</h2>${SJ6.msg ? `<p><b>${E(SJ6.msg)}</b></p>` : ""}${SJ6.l.length ? SJ6.l.map(s => { const r = SJ6.r[s.id], vote = r && r.mon != null, voir = vote || s.ferme; return `<div style="margin:14px 0"><b>${s.ferme ? "🔒 " : ""}${E(s.question)}</b>${voir && r ? barres6(s.options || [], r) : (s.options || []).map((o, i) => `<button class="btn" data-x="sjvote" data-i="${E(s.id)}" data-c="${i}">${E(o)}</button>`).join("")}</div>`; }).join("") : "<p>Aucun sondage pour l’instant.</p>"}</section>`; };
  enrobe("sondages"); GROUPES[1][1].push(["sondages", "📊", "Sondages"]);
  onClick(async ev => { const b = ev.target.closest('[data-x="sjvote"]'); if (!b || !uidMe()) return; try { const r = await Cloud.rest("POST", "rpc/voter", { p_sondage: b.dataset.i, p_choix: Number(b.dataset.c) }); SJ6.msg = (Array.isArray(r) ? r[0] : r) ? "✅ Merci pour ton vote !" : "Vote impossible."; } catch (e) { SJ6.msg = /sourdine|42501/.test(String(e.message || e)) ? "Action impossible." : "Vote impossible."; } await sjLoad6(); });
  if (location.hash === "#/sondages") show("sondages");
  // ---------- v2.135.0 : petits messages entre amis, partage de résultats en image, défis de la semaine ----------
  const LB = { tab: "recu", pm: [], ds: [], err: "", msg: "", t: 0, sel: "", parts: [], ps: 0 };
  const LBREP = ["👏", "🔥", "😂", "😮", "💪", "🤝", "🎉", "😭", "Bien joué !", "Revanche ?", "On joue ce soir ?", "GG !", "À toi de jouer !", "Bravo champion !"];
  const lbSem = () => { const d = new Date(wsNow()), p = n => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };
  const lbMesV = () => { try { const o = Cloud._mine(); return Math.max(0, Math.min(300, Number(o && o.per && o.per.w && o.per.w.v) || 0)); } catch (e) { return 0; } };
  const lbLoad = async () => { const me = uidMe(); if (!me) return; LB.t = Date.now();
    try { await soLoad(); LB.pm = (await Cloud.rest("GET", "petits_messages?select=id,de,vers,texte,lu,created_at&order=created_at.desc&limit=60")) || [];
      LB.ds = (await Cloud.rest("GET", "defis_semaine?select=id,de,vers,sem,statut,sde,svers&order=sem.desc&limit=40")) || []; LB.err = "";
      const mine = lbMesV(); for (const d of LB.ds.filter(x => x.statut === "accepte" && x.sem === lbSem())) { const cur = d.de === me ? d.sde : d.svers; if (mine > cur) { try { await Cloud.rest("POST", "rpc/defi_sem_score", { p_id: d.id, p_v: mine }); if (d.de === me) d.sde = mine; else d.svers = mine; } catch (e) { } } } }
    catch (e) { LB.err = /petits_messages|defis_semaine|PGRST205|42P01|404/.test(String(e.message || e)) ? "Cette fonction n’est pas encore activée sur le serveur." : "Chargement impossible : réessaie dans un instant."; }
    if (/^#\/(petitsmsg|defsem)/.test(location.hash)) show(location.hash.slice(2).split(/[/?]/)[0]); };
  const lbHead = (titre, id) => { const me = uidMe(); if (me && Date.now() - LB.t > 20000) lbLoad(); return `<section class="card"><h2>${titre}</h2>${LB.msg ? `<p><b>${E(LB.msg)}</b></p>` : ""}${LB.err ? `<p><b>${E(LB.err)}</b></p>` : ""}${me ? "" : `<p>Connecte-toi à ton compte pour utiliser cette fonction. <a href="#/compte">👥 Me connecter</a></p>`}</section>`; };
  // --- petits messages
  PAGES.petitsmsg = () => { const me = uidMe(), h = lbHead("💬 Petits messages"); if (!me) return h; const amis = amisOk(), nonlus = LB.pm.filter(m => m.vers === me && !m.lu);
    const tabs = `<p style="display:flex;gap:6px;flex-wrap:wrap">${[["recu", "📥 Reçus" + (nonlus.length ? " (" + nonlus.length + ")" : "")], ["env", "📤 Envoyer"]].map(([k, t]) => `<button class="btn ${LB.tab === k ? "main" : ""}" style="width:auto" data-x="lbtab" data-k="${k}">${t}</button>`).join("")}</p>`;
    if (LB.tab === "env") return h + `<section class="card">${tabs}<h3>Envoyer à un ami</h3>${amis.length ? `<select id="lbto">${amis.map(u => `<option value="${E(u)}" ${LB.sel === u ? "selected" : ""}>${E(nomDe(u))}</option>`).join("")}</select><p style="display:flex;gap:6px;flex-wrap:wrap">${LBREP.map(t => `<button class="btn" style="width:auto" data-x="lbsend" data-t="${E(t)}">${E(t)}</button>`).join("")}</p><p class="hint">Messages rapides seulement : 40 par jour maximum.</p>` : "<p>Ajoute d’abord un ami dans <a href=\"#/amis\">Amis et duels</a>.</p>"}</section>`;
    return h + `<section class="card">${tabs}${LB.pm.filter(m => m.vers === me).length ? LB.pm.filter(m => m.vers === me).map(m => `<p style="${m.lu ? "" : "font-weight:700"}">${E(avDe(m.de))} <b>${E(nomDe(m.de))}</b> : ${E(m.texte)} <small>· ${new Date(m.created_at).toLocaleDateString("fr-FR")}</small><br><button class="btn" style="width:auto" data-x="lbrep" data-u="${E(m.de)}">↩️ Répondre</button> <button class="btn danger" style="width:auto" data-x="lbdelm" data-i="${E(m.id)}">🗑️</button></p>`).join("") : "<p>Aucun message pour le moment.</p>"}</section>`; };
  enrobe("petitsmsg"); GROUPES[1][1].push(["petitsmsg", "💬", "Petits messages"]);
  // --- défis de la semaine
  const lbRecl = () => Core.get("event.defsem") || [];
  PAGES.defsem = () => { const me = uidMe(), h = lbHead("🎯 Défis de la semaine"); if (!me) return h; const amis = amisOk(), sem = lbSem(), mesV = lbMesV(), recl = lbRecl();
    const en = LB.ds.filter(d => d.statut === "attente" && d.vers === me && d.sem === sem), act = LB.ds.filter(d => d.statut === "accepte" && d.sem === sem), fin = LB.ds.filter(d => d.statut === "accepte" && d.sem < sem), att = LB.ds.filter(d => d.statut === "attente" && d.de === me && d.sem === sem);
    const sc = d => { const moi = d.de === me, a = moi ? d.sde : d.svers, b = moi ? d.svers : d.sde, adv = moi ? d.vers : d.de; return { a, b, adv }; };
    let o = h + `<section class="card"><h3>Lancer un défi</h3><p class="hint">Qui gagnera le plus de parties cette semaine ? Le gagnant reçoit <b>40 pièces</b>, égalité : 15 chacun. Les scores se mettent à jour quand chacun ouvre l’appli.</p>${amis.length ? `<select id="lbami">${amis.map(u => `<option value="${E(u)}">${E(nomDe(u))}</option>`).join("")}</select><button class="btn main" data-x="lbdef">Défier cet ami</button>` : "<p>Ajoute d’abord un ami.</p>"}</section>`;
    if (en.length) o += `<section class="card"><h3>Défis reçus</h3>${en.map(d => `<p>${E(avDe(d.de))} <b>${E(nomDe(d.de))}</b> te défie cette semaine.<br><button class="btn main" style="width:auto" data-x="lbacc" data-i="${E(d.id)}" data-o="1">✅ Accepter</button> <button class="btn danger" style="width:auto" data-x="lbacc" data-i="${E(d.id)}" data-o="0">Refuser</button></p>`).join("")}</section>`;
    o += `<section class="card"><h3>En cours (moi : ${mesV} victoire${mesV > 1 ? "s" : ""})</h3>${act.length || att.length ? act.map(d => { const s = sc(d); return `<p>${E(avDe(s.adv))} <b>${E(nomDe(s.adv))}</b> : toi <b>${Math.max(s.a, mesV)}</b> – <b>${s.b}</b> ${Math.max(s.a, mesV) > s.b ? "🟢 tu mènes" : Math.max(s.a, mesV) < s.b ? "🔴 il mène" : "🟡 égalité"}</p>`; }).join("") + att.map(d => `<p>⏳ En attente de ${E(nomDe(d.vers))}…</p>`).join("") : "<p>Aucun défi en cours.</p>"}</section>`;
    if (fin.length) o += `<section class="card"><h3>Semaines passées</h3>${fin.slice(0, 10).map(d => { const s = sc(d), r = s.a > s.b ? "🏆 Gagné" : s.a < s.b ? "Perdu" : "🤝 Égalité", gain = s.a > s.b ? 40 : s.a === s.b ? 15 : 0, dej = recl.includes(d.id); return `<p>${E(nomDe(s.adv))} · ${d.sem} : ${s.a} – ${s.b} · ${r}${gain && !dej ? ` <button class="btn main" style="width:auto" data-x="lbrecl" data-i="${E(d.id)}" data-g="${gain}">🎁 +${gain} pièces</button>` : gain ? " ✔️" : ""}</p>`; }).join("")}</section>`;
    return o; };
  enrobe("defsem"); GROUPES[1][1].push(["defsem", "🎯", "Défis de la semaine"]);
  // --- partage de résultats en image
  const lbCard = (p, W) => { const cv = document.createElement("canvas"); cv.width = 1080; cv.height = 1350; const g = cv.getContext("2d"), r = p.joueurs.map((nom, i) => ({ nom, total: (p.manches || []).reduce((t, m) => t + (Number(m[i]) || 0), 0) })).sort((x, y) => p.low ? x.total - y.total : y.total - x.total), gr = g.createLinearGradient(0, 0, 1080, 1350); gr.addColorStop(0, "#1e1b4b"); gr.addColorStop(1, "#7c3aed"); g.fillStyle = gr; g.fillRect(0, 0, 1080, 1350);
    g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "bold 76px sans-serif"; g.fillText("🏆 ScoreMaster", 540, 150); g.font = "bold 64px sans-serif"; g.fillText(String(p.jeu || "Partie").slice(0, 26), 540, 280); g.font = "36px sans-serif"; g.fillStyle = "#ddd6fe"; g.fillText(new Date(p.date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }), 540, 345);
    r.slice(0, 8).forEach((x, i) => { const y = 440 + i * 105; g.fillStyle = i === 0 ? "#fde047" : "rgba(255,255,255,.14)"; g.fillRect(90, y - 62, 900, 86); g.fillStyle = i === 0 ? "#1e1b4b" : "#fff"; g.textAlign = "left"; g.font = "bold 46px sans-serif"; g.fillText((["🥇", "🥈", "🥉"][i] || (i + 1) + ".") + " " + String(x.nom).slice(0, 16), 120, y); g.textAlign = "right"; g.fillText(String(x.total), 960, y); });
    g.textAlign = "center"; g.fillStyle = "#c4b5fd"; g.font = "34px sans-serif"; g.fillText((p.manches || []).length + " manche" + ((p.manches || []).length > 1 ? "s" : "") + " · scoremaster", 540, 1290); return cv; };
  PAGES.partage = () => { if (!LB.parts.length && !LB.ps) { LB.ps = 1; Core.list().then(l => { LB.parts = (l || []).filter(p => p.fini && p.joueurs && p.manches && p.manches.length).sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 12); if (/^#\/partage/.test(location.hash)) show("partage"); }).catch(() => { }); }
    return `<section class="card"><h2>📤 Partager mes résultats</h2><p class="hint">Choisis une partie terminée : l’appli crée une image à envoyer à tes amis.</p>${LB.parts.length ? `<select id="lbpa">${LB.parts.map(p => `<option value="${E(p.id)}">${E(p.jeu || "Partie")} · ${new Date(p.date).toLocaleDateString("fr-FR")} · ${E(p.joueurs.join(", ").slice(0, 40))}</option>`).join("")}</select><button class="btn main" data-x="lbimg">🖼️ Créer l’image</button><div id="lbprev"></div>` : "<p>Aucune partie terminée pour le moment.</p>"}${LB.msg ? `<p><b>${E(LB.msg)}</b></p>` : ""}</section>`; };
  enrobe("partage"); GROUPES[1][1].push(["partage", "📤", "Partager mes résultats"]);
  onClick(async ev => { const b = ev.target.closest('[data-x^="lb"]'); if (!b) return; const x = b.dataset.x, me = uidMe(), pg = () => location.hash.slice(2).split(/[/?]/)[0], v = id => { const o = document.getElementById(id); return o ? String(o.value || "").trim() : ""; }; LB.msg = "";
    try {
      if (x === "lbtab") { LB.tab = b.dataset.k; show("petitsmsg"); return; }
      if (x === "lbrep") { LB.sel = b.dataset.u; LB.tab = "env"; show("petitsmsg"); return; }
      if (x === "lbsend") { const u = v("lbto"), t = b.dataset.t; if (!u || !LBREP.includes(t)) return; await Cloud.rest("POST", "petits_messages", { de: me, vers: u, texte: t }, { Prefer: "return=minimal" }); LB.msg = "✅ Envoyé à " + nomDe(u) + "."; show("petitsmsg"); return; }
      if (x === "lbdelm") { await Cloud.rest("DELETE", "petits_messages?id=eq." + encodeURIComponent(b.dataset.i), undefined, { Prefer: "return=minimal" }); LB.pm = LB.pm.filter(m => m.id !== b.dataset.i); show("petitsmsg"); return; }
      if (x === "lbdef") { const u = v("lbami"); if (!u) return; await Cloud.rest("POST", "defis_semaine", { de: me, vers: u }, { Prefer: "return=minimal" }); LB.msg = "🎯 Défi envoyé !"; await lbLoad(); show("defsem"); return; }
      if (x === "lbacc") { await Cloud.rest("POST", "rpc/defi_sem_repondre", { p_id: b.dataset.i, p_ok: b.dataset.o === "1" }); LB.msg = b.dataset.o === "1" ? "✅ Défi accepté !" : "Défi refusé."; await lbLoad(); show("defsem"); return; }
      if (x === "lbrecl") { const id = b.dataset.i, g = Math.min(40, Number(b.dataset.g) || 0); if (lbRecl().includes(id) || !g) return; Core.set("event.defsem", [...lbRecl(), id].slice(-60)); const g2 = ecoMul("defsem", g); gagner(g2); try { confetti(); majChip(); } catch (e) { } LB.msg = "🎁 +" + g2 + " pièces !"; show("defsem"); return; }
      if (x === "lbimg") { const p = LB.parts.find(q => q.id === v("lbpa")); if (!p) return; const cv = lbCard(p), box = document.getElementById("lbprev"); cv.style.cssText = "width:100%;max-width:340px;border-radius:12px;margin:10px auto;display:block"; box.innerHTML = ""; box.appendChild(cv);
        const bt = document.createElement("button"); bt.className = "btn main"; bt.textContent = "📤 Partager / enregistrer"; bt.dataset.x = "lbshare"; box.appendChild(bt); LB.cv = cv; return; }
      if (x === "lbshare") { const cv = LB.cv; if (!cv) return; const blob = await new Promise(r => cv.toBlob(r, "image/png")); if (!blob) return; const f = new File([blob], "scoremaster-resultat.png", { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: "Mon résultat ScoreMaster" }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
        const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "scoremaster-resultat.png"; document.body.appendChild(a); a.click(); a.remove(); toastF("Image enregistrée."); return; }
    } catch (e) { LB.msg = "Action impossible : " + String((e && e.message) || e).slice(0, 100); const k = pg(); if (PAGES[k]) show(k); } });
  try { window.addEventListener("load", () => setTimeout(() => { try { const me = uidMe(); if (me && Cloud.rest) Cloud.rest("GET", "defis_semaine?select=id,de,vers,sem,statut,sde,svers&statut=eq.accepte&sem=eq." + lbSem()).then(async l => { const mine = lbMesV(); for (const d of l || []) { const cur = d.de === me ? d.sde : d.svers; if (mine > cur) await Cloud.rest("POST", "rpc/defi_sem_score", { p_id: d.id, p_v: mine }); } }).catch(() => { }); } catch (e) { } }, 9000)); } catch (e) { }
  if (/^#\/(petitsmsg|defsem|partage)/.test(location.hash)) show(location.hash.slice(2).split(/[/?]/)[0]);

  // ---------- v2.136.0 : cadeaux entre amis, enchères d'objets uniques, pass premium, niveaux et prestige ----------
  const CC = { tab: "cad", cad: [], enc: [], err: "", msg: "", t: 0, ld: 0 };
  const ccKey = x => x[0] + ":" + x[1], ccShop = k => SHOP.find(x => x[0] !== "b" && ccKey(x) === k);
  const ccDep = n => Core.set("event.depense", (Core.get("event.depense") || 0) + n);
  const ccRedraw = () => { const k = location.hash.slice(2).split(/[/?]/)[0]; if (k === "cadeaux" || k === "encheres") show(k); };
  const ccLoad = async () => { const me = uidMe(); if (!me || CC.ld) return; CC.ld = 1; CC.t = Date.now();
    try { await uqLoad(); const rd = async () => { CC.cad = (await Cloud.rest("GET", "cadeaux?select=id,de,vers,genre,pieces,objet,pris,created_at&order=created_at.desc&limit=40")) || []; CC.enc = (await Cloud.rest("GET", "encheres?select=id,unique_id,vendeur,depart,offre,meilleur,fin,statut,paye,encaisse&order=fin.desc&limit=80")) || []; }; await rd();
      let ch = false; for (const e of CC.enc.filter(x => x.statut === "ouverte" && new Date(x.fin) <= Date.now())) { try { await Cloud.rest("POST", "rpc/enchere_cloturer", { p_id: e.id }); ch = true; } catch (er) { } }
      if (ch) { await rd(); await uqLoad(); }
      for (const e of CC.enc.filter(x => x.statut === "vendue" && ((x.meilleur === me && !x.paye) || (x.vendeur === me && !x.encaisse)))) { try { const n = Number(await Cloud.rest("POST", "rpc/enchere_regler", { p_id: e.id })) || 0; if (n < 0) { ccDep(-n); if (e.meilleur === me) e.paye = true; CC.msg = "🔨 Enchère gagnée ! " + (-n) + " 🪙 payées."; } else if (n > 0) { gagner(n); e.encaisse = true; CC.msg = "💰 Objet vendu : +" + n + " 🪙"; } try { majChip(); } catch (er) { } } catch (er) { } }
      CC.err = ""; }
    catch (e) { CC.err = /cadeaux|encheres|PGRST205|42P01|404/.test(String(e.message || e)) ? "Cette fonction n’est pas encore activée sur le serveur." : "Chargement impossible : réessaie dans un instant."; }
    CC.ld = 0; ccRedraw(); };
  const ccHead = t => { const me = uidMe(); if (me && Date.now() - CC.t > 20000) ccLoad(); return `<section class="card"><h2>${t}</h2><p style="text-align:center;font-size:20px"><b>${pieces()}</b> 🪙</p>${CC.msg ? `<p style="text-align:center"><b>${E(CC.msg)}</b></p>` : ""}${CC.err ? `<p><b>${E(CC.err)}</b></p>` : ""}${me ? "" : `<p>Connecte-toi à ton compte pour utiliser cette fonction. <a href="#/compte">👥 Me connecter</a></p>`}</section>`; };
  // --- cadeaux
  PAGES.cadeaux = () => { const me = uidMe(), h = ccHead("🎁 Cadeaux entre amis"); if (!me) return h; const amis = amisOk(), recus = CC.cad.filter(c => c.vers === me && !c.pris), env = CC.cad.filter(c => c.de === me).slice(0, 6), O = objs().filter(dispoX);
    const nom = c => c.genre === "pieces" ? c.pieces + " 🪙" : (ccShop(c.objet) ? ccShop(c.objet)[2] + " " + ccShop(c.objet)[3] : "un objet");
    return h + `<section class="card"><h3>Cadeaux reçus</h3>${recus.length ? recus.map(c => `<p>${E(avDe(c.de))} <b>${E(nomDe(c.de))}</b> t’offre <b>${E(nom(c))}</b><br><button class="btn main" style="width:auto" data-x="eccad" data-i="${E(c.id)}">🎁 Ouvrir</button></p>`).join("") : "<p>Aucun cadeau en attente.</p>"}</section>
      <section class="card"><h3>Offrir à un ami</h3>${amis.length ? `<select id="ecami">${amis.map(u => `<option value="${E(u)}">${E(nomDe(u))}</option>`).join("")}</select>
      <p>Des pièces :</p><p style="display:flex;gap:6px;flex-wrap:wrap">${[10, 25, 50, 100, 200].map(n => `<button class="btn" style="width:auto" data-x="ecoff" data-g="pieces" data-n="${n}" ${pieces() >= n ? "" : "disabled"}>${n} 🪙</button>`).join("")}</p>
      <p>Un objet de la boutique (tu le paies) :</p><select id="ecobj">${O.map(x => `<option value="${E(ccKey(x))}">${E(x[2] + " " + x[3] + " — " + x[4] + " 🪙")}</option>`).join("")}</select><button class="btn main" data-x="ecoff" data-g="objet">Offrir cet objet</button><p class="hint">3 cadeaux par jour maximum. Si ton ami a déjà l’objet, il reçoit sa valeur en pièces.</p>` : "<p>Ajoute d’abord un ami dans <a href=\"#/amis\">Amis et duels</a>.</p>"}</section>
      ${env.length ? `<section class="card"><h3>Mes derniers cadeaux</h3>${env.map(c => `<p>${E(nomDe(c.vers))} : ${E(nom(c))} ${c.pris ? "✅ ouvert" : "⏳"}</p>`).join("")}</section>` : ""}`; };
  enrobe("cadeaux"); GROUPES[1][1].push(["cadeaux", "🎁", "Cadeaux entre amis"]);
  // --- enchères
  const ccLeft = f => { const s = Math.max(0, Math.round((new Date(f) - Date.now()) / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? h + " h " + m + " min" : m + " min"; };
  const ccMin = e => e.meilleur ? e.offre + Math.max(1, Math.ceil(e.offre * 0.05)) : e.depart;
  PAGES.encheres = () => { const me = uidMe(), h = ccHead("🔨 Enchères d’objets uniques"); if (!me) return h; const ouv = CC.enc.filter(e => e.statut === "ouverte" && new Date(e.fin) > Date.now()), mine = UQ.all.filter(u => u.owner === me && !CC.enc.some(e => e.unique_id === u.id && e.statut === "ouverte")), fin = CC.enc.filter(e => e.statut === "vendue" && (e.vendeur === me || e.meilleur === me)).slice(0, 6);
    return h + `<section class="card"><h3>Enchères en cours (${ouv.length})</h3>${ouv.length ? ouv.map(e => { const u = uObj(e.unique_id), min = ccMin(e), moi = e.vendeur === me; return `<p>${E(uNom(u))}<br><small>Vendeur : ${E(nomDe(e.vendeur))} · ${e.meilleur ? "offre actuelle <b>" + e.offre + " 🪙</b> (" + (e.meilleur === me ? "toi" : E(nomDe(e.meilleur))) + ")" : "départ <b>" + e.depart + " 🪙</b>"} · reste ${ccLeft(e.fin)}</small>${moi ? "<br><small>C’est ton objet.</small>" : `<br><input id="ecm${E(e.id)}" type="number" min="${min}" value="${min}" style="width:110px"> <button class="btn main" style="width:auto" data-x="ecmiser" data-i="${E(e.id)}" ${pieces() >= min ? "" : "disabled"}>Miser</button>`}</p>`; }).join("") : "<p>Aucune enchère pour le moment.</p>"}<p class="hint">Chaque nouvelle offre doit dépasser la précédente d’au moins 5 %. Une offre dans les 5 dernières minutes prolonge l’enchère. Le gagnant paie à la fin ; le vendeur reçoit 95 % (5 % de frais).</p></section>
      <section class="card"><h3>Vendre un de mes objets uniques</h3>${mine.length ? `<select id="ecu">${mine.map(u => `<option value="${E(u.id)}">${E(uNom(u))}</option>`).join("")}</select><input id="ecd" type="number" min="10" max="5000" value="100" placeholder="Mise de départ"><select id="ech"><option value="6">6 heures</option><option value="12">12 heures</option><option value="24" selected>24 heures</option><option value="48">48 heures</option></select><button class="btn main" data-x="ecnew">Mettre aux enchères</button>` : "<p>Tu n’as aucun objet unique à vendre (voir <a href=\"#/uniques\">Objets uniques</a>).</p>"}</section>
      ${fin.length ? `<section class="card"><h3>Dernières ventes</h3>${fin.map(e => `<p>${E(uNom(uObj(e.unique_id)))} : ${e.offre} 🪙 · ${e.meilleur === me ? "acheté" : "vendu"}</p>`).join("")}</section>` : ""}`; };
  enrobe("encheres"); GROUPES[1][1].push(["encheres", "🔨", "Enchères d’objets"]);
  onClick(async ev => { const b = ev.target.closest('[data-x^="ec"]'); if (!b) return; const x = b.dataset.x, me = uidMe(), v = id => { const o = document.getElementById(id); return o ? String(o.value || "").trim() : ""; }; CC.msg = "";
    try {
      if (x === "ecoff") { const u = v("ecami"); if (!u) return; const g = b.dataset.g; let n = 0, ob = null;
        if (g === "pieces") { n = Number(b.dataset.n); if (pieces() < n) return; } else { ob = ccShop(v("ecobj")); if (!ob || pieces() < ob[4]) { CC.msg = "Pas assez de pièces."; show("cadeaux"); return; } }
        await Cloud.rest("POST", "rpc/offrir_cadeau", { p_vers: u, p_genre: g, p_pieces: n, p_objet: ob ? ccKey(ob) : null }); ccDep(g === "pieces" ? n : ob[4]); try { majChip(); } catch (e) { } CC.msg = "🎁 Cadeau envoyé à " + nomDe(u) + " !"; CC.t = 0; await ccLoad(); show("cadeaux"); return; }
      if (x === "eccad") { const c = CC.cad.find(q => q.id === b.dataset.i); if (!c || c.vers !== me || c.pris) return; const r = await Cloud.rest("POST", "rpc/cadeau_prendre", { p_id: c.id }); const g = Array.isArray(r) ? r[0] : r; if (!g || !g.id) { CC.msg = "Déjà ouvert."; await ccLoad(); show("cadeaux"); return; }
        if (g.genre === "pieces") { gagner(g.pieces); CC.msg = "🎉 +" + g.pieces + " 🪙 de " + nomDe(g.de); } else { const o = ccShop(g.objet); if (!o) CC.msg = "Cet objet n’existe plus."; else if (aDeja(o)) { gagner(o[4]); CC.msg = "Tu l’avais déjà : +" + o[4] + " 🪙 à la place."; } else { Core.set("event.achats", [...(Core.get("event.achats") || []), ccKey(o)]); CC.msg = "🎉 Tu as reçu : " + o[2] + " " + o[3] + " !"; } }
        c.pris = true; try { confetti(); majChip(); } catch (e) { } show("cadeaux"); return; }
      if (x === "ecmiser") { const e = CC.enc.find(q => q.id === b.dataset.i), m = Math.floor(Number(v("ecm" + b.dataset.i))); if (!e || !m) return; if (m > pieces()) { CC.msg = "Pas assez de pièces."; show("encheres"); return; } await Cloud.rest("POST", "rpc/enchere_miser", { p_id: e.id, p_montant: m }); CC.msg = "✅ Offre de " + m + " 🪙 enregistrée."; CC.t = 0; await ccLoad(); show("encheres"); return; }
      if (x === "ecnew") { const u = v("ecu"), d = Math.floor(Number(v("ecd"))), hh = Number(v("ech")); if (!u || !(d >= 10)) { CC.msg = "Mise de départ : 10 pièces minimum."; show("encheres"); return; } await Cloud.rest("POST", "rpc/enchere_creer", { p_unique: u, p_depart: d, p_heures: hh }); CC.msg = "🔨 Enchère lancée !"; CC.t = 0; await ccLoad(); show("encheres"); return; }
    } catch (e) { CC.msg = "Action impossible : " + String((e && e.message) || e).replace(/^.*?:\s*/, "").slice(0, 120); CC.ld = 0; const k = location.hash.slice(2).split(/[/?]/)[0]; if (PAGES[k]) show(k); } });
  try { window.addEventListener("load", () => setTimeout(() => { if (uidMe()) ccLoad(); }, 11000)); } catch (e) { }
  // --- pass premium de saison (en plus du pass gratuit du mois)
  MOIS.forEach(m => { if (!TITRES.some(t => t[0] === "Premium " + m)) TITRES.push(["Premium " + m, 999]); }); TITRES.sort((a, b) => a[1] - b[1]);
  const PREMP = 800, premSt = () => { const p = Core.get("event.passp") || {}; return p.s === seasonId() ? p : { s: seasonId(), buy: 0, done: [] }; };
  const premRec = i => { const r = PASS[i][1] * 2; return i === 4 ? { c: r, obj: x => x[4] <= 300, txt: "+ 1 objet" } : i === PASS.length - 1 ? { c: r, obj: x => x[4] >= 300, txt: "+ 1 objet rare + titre « Premium »" } : { c: r, txt: "" }; };
  { const pc = PAGES.collection; PAGES.collection = function () { let h = pc.apply(this, arguments); if (CL.tab !== "pass") return h; const st = premSt(), xp = passXp();
    h += `<section class="card"><h2>⭐ Pass premium de ${MOIS[NOW().getMonth()]}</h2>${st.buy ? `<p class="hint">Premium actif : les paliers ci-dessous s’ajoutent aux récompenses du pass gratuit.</p>` : `<p>Débloque une 2e piste de récompenses doubles (et des objets) pour ce mois.</p><button class="btn main" data-x="nvprem" ${pieces() >= PREMP ? "" : "disabled"}>Activer le premium · ${PREMP} 🪙</button>`}
      ${PASS.map(([s], i) => { const r = premRec(i), ok = st.buy && xp >= s, pris = st.done.includes(i); return `<p style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span>${pris ? "✅" : ok ? "🎁" : "🔒"} Palier ${i + 1} · ${s} parties<br><small>+${r.c} 🪙 ${r.txt}</small></span><button class="btn ${ok && !pris ? "main" : ""}" style="width:auto" data-x="nvpp" data-i="${i}" ${ok && !pris ? "" : "disabled"}>${pris ? "Reçu" : "Récupérer"}</button></p>`; }).join("")}</section>`; return h; }; }
  // --- niveaux et prestige
  const NV = { msg: "" }, NVMAX = 20, xpN = n => 30 * n * (n + 1) / 2;
  const nvEt = () => { const p = Core.get("event.nvl") || {}; return { p: Number(p.p) || 0, base: Number(p.base) || 0, got: Array.isArray(p.got) ? p.got : [] }; };
  const nvXpTot = () => { const k = Core.norm(((Core.me && Core.me()) || {}).nom || ""); let x = 0; finis().forEach(p => { x += 10; try { const i = (p.joueurs || []).findIndex(n => Core.norm(n) === k); if (i >= 0 && Core.leaders(p).includes(i)) x += 25; } catch (e) { } }); return x; };
  const nvLvl = xp => { let n = 0; while (n < NVMAX && xp >= xpN(n + 1)) n++; return n; };
  const prestigeN = () => nvEt().p;
  PAGES.niveaux = () => { const e = nvEt(), tot = nvXpTot(), xp = Math.max(0, tot - e.base), n = nvLvl(xp), nx = n < NVMAX ? xpN(n + 1) : xpN(NVMAX), pr = n < NVMAX ? Math.round((xp - xpN(n)) * 100 / (nx - xpN(n))) : 100;
    return `<section class="card"><h2>⭐ Niveaux et prestige</h2>${NV.msg ? `<p style="text-align:center"><b>${E(NV.msg)}</b></p>` : ""}<p style="text-align:center;font-size:22px">Niveau <b>${n}</b> / ${NVMAX} ${e.p ? "· " + "⭐".repeat(Math.min(e.p, 10)) + " prestige " + e.p : ""}</p><div style="background:#0003;border-radius:8px;height:12px;overflow:hidden"><div style="width:${pr}%;height:12px;background:linear-gradient(90deg,#8b5cf6,#ec4899)"></div></div><p class="hint">${xp} XP${n < NVMAX ? " · prochain niveau à " + nx + " XP" : ""}. Chaque partie terminée rapporte 10 XP, +25 XP si tu la gagnes.</p></section>
      <section class="card"><h3>Récompenses de niveau</h3>${Array.from({ length: NVMAX }, (_, i) => i + 1).map(l => { const ok = n >= l, pris = e.got.includes(l); return `<p style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span>${pris ? "✅" : ok ? "🎁" : "🔒"} Niveau ${l}<br><small>+${l * 10} 🪙</small></span><button class="btn ${ok && !pris ? "main" : ""}" style="width:auto" data-x="nvlv" data-l="${l}" ${ok && !pris ? "" : "disabled"}>${pris ? "Reçu" : "Récupérer"}</button></p>`; }).join("")}</section>
      <section class="card"><h3>⭐ Prestige</h3><p>Au niveau ${NVMAX}, passe en prestige : ton niveau repart à zéro, tu gagnes une étoile visible sur ton profil, <b>${1000 + e.p * 500} 🪙</b> et le titre « Prestige ${e.p + 1} ». Tes objets et pièces sont conservés.</p><button class="btn main" data-x="nvpres" ${n >= NVMAX && e.p < 10 ? "" : "disabled"}>${e.p >= 10 ? "Prestige maximum" : "Passer en prestige " + (e.p + 1)}</button></section>`; };
  for (let i = 1; i <= 10; i++) if (!TITRES.some(t => t[0] === "Prestige " + i)) TITRES.push(["Prestige " + i, 999]); TITRES.sort((a, b) => a[1] - b[1]);
  enrobe("niveaux"); GROUPES[1][1].push(["niveaux", "⭐", "Niveaux et prestige"]);
  { const ep = window.EvPub; window.EvPub = () => { const o = ep(); o.pres = prestigeN(); return o; }; }
  onClick(ev => { const b = ev.target.closest('[data-x^="nv"]'); if (!b) return; const x = b.dataset.x; NV.msg = ""; const fin2 = (page, m) => { NV.msg = m; CL.msg = m; try { confetti(); majChip(); } catch (e) { } show(page); };
    if (x === "nvlv") { const l = Number(b.dataset.l), e = nvEt(), n = nvLvl(Math.max(0, nvXpTot() - e.base)); if (!(l >= 1 && l <= NVMAX) || n < l || e.got.includes(l)) return; Core.set("event.nvl", { ...e, got: [...e.got, l] }); const gn = ecoMul("niveaux", l * 10); gagner(gn); fin2("niveaux", "🎉 Niveau " + l + " : +" + gn + " 🪙"); return; }
    if (x === "nvpres") { const e = nvEt(), tot = nvXpTot(); if (nvLvl(Math.max(0, tot - e.base)) < NVMAX || e.p >= 10) return; const gain = 1000 + e.p * 500; Core.set("event.nvl", { p: e.p + 1, base: tot, got: [] }); gagner(gain); const k = "t:Prestige " + (e.p + 1), a = Core.get("event.achats") || []; if (!a.includes(k)) Core.set("event.achats", [...a, k]); try { Cloud.pushProfile(true); } catch (er) { } fin2("niveaux", "⭐ Prestige " + (e.p + 1) + " ! +" + gain + " 🪙"); return; }
    if (x === "nvprem") { if (premSt().buy || pieces() < PREMP) return; ccDep(PREMP); Core.set("event.passp", { s: seasonId(), buy: 1, done: [] }); fin2("collection", "⭐ Premium activé !"); return; }
    if (x === "nvpp") { const i = Number(b.dataset.i), st = premSt(); if (!st.buy || !PASS[i] || st.done.includes(i) || passXp() < PASS[i][0]) return; const r = premRec(i); Core.set("event.passp", { ...st, done: [...st.done, i] }); gagner(r.c); let m = "🎉 Premium palier " + (i + 1) + " : +" + r.c + " 🪙";
      if (r.obj) { const L = objs().filter(y => !aDeja(y) && dispoX(y) && r.obj(y)); if (L.length) { const g = L[rnd(L.length)]; Core.set("event.achats", [...(Core.get("event.achats") || []), g[0] + ":" + g[1]]); m += " + " + g[2] + " " + g[3]; } }
      if (i === PASS.length - 1) { const k = "t:Premium " + MOIS[NOW().getMonth()], a = Core.get("event.achats") || []; if (!a.includes(k)) Core.set("event.achats", [...a, k]); }
      fin2("collection", m); } });
  if (/^#\/(cadeaux|encheres|niveaux)/.test(location.hash)) show(location.hash.slice(2).split(/[/?]/)[0]);

  // ---------- v2.137.0 : tutoriel guidé, statistiques en graphiques, export CSV et sauvegarde automatique (admin) ----------
  const dlFile = (txt, name, type) => { const u = URL.createObjectURL(new Blob([txt], { type: type || "text/plain;charset=utf-8" })), a = document.createElement("a"); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
  // --- tutoriel guidé
  const TUS = [["👋", "Bienvenue sur ScoreMaster", "Compte les points de tes parties de cartes et de jeux de société, sans papier ni calculatrice. Ce petit tour dure une minute.", ""], ["➕", "Créer une partie", "Depuis l’accueil, choisis un jeu, ajoute les joueurs et commence. Les manches s’additionnent toutes seules et le classement se met à jour.", "#/"], ["📝", "Noter les scores", "À chaque manche, saisis le score de chacun. Tu peux corriger une manche, reprendre une partie en cours ou la terminer quand tu veux.", ""], ["🎮", "Jouer dans l’appli", "Plusieurs jeux sont jouables directement : Puissance 4, Dames, Échecs, Bataille navale, Mastermind… seul contre l’IA ou à deux.", "#/jeux"], ["🪙", "Pièces et boutique", "Chaque partie terminée rapporte des pièces. Dépense-les dans la boutique : cadres, titres, ambiances, coffres mystère.", "#/boutique"], ["👥", "Amis et duels", "Ajoute des amis, lance des duels, envoie des petits messages, offre des cadeaux et compare vos classements de la semaine.", "#/amis"], ["📈", "Tes statistiques", "Retrouve tes parties, victoires et jeux préférés en graphiques, et partage tes résultats en image.", "#/graphiques"], ["✨", "À toi de jouer !", "Tout le reste se trouve dans le menu « Plus ». Tu peux relancer ce tutoriel quand tu veux depuis Plus › Tutoriel.", "#/plus"]];
  const tuClose = fin => { const o = document.getElementById("evtuto"); if (o) o.remove(); if (fin) { try { Core.set("tuto.vu", 1); } catch (e) { } } };
  const tuShow = i => { i = Math.max(0, Math.min(TUS.length - 1, i)); const s = TUS[i]; let o = document.getElementById("evtuto"); if (!o) { o = document.createElement("div"); o.id = "evtuto"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); o.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;padding:16px"; document.body.appendChild(o); }
    o.dataset.i = i; o.innerHTML = `<div style="background:var(--card,#1e1b4b);color:var(--fg,#fff);max-width:380px;width:100%;border-radius:18px;padding:22px;text-align:center;box-shadow:0 12px 40px #000a"><div style="font-size:54px">${s[0]}</div><h2 style="margin:8px 0">${E(s[1])}</h2><p>${E(s[2])}</p><p aria-hidden="true">${TUS.map((_, k) => `<span style="display:inline-block;width:9px;height:9px;border-radius:50%;margin:0 3px;background:${k === i ? "#a78bfa" : "#8886"}"></span>`).join("")}</p>
      <p style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">${i ? `<button class="btn" style="width:auto" data-tu="prev">← Précédent</button>` : ""}<button class="btn main" style="width:auto" data-tu="${i === TUS.length - 1 ? "fin" : "next"}">${i === TUS.length - 1 ? "Terminer ✅" : "Suivant →"}</button></p>
      <p style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">${s[3] ? `<button class="btn" style="width:auto" data-tu="go" data-h="${E(s[3])}">👉 Voir cette page</button>` : ""}<button class="btn" style="width:auto" data-tu="skip">Passer le tutoriel</button></p></div>`; };
  document.addEventListener("click", ev => { const b = ev.target.closest && ev.target.closest("[data-tu],[data-x=tustart]"); if (!b) return; if (b.dataset.x === "tustart") { tuShow(0); return; } const o = document.getElementById("evtuto"), i = o ? Number(o.dataset.i) || 0 : 0, k = b.dataset.tu;
    if (k === "next") tuShow(i + 1); else if (k === "prev") tuShow(i - 1); else if (k === "fin" || k === "skip") tuClose(true); else if (k === "go") { tuClose(true); location.hash = b.dataset.h; } });
  document.addEventListener("keydown", ev => { if (ev.key === "Escape" && document.getElementById("evtuto")) tuClose(true); });
  PAGES.tuto = () => `<section class="card"><h2>🎓 Tutoriel</h2><p>Un petit tour guidé de l’appli en ${TUS.length} étapes.</p><button class="btn main" data-x="tustart">▶️ Lancer le tutoriel</button>${Core.get("tuto.vu") ? `<p class="hint">Tu as déjà vu le tutoriel.</p>` : ""}</section><section class="card"><h3>Aide rapide</h3>${TUS.slice(1, -1).map(s => `<p>${s[0]} <b>${E(s[1])}</b><br><small>${E(s[2])}</small></p>`).join("")}</section>`;
  enrobe("tuto"); GROUPES[1][1].push(["tuto", "🎓", "Tutoriel"]);
  try { window.addEventListener("load", () => setTimeout(() => { try { if (!Core.get("tuto.vu") && !admin() && !/^#\/admin/.test(location.hash) && !(Core.hist || []).length && !document.getElementById("evtuto")) tuShow(0); } catch (e) { } }, 2500)); } catch (e) { }
  // --- statistiques en graphiques
  const GRS = { per: 90 };
  const grSvgBars = (d, ar) => { const w = 320, h = 130, mx = Math.max(1, ...d.map(x => x.v)), bw = w / d.length; return `<svg viewBox="0 0 ${w} ${h + 24}" style="width:100%;max-width:440px;display:block;margin:auto" role="img" aria-label="${E(ar)}">${d.map((x, i) => { const bh = Math.round(x.v / mx * h); return `<rect x="${i * bw + 4}" y="${h - bh}" width="${bw - 8}" height="${Math.max(bh, x.v ? 2 : 0)}" rx="4" fill="#8b5cf6"/><text x="${i * bw + bw / 2}" y="${h - bh - 4}" text-anchor="middle" font-size="11" fill="currentColor">${x.v || ""}</text><text x="${i * bw + bw / 2}" y="${h + 16}" text-anchor="middle" font-size="10" fill="currentColor">${E(x.l)}</text>`; }).join("")}</svg>`; };
  const grHBars = d => { const mx = Math.max(1, ...d.map(x => x.v)); return d.map(x => `<p style="margin:6px 0"><span style="display:flex;justify-content:space-between"><span>${E(x.l)}</span><b>${x.v}</b></span><span style="display:block;background:#8883;border-radius:6px;height:10px;overflow:hidden"><span style="display:block;width:${Math.round(x.v * 100 / mx)}%;height:10px;background:linear-gradient(90deg,#8b5cf6,#ec4899)"></span></span></p>`).join(""); };
  const grLine = (d, ar) => { const w = 320, h = 120, n = d.length, px = i => 20 + i * (w - 40) / Math.max(1, n - 1), py = v => 8 + h - v * h / 100, pts = d.map((x, i) => x.v == null ? null : [px(i), py(x.v)]); const seg = pts.filter(Boolean).map(p => p.join(",")).join(" ");
    return `<svg viewBox="0 0 ${w} ${h + 30}" style="width:100%;max-width:440px;display:block;margin:auto" role="img" aria-label="${E(ar)}"><line x1="20" y1="${py(50)}" x2="${w - 10}" y2="${py(50)}" stroke="#8885" stroke-dasharray="3 3"/><text x="2" y="${py(50) + 3}" font-size="9" fill="currentColor">50%</text>${seg ? `<polyline points="${seg}" fill="none" stroke="#ec4899" stroke-width="3" stroke-linejoin="round"/>` : ""}${d.map((x, i) => (x.v == null ? "" : `<circle cx="${px(i)}" cy="${py(x.v)}" r="4" fill="#ec4899"/><text x="${px(i)}" y="${py(x.v) - 8}" text-anchor="middle" font-size="10" fill="currentColor">${x.v}%</text>`) + `<text x="${px(i)}" y="${h + 24}" text-anchor="middle" font-size="10" fill="currentColor">${E(x.l)}</text>`).join("")}</svg>`; };
  const grIssue = p => { try { if (!p.joueurs || p.joueurs.length < 2 || !(p.manches || []).length) return null; const k = Core.norm(((Core.me && Core.me()) || {}).nom || ""), i = p.joueurs.findIndex(n => Core.norm(n) === k); if (i < 0) return null; const L = Core.leaders(p); return L.includes(i) ? (L.length === 1 ? "v" : "e") : "d"; } catch (e) { return null; } };
  let grLoaded = 0;
  PAGES.graphiques = () => { if (!grLoaded) { grLoaded = 1; refList().then(() => { if (/^#\/graphiques/.test(location.hash)) show("graphiques"); }); }
    const now = NOW().getTime(), all = finis(), lim = GRS.per ? now - GRS.per * 864e5 : 0, L = all.filter(p => new Date(p.date).getTime() >= lim);
    let v = 0, e = 0, d = 0; L.forEach(p => { const r = grIssue(p); if (r === "v") v++; else if (r === "e") e++; else if (r === "d") d++; });
    const jeux = {}; L.forEach(p => { const k = p.jeu || "Partie"; jeux[k] = (jeux[k] || 0) + 1; }); const top = Object.entries(jeux).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([l, n]) => ({ l, v: n }));
    const ws0 = wsNow(), sem = Array.from({ length: 8 }, (_, i) => { const t = ws0 - (7 - i) * 7 * 864e5, dt = new Date(t); return { l: String(dt.getDate()).padStart(2, "0") + "/" + String(dt.getMonth() + 1).padStart(2, "0"), v: all.filter(p => { const x = new Date(p.date).getTime(); return x >= t && x < t + 7 * 864e5; }).length }; });
    const mo = Array.from({ length: 6 }, (_, i) => { const dt = new Date(NOW().getFullYear(), NOW().getMonth() - (5 - i), 1), a = dt.getFullYear(), m = dt.getMonth(); let j = 0, w = 0; all.forEach(p => { const x = new Date(p.date); if (x.getFullYear() === a && x.getMonth() === m) { const r = grIssue(p); if (r) { j++; if (r === "v") w++; } } }); return { l: MOIS[m].slice(0, 4) + ".", v: j ? Math.round(w * 100 / j) : null }; });
    const tot = v + e + d, pct = tot ? Math.round(v * 100 / tot) : 0, per = [[30, "30 jours"], [90, "90 jours"], [0, "Tout"]];
    return `<section class="card"><h2>📈 Mes statistiques</h2><p style="display:flex;gap:6px;flex-wrap:wrap">${per.map(([k, t]) => `<button class="btn ${GRS.per === k ? "main" : ""}" style="width:auto" data-x="grper" data-k="${k}">${t}</button>`).join("")}</p>
      <p style="display:flex;justify-content:space-around;text-align:center"><span><b style="font-size:26px">${L.length}</b><br><small>parties</small></span><span><b style="font-size:26px">${v}</b><br><small>victoires</small></span><span><b style="font-size:26px">${tot ? pct + " %" : "–"}</b><br><small>réussite</small></span></p>
      ${tot ? `<div style="display:flex;height:16px;border-radius:8px;overflow:hidden" role="img" aria-label="${v} victoires, ${e} égalités, ${d} défaites"><span style="width:${v * 100 / tot}%;background:#22c55e"></span><span style="width:${e * 100 / tot}%;background:#eab308"></span><span style="width:${d * 100 / tot}%;background:#ef4444"></span></div><p class="hint">🟢 ${v} victoires · 🟡 ${e} égalités · 🔴 ${d} défaites</p>` : `<p class="hint">Les victoires comptent les parties à plusieurs où ton nom figure parmi les joueurs.</p>`}</section>
      <section class="card"><h3>Parties par semaine</h3>${grSvgBars(sem, "Parties par semaine sur 8 semaines")}</section>
      <section class="card"><h3>Taux de victoire par mois</h3>${grLine(mo, "Taux de victoire par mois")}</section>
      <section class="card"><h3>Jeux les plus joués</h3>${top.length ? grHBars(top) : "<p>Aucune partie sur cette période.</p>"}<p><a href="#/partage">📤 Partager un résultat en image</a></p></section>`; };
  enrobe("graphiques"); GROUPES[1][1].push(["graphiques", "📈", "Mes statistiques"]);
  onClick(ev => { const b = ev.target.closest('[data-x="grper"]'); if (!b) return; GRS.per = Number(b.dataset.k) || 0; show("graphiques"); });
  // --- admin : export CSV et sauvegardes automatiques
  const SNK = "sm_adm_snaps", SNA = "sm_adm_snapauto", EXA = { msg: "" };
  const snList = () => { try { const l = JSON.parse(localStorage.getItem(SNK)); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
  const snAuto = () => { try { return localStorage.getItem(SNA) !== "0"; } catch (e) { return true; } };
  const snMake = auto => { const ev = {}; CLES.forEach(k => { const v = Core.get("event." + k); if (v !== undefined && v !== null) ev[k] = v; }); let tpl = null; try { tpl = JSON.parse(localStorage.getItem("sm_adm_tpl")); } catch (e) { }
    const l = snList(); l.push({ at: Date.now(), auto: !!auto, ev, tpl }); while (l.length > 7) l.shift(); try { localStorage.setItem(SNK, JSON.stringify(l)); return true; } catch (e) { l.splice(0, l.length - 2); try { localStorage.setItem(SNK, JSON.stringify(l)); return true; } catch (e2) { return false; } } };
  const snApply = s => { let n = 0; if (s && s.ev && typeof s.ev === "object") Object.keys(s.ev).filter(k => CLES.includes(k) && Object.prototype.hasOwnProperty.call(s.ev, k)).forEach(k => { const v = propre(k, s.ev[k]); if (v !== null) { Core.set("event." + k, v); n++; } }); if (s && Array.isArray(s.tpl)) { try { localStorage.setItem("sm_adm_tpl", JSON.stringify(s.tpl.slice(0, 30).map(t => [String(t[0]).slice(0, 60), String(t[1]).slice(0, 600)]))); } catch (e) { } } return n; };
  const exParties = () => { const sh = (typeof Cloud !== "undefined" && Cloud.sh && Array.isArray(Cloud.sh.parties)) ? Cloud.sh.parties : [], seen = new Set();
    return [...(Core.hist || []), ...sh].filter(p => p && p.id && Array.isArray(p.joueurs) && !seen.has(p.id) && seen.add(p.id)); };
  const exCsvParties = () => { const H = ["Date", "Jeu", "Mode", "Terminée", "Joueurs", "Scores totaux", "Gagnant", "Manches"]; const rows = exParties().sort((a, b) => new Date(a.date) - new Date(b.date)).map(p => { let tot = [], g = ""; try { tot = Core.totals(p); g = (Core.leaders(p) || []).map(i => p.joueurs[i]).join(" / "); } catch (e) { } return [p.date, p.jeu || "", p.mode || "", p.fini ? "oui" : "non", p.joueurs.join(" | "), tot.join(" | "), p.fini ? g : "", (p.manches || []).length]; });
    return "\ufeff" + [H, ...rows].map(r => r.map(csvCell).join(";")).join("\r\n"); };
  const exCsvJoueurs = () => { const H = ["Pseudo", "Parties", "Victoires", "Niveau", "Mis à jour"]; const rows = (Cloud.board || []).map(p => { const s = p.stats || {}; return [p.pseudo || "", ((s.cartes || {}).jouees || 0) + ((s.autres || {}).jouees || 0), ((s.cartes || {}).victoires || 0) + ((s.autres || {}).victoires || 0), s.lvl || "", p.updated_at || ""]; }); return "\ufeff" + [H, ...rows].map(r => r.map(csvCell).join(";")).join("\r\n"); };
  const exCsvEco = () => { const o = (Core.get("event.achats") || []), H = ["Pièces gagnées (événements)", "Pièces dépensées", "Solde", "Objets possédés"]; return "\ufeff" + [H, [Core.get("event.gain") || 0, Core.get("event.depense") || 0, pieces(), o.length]].map(r => r.map(csvCell).join(";")).join("\r\n"); };
  const exPage = () => { const l = snList(), fm = t => new Date(t).toLocaleString("fr-FR");
    return backA + `<section class="card"><h1>💾 Export et sauvegardes</h1>${EXA.msg ? `<p><b>${E(EXA.msg)}</b></p>` : ""}<p class="hint">Les fichiers CSV s’ouvrent dans Excel (séparateur « ; »).</p>
      <p><button class="btn" data-x="dxcsv" data-k="parties">📄 Parties (${exParties().length})</button> <button class="btn" data-x="dxcsv" data-k="joueurs">📄 Joueurs publics (${(Cloud.board || []).length})</button> <button class="btn" data-x="dxcsv" data-k="eco">📄 Mon économie</button></p></section>
      <section class="card"><h2>Sauvegardes automatiques</h2><p class="hint">Une copie des données d’événements (et de tes réponses types) est gardée sur cet appareil, au plus une par jour quand tu ouvres l’appli en mode admin. Les 7 dernières sont conservées.</p>
      <p><label><input type="checkbox" id="dxauto" ${snAuto() ? "checked" : ""}> Sauvegarde automatique</label> <button class="btn main" style="width:auto" data-x="dxnow">💾 Sauvegarder maintenant</button></p>
      ${l.length ? l.map((s, i) => `<p>${fm(s.at)} ${s.auto ? "🤖" : "✋"} · ${Object.keys(s.ev || {}).length} éléments<br><button class="btn" style="width:auto" data-x="dxdl" data-i="${i}">⬇️ Télécharger</button> <button class="btn danger" style="width:auto" data-x="dxrest" data-i="${i}">↩️ Restaurer</button> <button class="btn" style="width:auto" data-x="dxdel" data-i="${i}">🗑️</button></p>`).reverse().join("") : "<p>Aucune sauvegarde pour le moment.</p>"}</section>`; };
  onClick(async ev => { const b = ev.target.closest('[data-x^="dx"]'), c = ev.target.closest("#dxauto"); if (!admin()) return; if (c) { try { localStorage.setItem(SNA, c.checked ? "1" : "0"); } catch (e) { } return; } if (!b) return; const x = b.dataset.x, i = Number(b.dataset.i); EXA.msg = "";
    if (x === "dxcsv") { const k = b.dataset.k, d = new Date().toISOString().slice(0, 10); dlFile(k === "parties" ? exCsvParties() : k === "joueurs" ? exCsvJoueurs() : exCsvEco(), "scoremaster-" + k + "-" + d + ".csv", "text/csv;charset=utf-8"); jrn("📄 Export CSV : " + k); EXA.msg = "Fichier créé."; redrawAdm(); return; }
    if (x === "dxnow") { EXA.msg = snMake(false) ? "✅ Sauvegarde créée." : "Espace insuffisant sur cet appareil."; jrn("💾 Sauvegarde manuelle"); redrawAdm(); return; }
    const l = snList(), s = l[i]; if (!s) return;
    if (x === "dxdl") { dlFile(JSON.stringify(s), "scoremaster-sauvegarde-" + new Date(s.at).toISOString().slice(0, 10) + ".json", "application/json"); return; }
    if (x === "dxrest") { if (!confirm("Remplacer les données d’événements actuelles par cette sauvegarde ?")) return; const n = snApply(s); jrn("↩️ Sauvegarde restaurée (" + n + ")"); EXA.msg = "✅ Restauré : " + n + " éléments contrôlés."; try { habille(); } catch (e) { } redrawAdm(); return; }
    if (x === "dxdel") { l.splice(i, 1); try { localStorage.setItem(SNK, JSON.stringify(l)); } catch (e) { } redrawAdm(); } });
  try { window.addEventListener("load", () => setTimeout(() => { try { if (admin() && snAuto()) { const l = snList(), last = l.length ? l[l.length - 1].at : 0; if (Date.now() - last > 20 * 36e5) snMake(true); } } catch (e) { } }, 5000)); } catch (e) { }
  if (/^#\/(tuto|graphiques)/.test(location.hash)) show(location.hash.slice(2).split(/[/?]/)[0]);

  // ---------- v2.141.0 : parties en direct entre amis (Morpion, Puissance 4) ----------
  const LVE = { rows: [], sel: null, msg: "", busy: false, sig: "" };
  const LVEJ = { morpion: ["❌⭕", "Morpion", () => ({ b: Array(9).fill(-1) })], puissance4: ["🔴🟡", "Puissance 4", () => ({ g: Array(42).fill(-1) })] };
  const lvDraw = () => { if (/^#\/live\/?$/.test(location.hash) && document.getElementById("root")) document.getElementById("root").innerHTML = PAGES.live(); };
  async function lvLoad(force) { const me = uidMe(); if (!me || LVE.busy) return; LVE.busy = true; try { const r = await Cloud.rest("GET", "parties_live?select=*&order=maj.desc&limit=20"); LVE.rows = Array.isArray(r) ? r : []; LVE.err = ""; } catch (e) { LVE.err = "Parties en direct indisponibles (SQL supabase-live.sql à installer ?)."; } LVE.busy = false;
    const sig = LVE.rows.map(x => x.id + x.maj + x.statut).join("|"); if (force || sig !== LVE.sig) { LVE.sig = sig; lvDraw(); } }
  setInterval(() => { if (/^#\/live\/?$/.test(location.hash) && !document.hidden) lvLoad(); }, 2500);
  const lvLines = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const lvWin = (jeu, e, p) => { if (jeu === "morpion") { if (lvLines.some(l => l.every(i => e.b[i] === p))) return p; return e.b.includes(-1) ? null : 2; }
    const g = e.g, at = (r, c) => r < 0 || r > 5 || c < 0 || c > 6 ? -2 : g[r * 7 + c]; for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) if ([0, 1, 2, 3].every(k => at(r + dr * k, c + dc * k) === p)) return p; return g.includes(-1) ? null : 2; };
  const lvMe = r => r.j1 === uidMe() ? 0 : 1;
  const lvBoard = r => { const e = r.etat || {}, mine = r.statut === "en_cours" && r.tour === lvMe(r), cell = (v, i, big) => `<div role="button" tabindex="0" ${mine ? `data-x="lvc" data-i="${i}"` : ""} style="${big ? "aspect-ratio:1;font-size:clamp(22px,9vw,44px)" : "aspect-ratio:1;border-radius:50%;font-size:0"};display:flex;align-items:center;justify-content:center;background:${big ? "#ffffff18;border-radius:12px" : v === 0 ? "#ef4444" : v === 1 ? "#facc15" : "#1d4ed8cc"};cursor:${mine ? "pointer" : "default"}">${big ? (v === 0 ? "❌" : v === 1 ? "⭕" : "") : ""}</div>`;
    if (r.jeu === "morpion") return `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;max-width:340px;margin:10px auto">${(e.b || []).map((v, i) => cell(v, i, true)).join("")}</div>`;
    return `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;max-width:360px;margin:10px auto;background:#1e40af;padding:6px;border-radius:12px">${(e.g || []).map((v, i) => cell(v, i % 7, false)).join("")}</div>`; };
  const lvTxt = r => { const me = lvMe(r), nm = i => i ? r.n2 : r.n1; if (r.statut === "attente") return me === 0 ? "⏳ En attente de la réponse de " + nm(1) : nm(0) + " t’invite !"; if (r.statut === "refusee") return "❌ Invitation refusée"; if (r.statut === "finie") return r.gagnant === 2 ? "🤝 Égalité" : r.gagnant === me ? "🏆 Tu as gagné !" : "😅 " + nm(r.gagnant) + " a gagné"; return r.tour === me ? "🟢 À toi de jouer" : "⌛ Au tour de " + nm(r.tour); };
  PAGES.live = () => { const me = uidMe(), h = lbHead("🎮 Parties en direct"); if (!me) return h; if (!LVE.rows.length && !LVE.busy && !LVE.sig) setTimeout(() => lvLoad(true));
    const amis = amisOk(), cur = LVE.rows.find(x => x.id === LVE.sel);
    if (cur) return h + `<section class="card"><p><a href="#/live" data-x="lvback">← Mes parties</a></p><h3>${LVEJ[cur.jeu][0]} ${LVEJ[cur.jeu][1]} : ${E(cur.n1)} vs ${E(cur.n2)}</h3><p class="big" style="text-align:center">${lvTxt(cur)}</p>${lvBoard(cur)}${cur.statut === "en_cours" ? `<p style="text-align:center"><button class="btn danger" style="width:auto" data-x="lvab" data-id="${E(cur.id)}">🏳️ Abandonner</button></p>` : ""}<p class="hint" style="text-align:center">La partie se met à jour toute seule toutes les 2 secondes.</p></section>`;
    const row = r => `<p style="margin:8px 0"><b>${LVEJ[r.jeu][0]} ${LVEJ[r.jeu][1]}</b> · ${E(r.n1)} vs ${E(r.n2)}<br>${lvTxt(r)}<br>${r.statut === "attente" && lvMe(r) === 1 ? `<button class="btn main" style="width:auto" data-x="lvok" data-id="${E(r.id)}" data-v="1">✅ Accepter</button> <button class="btn" style="width:auto" data-x="lvok" data-id="${E(r.id)}" data-v="0">❌ Refuser</button>` : ""}${r.statut === "en_cours" || r.statut === "finie" ? `<button class="btn" style="width:auto" data-x="lvopen" data-id="${E(r.id)}">${r.statut === "en_cours" ? "▶️ Ouvrir" : "👁️ Voir"}</button>` : ""}</p>`;
    return h + `<section class="card"><h3>Défier un ami</h3>${LVE.err ? `<p>⚠️ ${E(LVE.err)}</p>` : ""}${amis.length ? `<select id="lvami">${amis.map(u => `<option value="${E(u)}">${E(nomDe(u))}</option>`).join("")}</select><select id="lvjeu">${Object.keys(LVEJ).map(k => `<option value="${k}">${LVEJ[k][0]} ${LVEJ[k][1]}</option>`).join("")}</select><button class="btn main" data-x="lvinv">📨 Inviter</button>` : `<p>Ajoute d’abord un ami dans <a href="#/amis">Amis et duels</a>.</p>`}</section>
      <section class="card"><h3>Mes parties</h3>${LVE.rows.length ? LVE.rows.map(row).join("") : "<p>Aucune partie pour le moment.</p>"}<p class="hint">Ne triche pas : les coups sont envoyés par l’appli de chacun.</p></section>`; };
  enrobe("live"); GROUPES[1][1].push(["live", "🎮", "Parties en direct"]);
  document.addEventListener("click", async ev => { const b = ev.target.closest && ev.target.closest('[data-x^="lv"]'); if (!b || !/^#\/live/.test(location.hash)) return; const x = b.dataset.x, id = b.dataset.id, me = uidMe(); if (!me) return;
    try {
      if (x === "lvback") { ev.preventDefault(); LVE.sel = null; return lvDraw(); } if (x === "lvopen") { LVE.sel = id; return lvDraw(); }
      if (x === "lvinv") { const u = (document.getElementById("lvami") || {}).value, j = (document.getElementById("lvjeu") || {}).value; if (!u || !LVEJ[j]) return; await Cloud.rest("POST", "rpc/live_inviter", { p_ami: u, p_jeu: j, p_n1: nomDe(me), p_n2: nomDe(u), p_etat: LVEJ[j][2]() }); toastF("📨 Invitation envoyée"); return lvLoad(true); }
      if (x === "lvok") { await Cloud.rest("POST", "rpc/live_repondre", { p_id: id, p_oui: b.dataset.v === "1" }); if (b.dataset.v === "1") LVE.sel = id; return lvLoad(true); }
      if (x === "lvab") { if (!confirm("Abandonner la partie ?")) return; await Cloud.rest("POST", "rpc/live_abandon", { p_id: id }); return lvLoad(true); }
      if (x === "lvc") { const r = LVE.rows.find(q => q.id === LVE.sel); if (!r || r.statut !== "en_cours" || r.tour !== lvMe(r)) return; const p = lvMe(r), i = Number(b.dataset.i), e = JSON.parse(JSON.stringify(r.etat || {}));
        if (r.jeu === "morpion") { if (e.b[i] !== -1) return; e.b[i] = p; } else { let row = -1; for (let k = 5; k >= 0; k--) if (e.g[k * 7 + i] === -1) { row = k; break; } if (row < 0) return; e.g[row * 7 + i] = p; }
        const w = lvWin(r.jeu, e, p); r.etat = e; r.tour = 1 - r.tour; if (w !== null) { r.statut = "finie"; r.gagnant = w; } lvDraw();
        await Cloud.rest("POST", "rpc/live_jouer", { p_id: r.id, p_etat: e, p_gagnant: w }); return lvLoad(true); }
    } catch (e) { LVE.err = String((e && e.message) || e).slice(0, 120); toastF("⚠️ " + LVE.err); lvLoad(true); } });
  // ---------- v2.142.0 : Lot I — série quotidienne, ligues, trophées, carte de joueur, bonus d'album ----------
  const iJ = d => { d = d || NOW(); const p = n => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };
  const iHier = () => { const d = new Date(NOW().getTime()); d.setDate(d.getDate() - 1); return iJ(d); };
  const iMois = d => (d || NOW()).getFullYear() * 100 + (d || NOW()).getMonth();
  const iMoisPrev = () => { const d = NOW(); return d.getMonth() === 0 ? (d.getFullYear() - 1) * 100 + 11 : d.getFullYear() * 100 + d.getMonth() - 1; };
  const iMesP = () => { const k = Core.norm(((Core.me && Core.me()) || {}).nom || ""); return finis().map(p => { let i = -1, w = false; try { i = (p.joueurs || []).findIndex(n => Core.norm(n) === k); w = i >= 0 && p.joueurs.length > 1 && Core.leaders(p).includes(i); } catch (e) { } const d = new Date(p.date); return i >= 0 && !isNaN(d) ? { jeu: p.jeu, j: iJ(d), m: iMois(d), w } : null; }).filter(Boolean); };
  const iDbl = (n, src) => { const b = src ? ecoMul(src, n) : n; return premSt().buy ? b * 2 : b; };
  const iTxt = (n, src) => iDbl(n, src) + " 🪙" + (premSt().buy ? " (premium ×2)" : "");
  const IX = { msg: "" };
  const iPage = () => location.hash.slice(2).split(/[/?]/)[0];
  // ----- série quotidienne
  const SRO = [["jouer", "🎮", "Jouer 1 partie", 10, l => l.length >= 1], ["gagner", "🏆", "Gagner 1 partie", 15, l => l.some(p => p.w)], ["varier", "🧩", "Jouer à 2 jeux différents", 15, l => new Set(l.map(p => p.jeu)).size >= 2]], SRB = 20;
  const SRM = [[3, 30], [7, 80], [14, 200], [30, 500], [60, 1000]];
  const srSt = () => { const s = Core.get("event.serie") || {}; return { last: s.last || "", n: +s.n || 0, best: +s.best || 0, day: s.day || "", ids: Array.isArray(s.ids) ? s.ids.slice() : [], mil: Array.isArray(s.mil) ? s.mil.slice() : [], tot: +s.tot || 0 }; };
  const srN = s => (s.last === iJ() || s.last === iHier()) ? s.n : 0;
  PAGES.serie = () => { const s = srSt(), today = iJ(), ids = s.day === today ? s.ids : [], l = iMesP().filter(p => p.j === today), n = srN(s);
    return `<section class="card"><h2>🔥 Série quotidienne</h2>${IX.msg ? `<p style="text-align:center"><b>${E(IX.msg)}</b></p>` : ""}<p style="text-align:center;font-size:24px"><b>${n}</b> jour${n > 1 ? "s" : ""} d’affilée${n ? " 🔥" : ""}</p><p class="hint" style="text-align:center">Record : ${s.best} · Jours validés au total : ${s.tot}${s.last === iHier() && s.last !== today ? " · Valide aujourd’hui pour garder ta série !" : ""}</p></section>
    <section class="card"><h3>Objectifs du jour</h3>${SRO.map(([id, em, nom, r, f]) => { const ok = f(l), pris = ids.includes(id); return `<p style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span>${pris ? "✅" : ok ? "🎁" : "⬜"} ${em} ${E(nom)}<br><small>+${iTxt(r, "serie")}</small></span>${pris ? "" : `<button class="btn" style="width:auto" data-x="ixsr" data-i="${id}" ${ok ? "" : "disabled"}>Récupérer</button>`}</p>`; }).join("")}<p class="hint">Les objectifs se valident tout seuls d’après tes parties terminées aujourd’hui. Les 3 réunis rapportent +${iTxt(SRB, "serie")}.</p></section>
    <section class="card"><h3>Paliers de série</h3>${SRM.map(([k, r]) => { const ok = n >= k, pris = s.mil.includes(k); return `<p style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span>${pris ? "✅" : ok ? "🎁" : "🔒"} ${k} jours · +${iTxt(r, "serie")}</span>${pris || !ok ? "" : `<button class="btn" style="width:auto" data-x="ixsm" data-i="${k}">Récupérer</button>`}</p>`; }).join("")}</section>`; };
  // ----- ligues du mois
  const LIG = [["🥉", "Bronze", 0, 20], ["🥈", "Argent", 30, 50], ["🥇", "Or", 80, 100], ["💠", "Platine", 150, 200], ["💎", "Diamant", 250, 400]];
  const ligPts = m => { m = (m && typeof m === "object") ? m : { m }; const l = iMesP().filter(p => m.a ? (p.j >= m.a && (!m.b || p.j <= m.b)) : p.m === m.m); return l.length + 3 * l.filter(p => p.w).length; };
  const ligSync = () => { const c = CF.lig || {}; LIG.forEach((x, i) => { x[2] = i ? (c.th ? c.th[i - 1] : LIG0[i][0]) : 0; x[3] = c.rec ? c.rec[i] : LIG0[i][1]; }); };
  const LIG0 = LIG.map(x => [x[2], x[3]]);
  const ligSais = () => { const l = (CF.lig && CF.lig.s) || [], t = isoJ(), c = l.find(x => x.a <= t && (!x.b || t <= x.b)); if (c) { const i = l.indexOf(c), pv = i > 0 ? l[i - 1] : null; return { cur: { k: "s" + c.a, a: c.a, b: c.b, nom: c.n, perso: true }, prev: pv ? { k: "s" + pv.a, a: pv.a, b: pv.b, nom: pv.n } : null }; } const m = iMois(); return { cur: { k: m, m, nom: MOISN[NOW().getMonth()] }, prev: { k: iMoisPrev(), m: iMoisPrev(), nom: "mois dernier" } }; };
  const ligOf = pts => { ligSync(); let r = 0; LIG.forEach((x, i) => { if (pts >= x[2]) r = i; }); return r; };
  const ligBest = () => { const ms = [...new Set(iMesP().map(p => p.m))]; let r = ms.reduce((b, m) => Math.max(b, ligOf(ligPts(m))), 0); ((CF.lig && CF.lig.s) || []).forEach(x => { r = Math.max(r, ligOf(ligPts({ a: x.a, b: x.b }))); }); return r; };
  const ligNow = () => ligOf(ligPts(ligSais().cur));
  const MOISN = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  PAGES.ligues = () => { ligSync(); const SS = ligSais(), pts = ligPts(SS.cur), li = ligOf(pts), nx = LIG[li + 1], pv = SS.prev, pm = pv ? ligPts(pv) : 0, got = (Core.get("event.lig") || {}).got || [], pris = pv ? got.includes(pv.k) : true, lp = ligOf(pm);
    const ms0 = new Date(NOW().getFullYear(), NOW().getMonth(), 1).getTime(), me = uidMe(), B = (Cloud.board || []).filter(p => p.stats && p.stats.per && p.stats.per.ms === ms0 && p.stats.per.m).map(p => ({ id: p.user_id, nom: p.pseudo || "Joueur", pts: (p.stats.per.m.j || 0) + 3 * (p.stats.per.m.v || 0) }));
    if (SS.cur.perso) B.length = 0;
    if (me) { const m = B.find(x => x.id === me); if (m) m.pts = Math.max(m.pts, pts); else if (pts) B.push({ id: me, nom: "Moi", pts }); }
    const same = B.filter(x => ligOf(x.pts) === li).sort((a, b) => b.pts - a.pts).slice(0, 10);
    return `<section class="card"><h2>🏟️ ${SS.cur.perso ? "Saison « " + E(SS.cur.nom) + " »" : "Ligues de " + SS.cur.nom}</h2>${IX.msg ? `<p style="text-align:center"><b>${E(IX.msg)}</b></p>` : ""}<p style="text-align:center;font-size:30px">${LIG[li][0]} <b>Ligue ${LIG[li][1]}</b></p><p style="text-align:center">${pts} point${pts > 1 ? "s" : ""}${nx ? " · encore " + (nx[2] - pts) + " pour " + nx[0] + " " + nx[1] : " · ligue maximale !"}</p><p class="hint" style="text-align:center">1 point par partie terminée + 3 par victoire. ${SS.cur.perso ? "La saison court du " + E(SS.cur.a) + (SS.cur.b ? " au " + E(SS.cur.b) : "") + "." : "Les ligues repartent à zéro chaque mois."}</p>
      <div style="display:flex;gap:4px;justify-content:center;flex-wrap:wrap">${LIG.map((x, i) => `<span style="padding:4px 8px;border-radius:10px;background:${i === li ? "#8b5cf6" : "#ffffff14"}">${x[0]} ${x[2]}+</span>`).join("")}</div></section>
      ${pm > 0 ? `<section class="card"><h3>Récompense : ${E(pv.nom)}</h3><p>${LIG[lp][0]} Ligue ${LIG[lp][1]} (${pm} pts) · +${iTxt(LIG[lp][3], "ligue")}</p>${pris ? "<p>✅ Déjà récupérée.</p>" : `<button class="btn main" data-x="ixlg">🎁 Récupérer</button>`}</section>` : ""}
      <section class="card"><h3>${LIG[li][0]} Classement de ma ligue</h3>${same.length ? same.map((x, i) => `<p style="display:flex;justify-content:space-between;${x.id === me ? "font-weight:700" : ""}"><span>${i + 1}. ${E(x.nom)}</span><span>${x.pts} pts</span></p>`).join("") : "<p>Personne dans cette ligue pour le moment.</p>"}<p class="hint">${SS.cur.perso ? "Le classement n’est pas disponible pendant une saison personnalisée." : "Classement des joueurs connectés qui ont synchronisé leur profil ce mois-ci."}</p></section>`; };
  // ----- trophées
  const nvLv = () => nvLvl(Math.max(0, nvXpTot() - nvEt().base));
  const TRO = [["p1", "🎮", "Joueur", "Terminer 10 parties", () => iMesP().length, 10, 20], ["p2", "🎯", "Habitué", "Terminer 100 parties", () => iMesP().length, 100, 60], ["p3", "🏃", "Marathonien", "Terminer 500 parties", () => iMesP().length, 500, 200],
    ["w1", "🏆", "Vainqueur", "Gagner 10 parties", () => iMesP().filter(p => p.w).length, 10, 30], ["w2", "🥇", "Champion", "Gagner 50 parties", () => iMesP().filter(p => p.w).length, 50, 100], ["w3", "👑", "Légende", "Gagner 250 parties", () => iMesP().filter(p => p.w).length, 250, 300],
    ["j1", "🧩", "Curieux", "Jouer à 5 jeux différents", () => new Set(iMesP().map(p => p.jeu)).size, 5, 40], ["j2", "🎪", "Touche-à-tout", "Jouer à 15 jeux différents", () => new Set(iMesP().map(p => p.jeu)).size, 15, 120],
    ["s1", "🔥", "Régulier", "Série de 7 jours", () => srSt().best, 7, 60], ["s2", "☄️", "Increvable", "Série de 30 jours", () => srSt().best, 30, 300],
    ["l1", "🥇", "Ligue Or", "Atteindre la ligue Or", () => ligBest(), 2, 80], ["l2", "💎", "Diamant", "Atteindre la ligue Diamant", () => ligBest(), 4, 300],
    ["n1", "⭐", "Niveau 10", "Atteindre le niveau 10", () => nvLv(), 10, 80], ["n2", "🌟", "Niveau 20", "Atteindre le niveau 20", () => nvLv(), 20, 200],
    ["b1", "🎁", "Collectionneur", "25 récompenses d’événements", () => badges().length, 25, 60], ["b2", "🏺", "Grand collectionneur", "50 récompenses d’événements", () => badges().length, 50, 150]];
  const troGot = () => Array.isArray(Core.get("event.troph")) ? Core.get("event.troph") : [];
  PAGES.trophees = () => { const got = troGot(), ok = TRO.filter(t => t[4]() >= t[5]).length;
    return `<section class="card"><h2>🏆 Trophées ${ok}/${TRO.length}</h2>${IX.msg ? `<p style="text-align:center"><b>${E(IX.msg)}</b></p>` : ""}<p class="hint">Chaque trophée rapporte des pièces, une seule fois.</p>${TRO.map(t => { const v = Math.min(t[4](), t[5]), done = t[4]() >= t[5], pris = got.includes(t[0]); return `<p style="margin:10px 0"><span style="display:flex;justify-content:space-between;gap:8px"><span>${done ? "✅" : "🔒"} ${t[1]} <b>${E(t[2])}</b><br><small>${E(t[3])} · +${iTxt(t[6], "troph")}</small></span>${done && !pris ? `<button class="btn main" style="width:auto" data-x="ixtr" data-i="${t[0]}">Récupérer</button>` : pris ? "<span>🎖️</span>" : ""}</span><progress max="${t[5]}" value="${v}" style="width:100%"></progress><small>${v}/${t[5]}</small></p>`; }).join("")}</section>`; };
  // ----- carte de joueur
  const BANN = [["aube", "Aube", "linear-gradient(135deg,#f59e0b,#ec4899)", "Offerte", () => true], ["ocean", "Océan", "linear-gradient(135deg,#0ea5e9,#6366f1)", "Offerte", () => true], ["foret", "Forêt", "linear-gradient(135deg,#16a34a,#065f46)", "Offerte", () => true],
    ["nuit", "Nuit étoilée", "linear-gradient(135deg,#1e1b4b,#7c3aed)", "Niveau 5", () => nvLv() >= 5], ["feu", "Braise", "linear-gradient(135deg,#dc2626,#f97316)", "25 victoires", () => iMesP().filter(p => p.w).length >= 25],
    ["or", "Or", "linear-gradient(135deg,#a16207,#fde047)", "Ligue Or", () => ligBest() >= 2], ["diam", "Diamant", "linear-gradient(135deg,#67e8f9,#a78bfa)", "Ligue Diamant", () => ligBest() >= 4], ["arc", "Arc-en-ciel", "linear-gradient(135deg,#ef4444,#eab308,#22c55e,#3b82f6,#a855f7)", "8 trophées", () => TRO.filter(t => t[4]() >= t[5]).length >= 8]];
  const banId = () => { const id = Core.get("profil.ban"), b = BANN.find(x => x[0] === id && x[4]()); return b ? b[0] : "aube"; };
  PAGES.monprofil = () => { const b = BANN.find(x => x[0] === banId()), me = (Core.me && Core.me()) || {}, t = titre(), n = nvLv(), pr = prestigeN(), bio = String(Core.get("profil.bio") || ""), li = LIG[ligBest()];
    return `<section class="card"><h2>🪪 Ma carte de joueur</h2>${IX.msg ? `<p style="text-align:center"><b>${E(IX.msg)}</b></p>` : ""}<div style="background:${b[2]};border-radius:16px;padding:18px;color:#fff;text-shadow:0 1px 3px #0008;text-align:center"><div style="font-size:42px">${E(me.avatar || "🙂")}</div><div style="font-size:22px;font-weight:800">${E(me.nom || "Moi")}</div><div>${t ? "🎖️ " + E(t[0]) : "Joueur"}</div><div style="margin-top:6px">⚡ Niveau ${n}${pr ? " · " + "⭐".repeat(Math.min(pr, 10)) : ""} · ${li[0]} ${li[1]}</div>${bio ? `<div style="margin-top:6px;font-style:italic">« ${E(bio)} »</div>` : ""}</div><p class="hint" style="text-align:center">Voilà ce que voient tes amis.</p></section>
    <section class="card"><h3>Bannière</h3><div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px">${BANN.map(x => { const ok = x[4](); return `<div role="button" tabindex="0" ${ok ? `data-x="ixban" data-i="${x[0]}"` : ""} style="background:${x[2]};border-radius:12px;padding:12px 6px;text-align:center;color:#fff;text-shadow:0 1px 3px #0008;${x[0] === b[0] ? "outline:3px solid #fde047;" : ""}${ok ? "cursor:pointer" : "opacity:.45"}"><b>${E(x[1])}</b><br><small>${ok ? (x[0] === b[0] ? "✔ Choisie" : "Choisir") : "🔒 " + E(x[3])}</small></div>`; }).join("")}</div></section>
    <section class="card"><p>✏️ <a href="#/amis">Modifier ma phrase de profil et ma vitrine</a> · 🎖️ <a href="#/collection">Changer de titre</a></p></section>`; };
  { const ep = window.EvPub; window.EvPub = () => { const o = ep(); try { o.ban = banId(); o.lig = ligBest(); } catch (e) { } return o; }; }
  // ----- bonus de complétion d'album
  const ALB = [["noel", "🎄 Noël", () => NOEL.map(x => x.split("|")[0]), 150], ["roue", "🎡 Roue", () => LOTS, 100], ["rares", "🧰 Trésors rares", () => RARES, 200]];
  { const al0 = PAGES.album; PAGES.album = function () { const got = Core.get("event.albb") || [], a = x => badges().some(b => b.startsWith(x + " "));
    return al0.apply(this, arguments) + `<section class="card"><h2>🎁 Bonus de complétion</h2>${IX.msg ? `<p style="text-align:center"><b>${E(IX.msg)}</b></p>` : ""}${ALB.map(([id, nom, f, r]) => { const l = f(), n = l.filter(a).length, pc = l.length ? Math.round(n * 100 / l.length) : 0, ok = l.length && n === l.length, pris = got.includes(id); return `<p style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span>${pris ? "✅" : ok ? "🎁" : "🔒"} ${nom} : ${pc} %<br><small>Complète-la : +${iTxt(r, "album")}</small></span>${ok && !pris ? `<button class="btn main" style="width:auto" data-x="ixalb" data-i="${id}">Récupérer</button>` : ""}</p>`; }).join("")}</section>`; }; }
  onClick(ev => { const b = ev.target.closest('[data-x^="ix"]'); if (!b) return; const x = b.dataset.x, i = b.dataset.i; IX.msg = ""; const refresh = m => { IX.msg = m || ""; try { majChip(); } catch (e) { } const pg = iPage(); if (PAGES[pg]) show(pg); };
    if (x === "ixsr") { const o = SRO.find(q => q[0] === i); if (!o) return; const s = srSt(), today = iJ(); if (s.day !== today) { s.day = today; s.ids = []; } if (s.ids.includes(i) || !o[4](iMesP().filter(p => p.j === today))) return;
      let gain = iDbl(o[3], "serie"); s.ids.push(i); if (s.last !== today) { s.n = s.last === iHier() ? s.n + 1 : 1; if (s.n === 1) s.mil = []; s.last = today; s.best = Math.max(s.best, s.n); s.tot++; }
      if (SRO.every(q => s.ids.includes(q[0])) && !s.ids.includes("bonus")) { s.ids.push("bonus"); gain += iDbl(SRB, "serie"); } gagner(gain); Core.set("event.serie", s); try { confetti(); } catch (e) { } return refresh("🎁 +" + gain + " 🪙 !"); }
    if (x === "ixsm") { const k = Number(i), m = SRM.find(q => q[0] === k), s = srSt(); if (!m || srN(s) < k || s.mil.includes(k)) return; s.mil.push(k); gagner(iDbl(m[1], "serie")); Core.set("event.serie", s); try { confetti(); } catch (e) { } return refresh("🔥 Palier " + k + " jours : +" + iDbl(m[1], "serie") + " 🪙 !"); }
    if (x === "ixlg") { const o = Core.get("event.lig") || {}, got = Array.isArray(o.got) ? o.got.slice() : [], pv = ligSais().prev; if (!pv) return; const pm = pv.k; if (got.includes(pm)) return; const pts = ligPts(pv); if (!pts) return; ligSync(); const r = iDbl(LIG[ligOf(pts)][3], "ligue"); got.push(pm); Core.set("event.lig", { got }); gagner(r); try { confetti(); } catch (e) { } return refresh("🏟️ Récompense de ligue : +" + r + " 🪙 !"); }
    if (x === "ixtr") { const t = TRO.find(q => q[0] === i), got = troGot(); if (!t || got.includes(i) || t[4]() < t[5]) return; Core.set("event.troph", [...got, i]); gagner(iDbl(t[6], "troph")); try { confetti(); } catch (e) { } return refresh("🏆 Trophée « " + t[2] + " » : +" + iDbl(t[6], "troph") + " 🪙 !"); }
    if (x === "ixban") { const q = BANN.find(z => z[0] === i); if (!q || !q[4]()) return; Core.set("profil.ban", i); try { Cloud.pushProfile(true); } catch (e) { } return refresh("🎨 Bannière « " + q[1] + " » choisie."); }
    if (x === "ixalb") { const a = ALB.find(q => q[0] === i), got = Core.get("event.albb") || []; if (!a || got.includes(i)) return; const l = a[2](), ok = l.length && l.every(z => badges().some(bb => bb.startsWith(z + " "))); if (!ok) return; Core.set("event.albb", [...got, i]); gagner(iDbl(a[3], "album")); try { confetti(); } catch (e) { } return refresh("📖 Album « " + a[1] + " » complet : +" + iDbl(a[3], "album") + " 🪙 !"); } });
  document.addEventListener("keydown", ev => { if ((ev.key === "Enter" || ev.key === " ") && ev.target && ev.target.matches && ev.target.matches('[data-x="ixban"]')) { ev.preventDefault(); ev.target.click(); } });
  ["serie", "ligues", "trophees", "monprofil"].forEach(k => enrobe(k));
  GROUPES[1][1].push(["serie", "🔥", "Série quotidienne"], ["ligues", "🏟️", "Ligues du mois"], ["trophees", "🏆", "Trophées"], ["monprofil", "🪪", "Ma carte de joueur"]);
  // ---------- v2.143.0 : Lot J — statistiques par jeu et par ami, sauvegarde et hors-ligne ----------
  const jNorm = s => Core.norm(String(s || ""));
  const jMe = () => jNorm(((Core.me && Core.me()) || {}).nom);
  const jParts = () => { const k = jMe(); return finis().map(p => { let i = -1; try { i = (p.joueurs || []).findIndex(n => jNorm(n) === k); } catch (e) { } if (i < 0) return null; let L = []; try { L = Core.leaders(p) || []; } catch (e) { } return { p, i, L, w: (p.joueurs || []).length > 1 && L.includes(i), t: new Date(p.date).getTime() || 0 }; }).filter(Boolean); };
  const YZ = { tab: "jeu", ami: "", q: "" };
  const yzPct = (v, j) => j ? Math.round(v * 100 / j) + " %" : "—";
  PAGES.messtats = () => { const P = jParts(), tabs = `<p style="display:flex;gap:6px;flex-wrap:wrap">${[["jeu", "🎲 Par jeu"], ["ami", "👥 Par joueur"]].map(([k, t]) => `<button class="btn ${YZ.tab === k ? "main" : ""}" style="width:auto" data-x="yztab" data-k="${k}">${t}</button>`).join("")}</p>`;
    const tot = P.length, win = P.filter(x => x.w).length, head = `<section class="card"><h2>📈 Mes statistiques</h2><p>🎮 ${tot} partie${tot > 1 ? "s" : ""} · 🏆 ${win} victoire${win > 1 ? "s" : ""} · ${yzPct(win, tot)}</p>${tabs}</section>`;
    if (!tot) return head + `<section class="card"><p>Termine quelques parties pour voir tes statistiques ici.</p></section>`;
    if (YZ.tab === "jeu") { const by = {}; P.forEach(x => { const o = by[x.p.jeu] || (by[x.p.jeu] = { j: 0, v: 0, t: 0, e: x.p.emoji || "🎲" }); o.j++; if (x.w) o.v++; o.t = Math.max(o.t, x.t); });
      const rows = Object.entries(by).sort((a, b) => b[1].j - a[1].j), q = jNorm(YZ.q), vis = rows.filter(([n]) => !q || jNorm(n).includes(q));
      return head + `<section class="card"><h3>Jeux les plus joués</h3>${grHBars(rows.slice(0, 8).map(([n, o]) => ({ l: o.e + " " + n, v: o.j })))}</section><section class="card"><h3>Détail par jeu</h3><input id="yzq" placeholder="🔎 Chercher un jeu" value="${E(YZ.q)}" autocomplete="off"><table class="xh-tab" style="width:100%"><tr><th></th><th>Parties</th><th>Vict.</th><th>%</th><th>Dernière</th></tr>${vis.map(([n, o]) => `<tr><td>${E(o.e)} ${E(n)}</td><td>${o.j}</td><td>${o.v}</td><td>${yzPct(o.v, o.j)}</td><td>${new Date(o.t).toLocaleDateString("fr-FR")}</td></tr>`).join("")}</table></section>`; }
    const k0 = jMe(), co = {}; P.forEach(x => (x.p.joueurs || []).forEach((n, i) => { if (i !== x.i && jNorm(n) !== k0) { const o = co[jNorm(n)] || (co[jNorm(n)] = { n, c: 0 }); o.c++; } }));
    const list = Object.values(co).sort((a, b) => b.c - a.c); if (!list.length) return head + `<section class="card"><p>Tu n’as pas encore joué avec d’autres joueurs.</p></section>`;
    const sel = co[YZ.ami] ? YZ.ami : jNorm(list[0].n), ens = P.filter(x => (x.p.joueurs || []).some((n, i) => i !== x.i && jNorm(n) === sel)), idx = x => x.p.joueurs.findIndex((n, i) => i !== x.i && jNorm(n) === sel);
    const moi = ens.filter(x => x.L.includes(x.i) && !x.L.includes(idx(x))).length, lui = ens.filter(x => x.L.includes(idx(x)) && !x.L.includes(x.i)).length, eg = ens.length - moi - lui, jeux = {}; ens.forEach(x => { jeux[x.p.jeu] = (jeux[x.p.jeu] || 0) + 1; });
    const fav = Object.entries(jeux).sort((a, b) => b[1] - a[1])[0], last = Math.max(...ens.map(x => x.t));
    return head + `<section class="card"><h3>Face à…</h3><select id="yzami">${list.map(o => `<option value="${E(jNorm(o.n))}" ${jNorm(o.n) === sel ? "selected" : ""}>${E(o.n)} (${o.c})</option>`).join("")}</select><p style="text-align:center;font-size:20px"><b>${moi}</b> – <b>${lui}</b>${eg ? " · " + eg + " nul" + (eg > 1 ? "s" : "") : ""}</p><p>🎮 ${ens.length} partie${ens.length > 1 ? "s" : ""} ensemble · jeu favori : <b>${fav ? E(fav[0]) + " (" + fav[1] + ")" : "—"}</b><br>🗓️ Dernière : ${new Date(last).toLocaleDateString("fr-FR")}</p>${grHBars([{ l: "Mes victoires", v: moi }, { l: "Ses victoires", v: lui }, { l: "Égalités", v: eg }])}</section>`; };
  document.addEventListener("input", ev => { if (ev.target.id === "yzq" && location.hash === "#/messtats") { YZ.q = ev.target.value; const pos = ev.target.selectionStart; show("messtats"); const n = document.getElementById("yzq"); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { } } } });
  document.addEventListener("change", ev => { if (ev.target.id === "yzami" && location.hash === "#/messtats") { YZ.ami = ev.target.value; show("messtats"); } });
  onClick(ev => { const b = ev.target.closest('[data-x="yztab"]'); if (b) { YZ.tab = b.dataset.k; show("messtats"); } });
  // ----- sauvegarde, compte et hors-ligne
  const YB = { msg: "" };
  const ybStore = () => { try { return Core._load(); } catch (e) { return {}; } };
  const ybParts = () => { try { return JSON.parse(localStorage.getItem(Core.PK)) || []; } catch (e) { return []; } };
  PAGES.sauvegarde = () => { const on = navigator.onLine !== false, conn = !!uidMe(), sale = Object.keys(Core.dirty || {}).length, last = Core.get("ui.bklast"), rem = Core.get("ui.bkrem") !== false;
    return `<section class="card"><h2>💾 Sauvegarde et hors-ligne</h2>${YB.msg ? `<p style="text-align:center"><b>${E(YB.msg)}</b></p>` : ""}<p>${on ? "🟢 En ligne" : "📴 Hors ligne"} · ${conn ? "👤 Compte connecté" : "👤 Pas de compte (données sur cet appareil)"}</p><p class="hint">L’appli marche sans réseau : tes parties et réglages sont gardés sur ton appareil et envoyés dès que le réseau revient.${conn ? "" : " Connecte-toi à un compte pour les retrouver sur un autre appareil."}</p>
      ${conn ? `<p>☁️ ${sale ? sale + " réglage" + (sale > 1 ? "s" : "") + " en attente d’envoi" : "Tout est synchronisé"} <button class="btn" style="width:auto" data-x="ybsync" ${on ? "" : "disabled"}>🔄 Synchroniser maintenant</button></p>` : `<p><a href="#/compte">👥 Me connecter ou créer un compte</a></p>`}</section>
    <section class="card"><h3>Copie sur fichier</h3><p class="hint">Un fichier avec tes parties et tes réglages, à garder en lieu sûr.${last ? " Dernière copie : " + new Date(last).toLocaleDateString("fr-FR") + "." : " Aucune copie faite pour l’instant."}</p><button class="btn main" data-x="ybexp">⬇️ Télécharger ma sauvegarde</button><p><label class="btn" style="display:inline-block;width:auto">⬆️ Restaurer depuis un fichier<input type="file" id="ybfile" accept=".json,application/json" style="display:none"></label></p><p class="hint">La restauration ajoute les parties manquantes et garde les réglages les plus récents : rien n’est supprimé.</p><p><label><input type="checkbox" data-x="ybrem" ${rem ? "checked" : ""}> Me rappeler de sauvegarder chaque semaine</label></p></section>`; };
  enrobe("sauvegarde"); GROUPES[1][1].push(["messtats", "📈", "Mes statistiques"], ["sauvegarde", "💾", "Sauvegarde et hors-ligne"]);
  onClick(async ev => { const b = ev.target.closest('[data-x^="yb"]'); if (!b) return; const x = b.dataset.x; if (x === "ybrem") { Core.set("ui.bkrem", b.checked); return; } YB.msg = "";
    if (x === "ybsync") { try { await Core.push(); try { Cloud.pushProfile(true); } catch (e) { } YB.msg = "✅ Synchronisé."; } catch (e) { YB.msg = "⚠️ Synchronisation impossible pour le moment."; } return show("sauvegarde"); }
    if (x === "ybexp") { try { const o = { app: "scoremaster", v: 1, t: Date.now(), store: ybStore(), parties: ybParts() }, a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(o)], { type: "application/json" })); a.download = "scoremaster-sauvegarde-" + iJ() + ".json"; a.click(); Core.set("ui.bklast", Date.now()); YB.msg = "✅ Sauvegarde téléchargée (" + o.parties.length + " parties)."; } catch (e) { YB.msg = "⚠️ Impossible de créer le fichier."; } show("sauvegarde"); } });
  document.addEventListener("change", ev => { const f = ev.target; if (f.id !== "ybfile" || !f.files || !f.files[0]) return; const rd = new FileReader(); rd.onload = () => { try { const o = JSON.parse(String(rd.result)); if (!o || o.app !== "scoremaster" || typeof o.store !== "object" || !Array.isArray(o.parties)) throw new Error("x");
      if (!confirm("Restaurer cette sauvegarde (" + o.parties.length + " parties) ? Rien ne sera supprimé.")) return; const cur = ybStore(); let nk = 0; Object.keys(o.store).forEach(k => { const e = o.store[k]; if (e && typeof e === "object" && "t" in e && (!cur[k] || (cur[k].t || 0) < e.t)) { cur[k] = { v: e.v, t: e.t }; Core.dirty[k] = 1; nk++; } });
      const have = new Set(ybParts().map(p => p.id)), add = o.parties.filter(p => p && p.id && !have.has(p.id) && Array.isArray(p.joueurs)); localStorage.setItem(Core.PK, JSON.stringify([...add, ...ybParts()])); Core._save(); YB.msg = "✅ Restauré : " + add.length + " partie(s) ajoutée(s), " + nk + " réglage(s) mis à jour. Rechargement…"; show("sauvegarde"); setTimeout(() => location.reload(), 1200); } catch (e) { YB.msg = "⚠️ Fichier de sauvegarde invalide."; show("sauvegarde"); } }; rd.readAsText(f.files[0]); });
  { const bar = document.createElement("div"); bar.id = "evoff"; bar.style.cssText = "position:fixed;left:0;right:0;bottom:0;z-index:9998;background:#f59e0b;color:#000;text-align:center;padding:6px 10px;font-size:13px;display:none"; bar.textContent = "📴 Hors ligne : tout est gardé sur ton appareil et sera envoyé au retour du réseau."; document.body.appendChild(bar);
    const maj = () => { bar.style.display = navigator.onLine === false ? "block" : "none"; }; addEventListener("offline", maj); addEventListener("online", () => { maj(); try { Core.push(); } catch (e) { } }); maj();
    setTimeout(() => { try { if (Core.get("ui.bkrem") !== false && Core.get("ui.bklast") !== undefined ? Date.now() - Core.get("ui.bklast") > 7 * 864e5 : false) toastF("💾 Pense à télécharger ta sauvegarde (Plus › Sauvegarde)."); } catch (e) { } }, 6000); }
  // ---------- v2.148.0 : Lot O (joueurs) — Nouveautés et Aide ----------
  const AIDE0 = [["Comment gagner des pièces ?", "Joue des parties, termine les défis du jour, garde ta série, monte en niveau et participe aux événements."], ["À quoi servent les pièces ?", "À acheter des objets dans la Boutique, des boosters et à participer aux enchères."], ["Mes pièces sont-elles sauvegardées ?", "Elles sont enregistrées sur ton appareil. Fais une sauvegarde dans Plus > Sauvegarde pour ne rien perdre en changeant de téléphone."], ["Comment jouer avec un ami ?", "Ajoute-le dans Amis et duels, puis lance un duel ou une partie en direct."], ["Comment signaler un joueur ?", "Ouvre son profil et utilise le bouton de signalement. Un administrateur examinera la demande."], ["L’appli ne se met pas à jour", "Ferme complètement l’appli puis rouvre-la. Si besoin, recharge la page ou réinstalle-la depuis ton navigateur."]];
  const nvFr = j => /^\d{4}-\d{2}-\d{2}$/.test(String(j || "")) ? j.slice(8) + "/" + j.slice(5, 7) + "/" + j.slice(0, 4) : "";
  PAGES.nouveautes = () => { const L = (CF.news || []).slice().sort((a, b) => a.d < b.d ? 1 : -1); try { Core.set("event.newsv", L.length ? L[0].d : ""); } catch (e) { }
    return `<section class="card"><h1>🆕 Nouveautés</h1>${L.map(n => `<div style="padding:8px 0;border-bottom:1px solid #ffffff18"><small>${E(nvFr(n.d))}</small><br><b>${E(n.t)}</b><p style="margin:4px 0">${E(n.x).replace(/\n/g, "<br>")}</p></div>`).join("") || "<p>Rien de nouveau pour l’instant. Reviens bientôt !</p>"}</section>`; };
  PAGES.aide = () => { const L = AIDE0.concat((CF.faq || []).map(f => [f.q, f.a]));
    return `<section class="card"><h1>❓ Aide</h1>${L.map(([q, a]) => `<details style="padding:6px 0;border-bottom:1px solid #ffffff18"><summary><b>${E(q)}</b></summary><p style="margin:6px 0">${E(a).replace(/\n/g, "<br>")}</p></details>`).join("")}<p class="hint">Un souci que tu ne trouves pas ici ? Utilise « Retours » dans Plus pour écrire à l’équipe.</p></section>`; };
  enrobe("nouveautes"); GROUPES[1][1].push(["nouveautes", "🆕", "Nouveautés"]); enrobe("aide"); GROUPES[1][1].push(["aide", "❓", "Aide"]);
  // ---------- v2.149.0 : défi du jour commun (même partie pour tous les joueurs) ----------
  const DJG = [["2048", "🔢", "2048", 0, "Fais le plus de points possible."], ["demineur", "💣", "Démineur", 1, "Nettoie le terrain le plus vite possible."], ["sudoku", "🧩", "Sudoku", 1, "Résous la grille le plus vite possible."], ["taquin", "🔲", "Taquin", 1, "Range les tuiles avec le moins de coups."]];
  const djDays = d => Math.floor(Date.parse(d + "T00:00:00Z") / 864e5), djGame = d => DJG[((djDays(d) % DJG.length) + DJG.length) % DJG.length];
  const djSeed = d => { let h = 2166136261; for (const ch of "sm-" + d) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const djHier = () => { const h = new Date(NOW().getTime()); h.setDate(h.getDate() - 1); const p = n => String(n).padStart(2, "0"); return h.getFullYear() + "-" + p(h.getMonth() + 1) + "-" + p(h.getDate()); };
  window.__dchEnd = (d, r) => { if (!d || !r || !r.win || !r.scores) return; const o = Object.assign({}, Core.get("event.dj") || {}), v = Number(r.scores[0]), nouveau = o.d !== d.d;
    if (nouveau) { o.str = o.last === djHier() ? (o.str || 0) + 1 : 1; o.last = d.d; o.d = d.d; o.s = v; o.nb = (o.nb || 0) + 1; gagner(iDbl(30 + Math.min(20, o.str * 2), "defis")); try { toastF("📅 Défi du jour réussi ! +" + iDbl(30 + Math.min(20, o.str * 2), "defis") + " 🪙"); } catch (e) { } }
    else if (d.low ? v < o.s : v > o.s) o.s = v; Core.set("event.dj", o); };
  const djLaunch = () => { const t = isoJ(), g = djGame(t); window.__dchal = { id: g[0], seed: djSeed(t), d: t, low: !!g[3] }; const clic = a => { const b = document.createElement("button"); b.dataset.a = a; if (a === "pick") b.dataset.v = g[0]; b.style.display = "none"; document.body.appendChild(b); b.click(); b.remove(); }; clic("pick"); clic("launch"); };
  const DZ = {};
  PAGES.defijour = () => { const t = isoJ(), g = djGame(t), o = Core.get("event.dj") || {}, fait = o.d === t, B = (Cloud.board || []).filter(p => p.stats && p.stats.dj && p.stats.dj.d === t).map(p => ({ n: p.pseudo || "Joueur", s: Number(p.stats.dj.s) })).filter(x => Number.isFinite(x.s));
    if (!(Cloud.board || []).length && !DZ.l) { DZ.l = 1; try { Cloud.loadBoard().then(() => { if (location.hash === "#/defijour") show("defijour"); }); } catch (e) { } }
    B.sort((a, b) => g[3] ? a.s - b.s : b.s - a.s); const unit = g[3] ? (g[0] === "taquin" ? " coups" : " s") : " pts", nbd = o.str && (o.last === t || o.last === djHier()) ? o.str : 0;
    return `<section class="card"><h1>📅 Défi du jour</h1><p class="hint">Tous les joueurs ont la même partie aujourd’hui : même grille, même départ. Compare ton score avec les autres !</p><div style="text-align:center;font-size:54px">${g[1]}</div><h2 style="text-align:center">${E(g[2])}</h2><p style="text-align:center">${E(g[4])}</p>
    ${fait ? `<p style="text-align:center">✅ Réussi aujourd’hui · meilleur score : <b>${o.s}${unit}</b></p>` : `<p style="text-align:center">Réussis-le pour gagner des pièces et prolonger ta série.</p>`}<p style="text-align:center">🔥 Série : <b>${nbd}</b> jour${nbd > 1 ? "s" : ""}</p>
    <button class="btn main" data-x="dzgo">${fait ? "🔁 Rejouer le défi" : "▶️ Relever le défi"}</button></section>
    <section class="card"><h2>🏆 Classement du jour</h2>${B.slice(0, 10).map((x, i) => `<div class="rk"><span>${["🥇", "🥈", "🥉"][i] || i + 1}</span><b>${E(x.n)}</b><em>${x.s}${unit}</em></div>`).join("") || "<p>Personne n’a encore publié son score aujourd’hui. Sois le premier !</p>"}<p class="hint">Seuls les joueurs connectés qui ont synchronisé leur profil apparaissent.</p></section>`; };
  onClick(ev => { const b = ev.target.closest('[data-x="dzgo"]'); if (b) djLaunch(); });
  enrobe("defijour"); GROUPES[1][1].push(["defijour", "📅", "Défi du jour"]);
  { const ep2 = window.EvPub; window.EvPub = () => { const o = ep2(); try { const d = Core.get("event.dj"); if (d && d.d && Number.isFinite(Number(d.s))) o.dj = { d: d.d, s: Number(d.s) }; } catch (e) { } return o; }; }
  // ---------- v2.150.0 : moteurs Yams et Uno du salon
  const SE = (function () {
    const cl = o => JSON.parse(JSON.stringify(o));
    const shuf = (a, R) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    // ---------- Yams ----------
    const YN = ["As", "Deux", "Trois", "Quatre", "Cinq", "Six", "Brelan", "Carré", "Full", "Petite suite", "Grande suite", "Yams", "Chance"];
    const cnt = d => { const c = [0, 0, 0, 0, 0, 0, 0]; d.forEach(v => c[v]++); return c; };
    const ysc = (k, d) => { const c = cnt(d), s = d.reduce((a, b) => a + b, 0), mx = Math.max(...c.slice(1)), has = r => r.every(v => c[v] > 0);
      if (k < 6) return c[k + 1] * (k + 1); if (k === 6) return mx >= 3 ? s : 0; if (k === 7) return mx >= 4 ? s : 0; if (k === 8) return (c.includes(3) && c.includes(2)) || mx === 5 ? 25 : 0;
      if (k === 9) return has([1, 2, 3, 4]) || has([2, 3, 4, 5]) || has([3, 4, 5, 6]) ? 30 : 0; if (k === 10) return has([1, 2, 3, 4, 5]) || has([2, 3, 4, 5, 6]) ? 40 : 0; if (k === 11) return mx === 5 ? 50 : 0; return s; };
    const ytot = f => { const up = f.slice(0, 6).reduce((a, v) => a + (v || 0), 0); return f.reduce((a, v) => a + (v || 0), 0) + (up >= 63 ? 35 : 0); };
    const yams = {
      names: YN, score: ysc, total: ytot,
      init: n => ({ f: Array.from({ length: n }, () => Array(13).fill(null)) }),
      apply: (s, p, k, d) => { if (!Array.isArray(d) || d.length !== 5 || d.some(v => !(v >= 1 && v <= 6)) || k < 0 || k > 12 || s.f[p][k] !== null) return null; const t = cl(s); t.f[p][k] = ysc(k, d); return t; },
      done: s => s.f.every(f => f.every(v => v !== null)),
      winner: s => { const t = s.f.map(ytot), m = Math.max(...t); return t.indexOf(m); }
    };
    // ---------- Uno ----------
    const cc = c => c >= 100 ? -1 : Math.floor(c / 13), cv = c => c >= 100 ? c : c % 13;
    const drawOne = (s, R) => { if (!s.dk.length) { const top = s.di.pop(); s.dk = shuf(s.di, R); s.di = [top]; } return s.dk.length ? s.dk.pop() : null; };
    const nxt = (s, p, k) => ((p + s.d * k) % s.n + s.n) % s.n;
    const playable = (s, c) => c >= 100 || cc(c) === s.c || cv(c) === s.v;
    const uno = {
      cc, cv, playable,
      init: (n, R) => { const dk = []; for (let c = 0; c < 4; c++) { dk.push(c * 13); for (let v = 1; v <= 12; v++) { dk.push(c * 13 + v, c * 13 + v); } } for (let i = 0; i < 4; i++) dk.push(100, 101); shuf(dk, R);
        const h = Array.from({ length: n }, () => []); for (let k = 0; k < 7; k++) for (let p = 0; p < n; p++) h[p].push(dk.pop());
        let top; do { top = dk.pop(); if (cv(top) >= 10) dk.unshift(top); } while (cv(top) >= 10); return { n, dk, di: [top], h, c: cc(top), v: cv(top), d: 1, dr: false, w: null }; },
      play: (s0, p, i, col, R) => { const s = cl(s0), c = s.h[p][i]; if (c === undefined || (s.dr && i !== s.h[p].length - 1) || !playable(s, c)) return null; if (c >= 100 && !(col >= 0 && col <= 3)) return null;
        s.h[p].splice(i, 1); s.di.push(c); s.c = c >= 100 ? col : cc(c); s.v = cv(c); s.dr = false; const v = cv(c); let next = nxt(s, p, 1);
        if (s.h[p].length === 0) { s.w = p; return { s, next: p, win: p }; }
        const give = (q, k) => { for (let j = 0; j < k; j++) { const x = drawOne(s, R); if (x !== null) s.h[q].push(x); } };
        if (v === 10) next = nxt(s, p, 2); else if (v === 11) { s.d = -s.d; next = s.n === 2 ? p : nxt(s, p, 1); } else if (v === 12) { give(next, 2); next = nxt(s, p, 2); } else if (v === 101) { give(next, 4); next = nxt(s, p, 2); }
        return { s, next, win: null }; },
      draw: (s0, p, R) => { const s = cl(s0); if (s.dr) return null; const x = drawOne(s, R); if (x === null) { s.dr = false; return { s, next: nxt(s, p, 1), win: null, got: null }; } s.h[p].push(x); if (playable(s, x)) { s.dr = true; return { s, next: p, win: null, got: x }; } s.dr = false; return { s, next: nxt(s, p, 1), win: null, got: x }; },
      pass: (s0, p) => { const s = cl(s0); if (!s.dr) return null; s.dr = false; return { s, next: nxt(s, p, 1), win: null }; }
    };
    return { yams, uno, cl, shuf };
  })();
  
  // ---------- v2.150.0 : salon — parties en direct à 2-4 amis (Yams, Uno) ----------
  const SL = { rows: [], sel: null, msg: "", busy: false, sig: "", jeu: "yams", pick: [], err: "", y: null, wild: null };
  const SLJ = { yams: ["🎲", "Yams"], uno: ["🃏", "Uno"] };
  const slDraw = () => { if (/^#\/salon\/?$/.test(location.hash) && document.getElementById("root")) document.getElementById("root").innerHTML = PAGES.salon(); };
  async function slLoad(force) { const me = uidMe(); if (!me || SL.busy) return; SL.busy = true; try { const r = await Cloud.rest("GET", "parties_salon?select=*&order=maj.desc&limit=20"); SL.rows = Array.isArray(r) ? r : []; SL.err = ""; } catch (e) { SL.err = /parties_salon/.test(String((e && e.message) || e)) ? "Le salon n’est pas encore activé (le SQL du salon n’a pas été lancé)." : String((e && e.message) || e).slice(0, 120); } SL.busy = false;
    const sig = SL.rows.map(x => x.id + x.maj + x.statut).join("|"); if (force || sig !== SL.sig) { SL.sig = sig; slDraw(); } }
  setInterval(() => { if (/^#\/salon\/?$/.test(location.hash) && !document.hidden) slLoad(); }, 2500);
  const slMe = r => (r.joueurs || []).indexOf(uidMe());
  const slCol = ["#dc2626", "#eab308", "#16a34a", "#2563eb"], slFace = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
  const slCard = (c, i, ok, extra) => { const col = SE.uno.cc(c), v = SE.uno.cv(c), t = v === 100 ? "🌈" : v === 101 ? "+4" : v === 10 ? "⛔" : v === 11 ? "🔁" : v === 12 ? "+2" : String(v);
    return `<div ${ok ? `role="button" tabindex="0" data-x="slplay" data-i="${i}"` : ""} style="width:48px;height:70px;border-radius:9px;border:3px solid #fff;background:${col < 0 ? "linear-gradient(135deg,#dc2626,#eab308,#16a34a,#2563eb)" : slCol[col]};color:#fff;font-weight:800;font-size:20px;display:flex;align-items:center;justify-content:center;opacity:${ok === false ? 0.45 : 1};${ok ? "cursor:pointer" : ""}">${t}</div>`; };
  const slTxt = r => { const me = slMe(r), nm = i => r.noms[i] || "?"; if (r.statut === "attente") { const att = (r.ok || []).map((o, i) => o ? null : nm(i)).filter(Boolean); return me === 0 ? "⏳ En attente de : " + att.join(", ") : (r.ok[me] ? "⏳ En attente des autres joueurs" : nm(0) + " t’invite !"); }
    if (r.statut === "annulee") return "❌ Partie annulée"; if (r.statut === "finie") return r.gagnant === -1 ? "🏳️ Partie abandonnée" : r.gagnant === me ? "🏆 Tu as gagné !" : "🏁 " + nm(r.gagnant) + " a gagné"; return r.tour === me ? "👉 À toi de jouer !" : "⏳ Tour de " + nm(r.tour); };
  const slYams = r => { const e = r.etat, me = slMe(r), mine = r.statut === "en_cours" && r.tour === me, n = r.joueurs.length;
    if (!SL.y || SL.y.id !== r.id || SL.y.maj !== r.maj || !mine) SL.y = { id: r.id, maj: r.maj, d: [], k: 0, hold: [false, false, false, false, false] }; const Y = SL.y, has = Y.k > 0;
    const head = `<tr><th></th>${r.noms.map((x, i) => `<th style="${r.tour === i && r.statut === "en_cours" ? "color:#fde047" : ""}">${E(x.slice(0, 7))}</th>`).join("")}</tr>`;
    const rows = SE.yams.names.map((nm, k) => `<tr><td style="text-align:left">${E(nm)}</td>${e.f.map((f, p) => f[k] !== null ? `<td>${f[k]}</td>` : p === me && mine && has ? `<td><span role="button" tabindex="0" data-x="slcat" data-k="${k}" style="display:inline-block;min-width:32px;padding:3px 6px;border-radius:8px;background:#22c55e55;cursor:pointer;font-weight:700">${SE.yams.score(k, Y.d)}</span></td>` : "<td>·</td>").join("")}</tr>`).join("");
    const tot = `<tr><td style="text-align:left"><b>Total (+35 si ≥ 63 en haut)</b></td>${e.f.map(f => `<td><b>${SE.yams.total(f)}</b></td>`).join("")}</tr>`;
    return `${mine ? `<div class="xh-dice" style="display:flex;gap:8px;justify-content:center;margin:12px 0">${(Y.d.length ? Y.d : [0, 0, 0, 0, 0]).map((v, i) => `<div role="button" tabindex="0" ${Y.d.length ? `data-x="slhold" data-i="${i}"` : ""} style="width:52px;height:52px;border-radius:12px;background:#fff;color:#111;font-size:36px;display:flex;align-items:center;justify-content:center;cursor:pointer;${Y.hold[i] ? "outline:4px solid #22c55e" : ""}">${v ? slFace[v - 1] : "?"}</div>`).join("")}</div>
      <p style="text-align:center">${Y.k < 3 ? `<button class="btn main" style="width:auto" data-x="slroll">🎲 ${Y.k ? "Relancer" : "Lancer"} (${3 - Y.k} restant${3 - Y.k > 1 ? "s" : ""})</button>` : "Choisis une case ci-dessous."}</p><p class="hint" style="text-align:center">${has ? "Touche un dé pour le garder, puis une case verte pour marquer." : ""}</p>` : ""}
      <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;text-align:center;font-size:14px">${head}${rows}${tot}</table></div>`; };
  const slUno = r => { const s = r.etat, me = slMe(r), mine = r.statut === "en_cours" && r.tour === me, top = s.di[s.di.length - 1], H = s.h[me] || [];
    return `<div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:8px 0">${r.noms.map((nm, i) => `<span style="padding:5px 9px;border-radius:12px;background:#ffffff14;${r.tour === i && r.statut === "en_cours" ? "outline:3px solid #fde047" : ""}">${E(nm.slice(0, 8))} · ${s.h[i].length} 🂠</span>`).join("")}</div>
      <div style="display:flex;gap:14px;justify-content:center;align-items:center;margin:10px 0">${slCard(top, 0, null)}<div style="text-align:center"><div style="width:30px;height:30px;border-radius:15px;background:${slCol[s.c]};margin:0 auto"></div><small>couleur</small><br><small>sens ${s.d === 1 ? "↻" : "↺"}</small></div>${mine && !s.dr ? `<div role="button" tabindex="0" data-x="sldraw" style="width:48px;height:70px;border-radius:9px;background:#1f2937;border:3px solid #fff;display:flex;align-items:center;justify-content:center;font-size:12px;cursor:pointer">Piocher</div>` : ""}</div>
      ${SL.wild !== null && mine ? `<p style="text-align:center"><b>Choisis la couleur :</b></p><p style="display:flex;gap:10px;justify-content:center">${slCol.map((c, i) => `<span role="button" tabindex="0" data-x="slcol" data-c="${i}" style="width:44px;height:44px;border-radius:22px;background:${c};cursor:pointer"></span>`).join("")}</p>` : ""}
      <div class="xh-hand" style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:10px 0">${H.map((c, i) => slCard(c, i, mine ? (SE.uno.playable(s, c) && (!s.dr || i === H.length - 1)) : null)).join("")}</div>
      ${mine && s.dr ? `<p style="text-align:center"><button class="btn" style="width:auto" data-x="slpass">Passer</button></p>` : ""}<p class="hint" style="text-align:center">Les mains sont cachées dans l’appli, mais pas dans les données : ne triche pas ! Pas d’annonce « Uno » à faire.</p>`; };
  PAGES.salon = () => { const me = uidMe(), h = lbHead("🎲 Salon (2 à 4 joueurs)"); if (!me) return h; if (!SL.rows.length && !SL.busy && !SL.sig) setTimeout(() => slLoad(true));
    const amis = amisOk(), cur = SL.rows.find(x => x.id === SL.sel);
    if (cur) return h + `<section class="card"><p><a href="#/salon" data-x="slback">← Mes parties</a></p><h3>${SLJ[cur.jeu][0]} ${SLJ[cur.jeu][1]} : ${cur.noms.map(E).join(", ")}</h3><p class="big" style="text-align:center">${slTxt(cur)}</p>${cur.statut === "en_cours" || cur.statut === "finie" ? (cur.jeu === "yams" ? slYams(cur) : slUno(cur)) : ""}${cur.statut === "en_cours" || cur.statut === "attente" ? `<button class="btn danger" data-x="slab" data-id="${E(cur.id)}">Abandonner</button>` : ""}</section>`;
    const row = r => `<p style="margin:8px 0"><b>${SLJ[r.jeu][0]} ${SLJ[r.jeu][1]}</b> · ${r.noms.map(E).join(", ")}<br>${slTxt(r)}<br>${r.statut === "attente" && !r.ok[slMe(r)] ? `<button class="btn main" style="width:auto" data-x="slok" data-id="${E(r.id)}" data-v="1">Accepter</button> <button class="btn" style="width:auto" data-x="slok" data-id="${E(r.id)}" data-v="0">Refuser</button>` : ""}${r.statut === "en_cours" || r.statut === "finie" ? `<button class="btn" style="width:auto" data-x="slopen" data-id="${E(r.id)}">${r.statut === "en_cours" ? "Ouvrir" : "Voir"}</button>` : ""}</p>`;
    return h + `<section class="card"><h3>Lancer une partie</h3>${SL.err ? `<p>⚠️ ${E(SL.err)}</p>` : ""}${amis.length ? `<select id="sljeu">${Object.keys(SLJ).map(k => `<option value="${k}" ${SL.jeu === k ? "selected" : ""}>${SLJ[k][0]} ${SLJ[k][1]}</option>`).join("")}</select><p class="hint">Choisis 1 à 3 amis :</p>${amis.map(u => `<label style="display:block;margin:4px 0"><input type="checkbox" data-x="slpick" data-u="${E(u)}" ${SL.pick.includes(u) ? "checked" : ""}> ${E(nomDe(u))}</label>`).join("")}<button class="btn main" data-x="slnew">▶️ Inviter</button>` : "<p>Ajoute d’abord des amis dans « Amis et duels ».</p>"}</section>
      <section class="card"><h3>Mes parties</h3>${SL.rows.length ? SL.rows.map(row).join("") : "<p>Aucune partie pour le moment.</p>"}<p class="hint">Les coups sont envoyés par l’appli de chacun : joue fair-play.</p></section>`; };
  enrobe("salon"); GROUPES[1][1].push(["salon", "🎲", "Salon 2-4 joueurs"]);
  document.addEventListener("change", ev => { const b = ev.target; if (b && b.dataset && b.dataset.x === "slpick" && /^#\/salon/.test(location.hash)) { const u = b.dataset.u; SL.pick = SL.pick.filter(x => x !== u); if (b.checked) { if (SL.pick.length >= 3) { b.checked = false; toastF("3 amis maximum"); } else SL.pick.push(u); } } if (b && b.id === "sljeu") SL.jeu = b.value; });
  const slPush = async (r, etat, next, gagnant) => { r.etat = etat; r.tour = next; if (gagnant !== null) { r.statut = "finie"; r.gagnant = gagnant; } SL.wild = null; slDraw(); await Cloud.rest("POST", "rpc/salon_jouer", { p_id: r.id, p_etat: etat, p_prochain: next, p_gagnant: gagnant }); return slLoad(true); };
  document.addEventListener("click", async ev => { const b = ev.target.closest && ev.target.closest('[data-x^="sl"]'); if (!b || !/^#\/salon/.test(location.hash) || b.dataset.x === "slpick") return; const x = b.dataset.x, id = b.dataset.id, me = uidMe(); if (!me) return;
    const r = SL.rows.find(q => q.id === SL.sel), mine = r && r.statut === "en_cours" && r.tour === slMe(r), p = r ? slMe(r) : -1;
    try {
      if (x === "slback") { ev.preventDefault(); SL.sel = null; SL.wild = null; return slDraw(); } if (x === "slopen") { SL.sel = id; SL.wild = null; return slDraw(); }
      if (x === "slnew") { const j = (document.getElementById("sljeu") || {}).value || SL.jeu, pk = SL.pick.slice(0, 3); if (!SLJ[j] || !pk.length) { toastF("Choisis au moins un ami."); return; } const n = pk.length + 1, etat = j === "yams" ? SE.yams.init(n) : SE.uno.init(n, Math.random), noms = [nomDe(me)].concat(pk.map(nomDe));
        await Cloud.rest("POST", "rpc/salon_creer", { p_jeu: j, p_amis: pk, p_noms: noms, p_etat: etat }); SL.pick = []; toastF("Invitations envoyées !"); return slLoad(true); }
      if (x === "slok") { await Cloud.rest("POST", "rpc/salon_repondre", { p_id: id, p_oui: b.dataset.v === "1" }); if (b.dataset.v === "1") SL.sel = id; return slLoad(true); }
      if (x === "slab") { if (!confirm("Abandonner la partie ? Elle s’arrête pour tout le monde.")) return; await Cloud.rest("POST", "rpc/salon_abandon", { p_id: id }); SL.sel = null; return slLoad(true); }
      if (!r || !mine) return;
      if (r.jeu === "yams") { const Y = SL.y; if (!Y) return;
        if (x === "slroll" && Y.k < 3) { Y.d = Y.d.length ? Y.d.map((v, i) => Y.hold[i] ? v : 1 + Math.floor(Math.random() * 6)) : [0, 0, 0, 0, 0].map(() => 1 + Math.floor(Math.random() * 6)); Y.k++; return slDraw(); }
        if (x === "slhold" && Y.d.length && Y.k < 3) { const i = Number(b.dataset.i); Y.hold[i] = !Y.hold[i]; return slDraw(); }
        if (x === "slcat" && Y.k > 0) { const t = SE.yams.apply(r.etat, p, Number(b.dataset.k), Y.d); if (!t) return; const fin = SE.yams.done(t); SL.y = null; return slPush(r, t, fin ? p : (p + 1) % r.joueurs.length, fin ? SE.yams.winner(t) : null); } return; }
      const s = r.etat;
      if (x === "slplay") { const i = Number(b.dataset.i), c = s.h[p][i]; if (c === undefined || !SE.uno.playable(s, c) || (s.dr && i !== s.h[p].length - 1)) return; if (c >= 100) { SL.wild = i; return slDraw(); } const o = SE.uno.play(s, p, i, 0, Math.random); if (!o) return; return slPush(r, o.s, o.next, o.win); }
      if (x === "slcol" && SL.wild !== null) { const o = SE.uno.play(s, p, SL.wild, Number(b.dataset.c), Math.random); if (!o) { SL.wild = null; return slDraw(); } return slPush(r, o.s, o.next, o.win); }
      if (x === "sldraw" && !s.dr) { const o = SE.uno.draw(s, p, Math.random); if (!o) return; return slPush(r, o.s, o.next, null); }
      if (x === "slpass" && s.dr) { const o = SE.uno.pass(s, p); if (!o) return; return slPush(r, o.s, o.next, null); }
    } catch (e) { SL.err = String((e && e.message) || e).slice(0, 120); toastF("⚠️ " + SL.err); slLoad(true); } });
  // ---------- v2.133.0 : l'écran « Événement » ne garde que les événements ; tout le reste passe dans « Plus » ----------
  const EVKEEP = ["calendrier", "bonus", "jours", "boss", "anniversaires", "quetes", "evguide"];
  const SECP = [["🪙 Boutique et collection", ["boutique", "collection", "vestiaire", "album", "ambiances", "cartes", "atelier", "carte", "uniques", "encheres"]],
    ["🎯 Défis et progression", ["defis", "defijour", "serie", "ligues", "trophees", "niveaux", "messtats", "graphiques", "missions", "evbilan", "livre", "sondages"]],
    ["👥 Social", ["amis", "monprofil", "nouveautes", "aide", "cadeaux", "tournois", "live", "salon", "petitsmsg", "defsem", "partage", "messages", "rivalite", "duel", "tournoi"]],
    ["🎲 Jeux du quotidien", ["roue", "defi", "question", "choisir", "gage", "memoire", "blague", "soiree"]],
    ["🎨 Confort", ["themes", "tuto", "reglages", "carnet", "evsauvegarde", "sauvegarde"]]];
  const DEJA_PLUS = ["succes"];
  const hors = () => GROUPES.flatMap(g => g[1]).filter(x => !EVKEEP.includes(x[0]) && !DEJA_PLUS.includes(x[0]));
  hors().forEach(x => { const o = PAGES[x[0]]; if (typeof o === "function") PAGES[x[0]] = function () { const h = o.apply(this, arguments); return typeof h === "string" ? h.replace('href="#/evenements">← Événement</a>', 'href="#/plus">← Plus</a>') : h; }; });
  { const evf = PAGES.evenements; PAGES.evenements = function () { let h = evf.apply(this, arguments).replace(/<a href="#\/([a-z0-9_-]+)"[^>]*><span>[^<]*<\/span>[^<]*<\/a>/gi, (m, k) => EVKEEP.includes(k) ? m : "");
      const as = (h.match(/<a href="#\/[a-z0-9_-]+"[^>]*><span>[^<]*<\/span>[^<]*<\/a>/gi) || []).sort((a, b) => EVKEEP.indexOf((a.match(/#\/([a-z0-9_-]+)/i) || [])[1]) - EVKEEP.indexOf((b.match(/#\/([a-z0-9_-]+)/i) || [])[1])); let n = 0;
      h = h.replace(/<h3 class="evh">[^<]*<\/h3>\s*<nav class="evnav">[\s\S]*?<\/nav>/g, () => n++ ? "" : `<h3 class="evh">🎉 Événements</h3><nav class="evnav">${as.join("")}</nav>`);
      return h.replace("Chercher (roue, cartes, boss…)", "Chercher (calendrier, boss, jours…)"); }; }
  const HUBSUB = { "Boutique et collection": "Boutique, objets, enchères", "Défis et progression": "Défis, niveaux, statistiques", "Social": "Amis, cadeaux, tournois", "Jeux du quotidien": "Roue, gages, questions", "Confort": "Thèmes, tutoriel, réglages", "Outils": "Autres fonctions" };
  const hubSecs = () => { const all = hors(), used = new Set(), secs = SECP.map(([t, ks]) => { const it = ks.map(k => all.find(x => x[0] === k)).filter(Boolean); it.forEach(x => used.add(x[0])); return [t, it]; }), rest = all.filter(x => !used.has(x[0]));
    if (rest.length) secs.push(["🧰 Outils", rest]); return secs.filter(x => x[1].length).map(([t, it]) => { const m = t.match(/^(\S+)\s+(.*)$/) || ["", "📁", t]; return { ico: m[1], nom: m[2], it }; }); };
  for (let k = 0; k < 8; k++) PAGES["plushub" + k] = () => { const h = hubSecs()[k]; if (!h) return '<a class="evback" href="#/plus">← Plus</a><section class="card"><p>Rien ici pour le moment.</p></section>'; return `<a class="evback" href="#/plus">← Plus</a><section class="card nav"><h2>${h.ico} ${E(h.nom)}</h2>${h.it.map(x => `<a href="#/${x[0]}"><i>${x[1]}</i><span>${E(x[2])}</span><u>›</u></a>`).join("")}</section>`; };
  const plusHtml = () => `<div id="evplus"><div class="hubgrid"><a class="card hubt" href="#/evenements"><i>🎉</i><b>Événements</b><small>Calendrier, bonus et surprises</small></a>${hubSecs().map((h, k) => `<a class="card hubt" href="#/plushub${k}"><em>${h.it.length}</em><i>${h.ico}</i><b>${E(h.nom)}</b><small>${E(HUBSUB[h.nom] || "")}</small></a>`).join("")}</div></div>`;
  { const op = PAGES.plus; if (op) PAGES.plus = function () { const h = op.apply(this, arguments); if (h.includes('id="evplus"')) return h; const k = '<section class="card nav"><h2>🎮 Jeux</h2>'; if (h.includes(k)) return h.replace(k, plusHtml() + k); const e = h.indexOf("</section>"); return e < 0 ? h + plusHtml() : h.slice(0, e + 10) + plusHtml() + h.slice(e + 10); }; }
  // filet de sécurité : si un autre fichier remplace la page « Plus », on ajoute quand même mes rubriques
  { const fix = () => { try { if (location.hash !== "#/plus") return; const r = document.getElementById("root"); if (!r || document.getElementById("evplus") || !r.firstElementChild) return; const f = r.querySelector(".card"); const t = document.createElement("div"); t.innerHTML = plusHtml(); f ? f.after(t.firstChild) : r.prepend(t.firstChild); } catch (e) { } };
    const r0 = document.getElementById("root"); if (r0) new MutationObserver(fix).observe(r0, { childList: true }); addEventListener("hashchange", () => setTimeout(fix, 80)); setTimeout(fix, 400); }
  // ---------- v2.138.0 : admin joueurs — fiche détaillée, notes privées, comptes en double, comparaison ----------
  const AJ = { q: "", tag: "", uid: "", f: null, fu: "", notes: null, nt: 0, msg: "", ca: "", cb: "", dbl: null, dt: 0, err: "", busy: 0 };
  const ajErr = e => { const m = String((e && e.message) || e); return /PGRST202|42883|PGRST205|42P01|404|Could not find|does not exist/i.test(m) ? "Colle d’abord supabase-admin-joueurs.sql dans Supabase (une seule fois)." : /42501|403|Réservé/i.test(m) ? "Ton compte n’est pas administrateur." : "Action impossible : " + m.slice(0, 120); };
  const ajTry = async p => { try { return (await p) || []; } catch (e) { return []; } };
  const ajRedraw = () => { if (/^#\/admin\/(joueur|doublons|comparer)/.test(location.hash)) redrawAdm(); };
  const ajBoard = async () => { try { if (!(Cloud.board || []).length) await Cloud.loadBoard(); } catch (e) { } };
  const ajNotes = async force => { if (!force && AJ.notes && Date.now() - AJ.nt < 30000) return; AJ.nt = Date.now(); try { AJ.notes = (await Cloud.rest("GET", "notes_admin?select=user_id,note,tags,updated_at")) || []; AJ.err = ""; } catch (e) { AJ.notes = AJ.notes || []; AJ.err = ajErr(e); } };
  const ajSt = p => { const s = (p && p.stats) || {}, c = s.cartes || {}, a = s.autres || {}, j = (c.jouees || 0) + (a.jouees || 0), v = (c.victoires || 0) + (a.victoires || 0), per = s.per || {}; return { j, v, tx: j ? Math.round(v * 100 / j) : 0, pg: (c.pg || 0) + (a.pg || 0), lvl: s.lvl || 0, pres: s.pres || 0, sw: (per.w || {}).v || 0, jw: (per.w || {}).j || 0, titre: s.titre ? (typeof s.titre === "string" ? s.titre : s.titre.n || "") : "", bio: s.bio || "" }; };
  const ajLoadFiche = async uid => { if (AJ.busy) return; AJ.busy = 1; AJ.fu = uid; AJ.f = null; await ajBoard(); await ajNotes(true);
    const q = encodeURIComponent(uid), [sa, me, am, un, vi] = await Promise.all([ajTry(Cloud.rest("GET", "sanctions?select=type,raison,until,created_at&user_id=eq." + q + "&order=created_at.desc&limit=15")), ajTry(Cloud.rest("GET", "messages_equipe?select=titre,texte,lu,created_at&user_id=eq." + q + "&order=created_at.desc&limit=5")), ajTry(Cloud.rest("GET", "amis?select=a,b,ok&or=(a.eq." + q + ",b.eq." + q + ")&limit=100")), ajTry(Cloud.rest("GET", "uniques?select=serial,nom,emoji,rarete&owner=eq." + q)), ajTry(Cloud.rest("GET", "visiteurs?select=vid,dev,ip,first,last,n,banned&user_id=eq." + q + "&order=last.desc&limit=10"))]);
    AJ.f = { sa, me, am, un, vi }; AJ.busy = 0; ajRedraw(); };
  const ajNom = id => { const p = (Cloud.board || []).find(x => x.user_id === id); return p && p.pseudo ? p.pseudo : "Joueur " + String(id).slice(0, 6); };
  const ajNote = id => (AJ.notes || []).find(n => n.user_id === id);
  const ajTags = ["VIP", "À surveiller", "Ami", "Testeur", "Ancien", "Triche ?"];
  const ajFmt = t => t ? new Date(t).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "–";
  const ajPage = uid => { const B = Cloud.board || [];
    if (uid) { if (AJ.fu !== uid || (!AJ.f && !AJ.busy)) ajLoadFiche(uid); const p = B.find(x => x.user_id === uid) || { user_id: uid, stats: {} }, s = ajSt(p), f = AJ.f, nt = ajNote(uid) || { note: "", tags: [] };
      const sec = (t, body) => `<section class="card"><h3>${t}</h3>${body}</section>`, amis = f ? f.am.map(x => ({ id: x.a === uid ? x.b : x.a, ok: x.ok })) : [];
      return backA + `<section class="card"><h1>${E(p.avatar || "🎲")} ${E(p.pseudo || "Joueur")}</h1><p class="hint">${E(uid)}</p>${AJ.msg ? `<p><b>${E(AJ.msg)}</b></p>` : ""}${s.titre ? `<p>🎖️ ${E(s.titre)}</p>` : ""}${s.bio ? `<p>« ${E(s.bio)} »</p>` : ""}<p>Niveau <b>${s.lvl || "–"}</b>${s.pres ? " · ⭐".repeat(1) + " prestige " + s.pres : ""}</p>
        <p><a class="btn" href="#/admin/messages/${E(uid)}">✉️ Message</a> <a class="btn" href="#/admin/sanctions">🔇 Sanctions</a> <button class="btn" style="width:auto" data-x="ajcmp" data-u="${E(uid)}">⚖️ Comparer</button> <button class="btn" style="width:auto" data-x="ajref" data-u="${E(uid)}">🔄</button></p></section>
        ${sec("📊 Statistiques", `<p>${s.j} parties · ${s.v} victoires (${s.tx} %) · ${s.pg} points de progression</p><p>Cette semaine : ${s.jw} parties, ${s.sw} victoires</p>`)}
        ${sec("📝 Notes privées", `<p class="hint">Visibles par les administrateurs seulement.</p>${(nt.tags || []).length ? `<p>${nt.tags.map(t => `<span class="chip">${E(t)}</span>`).join(" ")}</p>` : ""}<textarea id="ajn" rows="3" maxlength="500" placeholder="Ta remarque">${E(nt.note)}</textarea><input id="ajt" value="${E((nt.tags || []).join(", "))}" placeholder="Étiquettes séparées par des virgules (5 max)"><p>${ajTags.map(t => `<button class="btn" style="width:auto" data-x="ajtag" data-t="${E(t)}">${E(t)}</button>`).join(" ")}</p><button class="btn main" data-x="ajsave" data-u="${E(uid)}">💾 Enregistrer la note</button>${nt.updated_at ? `<p class="hint">Dernière modification : ${ajFmt(nt.updated_at)}</p>` : ""}`)}
        ${f ? `${sec("⚠️ Sanctions (" + f.sa.length + ")", f.sa.length ? f.sa.map(x => `<p>${x.type === "mute" ? "🔇 Sourdine" : "⚠️ Avertissement"} · ${ajFmt(x.created_at)}<br><small>${E(x.raison)}${x.until ? " · jusqu’au " + ajFmt(x.until) : ""}</small></p>`).join("") : "<p>Aucune sanction.</p>")}
        ${sec("👥 Amis (" + amis.filter(a => a.ok).length + ")", amis.length ? amis.map(a => `<p><a href="#/admin/joueur/${E(a.id)}">${E(ajNom(a.id))}</a>${a.ok ? "" : " <small>(demande en attente)</small>"}</p>`).join("") : "<p>Aucun ami.</p>")}
        ${sec("💎 Objets uniques (" + f.un.length + ")", f.un.length ? f.un.map(u => `<p>${E(u.emoji)} ${E(u.nom)} #${u.serial} <small>${E(u.rarete)}</small></p>`).join("") : "<p>Aucun.</p>")}
        ${sec("✉️ Derniers messages de l’équipe", f.me.length ? f.me.map(m => `<p><b>${E(m.titre)}</b> · ${ajFmt(m.created_at)} ${m.lu ? "✅ lu" : "⏳"}<br><small>${E(m.texte)}</small></p>`).join("") : "<p>Aucun.</p>")}
        ${sec("📱 Appareils et connexions", f.vi.length ? f.vi.map(v => `<p>${E(v.dev || "appareil")} · IP ${E(v.ip || "?")}<br><small>vu ${v.n || 1} fois · dernière visite ${ajFmt(v.last)}${v.banned ? " · 🚫 banni" : ""}</small></p>`).join("") : "<p>Aucune donnée.</p>")}` : `<section class="card"><p>Chargement de la fiche…</p></section>`}`; }
    if (!AJ.notes || Date.now() - AJ.nt > 30000) ajNotes().then(ajRedraw); if (!B.length) ajBoard().then(ajRedraw);
    const k = Core.norm(AJ.q), L = B.filter(p => (!k || Core.norm(p.pseudo || "").includes(k)) && (!AJ.tag || ((ajNote(p.user_id) || {}).tags || []).includes(AJ.tag))).sort((a, b) => String(a.pseudo || "").localeCompare(String(b.pseudo || ""))).slice(0, 60), usedTags = [...new Set((AJ.notes || []).flatMap(n => n.tags || []))];
    return backA + `<section class="card"><h1>🧾 Fiche joueur</h1><p class="hint">Cherche un joueur pour voir tout ce qui le concerne sur une seule page.${AJ.err ? " <b>" + E(AJ.err) + "</b>" : ""}</p><input id="ajq" value="${E(AJ.q)}" placeholder="🔍 Pseudo" autocomplete="off">${usedTags.length ? `<p>${["", ...usedTags].map(t => `<button class="btn ${AJ.tag === t ? "main" : ""}" style="width:auto" data-x="ajft" data-t="${E(t)}">${t ? E(t) : "Tous"}</button>`).join(" ")}</p>` : ""}</section>
      <section class="card" id="ajlist">${L.length ? L.map(p => { const s = ajSt(p), n = ajNote(p.user_id); return `<p><a href="#/admin/joueur/${E(p.user_id)}">${E(p.avatar || "🎲")} <b>${E(p.pseudo || "Joueur")}</b></a> · ${s.j} parties${n && n.tags && n.tags.length ? " · " + n.tags.map(t => `<span class="chip">${E(t)}</span>`).join(" ") : ""}${n && n.note ? " 📝" : ""}</p>`; }).join("") : "<p>Aucun joueur trouvé.</p>"}</section>`; };
  // --- comptes en double
  const ajLev = (a, b) => { if (Math.abs(a.length - b.length) > 1) return 9; const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
  const ajDbl = vis => { const B = Cloud.board || [], out = [], groupBy = (key, label) => { const m = {}; vis.forEach(v => { if (v.user_id && v[key]) (m[v[key]] = m[v[key]] || new Set()).add(v.user_id); }); Object.entries(m).forEach(([k, s]) => { if (s.size > 1 && s.size <= 8) out.push({ t: label, k, ids: [...s] }); }); };
    groupBy("dev", "Même appareil"); groupBy("ip", "Même adresse IP");
    const nz = p => Core.norm(String(p.pseudo || "")).replace(/[^a-z]/g, ""), seen = new Set(); for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = nz(B[i]), b = nz(B[j]); if (a.length >= 5 && b.length >= 5 && (a === b || ajLev(a, b) <= 1)) { const key = [B[i].user_id, B[j].user_id].sort().join(); if (!seen.has(key)) { seen.add(key); out.push({ t: "Pseudos très proches", k: B[i].pseudo + " / " + B[j].pseudo, ids: [B[i].user_id, B[j].user_id] }); } } }
    return out; };
  const ajLoadDbl = async () => { AJ.dt = Date.now(); await ajBoard(); try { const vis = (await Cloud.rest("GET", "visiteurs?select=user_id,dev,ip&user_id=not.is.null&limit=2000")) || []; AJ.dbl = ajDbl(vis); AJ.err = ""; } catch (e) { AJ.dbl = ajDbl([]); AJ.err = /visiteurs|42P01|404/.test(String(e.message || e)) ? "La table « visiteurs » n’existe pas : seuls les pseudos proches sont comparés." : ""; } ajRedraw(); };
  const ajDblPage = () => { if (!AJ.dbl || Date.now() - AJ.dt > 120000) { if (!AJ.busy) ajLoadDbl(); }
    const L = AJ.dbl; return backA + `<section class="card"><h1>👯 Comptes en double</h1><p class="hint">Des signes qui <b>peuvent</b> indiquer plusieurs comptes d’une même personne. Une adresse IP partagée peut aussi être une famille ou une école : vérifie avant d’agir.${AJ.err ? " <b>" + E(AJ.err) + "</b>" : ""}</p><button class="btn" data-x="ajdbl">🔄 Actualiser</button></section>
      ${L ? (L.length ? L.map(g => `<section class="card"><h3>${E(g.t)}</h3><p class="hint">${E(String(g.k).length > 28 && g.t !== "Pseudos très proches" ? String(g.k).slice(0, 10) + "…" : g.k)}</p>${g.ids.map(id => `<p><a href="#/admin/joueur/${E(id)}">${E(ajNom(id))}</a></p>`).join("")}${g.ids.length === 2 ? `<button class="btn" style="width:auto" data-x="ajcmp2" data-a="${E(g.ids[0])}" data-b="${E(g.ids[1])}">⚖️ Comparer</button>` : ""}</section>`).join("") : `<section class="card"><p>✅ Aucun doublon détecté.</p></section>`) : `<section class="card"><p>Analyse en cours…</p></section>`}`; };
  // --- comparer deux joueurs
  const ajCmpPage = () => { const B = (Cloud.board || []).slice().sort((a, b) => String(a.pseudo || "").localeCompare(String(b.pseudo || ""))); if (!B.length) ajBoard().then(ajRedraw);
    const sel = (id, cur) => `<select id="${id}"><option value="">— choisir —</option>${B.map(p => `<option value="${E(p.user_id)}" ${p.user_id === cur ? "selected" : ""}>${E(p.pseudo || "Joueur")}</option>`).join("")}</select>`;
    const pa = B.find(p => p.user_id === AJ.ca), pb = B.find(p => p.user_id === AJ.cb); let t = "";
    if (pa && pb) { const a = ajSt(pa), b = ajSt(pb), row = (l, x, y, hi) => { const w = x === y ? 0 : ((x > y) === (hi !== false) ? 1 : 2); return `<tr><td style="text-align:right;${w === 1 ? "font-weight:700;color:#22c55e" : ""}">${E(String(x))}</td><td style="text-align:center"><small>${l}</small></td><td style="${w === 2 ? "font-weight:700;color:#22c55e" : ""}">${E(String(y))}</td></tr>`; };
      t = `<section class="card"><table style="width:100%"><tr><th style="text-align:right">${E(pa.avatar || "")} ${E(pa.pseudo)}</th><th></th><th style="text-align:left">${E(pb.avatar || "")} ${E(pb.pseudo)}</th></tr>${row("Parties", a.j, b.j)}${row("Victoires", a.v, b.v)}${row("Taux de victoire %", a.tx, b.tx)}${row("Niveau", a.lvl, b.lvl)}${row("Prestige", a.pres, b.pres)}${row("Victoires cette semaine", a.sw, b.sw)}${row("Points de progression", a.pg, b.pg)}</table><p><a href="#/admin/joueur/${E(pa.user_id)}">Fiche de ${E(pa.pseudo)}</a> · <a href="#/admin/joueur/${E(pb.user_id)}">Fiche de ${E(pb.pseudo)}</a></p></section>`; }
    return backA + `<section class="card"><h1>⚖️ Comparer deux joueurs</h1><p>${sel("ajca", AJ.ca)} <b>contre</b> ${sel("ajcb", AJ.cb)}</p><button class="btn main" data-x="ajgo">Comparer</button></section>${t}`; };
  document.addEventListener("input", ev => { if (ev.target.id !== "ajq" || !admin()) return; AJ.q = ev.target.value; const o = document.getElementById("ajlist"); if (!o) return; const tmp = document.createElement("div"); tmp.innerHTML = ajPage(""); const n = tmp.querySelector("#ajlist"); if (n) o.innerHTML = n.innerHTML; });
  onClick(async ev => { const b = ev.target.closest('[data-x^="aj"]'); if (!b || !admin()) return; const x = b.dataset.x, v = id => { const o = document.getElementById(id); return o ? String(o.value || "").trim() : ""; }; AJ.msg = "";
    try {
      if (x === "ajft") { AJ.tag = b.dataset.t; redrawAdm(); return; }
      if (x === "ajref") { AJ.f = null; AJ.fu = ""; AJ.busy = 0; redrawAdm(); return; }
      if (x === "ajtag") { const o = document.getElementById("ajt"); if (!o) return; const l = o.value.split(",").map(t => t.trim()).filter(Boolean), t = b.dataset.t; o.value = (l.includes(t) ? l.filter(y => y !== t) : [...l, t]).slice(0, 5).join(", "); return; }
      if (x === "ajsave") { const u = b.dataset.u, tags = v("ajt").split(",").map(t => t.trim().slice(0, 20)).filter(Boolean).slice(0, 5); await rpcA("admin_note", { p_user: u, p_note: v("ajn").slice(0, 500), p_tags: tags }); jrn("📝 Note joueur " + ajNom(u)); AJ.msg = "✅ Note enregistrée."; await ajNotes(true); redrawAdm(); return; }
      if (x === "ajcmp") { AJ.ca = b.dataset.u; AJ.cb = ""; location.hash = "#/admin/comparer"; return; }
      if (x === "ajcmp2") { AJ.ca = b.dataset.a; AJ.cb = b.dataset.b; location.hash = "#/admin/comparer"; return; }
      if (x === "ajgo") { AJ.ca = v("ajca"); AJ.cb = v("ajcb"); redrawAdm(); return; }
      if (x === "ajdbl") { AJ.dbl = null; ajLoadDbl(); redrawAdm(); return; }
    } catch (e) { AJ.msg = ajErr(e); AJ.busy = 0; redrawAdm(); } });
  window.addEventListener("hashchange", () => { if (/^#\/admin\/joueur/.test(location.hash)) AJ.msg = ""; });

  // ---------- v2.139.0 : admin animation — tournois, programmation, promos et stock limité ----------
  const isoJ = d => { d = d || NOW(); const p = n => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };
  const isoOk = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ""));
  const pubCfg = async mut => { const c = JSON.parse(JSON.stringify(CF)); mut(c); const clean = cfgClean(c); await rpcA("admin_set_event_config", { p_data: clean }); if (!testOn()) CF = clean; try { localStorage.setItem(CFGK, JSON.stringify(CF)); } catch (e) { } return clean; };
  const keyOf = x => x[0] + ":" + x[1];
  const promoDe = x => (CF.promos || []).find(p => p.k === keyOf(x) && (!p.from || isoJ() >= p.from) && isoJ() <= p.until);
  function promoPrix(x, p) { try { const e = CF.eco || {}, ov = e.prix && e.prix[keyOf(x)], p0 = p; if (ov) p = Math.max(1, Math.round(p * ov / x[4])); const ab = abDe(x); if (ab) p = Math.max(1, Math.round(p0 * (abGrp() === "B" ? ab.b : ab.a) / x[4])); const o = promoDe(x); return o ? Math.max(1, Math.round(p * (1 - o.pct / 100))) : p; } catch (e) { return p; } }
  function ecoMul(src, n) { try { const m = CF.eco && CF.eco.mult && CF.eco.mult[src]; return m === undefined ? n : Math.max(0, Math.round(n * m)); } catch (e) { return n; } }
  // --- stock limité (compteur côté serveur)
  const STK = { rows: [], t: 0, err: "" };
  const stkLoad = async () => { if (!uidMe() || Date.now() - STK.t < 15000) return; STK.t = Date.now(); try { STK.rows = (await Cloud.rest("GET", "stock_boutique?select=k,total,vendu")) || []; STK.err = ""; } catch (e) { STK.rows = []; STK.err = String((e && e.message) || e); } if (/^#\/(boutique|admin\/promos)/.test(location.hash)) { const k = location.hash.slice(2).split(/[/?]/)[0]; if (k === "boutique") show("boutique"); else redrawAdm(); } };
  const stkRow = x => STK.rows.find(r => r.k === keyOf(x));
  { const ob = PAGES.boutique; PAGES.boutique = function () { let h = ob.apply(this, arguments); stkLoad();
    const pr = (CF.promos || []).filter(p => (!p.from || isoJ() >= p.from) && isoJ() <= p.until).map(p => { const x = SHOP.find(y => keyOf(y) === p.k); return x ? `<p>🏷️ ${E(x[2])} <b>${E(x[3])}</b> : −${p.pct} % <small>jusqu’au ${p.until.split("-").reverse().join("/")}</small>${aDeja(x) ? " ✅" : ""}</p>` : ""; }).join("");
    const st = STK.rows.map(r => { const x = SHOP.find(y => keyOf(y) === r.k); return x ? `<p>⏳ ${E(x[2])} <b>${E(x[3])}</b> : ${r.total - r.vendu > 0 ? "plus que <b>" + (r.total - r.vendu) + "</b> sur " + r.total : "<b>épuisé</b>"}</p>` : ""; }).join("");
    return pr || st ? h + `<section class="card"><h2>🏷️ Promos et séries limitées</h2>${pr}${st}${st ? `<p class="hint">Une série limitée est vendue en un nombre d’exemplaires fixé, un par joueur. Connexion requise pour acheter.</p>` : ""}</section>` : h; }; }
  async function stockBuy(x, i) { const r = stkRow(x); if (!r || aDeja(x)) return; if (!uidMe()) { toastF("Connecte-toi pour acheter une série limitée."); return; } if (r.vendu >= r.total) { toastF("Épuisé !"); return; }
    const p = prixN(x, i); if (pieces() < p) return;
    try { await Cloud.rest("POST", "rpc/stock_prendre", { p_k: r.k }); r.vendu++; ccDep(p); Core.set("event.achats", [...(Core.get("event.achats") || []), r.k]); try { confetti(); majChip(); } catch (e) { } toastF("🎉 " + x[3] + " : exemplaire n°" + r.vendu + " sur " + r.total + " !"); STK.t = 0; show("boutique"); }
    catch (e) { toastF(String((e && e.message) || e).replace(/^.*?:\s*/, "").slice(0, 80)); STK.t = 0; stkLoad(); } }
  document.addEventListener("click", ev => { const b = ev.target.closest && ev.target.closest('[data-x="buy"]'); if (!b) return; const i = Number(b.dataset.i), x = SHOP[i]; if (!x || x[0] === "b" || !stkRow(x)) return; ev.stopImmediatePropagation(); ev.preventDefault(); stockBuy(x, i); }, true);
  // --- événements / cadeaux programmés
  const progAuto = () => { try { const l = (CF.prog || []), vu = Core.get("event.prog") || [], j = isoJ(), lim = isoJ(new Date(NOWMS() - 60 * 864e5)); let n = 0;
    l.forEach(g => { if (g.date > j || g.date < lim || vu.includes(g.id)) return; vu.push(g.id); if (g.p > 0) gagner(g.p); n++; try { toast((g.emoji || "🎁") + " " + g.nom + (g.p > 0 ? " : +" + g.p + " 🪙" : "") + (g.msg ? " — " + g.msg : "")); } catch (e) { } });
    if (n) { Core.set("event.prog", vu.slice(-60)); try { majChip(); } catch (e) { } } } catch (e) { } };
  setTimeout(progAuto, 2500); setTimeout(progAuto, 6000);
  const PQ = { msg: "" };
  const progPage = () => { const L = (CF.prog || []).slice().sort((a, b) => a.date.localeCompare(b.date)), j = isoJ();
    return backA + `<section class="card"><h1>🗓️ Événements programmés</h1><p class="hint">Programme à l’avance une surprise : à la date choisie, chaque joueur reçoit (une seule fois, à l’ouverture de l’appli) une notification et des pièces. 12 maximum.</p>${PQ.msg ? `<p><b>${E(PQ.msg)}</b></p>` : ""}
      <input id="xgn" placeholder="Nom (ex. Cadeau de Pâques)" maxlength="40"><input id="xge" placeholder="Emoji" maxlength="4" style="width:80px" value="🎁"><input id="xgd" type="date" value="${j}"><input id="xgp" type="number" min="0" max="100000" placeholder="Pièces offertes (0 = aucune)" value="50"><input id="xgm" placeholder="Petit message (facultatif)" maxlength="80"><button class="btn main" data-x="xgadd">➕ Programmer</button></section>
      <section class="card"><h2>À venir et passés (${L.length})</h2>${L.length ? L.map(g => `<p>${E(g.emoji)} <b>${E(g.nom)}</b> · ${g.date.split("-").reverse().join("/")} ${g.date > j ? "⏳ à venir" : g.date === j ? "🟢 aujourd’hui" : "✔️ passé"}<br><small>${g.p ? "+" + g.p + " 🪙" : "sans pièces"}${g.msg ? " · " + E(g.msg) : ""}</small> <button class="btn danger" style="width:auto" data-x="xgdel" data-i="${E(g.id)}">Retirer</button></p>`).join("") : "<p>Rien de programmé.</p>"}</section>`; };
  // --- promos et stock (admin)
  const XP = { msg: "" };
  const promosPage = () => { stkLoad(); const O = SHOP.filter(x => x[0] !== "b"), opts = O.map(x => `<option value="${E(keyOf(x))}">${E(x[2] + " " + x[3] + " — " + x[4] + " 🪙")}</option>`).join(""), P = CF.promos || [];
    return backA + `<section class="card"><h1>🏷️ Promos et stock limité</h1>${XP.msg ? `<p><b>${E(XP.msg)}</b></p>` : ""}<h2>Nouvelle promotion</h2><select id="xpk">${opts}</select><input id="xpp" type="number" min="5" max="90" value="20" placeholder="Réduction en %"><label>Du <input id="xpf" type="date" value="${isoJ()}"></label> <label>au <input id="xpu" type="date" value="${isoJ(new Date(NOWMS() + 7 * 864e5))}"></label><button class="btn main" data-x="xpadd">🏷️ Publier la promo</button></section>
      <section class="card"><h2>Promos (${P.length})</h2>${P.length ? P.map(p => { const x = SHOP.find(y => keyOf(y) === p.k); return `<p>${x ? E(x[2] + " " + x[3]) : E(p.k)} : −${p.pct} % · ${p.from ? p.from.split("-").reverse().join("/") + " → " : "jusqu’au "}${p.until.split("-").reverse().join("/")} <button class="btn danger" style="width:auto" data-x="xpdel" data-k="${E(p.k)}">Retirer</button></p>`; }).join("") : "<p>Aucune promotion.</p>"}</section>
      <section class="card"><h2>Série limitée (stock)</h2><p class="hint">Un nombre fixe d’exemplaires, un par joueur, compté sur le serveur. Nécessite supabase-tournois-stock.sql.${STK.err ? " <b>" + E(/PGRST205|42P01|404/.test(STK.err) ? "SQL pas encore collé." : STK.err.slice(0, 80)) + "</b>" : ""}</p><select id="xsk">${opts}</select><input id="xst" type="number" min="1" max="100000" value="10" placeholder="Nombre d’exemplaires"><button class="btn main" data-x="xsset">Définir le stock</button>
      ${STK.rows.length ? STK.rows.map(r => { const x = SHOP.find(y => keyOf(y) === r.k); return `<p>${x ? E(x[2] + " " + x[3]) : E(r.k)} : <b>${r.vendu}</b> vendu${r.vendu > 1 ? "s" : ""} sur ${r.total} <button class="btn danger" style="width:auto" data-x="xsdel" data-k="${E(r.k)}">Lever la limite</button></p>`; }).join("") : ""}</section>`; };
  // --- tournois (données partagées)
  const TJ = { t: [], i: [], m: [], err: "", msg: "", ld: 0, at: 0 };
  const tjRoot = () => { const k = location.hash.slice(2).split(/[/?]/)[0]; return k === "tournois" || /^#\/admin\/tournois/.test(location.hash); };
  const tjLoad = async force => { if (!uidMe() || TJ.ld || (!force && Date.now() - TJ.at < 15000)) return; TJ.ld = 1; TJ.at = Date.now(); try { await ajBoard(); TJ.t = (await Cloud.rest("GET", "tournois?select=id,nom,jeu,taille,statut,recompense,champion,finaliste,created_at&order=created_at.desc&limit=15")) || []; TJ.i = (await Cloud.rest("GET", "tournoi_inscrits?select=tournoi,user_id&limit=500")) || []; TJ.m = (await Cloud.rest("GET", "tournoi_matchs?select=id,tournoi,tour,pos,a,b,ra,rb,gagnant&order=tour,pos&limit=600")) || []; TJ.err = ""; } catch (e) { TJ.err = /tournois|PGRST205|42P01|404/.test(String(e.message || e)) ? "Les tournois ne sont pas encore activés sur le serveur." : "Chargement impossible : réessaie."; } TJ.ld = 0; if (tjRoot()) { if (/^#\/admin/.test(location.hash)) redrawAdm(); else show("tournois"); } };
  const tjNom = id => id ? ajNom(id) : "—";
  const tjBracket = t => { const M = TJ.m.filter(m => m.tournoi === t.id), tours = [...new Set(M.map(m => m.tour))].sort((a, b) => a - b), mx = tours.length ? tours[tours.length - 1] : 0, nomT = n => n === mx ? "Finale" : n === mx - 1 ? "Demi-finales" : "Tour " + n;
    return tours.map(n => `<p><b>${nomT(n)}</b></p>` + M.filter(m => m.tour === n).map(m => `<p style="margin:2px 0 2px 8px">${E(tjNom(m.a))} <small>vs</small> ${m.b ? E(tjNom(m.b)) : (m.tour === 1 ? "<small>(qualifié d’office)</small>" : "…")}${m.gagnant ? ` → 🏆 <b>${E(tjNom(m.gagnant))}</b>` : (m.ra && m.rb && m.ra !== m.rb ? " ⚠️ litige" : "")}</p>`).join("")).join(""); };
  PAGES.tournois = () => { const me = uidMe(), head = `<section class="card"><h2>🏆 Tournois</h2>${TJ.msg ? `<p><b>${E(TJ.msg)}</b></p>` : ""}${TJ.err ? `<p><b>${E(TJ.err)}</b></p>` : ""}${me ? "" : `<p>Connecte-toi pour participer. <a href="#/compte">👥 Me connecter</a></p>`}</section>`; if (!me) return head; tjLoad(); const recl = Core.get("event.tourn") || [];
    return head + (TJ.t.length ? TJ.t.filter(t => t.statut !== "annule").map(t => { const ins = TJ.i.filter(i => i.tournoi === t.id), moi = ins.some(i => i.user_id === me), mine = TJ.m.find(m => m.tournoi === t.id && !m.gagnant && m.a && m.b && (m.a === me || m.b === me)), adv = mine ? (mine.a === me ? mine.b : mine.a) : "", mon = mine ? (mine.a === me ? mine.ra : mine.rb) : null;
      const gain = t.statut === "fini" ? (t.champion === me ? t.recompense : t.finaliste === me ? Math.floor(t.recompense / 2) : 0) : 0;
      return `<section class="card"><h3>${E(t.nom)}${t.jeu ? " · " + E(t.jeu) : ""}</h3><p class="hint">${t.statut === "inscriptions" ? "Inscriptions ouvertes" : t.statut === "en_cours" ? "En cours" : "Terminé"} · ${ins.length}/${t.taille} joueurs · récompense du vainqueur ${t.recompense} 🪙</p>
        ${t.statut === "inscriptions" ? `<button class="btn ${moi ? "" : "main"}" data-x="tjins" data-i="${E(t.id)}" data-o="${moi ? 0 : 1}" ${!moi && ins.length >= t.taille ? "disabled" : ""}>${moi ? "Me désinscrire" : ins.length >= t.taille ? "Complet" : "✅ M’inscrire"}</button>${ins.length ? `<p><small>${ins.map(i => E(tjNom(i.user_id))).join(", ")}</small></p>` : ""}` : ""}
        ${mine ? `<p style="background:#8b5cf633;border-radius:10px;padding:8px">⚔️ Ton match : <b>${E(tjNom(adv))}</b><br>${mon ? `<small>Tu as déclaré ${mon === me ? "ta victoire" : "ta défaite"}. ${mine.ra && mine.rb ? "⚠️ Vous n’êtes pas d’accord : un admin va trancher." : "En attente de ton adversaire."}</small>` : `<button class="btn main" style="width:auto" data-x="tjres" data-m="${E(mine.id)}" data-g="${E(me)}">🏆 J’ai gagné</button> <button class="btn" style="width:auto" data-x="tjres" data-m="${E(mine.id)}" data-g="${E(adv)}">J’ai perdu</button>`}</p>` : ""}
        ${t.statut !== "inscriptions" ? tjBracket(t) : ""}${t.statut === "fini" ? `<p>🥇 <b>${E(tjNom(t.champion))}</b> · 🥈 ${E(tjNom(t.finaliste))}</p>` : ""}${gain && !recl.includes(t.id) ? `<button class="btn main" data-x="tjrec" data-i="${E(t.id)}" data-g="${gain}">🎁 Récupérer ${gain} 🪙</button>` : ""}</section>`; }).join("") : `<section class="card"><p>Aucun tournoi pour le moment.</p></section>`); };
  enrobe("tournois"); GROUPES[1][1].push(["tournois", "🏆", "Tournois"]);
  const tournoisAdm = () => { tjLoad(); return backA + `<section class="card"><h1>🏆 Tournois</h1><p class="hint">Élimination directe (4, 8 ou 16 places). Les joueurs s’inscrivent, tu lances : le tableau est tiré au sort. Chaque match est validé quand les deux joueurs sont d’accord ; en cas de litige, tu tranches ici.${TJ.err ? " <b>" + E(TJ.err) + "</b>" : ""}</p>${TJ.msg ? `<p><b>${E(TJ.msg)}</b></p>` : ""}
      <input id="tjn" placeholder="Nom du tournoi" maxlength="40"><input id="tjj" placeholder="Jeu (facultatif)" maxlength="40"><select id="tjs"><option value="4">4 places</option><option value="8" selected>8 places</option><option value="16">16 places</option></select><input id="tjr" type="number" min="0" max="5000" value="100" placeholder="Récompense du vainqueur (pièces)"><button class="btn main" data-x="tjnew">➕ Créer le tournoi</button></section>
      ${TJ.t.map(t => { const ins = TJ.i.filter(i => i.tournoi === t.id), lit = TJ.m.filter(m => m.tournoi === t.id && !m.gagnant && m.ra && m.rb && m.ra !== m.rb);
        return `<section class="card"><h3>${E(t.nom)} <small>(${t.statut.replace("_", " ")})</small></h3><p class="hint">${ins.length}/${t.taille} inscrits · ${t.recompense} 🪙</p>${t.statut === "inscriptions" ? `<button class="btn main" style="width:auto" data-x="tjgo" data-i="${E(t.id)}" ${ins.length < 2 ? "disabled" : ""}>▶️ Lancer (${ins.length})</button> ` : ""}${t.statut === "inscriptions" || t.statut === "en_cours" ? `<button class="btn danger" style="width:auto" data-x="tjcan" data-i="${E(t.id)}">Annuler</button>` : ""}
          ${lit.map(m => `<p>⚠️ Litige : ${E(tjNom(m.a))} / ${E(tjNom(m.b))}<br><button class="btn" style="width:auto" data-x="tjtr" data-m="${E(m.id)}" data-g="${E(m.a)}">${E(tjNom(m.a))} gagne</button> <button class="btn" style="width:auto" data-x="tjtr" data-m="${E(m.id)}" data-g="${E(m.b)}">${E(tjNom(m.b))} gagne</button></p>`).join("")}${t.statut !== "inscriptions" ? tjBracket(t) : ""}</section>`; }).join("")}`; };
  onClick(async ev => { const b = ev.target.closest('[data-x^="tj"],[data-x^="xp"],[data-x^="xs"],[data-x^="xg"]'); if (!b) return; const x = b.dataset.x, me = uidMe(), v = id => { const o = document.getElementById(id); return o ? String(o.value || "").trim() : ""; }, adm = admin(); const back = () => { if (/^#\/admin/.test(location.hash)) redrawAdm(); else show("tournois"); };
    try {
      if (x === "tjins") { await Cloud.rest("POST", "rpc/tournoi_inscrire", { p_id: b.dataset.i, p_oui: b.dataset.o === "1" }); TJ.msg = b.dataset.o === "1" ? "✅ Inscrit !" : "Désinscrit."; await tjLoad(true); return; }
      if (x === "tjres") { const r = await Cloud.rest("POST", "rpc/tournoi_resultat", { p_match: b.dataset.m, p_gagnant: b.dataset.g }); TJ.msg = r === "valide" ? "✅ Match validé !" : r === "litige" ? "⚠️ Désaccord : un admin va trancher." : "Résultat enregistré, en attente de ton adversaire."; await tjLoad(true); return; }
      if (x === "tjrec") { const id = b.dataset.i, g = Math.min(5000, Number(b.dataset.g) || 0), l = Core.get("event.tourn") || []; if (!g || l.includes(id)) return; Core.set("event.tourn", [...l, id].slice(-40)); gagner(g); try { confetti(); majChip(); } catch (e) { } TJ.msg = "🎁 +" + g + " 🪙 !"; show("tournois"); return; }
      if (!adm) return;
      if (x === "tjnew") { const n = v("tjn"); if (!n) { TJ.msg = "Donne un nom au tournoi."; return redrawAdm(); } await rpcA("admin_tournoi_creer", { p_nom: n, p_jeu: v("tjj"), p_taille: Number(v("tjs")), p_recompense: Math.max(0, Math.min(5000, Math.floor(Number(v("tjr")) || 0))) }); jrn("🏆 Tournoi créé : " + n); TJ.msg = "✅ Tournoi créé."; await tjLoad(true); return; }
      if (x === "tjgo") { const n = await rpcA("admin_tournoi_lancer", { p_id: b.dataset.i }); jrn("🏆 Tournoi lancé (" + n + " joueurs)"); TJ.msg = "▶️ Lancé avec " + n + " joueurs."; await tjLoad(true); return; }
      if (x === "tjcan") { if (!confirm("Annuler ce tournoi ?")) return; await rpcA("admin_tournoi_annuler", { p_id: b.dataset.i }); jrn("🏆 Tournoi annulé"); await tjLoad(true); return; }
      if (x === "tjtr") { await rpcA("admin_tournoi_trancher", { p_match: b.dataset.m, p_gagnant: b.dataset.g }); jrn("🏆 Litige tranché"); await tjLoad(true); return; }
      if (x === "xgadd") { const nom = v("xgn"), d = v("xgd"), p = Math.floor(Number(v("xgp")) || 0); if (!nom || !isoOk(d) || p < 0 || p > 1e5) { PQ.msg = "Nom, date et pièces (0 à 100 000) requis."; return redrawAdm(); } if ((CF.prog || []).length >= 12) { PQ.msg = "12 événements programmés au maximum."; return redrawAdm(); }
        await pubCfg(c => { c.prog = [...(c.prog || []), { id: "p" + Date.now().toString(36), date: d, nom, emoji: v("xge") || "🎁", p, msg: v("xgm") }]; }); jrn("🗓️ Programmé : " + nom + " le " + d); PQ.msg = "✅ Programmé."; redrawAdm(); return; }
      if (x === "xgdel") { await pubCfg(c => { c.prog = (c.prog || []).filter(g => g.id !== b.dataset.i); }); jrn("🗓️ Événement programmé retiré"); PQ.msg = "Retiré."; redrawAdm(); return; }
      if (x === "xpadd") { const k = v("xpk"), pct = Math.floor(Number(v("xpp"))), f = v("xpf"), u = v("xpu"); if (!k || !(pct >= 5 && pct <= 90) || !isoOk(u) || (f && !isoOk(f)) || (f && f > u)) { XP.msg = "Réduction 5–90 % et dates valides requises."; return redrawAdm(); }
        await pubCfg(c => { c.promos = [...(c.promos || []).filter(p => p.k !== k), { k, pct, from: f, until: u }]; }); jrn("🏷️ Promo −" + pct + " % sur " + k); XP.msg = "✅ Promo publiée."; redrawAdm(); return; }
      if (x === "xpdel") { await pubCfg(c => { c.promos = (c.promos || []).filter(p => p.k !== b.dataset.k); }); jrn("🏷️ Promo retirée"); XP.msg = "Retirée."; redrawAdm(); return; }
      if (x === "xsset") { const k = v("xsk"), n = Math.floor(Number(v("xst"))); if (!k || !(n >= 1 && n <= 1e5)) { XP.msg = "Stock entre 1 et 100 000."; return redrawAdm(); } await rpcA("admin_stock", { p_k: k, p_total: n }); jrn("⏳ Stock limité " + k + " : " + n); XP.msg = "✅ Stock défini."; STK.t = 0; await stkLoad(); redrawAdm(); return; }
      if (x === "xsdel") { await rpcA("admin_stock", { p_k: b.dataset.k, p_total: 0 }); jrn("⏳ Limite levée " + b.dataset.k); XP.msg = "Limite levée."; STK.t = 0; await stkLoad(); redrawAdm(); return; }
    } catch (e) { const m = String((e && e.message) || e); (/^#\/admin/.test(location.hash) ? (x.startsWith("xp") || x.startsWith("xs") ? XP : x.startsWith("xg") ? PQ : TJ) : TJ).msg = /PGRST202|42883|PGRST205|42P01|404/.test(m) ? "Colle d’abord supabase-tournois-stock.sql dans Supabase (une seule fois)." : "Action impossible : " + m.replace(/^.*?:\s*/, "").slice(0, 100); TJ.ld = 0; back(); } });
  if (/^#\/tournois/.test(location.hash)) show("tournois");

  // ---------- v2.140.0 : Lot G — suivi et sécurité (tableau de bord, journal filtrable, alertes automatiques, mode test) ----------
  const GT = { on: "sm_adm_test", auto: "sm_adm_auto" };
  const testOn = () => { try { const t = +localStorage.getItem(GT.on) || 0; return t > 0 && Date.now() - t < 30 * 60 * 1000; } catch (e) { return false; } };
  const testSet = v => { try { v ? localStorage.setItem(GT.on, String(Date.now())) : localStorage.removeItem(GT.on); } catch (e) { } if (v) testHook(); };
  const TLECT = /^rpc\/(?:[a-z0-9]+_)*(?:list|get|stats|pending|search|load|read|top|count|detail|ab|historique|economie|suspects|interdit)(?:_[a-z0-9]+)*(?:\?.*)?$/;
  function testHook() { try { const C = window.Cloud; if (!C || !C.rest || C.rest.__gt) return; const orig = C.rest; const w = function (m, p, b, h) { if (testOn() && String(m).toUpperCase() !== "GET" && /^#\/admin/.test(location.hash) && !TLECT.test(String(p))) { jrn("🧪 Simulé : " + m + " " + String(p).slice(0, 70)); return Promise.resolve({ ok: true, simulated: true }); } return orig.apply(this, arguments); }; w.__gt = 1; C.rest = w; } catch (e) { } }
  testHook();
  const AUTOD = { sig: 5, nv: 15, err: 5, wk: 150, nact: 10, on: 1 };
  const autoCfg = () => { try { return Object.assign({}, AUTOD, JSON.parse(localStorage.getItem(GT.auto)) || {}); } catch (e) { return Object.assign({}, AUTOD); } };
  const jourK = t => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const lastDays = n => { const a = []; for (let i = n - 1; i >= 0; i--) { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i); a.push({ k: jourK(d), l: String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0"), v: 0 }); } return a; };
  const bucket = (rows, col, n) => { const a = lastDays(n), ix = {}; a.forEach(x => ix[x.k] = x); (rows || []).forEach(r => { const t = r && r[col] ? new Date(r[col]).getTime() : NaN; if (!isNaN(t)) { const x = ix[jourK(t)]; if (x) x.v++; } }); return a; };
  const GS = { d: null, busy: false, per: 14 };
  async function gLoad() { if (GS.busy) return; GS.busy = true; const g = async f => { try { return await f(); } catch (e) { return null; } };
    try { await lisBoard6(); } catch (e) { }
    const vs = await g(() => Cloud.rest("GET", "visiteurs?select=user_id,first,last&order=last.desc&limit=2000"));
    const sg = await g(() => Cloud.rest("GET", "signalements?select=created_at&order=created_at.desc&limit=1000"));
    const pa = await g(() => Cloud.rest("GET", "parties?select=created_at&order=created_at.desc&limit=3000"));
    GS.d = { vs: Array.isArray(vs) ? vs : null, sg: Array.isArray(sg) ? sg : null, pa: Array.isArray(pa) ? pa : null }; GS.busy = false; if (/^#\/admin\/graphes/.test(location.hash)) redrawAdm(); }
  const gTile = (ic, t, v, s) => `<div class="card" style="flex:1 1 44%;margin:0;padding:10px;text-align:center"><div style="font-size:22px">${ic}</div><b style="font-size:22px">${v}</b><br><small>${E(t)}${s ? "<br>" + E(s) : ""}</small></div>`;
  const tdbPage = () => { if (!GS.d && !GS.busy) setTimeout(gLoad); const d = GS.d, B = Cloud.board || [], n = GS.per, per = `<p>${[7, 14, 30].map(x => `<button class="btn${GS.per === x ? "" : " ghost"}" data-x="gdper" data-i="${x}">${x} j</button>`).join(" ")}</p>`;
    if (!d) return backA + `<section class="card"><h1>📊 Tableau de bord</h1><p>⏳ Chargement…</p></section>`;
    const act = d.vs ? bucket(d.vs, "last", n) : null, nou = d.vs ? bucket(d.vs.filter(v => v.user_id), "first", n) : null, rep = d.sg ? bucket(d.sg, "created_at", n) : null, par = d.pa ? bucket(d.pa, "created_at", n) : null;
    const sum = a => a ? a.reduce((s, x) => s + x.v, 0) : "—", ch = (t, a, nt) => a ? `<h2>${t}</h2>${grSvgBars(a.map(x => ({ l: x.l, v: x.v })), t)}<p class="hint">Total sur ${n} jours : <b>${sum(a)}</b></p>` : `<h2>${t}</h2><p class="hint">Données indisponibles${nt ? " (" + nt + ")" : ""}.</p>`;
    const j1 = Date.now() - 864e5, vu1 = B.filter(p => new Date(p.updated_at).getTime() >= j1).length;
    return backA + `<section class="card"><h1>📊 Tableau de bord</h1><p class="hint">Courbes en direct à partir des visites, des signalements et des parties enregistrées.</p>${per}<div style="display:flex;flex-wrap:wrap;gap:8px">${gTile("👥", "Comptes", B.length)}${gTile("🟢", "Vus en 24 h", vu1)}${gTile("🆕", "Nouveaux", sum(nou), n + " j")}${gTile("🚩", "Signalements", sum(rep), n + " j")}</div>
      ${ch("🟢 Joueurs actifs par jour", act)}${ch("🆕 Inscriptions par jour", nou)}${ch("🎲 Parties par jour", par, "table parties absente ou illisible")}${ch("🚩 Signalements par jour", rep)}<button class="btn" data-x="gdref">🔄 Actualiser</button></section>`; };
  // ----- journal filtrable -----
  const JN = { src: "all", per: "7", rows: null, busy: false };
  async function jnLoad() { if (JN.busy) return; JN.busy = true; let srv = []; try { const r = await rpcA("admin_audit_list", { p_limit: 300 }); srv = Array.isArray(r) ? r : []; } catch (e) { JN.msg = "Journal serveur indisponible."; }
    const rows = srv.map(a => ({ t: new Date(a.at).getTime(), s: "srv", x: (a.action || "") + " " + (a.detail || "") + (a.target ? " · cible " + String(a.target).slice(0, 8) : "") }));
    try { (JSON.parse(localStorage.getItem("sm_admin_journal")) || []).forEach(l => rows.push({ t: l.t, s: /^🧪/.test(l.x) ? "test" : "loc", x: l.x })); } catch (e) { }
    try { (JSON.parse(localStorage.getItem("sm_errlog")) || []).forEach(l => rows.push({ t: l.t, s: "err", x: "⚠️ " + l.m + (l.s ? " (" + l.s + ")" : "") })); } catch (e) { }
    rows.sort((a, b) => b.t - a.t); JN.rows = rows; JN.busy = false; if (/^#\/admin\/journal/.test(location.hash)) redrawAdm(); }
  const JSRC = [["all", "Tout"], ["srv", "🛡️ Serveur"], ["loc", "📝 Cet appareil"], ["err", "⚠️ Erreurs"], ["test", "🧪 Test"]], JPER = [["1", "24 h"], ["7", "7 j"], ["30", "30 j"], ["0", "Tout"]];
  const jnVis = () => (JN.rows || []).filter(r => (JN.src === "all" || r.s === JN.src) && (JN.per === "0" || r.t >= Date.now() - (+JN.per) * 864e5));
  const jnPage = () => { if (!JN.rows && !JN.busy) setTimeout(jnLoad); const v = jnVis(), chip = (k, a, cur, lab) => `<button class="btn${cur === a ? "" : " ghost"}" data-x="${k}" data-i="${a}">${lab}</button>`;
    return backA + `<section class="card"><h1>📜 Journal d’activité</h1><p class="hint">Actions admin (serveur et cet appareil), erreurs de l’app et simulations du mode test, au même endroit.</p>
      <input id="jnq" placeholder="🔎 Rechercher dans le journal…" autocomplete="off"><p>${JSRC.map(([a, l]) => chip("jnsrc", a, JN.src, l)).join(" ")}</p><p>${JPER.map(([a, l]) => chip("jnper", a, JN.per, l)).join(" ")}</p>
      ${JN.msg ? `<p class="hint">${E(JN.msg)}</p>` : ""}${!JN.rows ? "<p>⏳ Chargement…</p>" : `<p class="hint"><span id="jncnt">${v.length}</span> ligne(s)</p><div id="jnlist">${v.slice(0, 300).map(r => `<p class="jnr" style="margin:6px 0"><small>${E(dt(r.t))} · ${E((JSRC.find(s => s[0] === r.s) || [0, r.s])[1])}</small><br>${E(r.x)}</p>`).join("") || "<p>Rien à afficher.</p>"}</div>`}
      <button class="btn" data-x="jnref">🔄 Actualiser</button> <button class="btn ghost" data-x="jncsv">⬇️ CSV</button></section>`; };
  document.addEventListener("input", ev => { if (ev.target.id !== "jnq") return; const q = Core.norm(ev.target.value || ""); let n = 0; document.querySelectorAll("#jnlist .jnr").forEach(p => { const ok = !q || Core.norm(p.textContent).includes(q); p.style.display = ok ? "" : "none"; if (ok) n++; }); const c = document.getElementById("jncnt"); if (c) c.textContent = n; });
  // ----- alertes automatiques -----
  const AX = { rows: null, busy: false };
  async function autoCalc(silent) { if (AX.busy) return AX.rows; AX.busy = true; const c = autoCfg(), g = async f => { try { return await f(); } catch (e) { return null; } }, out = [];
    try { await lisBoard6(); } catch (e) { }
    const sg = await g(() => Cloud.rest("GET", "signalements?select=created_at,traite&order=created_at.desc&limit=1000")), vs = await g(() => Cloud.rest("GET", "visiteurs?select=user_id,first&order=first.desc&limit=1000")), pa = await g(() => rpcA("admin_pending_accounts"));
    const d1 = Date.now() - 864e5, rec = (rows, col) => (rows || []).filter(r => new Date(r[col]).getTime() >= d1).length;
    if (Array.isArray(sg)) { const n = rec(sg, "created_at"); out.push({ ic: "🚩", t: "Signalements en 24 h", n, s: c.sig, h: "#/admin/signalements" }); }
    if (Array.isArray(vs)) { const n = rec(vs, "first"); out.push({ ic: "🆕", t: "Nouveaux visiteurs en 24 h", n, s: c.nv, h: "#/admin/visiteurs" }); }
    const pend = Array.isArray(pa) ? pa.length : (pa && Array.isArray(pa.users) ? pa.users.length : null); if (pend !== null) out.push({ ic: "⏳", t: "Comptes non activés", n: pend, s: c.nact, h: "#/admin/comptes" });
    const B = Cloud.board || [], ws = wsNow(), sus = B.filter(p => p.stats && p.stats.per && p.stats.per.ws === ws && p.stats.per.w && p.stats.per.w.j >= c.wk).length; out.push({ ic: "🕵️", t: "Joueurs suspects (≥ " + c.wk + " parties cette semaine)", n: sus, s: 1, h: "#/admin/suspects" });
    let er = 0; try { er = (JSON.parse(localStorage.getItem("sm_errlog")) || []).filter(l => l.t >= d1).length; } catch (e) { } out.push({ ic: "⚠️", t: "Erreurs de l’app (cet appareil, 24 h)", n: er, s: c.err, h: "#/admin/journal" });
    out.forEach(o => o.al = o.n >= o.s && o.n > 0); AX.rows = out; AX.t = Date.now(); AX.busy = false; if (!silent && /^#\/admin\/auto/.test(location.hash)) redrawAdm(); return out; }
  const autoPage = () => { if ((!AX.rows || Date.now() - (AX.t || 0) > 60000) && !AX.busy) setTimeout(() => autoCalc()); const c = autoCfg(), f = (k, l) => `<label style="display:block;margin:6px 0">${l} <input id="au_${k}" type="number" min="1" max="9999" value="${c[k]}" style="width:80px"></label>`;
    return backA + `<section class="card"><h1>🚨 Alertes automatiques</h1><p class="hint">Vérifiées à l’ouverture de l’espace admin. Une alerte se déclenche quand la valeur atteint le seuil.</p>
      ${AX.rows ? AX.rows.map(o => `<a class="row" href="${o.h}" style="display:block;padding:8px 0"><span>${o.ic} ${E(o.t)}</span> <b style="float:right;color:${o.al ? "#d9534f" : "#3a3"}">${o.n}${o.al ? " 🔴" : " ✅"}</b></a>`).join("") : "<p>⏳ Analyse…</p>"}<button class="btn" data-x="aurun">🔄 Vérifier maintenant</button></section>
    <section class="card"><h2>Seuils</h2><label><input type="checkbox" id="au_on" ${c.on ? "checked" : ""}> Prévenir à l’ouverture de l’admin</label>${f("sig", "🚩 Signalements / 24 h :")}${f("nv", "🆕 Nouveaux visiteurs / 24 h :")}${f("nact", "⏳ Comptes non activés :")}${f("wk", "🕵️ Parties / semaine (suspect) :")}${f("err", "⚠️ Erreurs / 24 h :")}<button class="btn" data-x="ausave">💾 Enregistrer</button></section>`; };
  // ----- mode test -----
  const tstPage = () => { const on = testOn(), left = on ? Math.max(1, Math.ceil((30 * 60 * 1000 - (Date.now() - (+localStorage.getItem(GT.on) || 0))) / 60000)) : 0;
    return backA + `<section class="card"><h1>🧪 Mode test sans risque</h1><p>Essaie n’importe quelle action admin (annonces, cadeaux, promos, tournois…) : <b>rien n’est envoyé au serveur</b>, chaque action est seulement notée dans le journal (« Simulé »).</p><p>État : <b>${on ? "🟡 ACTIF (encore " + left + " min)" : "⚪ désactivé"}</b></p><button class="btn${on ? " danger" : ""}" data-x="gtest" data-i="${on ? 0 : 1}">${on ? "⏹️ Arrêter le mode test" : "▶️ Démarrer (30 min max)"}</button>
      <p class="hint">Limites : les lectures restent réelles. Les réglages gardés seulement sur ton appareil ne sont pas simulés, sauf la publication des événements. Le mode s’arrête tout seul au bout de 30 minutes.</p></section>`; };
  onClick(ev => { const b = ev.target.closest("[data-x]"); if (!b || !admin()) return; const x = b.dataset.x, i = b.dataset.i;
    if (x === "gdper") { GS.per = +i || 14; redrawAdm(); } else if (x === "gdref") { GS.d = null; redrawAdm(); }
    else if (x === "jnsrc") { JN.src = i; redrawAdm(); } else if (x === "jnper") { JN.per = i; redrawAdm(); } else if (x === "jnref") { JN.rows = null; JN.msg = ""; redrawAdm(); }
    else if (x === "jncsv") { const l = jnVis(), t = "date;source;texte\n" + l.map(r => [new Date(r.t).toISOString(), r.s, r.x].map(v => '"' + String(v).replace(/"/g, '""') + '"').join(";")).join("\n"); try { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + t], { type: "text/csv" })); a.download = "journal-scoremaster.csv"; a.click(); } catch (e) { } }
    else if (x === "aurun") { AX.rows = null; redrawAdm(); }
    else if (x === "ausave") { const o = {}, gv = k => Math.max(1, Math.min(9999, parseInt((document.getElementById("au_" + k) || {}).value, 10) || AUTOD[k])); ["sig", "nv", "nact", "wk", "err"].forEach(k => o[k] = gv(k)); o.on = (document.getElementById("au_on") || {}).checked ? 1 : 0; try { localStorage.setItem(GT.auto, JSON.stringify(o)); } catch (e) { } jrn("🚨 Seuils d’alerte modifiés"); toastF("✅ Seuils enregistrés"); AX.rows = null; redrawAdm(); }
    else if (x === "gtest") { testSet(i === "1"); jrn(i === "1" ? "🧪 Mode test démarré" : "🧪 Mode test arrêté"); redrawAdm(); } });
  // vérification silencieuse à l'ouverture de l'admin (une fois par session)
  function autoOuv() { try { if (sessionStorage.getItem("sm_autochk") || !autoCfg().on) return; sessionStorage.setItem("sm_autochk", "1"); } catch (e) { return; } setTimeout(async () => { try { const r = await autoCalc(true), n = (r || []).filter(o => o.al); if (n.length) toastF("🚨 " + n.length + " alerte(s) : " + n.map(o => o.ic).join(" ")); } catch (e) { } }, 1500); }
  if (PAGES.admin) { const ag = PAGES.admin; PAGES.admin = function () { if (!admin()) return ag.apply(this, arguments); testHook(); autoOuv(); const hs = location.hash; let h;
    if (/^#\/admin\/graphes\/?$/.test(hs)) h = tdbPage(); else if (/^#\/admin\/journal\/?$/.test(hs)) h = jnPage(); else if (/^#\/admin\/auto\/?$/.test(hs)) h = autoPage(); else if (/^#\/admin\/test\/?$/.test(hs)) h = tstPage(); else h = ag.apply(this, arguments);
    return testOn() ? `<p class="card" style="background:#f5c542;color:#000;margin:0 0 8px;padding:8px;text-align:center">🧪 <b>MODE TEST</b> — rien n’est envoyé · <a href="#/admin/test">arrêter</a></p>` + h : h; }; }
  // ---------- v2.144.0 : Lot K — modération (file unique, mots interdits, historique des sanctions) ----------
  const UUIDR = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const MQ = { sg: null, ps: null, att: null, busy: false, msg: "" };
  const mqCible = r => { const ks = Object.keys(r).filter(k => k !== "id" && UUIDR.test(String(r[k]))); const p = ks.find(k => /cible|target|signal|report|vise|contre|joueur|player|accus/i.test(k) && !/auteur|from|owner|author|par$/i.test(k)); const k = p || ks[ks.length - 1]; return k ? r[k] : null; };
  const mqTxt = r => Object.entries(r).filter(([k, v]) => typeof v === "string" && v && !UUIDR.test(v) && !/created|date|^at$|updated/i.test(k)).map(([k, v]) => k + " : " + v).join(" · ");
  async function mqLoad() { if (MQ.busy) return; MQ.busy = true; const g = async f => { try { return await f(); } catch (e) { return null; } };
    try { await lisBoard6(); } catch (e) { }
    const sg = await g(() => Cloud.rest("GET", "signalements?select=*&traite=eq.false&order=created_at.desc&limit=100")), ps = await g(() => rpcA("admin_pseudos_suspects")), at = await g(() => rpcA("admin_pending_accounts"));
    MQ.sg = Array.isArray(sg) ? sg : []; MQ.sgOk = Array.isArray(sg); MQ.ps = Array.isArray(ps) ? ps : []; MQ.psOk = Array.isArray(ps); MQ.att = Array.isArray(at) ? at.length : (at && Array.isArray(at.users) ? at.users.length : 0); MQ.busy = false; MQ.t = Date.now(); if (/^#\/admin\/moderation/.test(location.hash)) redrawAdm(); }
  const mqBtns = u => u ? `<a class="btn" style="width:auto" href="#/admin/fiche/${u}">👤 Fiche</a> <button class="btn" style="width:auto" data-x="mqavert" data-u="${u}">⚠️ Avertir</button> <button class="btn" style="width:auto" data-x="mqmute" data-u="${u}">🔇 Mute 24 h</button> <button class="btn danger" style="width:auto" data-x="mqban" data-u="${u}">🚫 Ban 24 h</button>` : "";
  const modPage = () => { if (!MQ.sg && !MQ.busy) setTimeout(mqLoad); else if (MQ.t && Date.now() - MQ.t > 60000 && !MQ.busy) setTimeout(mqLoad);
    if (!MQ.sg) return backA + `<section class="card"><h1>🛡️ File de modération</h1><p>⏳ Chargement…</p></section>`;
    const tot = MQ.sg.length + MQ.ps.length;
    return backA + `<section class="card"><h1>🛡️ File de modération</h1><p class="hint">Tout ce qui demande une décision, au même endroit : signalements, pseudos contenant un mot interdit et comptes à activer.</p>${MQ.msg ? `<p><b>${E(MQ.msg)}</b></p>` : ""}<p><b>${tot}</b> élément${tot > 1 ? "s" : ""} à traiter${MQ.att ? ` · ⏳ ${MQ.att} compte(s) à activer (<a href="#/admin/comptes">voir</a>)` : ""} <button class="btn" style="width:auto" data-x="mqref">🔄</button></p></section>
    <section class="card"><h3>🚩 Signalements (${MQ.sg.length})</h3>${!MQ.sgOk ? "<p>Table des signalements illisible.</p>" : MQ.sg.length ? MQ.sg.map(r => { const u = mqCible(r); return `<div style="border-left:3px solid #f59e0b;padding-left:10px;margin:12px 0"><small>${E(r.created_at ? dt(new Date(r.created_at).getTime()) : "")}</small><br>${u ? "Cible : <b>" + E(ajNom(u)) + "</b><br>" : ""}${E(mqTxt(r)) || "<i>sans détail</i>"}<br>${mqBtns(u)} <button class="btn main" style="width:auto" data-x="mqok" data-id="${E(r.id)}">✅ Traité</button></div>`; }).join("") : "<p>✅ Aucun signalement.</p>"}</section>
    <section class="card"><h3>🔤 Pseudos à vérifier (${MQ.ps.length})</h3>${!MQ.psOk ? `<p class="hint">Installe <b>supabase-moderation.sql</b> pour activer cette liste.</p>` : MQ.ps.length ? MQ.ps.map(r => `<div style="border-left:3px solid #ef4444;padding-left:10px;margin:12px 0"><b>${E(r.pseudo)}</b> contient un mot interdit<br>${mqBtns(r.user_id)}</div>`).join("") : "<p>✅ Aucun pseudo suspect.</p>"}<p><a href="#/admin/mots">🔤 Gérer les mots interdits</a></p></section>`; };
  // ----- mots interdits
  const MW = { rows: null, msg: "", test: "" };
  async function mwLoad() { try { const r = await Cloud.rest("GET", "mots_interdits?select=mot&order=mot.asc&limit=500"); MW.rows = Array.isArray(r) ? r.map(x => x.mot) : []; MW.off = false; } catch (e) { MW.rows = []; MW.off = true; } if (/^#\/admin\/mots/.test(location.hash)) redrawAdm(); }
  const motsPage = () => { if (!MW.rows) setTimeout(mwLoad);
    return backA + `<section class="card"><h1>🔤 Mots interdits</h1><p class="hint">Les pseudos et les phrases de profil qui contiennent un de ces mots sont refusés (accents, chiffres à la place des lettres et séparateurs sont repérés : « m3rd3 », « m.e.r.d.e »). Les mots de 3 lettres ou moins ne comptent que s’ils sont seuls (pas dans « concombre »).</p>${MW.off ? `<p>⚠️ Installe <b>supabase-moderation.sql</b> dans Supabase pour activer cette page.</p>` : ""}${MW.msg ? `<p><b>${E(MW.msg)}</b></p>` : ""}
      <p><input id="mwnew" placeholder="Ajouter un mot" maxlength="40" autocomplete="off" style="width:60%"> <button class="btn main" style="width:auto" data-x="mwadd">➕ Ajouter</button></p>
      <p><input id="mwtest" placeholder="Tester un texte" maxlength="80" autocomplete="off" value="${E(MW.test)}" style="width:60%"> <button class="btn" style="width:auto" data-x="mwtest">🧪 Tester</button></p>
      ${MW.rows ? (MW.rows.length ? `<p style="display:flex;flex-wrap:wrap;gap:6px">${MW.rows.map(m => `<span style="padding:4px 8px;border-radius:12px;background:#ffffff18">${E(m)} <button data-x="mwdel" data-m="${E(m)}" style="width:auto;min-width:0;padding:0 4px;background:none;border:0;color:inherit;cursor:pointer" aria-label="Retirer">✖</button></span>`).join("")}</p>` : "<p>Aucun mot pour le moment.</p>") : "<p>⏳</p>"}</section>`; };
  // ----- historique des sanctions
  const MH = { uid: "", rows: null, busy: false, err: "" };
  async function mhLoad(u) { MH.uid = u; MH.busy = true; MH.err = ""; try { const r = await rpcA("admin_historique_joueur", { p_user: u }); MH.rows = Array.isArray(r) ? r : []; } catch (e) { MH.rows = []; MH.err = "Installe supabase-moderation.sql pour voir l’historique."; } MH.busy = false; if (/^#\/admin\/historique/.test(location.hash)) redrawAdm(); }
  const MHI = t => /^mute/.test(t) ? "🔇" : /^avert/.test(t) ? "⚠️" : /^ban/.test(t) ? "🚫" : "⚙️";
  const histPage = () => { const m = location.hash.match(/^#\/admin\/historique\/([0-9a-f-]{36})/i), u = m && m[1];
    if (!u) { const B = (Cloud.board || []).slice().sort((a, b) => String(a.pseudo).localeCompare(String(b.pseudo))); if (!B.length) setTimeout(() => lisBoard6().then(redrawAdm).catch(() => { }));
      return backA + `<section class="card"><h1>📚 Historique des sanctions</h1><p>Choisis un joueur :</p><select id="mhsel">${B.map(p => `<option value="${E(p.user_id)}">${E(p.pseudo || "Joueur")}</option>`).join("")}</select> <button class="btn main" style="width:auto" data-x="mhgo">Voir</button></section>`; }
    if (MH.uid !== u && !MH.busy) setTimeout(() => mhLoad(u)); const r = MH.uid === u ? MH.rows : null, c = t => (r || []).filter(x => String(x.type).startsWith(t)).length;
    return backA + `<section class="card"><h1>📚 Historique de ${E(ajNom(u))}</h1><p><a href="#/admin/fiche/${u}">👤 Fiche</a> · <a href="#/admin/historique">Autre joueur</a></p>${MH.err ? `<p>${E(MH.err)}</p>` : ""}${!r ? "<p>⏳ Chargement…</p>" : `<p>⚠️ ${c("avert")} avertissement(s) · 🔇 ${c("mute")} sourdine(s) · 🚫 ${c("ban")} bannissement(s)</p>${r.length ? r.map(x => `<div style="border-left:3px solid #8b5cf6;padding-left:10px;margin:10px 0"><small>${E(dt(new Date(x.t).getTime()))}${x.jusqua ? " · jusqu’au " + E(new Date(x.jusqua).toLocaleString("fr-FR")) : ""}</small><br>${MHI(x.type)} <b>${E(String(x.type).replace("audit:", "Action admin : "))}</b>${x.detail ? "<br>" + E(x.detail) : ""}</div>`).join("") : "<p>✅ Dossier vierge.</p>"}`}</section>`; };
  onClick(async ev => { const b = ev.target.closest('[data-x^="mq"],[data-x^="mw"],[data-x^="mh"]'); if (!b || !admin()) return; const x = b.dataset.x, u = b.dataset.u, id = b.dataset.id; if (b.tagName === "A") ev.preventDefault();
    try {
      if (x === "mqref") { MQ.sg = null; return redrawAdm(); }
      if (x === "mqok") { await Cloud.rest("PATCH", "signalements?id=eq." + encodeURIComponent(id), { traite: true }, { Prefer: "return=minimal" }); jrn("🚩 Signalement traité"); MQ.msg = "✅ Marqué comme traité."; MQ.sg = null; return redrawAdm(); }
      if (x === "mqavert" || x === "mqmute") { const raison = (prompt(x === "mqavert" ? "Raison de l’avertissement ?" : "Raison de la sourdine (24 h) ?") || "").trim().slice(0, 200); if (!raison) return; const res = await rpcA("admin_sanctionner", { p_user: u, p_type: x === "mqavert" ? "avert" : "mute", p_raison: raison, p_heures: x === "mqavert" ? 0 : 24 }), o = Array.isArray(res) ? res[0] : res; jrn((x === "mqavert" ? "⚠️ Avertissement : " : "🔇 Sourdine 24 h : ") + ajNom(u)); MQ.msg = x === "mqavert" ? "✅ Avertissement envoyé" + (o && o.banni ? " — 3 avertissements : joueur banni 7 jours." : ".") : "✅ Sourdine de 24 h appliquée."; MQ.sg = null; return redrawAdm(); }
      if (x === "mqban") { const raison = (prompt("Raison du bannissement (24 h) ?") || "").trim().slice(0, 200); if (!raison || !confirm("Bannir " + ajNom(u) + " pendant 24 h ?")) return; await rpcA("admin_ban", { p_uid: u, p_hours: 24, p_reason: raison }); jrn("🚫 Ban 24 h : " + ajNom(u)); MQ.msg = "✅ Joueur banni 24 h."; MQ.sg = null; return redrawAdm(); }
      if (x === "mwadd") { const v = (document.getElementById("mwnew") || {}).value || ""; if (v.trim().length < 2) return; await rpcA("admin_mot_ajouter", { p_mot: v.trim() }); jrn("🔤 Mot interdit ajouté"); MW.msg = "✅ Mot ajouté."; MW.rows = null; return redrawAdm(); }
      if (x === "mwdel") { await rpcA("admin_mot_retirer", { p_mot: b.dataset.m }); jrn("🔤 Mot interdit retiré"); MW.msg = "Mot retiré."; MW.rows = null; return redrawAdm(); }
      if (x === "mwtest") { const v = (document.getElementById("mwtest") || {}).value || ""; MW.test = v; const r = await rpcA("mot_interdit", { p_texte: v }); MW.msg = r === true ? "🚫 Ce texte serait REFUSÉ." : "✅ Ce texte serait accepté."; return redrawAdm(); }
      if (x === "mhgo") { const s = (document.getElementById("mhsel") || {}).value; if (s) location.hash = "#/admin/historique/" + s; return; }
    } catch (e) { MQ.msg = MW.msg = "⚠️ " + String((e && e.message) || e).slice(0, 120); redrawAdm(); } });
  if (PAGES.admin) { const ak = PAGES.admin; PAGES.admin = function () { if (!admin()) return ak.apply(this, arguments); const hs = location.hash;
    if (/^#\/admin\/moderation\/?$/.test(hs)) return modPage(); if (/^#\/admin\/mots\/?$/.test(hs)) return motsPage(); if (/^#\/admin\/historique(\/|$)/.test(hs)) return histPage();
    return ak.apply(this, arguments); }; }
  // ---------- v2.145.0 : Lot L — économie (suivi, récompenses et prix, ventes et tests A/B, corrections de solde) ----------
  const EZ = { msg: "", eco: null, det: null, ab: null, cor: null, busy: false };
  const ecoSnaps = () => { try { return JSON.parse(localStorage.getItem("sm_adm_eco")) || []; } catch (e) { return []; } };
  async function ezLoad() { if (EZ.busy) return; EZ.busy = true; const g = async f => { try { return await f(); } catch (e) { return null; } };
    const eco = await g(() => rpcA("admin_economie")), det = await g(() => rpcA("admin_eco_detail")), ab = await g(() => rpcA("admin_eco_ab")), cor = await g(() => Cloud.rest("GET", "corrections_solde?select=*&order=created_at.desc&limit=50"));
    EZ.eco = Array.isArray(eco) ? eco[0] : eco; EZ.det = Array.isArray(det) ? det[0] : det; EZ.ab = Array.isArray(ab) ? ab : []; EZ.cor = Array.isArray(cor) ? cor : []; EZ.corOk = Array.isArray(cor); EZ.t = Date.now();
    if (EZ.eco && typeof EZ.eco.gain === "number" && !testOn()) { const l = ecoSnaps(), d = isoJ(), s = { d, g: Number(EZ.eco.gain) || 0, dp: Number(EZ.eco.depense) || 0, j: Number(EZ.eco.joueurs) || 0 }, i = l.findIndex(x => x.d === d); if (i >= 0) l[i] = s; else l.push(s); try { localStorage.setItem("sm_adm_eco", JSON.stringify(l.slice(-90))); } catch (e) { } }
    EZ.busy = false; if (/^#\/admin\/(ecosuivi|ventes|corrections)/.test(location.hash)) redrawAdm(); }
  const ezEns = () => { if ((!EZ.t || Date.now() - EZ.t > 90000) && !EZ.busy) setTimeout(ezLoad); };
  const ezNom = k => { const x = SHOP.find(y => keyOf(y) === k); return x ? x[2] + " " + x[3] : k; };
  const ezN = v => Number(v || 0).toLocaleString("fr-FR");
  // ----- suivi de l'économie
  const ecoSuiviPage = () => { ezEns(); const e = EZ.eco, d = EZ.det, sn = ecoSnaps();
    if (!e) return backA + `<section class="card"><h1>🪙 Suivi de l’économie</h1><p>${EZ.busy || !EZ.t ? "⏳ Chargement…" : "Données indisponibles (installe supabase-economie.sql et le SQL des outils admin)."}</p></section>`;
    const circ = Number(e.gain) - Number(e.depense), moy = e.joueurs ? Math.round(circ / e.joueurs) : 0, per = (k) => sn.map((x, i) => { const p = sn[i - 1]; const dj = p ? Math.max(1, Math.round((new Date(x.d) - new Date(p.d)) / 864e5)) : 0; return { l: x.d.slice(8) + "/" + x.d.slice(5, 7), v: p ? Math.max(0, Math.round((x[k] - p[k]) / dj)) : 0 }; }).slice(1);
    const w = sn.length ? sn.slice().reverse().find(x => (new Date(isoJ()) - new Date(x.d)) / 864e5 >= 7) : null, infl = w && w.j && w.g - w.dp > 0 ? Math.round(((circ / Math.max(1, e.joueurs)) / ((w.g - w.dp) / w.j) - 1) * 100) : null;
    const med = d ? Number(d.mediane) || 0 : 0, seuil = Math.max(5000, med * 10);
    return backA + `<section class="card"><h1>🪙 Suivi de l’économie</h1><p class="hint">Calculé à partir des comptes synchronisés. Les pièces sont comptées dans l’appli de chaque joueur : ces chiffres sont indicatifs, pas une preuve.</p>${EZ.msg ? `<p><b>${E(EZ.msg)}</b></p>` : ""}<div style="display:flex;flex-wrap:wrap;gap:8px">${gTile("👥", "Joueurs", ezN(e.joueurs))}${gTile("💰", "En circulation", ezN(circ))}${gTile("➕", "Créées (total)", ezN(e.gain))}${gTile("➖", "Dépensées (total)", ezN(e.depense))}${gTile("📊", "Moyenne / joueur", ezN(moy))}${gTile("📈", "Inflation 7 j", infl === null ? "—" : (infl > 0 ? "+" : "") + infl + " %", "solde moyen")}</div><button class="btn" data-x="ezref">🔄 Actualiser</button></section>
    ${sn.length >= 3 ? `<section class="card"><h2>Pièces créées par jour</h2>${grSvgBars(per("g"), "créées")}<h2>Pièces dépensées par jour</h2>${grSvgBars(per("dp"), "dépensées")}<p class="hint">Un point par jour où tu as ouvert cette page (${sn.length} relevés).</p></section>` : `<section class="card"><p class="hint">📈 Les courbes apparaîtront après quelques jours : ouvre cette page régulièrement (un relevé par jour).</p></section>`}
    ${d ? `<section class="card"><h2>Répartition des soldes</h2>${grHBars((d.tranches || []).map(t => ({ l: t.l, v: t.n })))}</section><section class="card"><h2>Plus gros soldes</h2><p class="hint">Médiane : ${ezN(Math.round(med))} · alerte au-dessus de ${ezN(Math.round(seuil))}</p>${(d.top || []).map(t => `<p style="display:flex;justify-content:space-between;gap:6px;${t.solde > seuil ? "color:#f59e0b;font-weight:700" : ""}"><span>${t.solde > seuil ? "⚠️ " : ""}<a href="#/admin/fiche/${E(t.user_id)}">${E(t.pseudo)}</a></span><span>${ezN(t.solde)} 🪙 <a href="#/admin/corrections/${E(t.user_id)}">✏️</a></span></p>`).join("") || "<p>—</p>"}</section>` : ""}`; };
  // ----- récompenses et prix
  const EMUL = [["serie", "🔥", "Série quotidienne"], ["ligue", "🏟️", "Ligues du mois"], ["troph", "🏆", "Trophées"], ["album", "📖", "Bonus d’album"], ["defis", "🎯", "Défis du jour"], ["defsem", "👥", "Défis de la semaine"], ["niveaux", "⚡", "Niveaux"]];
  const recompPage = () => { const m = (CF.eco && CF.eco.mult) || {}, pr = (CF.eco && CF.eco.prix) || {}, O = SHOP.filter(x => x[0] !== "b");
    return backA + `<section class="card"><h1>🎛️ Récompenses et prix</h1><p class="hint">Change les gains et les prix pour tout le monde, sans toucher au code. 1 = valeur normale, 0,5 = moitié, 2 = double. S’applique aux joueurs à leur prochaine ouverture de l’appli.</p>${EZ.msg ? `<p><b>${E(EZ.msg)}</b></p>` : ""}${testOn() ? `<p>🧪 Mode test : rien ne sera publié.</p>` : ""}</section>
    <section class="card"><h2>Multiplicateurs de récompenses</h2>${EMUL.map(([k, em, n]) => `<label style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin:8px 0"><span>${em} ${n}</span><input id="ezm_${k}" type="number" min="0" max="4" step="0.25" value="${m[k] === undefined ? 1 : m[k]}" style="width:90px"></label>`).join("")}<button class="btn main" data-x="ezmsave">💾 Publier les multiplicateurs</button></section>
    <section class="card"><h2>Prix de la boutique</h2><select id="ezpk">${O.map(x => `<option value="${E(keyOf(x))}">${E(x[2] + " " + x[3] + " — " + x[4] + " 🪙")}</option>`).join("")}</select><input id="ezpp" type="number" min="1" max="100000" placeholder="Nouveau prix de base"><button class="btn main" data-x="ezpadd">Appliquer</button>${Object.keys(pr).length ? Object.entries(pr).map(([k, v]) => { const x = SHOP.find(y => keyOf(y) === k); return `<p>${E(ezNom(k))} : ${x ? x[4] + " → " : ""}<b>${v} 🪙</b> <button class="btn danger" style="width:auto" data-x="ezpdel" data-k="${E(k)}">Rétablir</button></p>`; }).join("") : `<p class="hint">Aucun prix modifié.</p>`}<p class="hint">Les promotions (page Promos) s’appliquent par-dessus le nouveau prix.</p></section>`; };
  // ----- ventes et tests A/B
  const ventesPage = () => { ezEns(); const top = (EZ.eco && EZ.eco.top) || [], ab = (CF.eco && CF.eco.ab) || [], O = SHOP.filter(x => x[0] !== "b"), res = k => ["A", "B"].map(g => (EZ.ab || []).find(r => r.k === k && r.g === g) || { ventes: 0, recettes: 0 });
    return backA + `<section class="card"><h1>🛍️ Ventes et tests A/B</h1>${EZ.msg ? `<p><b>${E(EZ.msg)}</b></p>` : ""}<h2>Objets les plus achetés</h2>${top.length ? grHBars(top.slice(0, 12).map(t => ({ l: ezNom(t.k), v: t.n }))) : `<p class="hint">${EZ.busy || !EZ.t ? "⏳ Chargement…" : "Pas encore de ventes ou SQL des outils admin absent."}</p>`}</section>
    <section class="card"><h2>🧪 Tests A/B de prix</h2><p class="hint">La moitié des joueurs (selon leur appareil) paie le prix A, l’autre moitié le prix B. Compare ensuite les ventes et les recettes. Maximum 5 tests.</p><select id="ezak">${O.map(x => `<option value="${E(keyOf(x))}">${E(x[2] + " " + x[3] + " — " + x[4] + " 🪙")}</option>`).join("")}</select><input id="ezaa" type="number" min="1" max="100000" placeholder="Prix A"><input id="ezab" type="number" min="1" max="100000" placeholder="Prix B"><label>Jusqu’au <input id="ezau" type="date" value="${isoJ(new Date(NOWMS() + 14 * 864e5))}"></label><button class="btn main" data-x="ezaadd">🧪 Lancer le test</button>
      ${ab.map(t => { const [ra, rb] = res(t.k), ma = ra.ventes ? Math.round(ra.recettes / ra.ventes) : 0; return `<div style="border-left:3px solid #8b5cf6;padding-left:10px;margin:12px 0"><b>${E(ezNom(t.k))}</b> · A : ${t.a} 🪙 · B : ${t.b} 🪙${t.until ? " · jusqu’au " + t.until.split("-").reverse().join("/") : ""}<br>A : <b>${ra.ventes}</b> vente(s), ${ezN(ra.recettes)} 🪙 · B : <b>${rb.ventes}</b> vente(s), ${ezN(rb.recettes)} 🪙<br><button class="btn danger" style="width:auto" data-x="ezadel" data-k="${E(t.k)}">Arrêter</button></div>`; }).join("") || `<p class="hint">Aucun test en cours.</p>`}</section>`; };
  // ----- corrections de solde
  const corrPage = () => { ezEns(); const B = (Cloud.board || []).slice().sort((a, b) => String(a.pseudo).localeCompare(String(b.pseudo))), m = location.hash.match(/corrections\/([0-9a-f-]{36})/i), pre = m ? m[1] : "";
    if (!B.length) setTimeout(() => lisBoard6().then(redrawAdm).catch(() => { }));
    return backA + `<section class="card"><h1>🧾 Corrections de solde</h1><p class="hint">Rembourse ou retire des pièces à un joueur, avec un motif. La correction est enregistrée (journal ci-dessous) et appliquée par l’appli du joueur à sa prochaine ouverture : un retrait ne dépasse jamais son solde. Les pièces étant gérées sur l’appareil du joueur, ce n’est pas infalsifiable.</p>${EZ.msg ? `<p><b>${E(EZ.msg)}</b></p>` : ""}${testOn() ? `<p>🧪 Mode test : rien ne sera envoyé.</p>` : ""}<select id="ezcu">${B.map(p => `<option value="${E(p.user_id)}" ${p.user_id === pre ? "selected" : ""}>${E(p.pseudo || "Joueur")}</option>`).join("")}</select><input id="ezcd" type="number" min="-100000" max="100000" placeholder="Montant (négatif pour retirer)"><input id="ezcm" maxlength="120" placeholder="Motif (obligatoire)"><button class="btn main" data-x="ezcsend">📨 Envoyer la correction</button></section>
    <section class="card"><h2>Journal des corrections</h2>${!EZ.corOk && EZ.t ? `<p class="hint">Installe supabase-economie.sql pour activer le journal.</p>` : (EZ.cor || []).length ? EZ.cor.map(c => `<p style="margin:8px 0"><small>${E(dt(new Date(c.created_at).getTime()))}</small><br><b>${c.delta > 0 ? "+" : ""}${c.delta} 🪙</b> · ${E(ajNom(c.user_id))}<br>${E(c.motif)} · ${c.applique === null || c.applique === undefined ? "⏳ en attente" : "✅ appliquée (" + c.applique + ")"}</p>`).join("") : "<p>Aucune correction.</p>"}</section>`; };
  onClick(async ev => { const b = ev.target.closest('[data-x^="ez"]'); if (!b || !admin()) return; const x = b.dataset.x, v = id => (document.getElementById(id) || {}).value; EZ.msg = "";
    try {
      if (x === "ezref") { EZ.t = 0; return ezLoad(); }
      if (x === "ezmsave") { const mult = {}; EMUL.forEach(([k]) => { const n = Number(String(v("ezm_" + k)).replace(",", ".")); if (Number.isFinite(n) && n >= 0 && n <= 4 && n !== 1) mult[k] = Math.round(n * 100) / 100; }); await pubCfg(c => { c.eco = { ...(c.eco || {}), mult }; }); jrn("🎛️ Multiplicateurs de récompenses publiés"); EZ.msg = testOn() ? "🧪 Simulé." : "✅ Multiplicateurs publiés."; return redrawAdm(); }
      if (x === "ezpadd") { const k = v("ezpk"), p = Math.round(Number(v("ezpp"))); if (!k || !(p >= 1 && p <= 100000)) { EZ.msg = "Indique un prix entre 1 et 100 000."; return redrawAdm(); } await pubCfg(c => { c.eco = { ...(c.eco || {}), prix: { ...((c.eco || {}).prix || {}), [k]: p } }; }); jrn("🏷️ Prix modifié : " + ezNom(k) + " → " + p); EZ.msg = testOn() ? "🧪 Simulé." : "✅ Prix appliqué."; return redrawAdm(); }
      if (x === "ezpdel") { await pubCfg(c => { const e = { ...(c.eco || {}) }, p = { ...(e.prix || {}) }; delete p[b.dataset.k]; e.prix = p; c.eco = e; }); jrn("🏷️ Prix rétabli"); EZ.msg = "Prix rétabli."; return redrawAdm(); }
      if (x === "ezaadd") { const k = v("ezak"), a = Math.round(Number(v("ezaa"))), bb = Math.round(Number(v("ezab"))), u = v("ezau") || ""; if (!k || !(a >= 1 && bb >= 1) || a === bb) { EZ.msg = "Indique deux prix différents (A et B)."; return redrawAdm(); } if (((CF.eco && CF.eco.ab) || []).length >= 5) { EZ.msg = "Maximum 5 tests."; return redrawAdm(); } await pubCfg(c => { const e = { ...(c.eco || {}) }; e.ab = [...(e.ab || []).filter(t => t.k !== k), { k, a, b: bb, until: u }]; c.eco = e; }); jrn("🧪 Test A/B lancé : " + ezNom(k)); EZ.msg = testOn() ? "🧪 Simulé." : "✅ Test lancé."; return redrawAdm(); }
      if (x === "ezadel") { await pubCfg(c => { const e = { ...(c.eco || {}) }; e.ab = (e.ab || []).filter(t => t.k !== b.dataset.k); c.eco = e; }); jrn("🧪 Test A/B arrêté"); EZ.msg = "Test arrêté."; return redrawAdm(); }
      if (x === "ezcsend") { const u = v("ezcu"), d = Math.round(Number(v("ezcd"))), mo = String(v("ezcm") || "").trim(); if (!u || !d || Math.abs(d) > 100000 || mo.length < 3) { EZ.msg = "Choisis un joueur, un montant (1 à 100 000) et un motif."; return redrawAdm(); } if (!confirm((d > 0 ? "Donner " : "Retirer ") + Math.abs(d) + " pièces à " + ajNom(u) + " ?")) return; await rpcA("admin_correction", { p_user: u, p_delta: d, p_motif: mo }); jrn("🧾 Correction " + (d > 0 ? "+" : "") + d + " : " + ajNom(u) + " (" + mo + ")"); EZ.msg = testOn() ? "🧪 Simulé : rien envoyé." : "✅ Correction enregistrée : elle sera appliquée à la prochaine ouverture de l’appli du joueur."; EZ.t = 0; return ezLoad(); }
    } catch (e) { EZ.msg = "⚠️ " + String((e && e.message) || e).slice(0, 140); redrawAdm(); } });
  if (PAGES.admin) { const al = PAGES.admin; PAGES.admin = function () { if (!admin()) return al.apply(this, arguments); const hs = location.hash;
    if (/^#\/admin\/ecosuivi\/?$/.test(hs)) return ecoSuiviPage(); if (/^#\/admin\/recomp\/?$/.test(hs)) return recompPage(); if (/^#\/admin\/ventes\/?$/.test(hs)) return ventesPage(); if (/^#\/admin\/corrections(\/[0-9a-f-]{36})?\/?$/i.test(hs)) return corrPage();
    return al.apply(this, arguments); }; }
  // ----- côté joueur : gains modifiés, prix modifiés, tests A/B, corrections de solde
  const abGrp = () => { const s = String(uidMe() || (Core.vid && Core.vid()) || "x"); let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 2 ? "B" : "A"; };
  const abDe = x => ((CF.eco && CF.eco.ab) || []).find(a => a.k === keyOf(x) && (!a.until || isoJ() <= a.until));
  { const s0 = Core.set; Core.set = function (k, v) { if (k === "event.achats" && Array.isArray(v)) { try { const old = Core.get("event.achats") || [], nw = v.filter(z => !old.includes(z)); if (nw.length) { const l = Core.get("event.abv") || [], add = []; nw.forEach(z => { const x = SHOP.find(y => keyOf(y) === z), ab = x && abDe(x); if (ab && !l.some(r => r.k === z)) add.push({ k: z, g: abGrp(), p: promoPrix(x, x[4]) }); }); if (add.length) s0.call(Core, "event.abv", [...l, ...add].slice(-100)); } } catch (e) { } } return s0.apply(this, arguments); }; }
  async function corrCheck() { try { const me = uidMe(); if (!me || typeof pieces !== "function") return; const l = await Cloud.rest("GET", "corrections_solde?select=id,delta,motif&applique=is.null&user_id=eq." + me + "&limit=20"); if (!Array.isArray(l)) return;
      for (const c of l) { const done = Core.get("event.corrdone") || []; if (!done.includes(c.id)) { let n = Number(c.delta) || 0; if (n > 0) gagner(n); else if (n < 0) { n = -Math.min(-n, Math.max(0, pieces())); if (n) ccDep(-n); } Core.set("event.corrdone", [...done, c.id].slice(-100)); try { toastF("🧾 Correction : " + (n > 0 ? "+" : "") + n + " 🪙 — " + c.motif); } catch (e) { } try { majChip(); } catch (e) { } c.__n = n; }
        try { await Cloud.rest("POST", "rpc/correction_appliquee", { p_id: c.id, p_applique: Math.abs(c.__n === undefined ? 0 : c.__n) }); } catch (e) { } } } catch (e) { } }
  setTimeout(corrCheck, 5000); setInterval(corrCheck, 300000);
  // ---------- v2.146.0 : Lot M — animation (saisons de ligue, newsletter, calendrier visuel, sondages en graphiques) ----------
  const SZ = { msg: "" }, NLS = { msg: "", dest: "tous", titre: "", texte: "", busy: false }, CVS = { y: 0, m: -1, d: "" };
  const szJ = d => { const p = n => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };
  const szFr = j => /^\d{4}-\d{2}-\d{2}$/.test(String(j || "")) ? j.slice(8) + "/" + j.slice(5, 7) + "/" + j.slice(0, 4) : "…";
  const szPage = () => { ligSync(); const c = CF.lig || {}, S = c.s || [], t = isoJ(), cur = S.find(x => x.a <= t && (!x.b || t <= x.b)), th = c.th || LIG0.slice(1).map(x => x[0]), rec = c.rec || LIG0.map(x => x[1]);
    return backA + `<section class="card"><h1>🏟️ Saisons de ligue</h1><p class="hint">Sans saison personnalisée, les ligues repartent à zéro chaque mois. Avec des saisons, tu choisis les dates : les points sont comptés sur la période, et la récompense de la saison précédente est proposée aux joueurs à la fin. Les points restent calculés dans l’appli de chaque joueur (pièces et points sont locaux : à utiliser comme animation).</p>${SZ.msg ? `<p>${E(SZ.msg)}</p>` : ""}</section>
    <section class="card"><h2>Seuils et récompenses</h2><p class="hint">Points pour entrer dans chaque ligue (1 point par partie + 3 par victoire) et pièces gagnées en fin de saison.</p>
    ${LIG.map((x, i) => `<p style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">${x[0]} <b style="min-width:70px">${E(x[1])}</b>${i ? `dès <input id="szt${i - 1}" type="number" min="1" max="100000" style="width:80px" value="${th[i - 1]}">` : "<span>dès 0</span>"} pts · <input id="szr${i}" type="number" min="0" max="100000" style="width:80px" value="${rec[i]}"> 🪙</p>`).join("")}
    <button class="btn main" data-x="szsave">💾 Enregistrer</button> <button class="btn" style="width:auto" data-x="szreset">Valeurs par défaut</button></section>
    <section class="card"><h2>Saison en cours</h2><p>${cur ? "🟢 <b>" + E(cur.n) + "</b> · du " + szFr(cur.a) + (cur.b ? " au " + szFr(cur.b) : " (sans fin)") : "Aucune : ligues mensuelles."}</p>
    <input id="szn" maxlength="30" placeholder="Nom de la nouvelle saison (ex. Saison 2)"><button class="btn main" data-x="sznew">🔄 Nouvelle saison maintenant (remise à zéro)</button>${cur ? ` <button class="btn danger" style="width:auto" data-x="szend">Terminer la saison</button>` : ""}</section>
    <section class="card"><h2>Programmer une saison</h2><input id="szn2" maxlength="30" placeholder="Nom"><label>Début <input id="sza" type="date"></label> <label>Fin (facultatif) <input id="szb" type="date"></label><button class="btn" data-x="szadd">Ajouter</button></section>
    <section class="card"><h2>Saisons (${S.length}/12)</h2>${S.map((x, i) => `<p>${x === cur ? "🟢" : x.b && x.b < t ? "⚪" : "⏳"} <b>${E(x.n)}</b> · ${szFr(x.a)} → ${x.b ? szFr(x.b) : "…"} <button class="btn danger" style="width:auto" data-x="szdel" data-i="${i}">✖</button></p>`).join("") || "<p>Aucune saison personnalisée.</p>"}</section>`; };
  onClick(async ev => { const b = ev.target.closest('[data-x^="sz"]'); if (!b || !admin() || !/^#\/admin\/saisons/.test(location.hash)) return; const x = b.dataset.x, v = id => { const o = document.getElementById(id); return o ? String(o.value || "").trim() : ""; };
    try {
      const S0 = () => ((CF.lig && CF.lig.s) || []).map(z => ({ ...z })), put = async f => { await pubCfg(c => { c.lig = c.lig || {}; f(c.lig); if (!c.lig.s || !c.lig.s.length) delete c.lig.s; }); };
      if (x === "szsave") { const th = [0, 1, 2, 3].map(i => Number(v("szt" + i))), rec = [0, 1, 2, 3, 4].map(i => Number(v("szr" + i)));
        if (!th.every((n, i) => n >= 1 && (i === 0 || n > th[i - 1]))) { SZ.msg = "Les seuils doivent être croissants (au moins 1)."; return redrawAdm(); }
        if (!rec.every(n => n >= 0 && n <= 100000)) { SZ.msg = "Récompenses entre 0 et 100 000."; return redrawAdm(); }
        await put(l => { l.th = th; l.rec = rec; }); jrn("🏟️ Seuils et récompenses de ligue modifiés"); SZ.msg = "✅ Enregistré."; return redrawAdm(); }
      if (x === "szreset") { await put(l => { delete l.th; delete l.rec; }); jrn("🏟️ Ligues : valeurs par défaut"); SZ.msg = "Valeurs par défaut rétablies."; return redrawAdm(); }
      if (x === "sznew") { if (!confirm("Démarrer une nouvelle saison aujourd’hui ? Les points de ligue repartent à zéro pour tout le monde.")) return; const S = S0(), t = isoJ(), h = new Date(NOW().getTime()); h.setDate(h.getDate() - 1); const hier = szJ(h);
        S.forEach(z => { if (z.a <= t && (!z.b || z.b > hier)) z.b = z.a <= hier ? hier : z.a; }); const n = v("szn") || "Saison " + (S.length + 1); if (S.some(z => z.a === t)) { SZ.msg = "Une saison commence déjà aujourd’hui."; return redrawAdm(); }
        S.push({ n, a: t, b: "" }); await put(l => { l.s = S.slice(-12); }); jrn("🏟️ Nouvelle saison : " + n); SZ.msg = "✅ Saison « " + n + " » lancée."; return redrawAdm(); }
      if (x === "szend") { const S = S0(), t = isoJ(), c = S.find(z => z.a <= t && (!z.b || t <= z.b)); if (!c) return; const h = new Date(NOW().getTime()); h.setDate(h.getDate() - 1); c.b = c.a <= szJ(h) ? szJ(h) : c.a; await put(l => { l.s = S; }); jrn("🏟️ Saison terminée : " + c.n); SZ.msg = "Saison terminée (hier)."; return redrawAdm(); }
      if (x === "szadd") { const S = S0(), n = v("szn2"), a = v("sza"), e = v("szb"); if (!n || !a) { SZ.msg = "Nom et date de début obligatoires."; return redrawAdm(); } if (e && e < a) { SZ.msg = "La fin est avant le début."; return redrawAdm(); } if (S.length >= 12) { SZ.msg = "12 saisons maximum."; return redrawAdm(); }
        if (S.some(z => a <= (z.b || "9999") && (e || "9999") >= z.a)) { SZ.msg = "Cette période chevauche une autre saison."; return redrawAdm(); } S.push({ n, a, b: e }); await put(l => { l.s = S; }); jrn("🏟️ Saison programmée : " + n); SZ.msg = "✅ Ajoutée."; return redrawAdm(); }
      if (x === "szdel") { const S = S0(); S.splice(Number(b.dataset.i), 1); await put(l => { l.s = S; }); jrn("🏟️ Saison supprimée"); SZ.msg = "Supprimée."; return redrawAdm(); }
    } catch (e) { SZ.msg = "⚠️ " + String((e && e.message) || e).slice(0, 140); redrawAdm(); } });
  // ----- newsletter avec modèles
  const NLK = "sm_adm_nlt", NLH = "sm_adm_nlh", NLP = [["👋 Bienvenue", "Bienvenue sur ScoreMaster ! Joue, gagne des pièces et débloque des récompenses. Découvre les défis du jour dans « Plus »."], ["🎉 Nouvel événement", "Un nouvel événement vient de commencer ! Ouvre l’onglet Événement pour récupérer tes récompenses avant la fin."], ["🛠️ Maintenance", "ScoreMaster sera brièvement indisponible pour une mise à jour. Merci de ta patience, tout sera de retour très vite."], ["🎁 Cadeau", "Un petit cadeau t’attend dans l’appli : ouvre-la aujourd’hui pour en profiter !"], ["⏰ On t’attend", "Ça fait un moment ! Reviens jouer : de nouveaux jeux et défis sont disponibles depuis ta dernière visite."], ["🏟️ Nouvelle saison", "Une nouvelle saison de ligues commence ! Remise à zéro des points : à toi de grimper jusqu’à la ligue Diamant."]];
  const nlTpl = () => { let c = []; try { c = JSON.parse(localStorage.getItem(NLK)) || []; } catch (e) { } return NLP.concat(Array.isArray(c) ? c.filter(t => Array.isArray(t) && t[0] && t[1]).slice(0, 20) : []); };
  const nlHist = () => { try { return JSON.parse(localStorage.getItem(NLH)) || []; } catch (e) { return []; } };
  const nlIds = d => { const B = Cloud.board || [], ago = p => Date.now() - new Date(p.updated_at).getTime(); return (/^(debut|gros|tag:)/.test(d) ? maGrp(d) : B.filter(p => d === "tous" || (d === "actifs" ? ago(p) <= 7 * 864e5 : ago(p) > 30 * 864e5))).map(p => p.user_id).filter(Boolean); };
  const nlPage = () => { lisBoard6().then(() => { if (!NLS.l) { NLS.l = 1; redrawAdm(); } }); const T = nlTpl(), n = nlIds(NLS.dest).length, tg = maTags(), H = nlHist();
    const opts = [["tous", "Tous les joueurs"], ["actifs", "Actifs (7 jours)"], ["inactifs", "Absents (30 jours)"], ["debut", "Débutants (< 10 parties)"], ["gros", "Gros joueurs (≥ 100 parties)"]].concat(tg.map(t => ["tag:" + t, "Étiquette : " + t]));
    return backA + `<section class="card"><h1>📰 Newsletter</h1><p class="hint">Message groupé envoyé dans « Messages » des joueurs. Choisis un modèle, adapte-le, vérifie l’aperçu. <code>{date}</code> est remplacé par la date du jour.</p>${NLS.msg ? `<p>${E(NLS.msg)}</p>` : ""}
    <h2>1. Modèle</h2><select id="nlt"><option value="">— choisir —</option>${T.map((t, i) => `<option value="${i}">${E(t[0])}</option>`).join("")}</select> <button class="btn" style="width:auto" data-x="nluse">Utiliser</button> <button class="btn" style="width:auto" data-x="nlsave">💾 Garder comme modèle</button> <button class="btn danger" style="width:auto" data-x="nldel">Supprimer</button>
    <h2>2. Contenu</h2><input id="nlti" maxlength="60" placeholder="Titre" value="${E(NLS.titre)}"><textarea id="nltx" rows="5" maxlength="500" placeholder="Texte (500 max)">${E(NLS.texte)}</textarea>
    <h2>3. Destinataires</h2><select id="nld">${opts.map(o => `<option value="${E(o[0])}" ${o[0] === NLS.dest ? "selected" : ""}>${E(o[1])}</option>`).join("")}</select><p><b>${n}</b> joueur${n > 1 ? "s" : ""} concerné${n > 1 ? "s" : ""}.</p>
    ${NLS.titre || NLS.texte ? `<div style="border:1px dashed #8b5cf6;border-radius:12px;padding:10px;margin:8px 0"><small>Aperçu</small><br><b>${E(NLS.titre)}</b><br>${E(NLS.texte.replace(/\{date\}/g, szFr(isoJ()))).replace(/\n/g, "<br>")}</div>` : ""}
    <button class="btn" style="width:auto" data-x="nlprev">👁️ Aperçu</button> <button class="btn main" data-x="nlsend" ${NLS.busy ? "disabled" : ""}>📨 Envoyer</button></section>
    <section class="card"><h2>Derniers envois</h2>${H.slice(-10).reverse().map(h => `<p>${E(dt(h.t))} · <b>${E(h.ti)}</b> → ${h.n} joueur(s) <small>(${E(h.d)})</small></p>`).join("") || "<p>Aucun envoi depuis cet appareil.</p>"}</section>`; };
  onClick(async ev => { const b = ev.target.closest('[data-x^="nl"]'); if (!b || !admin() || !/^#\/admin\/newsletter/.test(location.hash)) return; const x = b.dataset.x, v = id => { const o = document.getElementById(id); return o ? String(o.value || "").trim() : ""; };
    NLS.titre = v("nlti"); NLS.texte = v("nltx"); NLS.dest = v("nld") || NLS.dest;
    try {
      if (x === "nlprev") return redrawAdm();
      if (x === "nluse") { const t = nlTpl()[Number(v("nlt"))]; if (t) { NLS.titre = t[0].replace(/^\S+\s/, "").slice(0, 60); NLS.texte = t[1]; } return redrawAdm(); }
      if (x === "nlsave") { if (!NLS.titre || !NLS.texte) { NLS.msg = "Écris d’abord un titre et un texte."; return redrawAdm(); } let c = []; try { c = JSON.parse(localStorage.getItem(NLK)) || []; } catch (e) { } c = c.filter(t => t[0] !== NLS.titre); c.push([NLS.titre, NLS.texte]); localStorage.setItem(NLK, JSON.stringify(c.slice(-20))); NLS.msg = "✅ Modèle gardé."; return redrawAdm(); }
      if (x === "nldel") { const i = Number(v("nlt")) - NLP.length; if (!(i >= 0)) { NLS.msg = "Les modèles de base ne se suppriment pas."; return redrawAdm(); } let c = []; try { c = JSON.parse(localStorage.getItem(NLK)) || []; } catch (e) { } c.splice(i, 1); localStorage.setItem(NLK, JSON.stringify(c)); NLS.msg = "Modèle supprimé."; return redrawAdm(); }
      if (x === "nlsend") { if (!NLS.titre || !NLS.texte) { NLS.msg = "Titre et texte obligatoires."; return redrawAdm(); } const ids = nlIds(NLS.dest); if (!ids.length) { NLS.msg = "Aucun destinataire."; return redrawAdm(); } if (!confirm("Envoyer « " + NLS.titre + " » à " + ids.length + " joueur(s) ?")) return;
        NLS.busy = true; const txt = NLS.texte.replace(/\{date\}/g, szFr(isoJ())).slice(0, 500); let ok = 0; try { for (let i = 0; i < ids.length && i < 3000; i += 1000) { const r = await rpcA("admin_envoyer_message", { p_users: ids.slice(i, i + 1000), p_titre: NLS.titre, p_texte: txt }); ok += Number(Array.isArray(r) ? r[0] : r) || Math.min(1000, ids.length - i); } } finally { NLS.busy = false; }
        const h = nlHist(); h.push({ t: Date.now(), ti: NLS.titre, n: ok, d: NLS.dest }); try { localStorage.setItem(NLH, JSON.stringify(h.slice(-30))); } catch (e) { } jrn("📰 Newsletter « " + NLS.titre + " » → " + ok + " joueur(s)"); NLS.msg = "✅ Envoyé à " + ok + " joueur(s)."; NLS.titre = ""; NLS.texte = ""; return redrawAdm(); }
    } catch (e) { NLS.busy = false; NLS.msg = errA(e); redrawAdm(); } });
  // ----- calendrier visuel
  const cvItems = (y, m) => { const R = {}, add = (d, ic, tx, k) => { (R[d] = R[d] || []).push({ ic, tx, k }); }, N = new Date(y, m + 1, 0).getDate(), p2 = n => String(n).padStart(2, "0"), iso = d => y + "-" + p2(m + 1) + "-" + p2(d), mdv = d => (m + 1) * 100 + d, inR = (a, b, n) => a <= b ? n >= a && n <= b : (n >= a || n <= b);
    for (let d = 1; d <= N; d++) { EV.forEach(e => { if (e[3] && inR(e[3], e[4], mdv(d))) add(d, e[1], e[2], "ev"); }); (CF.custom || []).forEach(c => { if (inR(c.start, c.end, mdv(d))) add(d, c.emoji, c.nom, "ev"); }); if (CF.gift && CF.gift.from === mdv(d)) add(d, "🎁", "Cadeau « " + CF.gift.n + " » dès ce jour", "gift");
      (CF.prog || []).forEach(g => { if (g.date === iso(d)) add(d, g.emoji || "🎁", "Surprise : " + g.nom, "gift"); }); (CF.promos || []).forEach(q => { if ((!q.from || q.from <= iso(d)) && q.until >= iso(d)) add(d, "🏷️", "Promo −" + q.pct + " % : " + ezNom(q.k), "promo"); });
      ((CF.eco && CF.eco.ab) || []).forEach(q => { if (q.until === iso(d)) add(d, "🧪", "Fin test A/B : " + ezNom(q.k), "promo"); }); ((CF.lig && CF.lig.s) || []).forEach(q => { if (q.a === iso(d)) add(d, "🏟️", "Début : " + q.n, "sais"); if (q.b === iso(d)) add(d, "🏁", "Fin : " + q.n, "sais"); }); if (CF.maint && CF.maint.on && iso(d) === isoJ()) add(d, "🛠️", "Maintenance active", "maint"); }
    return R; };
  const cvPage = () => { const now = NOW(); if (CVS.m < 0) { CVS.y = now.getFullYear(); CVS.m = now.getMonth(); } const y = CVS.y, m = CVS.m, R = cvItems(y, m), first = (new Date(y, m, 1).getDay() + 6) % 7, N = new Date(y, m + 1, 0).getDate(), today = isoJ(), p2 = n => String(n).padStart(2, "0");
    const COL = { ev: "#8b5cf6", gift: "#f59e0b", promo: "#10b981", sais: "#3b82f6", maint: "#ef4444" }, cells = []; for (let i = 0; i < first; i++) cells.push("<span></span>");
    for (let d = 1; d <= N; d++) { const L = R[d] || [], j = y + "-" + p2(m + 1) + "-" + p2(d), ks = [...new Set(L.map(z => z.k))]; cells.push(`<button data-x="cvday" data-d="${j}" style="aspect-ratio:1;border-radius:10px;border:${j === today ? "2px solid #8b5cf6" : "1px solid #ffffff22"};background:${CVS.d === j ? "#8b5cf633" : "transparent"};color:inherit;padding:2px;font-size:12px;display:flex;flex-direction:column;align-items:center;justify-content:space-between"><b>${d}</b><span style="display:flex;gap:2px">${ks.slice(0, 4).map(k => `<i style="width:6px;height:6px;border-radius:3px;background:${COL[k]}"></i>`).join("")}</span></button>`); }
    const sel = CVS.d && CVS.d.startsWith(y + "-" + p2(m + 1)) ? Number(CVS.d.slice(8)) : 0, tot = Object.values(R).reduce((a, l) => a + l.length, 0);
    const mois = [...Array(N)].map((_, i) => i + 1).filter(d => R[d]).map(d => { const mem = []; return R[d].filter(z => z.k !== "ev").map(z => `<p>${z.ic} <b>${d}/${m + 1}</b> · ${E(z.tx)}</p>`).join(""); }).join("");
    return backA + `<section class="card"><h1>🗓️ Calendrier</h1><p style="display:flex;justify-content:space-between;align-items:center"><button class="btn" style="width:auto" data-x="cvprev">◀</button><b>${MOISN[m]} ${y}</b><button class="btn" style="width:auto" data-x="cvnext">▶</button></p>
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px;text-align:center"><small>L</small><small>M</small><small>M</small><small>J</small><small>V</small><small>S</small><small>D</small>${cells.join("")}</div>
    <p class="hint" style="margin-top:8px"><i style="color:${COL.ev}">●</i> événement · <i style="color:${COL.gift}">●</i> cadeau/surprise · <i style="color:${COL.promo}">●</i> promo/test · <i style="color:${COL.sais}">●</i> saison · <i style="color:${COL.maint}">●</i> maintenance</p><button class="btn" style="width:auto" data-x="cvnow">Aujourd’hui</button></section>
    <section class="card"><h2>${sel ? sel + " " + MOISN[m] : "Ce mois-ci"}</h2>${sel ? ((R[sel] || []).map(z => `<p>${z.ic} ${E(z.tx)}</p>`).join("") || "<p>Rien de prévu ce jour-là.</p>") : tot ? mois || "<p>Seuls des événements annuels ce mois-ci : touche un jour pour les voir.</p>" : "<p>Rien de prévu ce mois-ci.</p>"}</section>`; };
  onClick(ev => { const b = ev.target.closest('[data-x^="cv"]'); if (!b || !admin() || !/^#\/admin\/calendrier/.test(location.hash)) return; const x = b.dataset.x, now = NOW();
    if (x === "cvday") CVS.d = CVS.d === b.dataset.d ? "" : b.dataset.d; else if (x === "cvprev" || x === "cvnext") { let y = CVS.y, m = CVS.m + (x === "cvnext" ? 1 : -1); if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } CVS.y = y; CVS.m = m; CVS.d = ""; } else if (x === "cvnow") { CVS.y = now.getFullYear(); CVS.m = now.getMonth(); CVS.d = ""; } redrawAdm(); });
  // ----- sondages : graphiques
  const SGC = ["#6366f1", "#10b981", "#f59e0b", "#ef4444", "#3b82f6", "#ec4899"];
  const sgDonut = (c) => { const tot = c.reduce((a, b) => a + b, 0), R = 40, C = 2 * Math.PI * R; if (!tot) return `<svg viewBox="0 0 100 100" style="width:120px"><circle cx="50" cy="50" r="${R}" fill="none" stroke="#8884" stroke-width="16"/></svg>`; let off = 0; return `<svg viewBox="0 0 100 100" style="width:120px" role="img" aria-label="Répartition des votes">${c.map((n, i) => { const l = C * n / tot, s = `<circle cx="50" cy="50" r="${R}" fill="none" stroke="${SGC[i % 6]}" stroke-width="16" stroke-dasharray="${l.toFixed(2)} ${(C - l).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" transform="rotate(-90 50 50)"/>`; off += l; return n ? s : ""; }).join("")}<text x="50" y="55" text-anchor="middle" font-size="16" fill="currentColor"><tspan font-weight="700">${tot}</tspan></text></svg>`; };
  const sgPage = () => { const L = ADM6.son || [], nb = (Cloud.board || []).length || 0;
    const tots = L.map(s => { const c = ((ADM6.res[s.id] || {}).counts || []), t = c.reduce((a, b) => a + b, 0); return { s, c, t }; });
    return `<section class="card"><h2>📈 Résultats en graphiques</h2>${tots.length ? `<p class="hint">Participation = votes ÷ joueurs avec compte${nb ? " (" + nb + ")" : ""}.</p>${grHBars(tots.slice(0, 8).map(z => ({ l: z.s.question.slice(0, 40), v: z.t })))}` : "<p>Aucun sondage.</p>"}</section>` + tots.map(z => { const o = z.s.options || [], best = z.t ? z.c.indexOf(Math.max(...z.c)) : -1; return `<section class="card"><h3>${z.s.ferme ? "🔒" : "🟢"} ${E(z.s.question)}</h3><div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">${sgDonut(z.c)}<div style="flex:1;min-width:160px">${o.map((t, i) => `<p style="margin:3px 0"><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${SGC[i % 6]}"></i> ${E(t)} · <b>${z.c[i] || 0}</b> (${z.t ? Math.round((z.c[i] || 0) * 100 / z.t) : 0} %)${i === best ? " 🏆" : ""}</p>`).join("")}</div></div><p class="hint">${z.t} vote${z.t > 1 ? "s" : ""}${nb ? " · participation " + Math.round(z.t * 100 / nb) + " %" : ""}${z.s.created_at ? " · créé le " + E(dt(new Date(z.s.created_at).getTime())) : ""}</p></section>`; }).join(""); };
  if (PAGES.admin) { const am = PAGES.admin; PAGES.admin = function () { if (!admin()) return am.apply(this, arguments); const hs = location.hash;
    if (/^#\/admin\/saisons\/?$/.test(hs)) return szPage(); if (/^#\/admin\/newsletter\/?$/.test(hs)) return nlPage(); if (/^#\/admin\/calendrier\/?$/.test(hs)) return cvPage();
    return am.apply(this, arguments); }; }
  // ---------- v2.147.0 : Lot N — outils (santé de l'appli, sauvegarde/restauration de la configuration, recherche globale) ----------
  const HLK = "sm_lat", PFK = "sm_pf", CBK = "sm_adm_cfgsnap";
  const hlRead = (k) => { try { const l = JSON.parse(localStorage.getItem(k)); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
  const hlMed = (l, q) => { if (!l.length) return 0; const s = l.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * (q || 0.5)))]; };
  { const r0 = Cloud.rest; if (r0 && !r0.__lat) { const w = async function (m, p) { const t0 = Date.now(); let ok = 1; try { return await r0.apply(this, arguments); } catch (e) { ok = 0; throw e; } finally { try { const l = hlRead(HLK); l.push({ t: t0, p: String(p || "").split(/[?]/)[0].slice(0, 40), ms: Date.now() - t0, ok }); while (l.length > 80) l.shift(); localStorage.setItem(HLK, JSON.stringify(l)); } catch (e) { } } }; w.__lat = 1; Cloud.rest = w; } }
  setTimeout(() => { try { const n = performance.getEntriesByType("navigation")[0]; if (n && n.duration > 0 && n.duration < 120000) { const l = hlRead(PFK); l.push(Math.round(n.duration)); while (l.length > 10) l.shift(); localStorage.setItem(PFK, JSON.stringify(l)); } } catch (e) { } }, 4000);
  const hlErr24 = () => hlRead("sm_errlog").filter(l => Date.now() - l.t < 864e5).length;
  { const ep = window.EvPub; window.EvPub = () => { const o = ep(); try { o.ver = Core.VERSION; o.pf = hlMed(hlRead(PFK)); o.err = Math.min(99, hlErr24()); } catch (e) { } return o; }; }
  const HL = { msg: "", ping: null, busy: false };
  const hlPage = () => { lisBoard6().then(() => { if (!HL.l) { HL.l = 1; redrawAdm(); } });
    const B = Cloud.board || [], cur = Core.VERSION, vs = {}; B.forEach(p => { const v = (p.stats && p.stats.ver) || "inconnue"; vs[v] = (vs[v] || 0) + 1; });
    const lv = Object.entries(vs).sort((a, b) => a[0] === "inconnue" ? 1 : b[0] === "inconnue" ? -1 : b[0].localeCompare(a[0], undefined, { numeric: true })).slice(0, 10).map(([v, n]) => ({ l: v + (v === cur ? " (actuelle)" : ""), v: n })), aj = vs[cur] || 0, connus = B.length - (vs.inconnue || 0);
    const pf = B.map(p => Number(p.stats && p.stats.pf) || 0).filter(n => n > 0), pfB = [["< 1 s", pf.filter(n => n < 1000).length], ["1 à 3 s", pf.filter(n => n >= 1000 && n < 3000).length], ["> 3 s", pf.filter(n => n >= 3000).length]].map(x => ({ l: x[0], v: x[1] }));
    const er = B.filter(p => Number(p.stats && p.stats.err) > 0), erT = er.reduce((a, p) => a + Number(p.stats.err), 0);
    const L = hlRead(HLK), ms = L.map(x => x.ms), ko = L.filter(x => !x.ok).length, med = hlMed(ms), p95 = hlMed(ms, 0.95), by = {}; L.forEach(x => { const o = by[x.p] = by[x.p] || { n: 0, s: 0, ko: 0 }; o.n++; o.s += x.ms; if (!x.ok) o.ko++; });
    const slow = Object.entries(by).map(([p, o]) => ({ p, n: o.n, avg: Math.round(o.s / o.n), ko: o.ko })).sort((a, b) => b.avg - a.avg).slice(0, 6), errs = {}; hlRead("sm_errlog").forEach(e => { const o = errs[e.m] = errs[e.m] || { n: 0, t: 0 }; o.n++; o.t = Math.max(o.t, e.t); });
    const grade = (ko / Math.max(1, L.length) > 0.2 || p95 > 5000 || erT > 10) ? ["🔴", "À surveiller"] : (p95 > 2500 || ko || erT) ? ["🟠", "Quelques signaux"] : ["🟢", "Tout va bien"];
    return backA + `<section class="card"><h1>🩺 Santé de l’appli</h1><p style="font-size:22px">${grade[0]} <b>${grade[1]}</b></p><p class="hint">Les versions, lenteurs et erreurs des joueurs remontent quand ils synchronisent leur profil avec la version 2.147 ou plus. Les mesures de latence et d’erreurs « cet appareil » viennent de ce téléphone.</p>${HL.msg ? `<p>${E(HL.msg)}</p>` : ""}</section>
    <section class="card"><h2>📱 Versions des appareils</h2>${B.length ? grHBars(lv) + `<p class="hint">${aj} joueur(s) sur ${cur}${connus ? " (" + Math.round(aj * 100 / connus) + " % des appareils connus)" : ""}. Les autres ouvriront la nouvelle version au prochain rechargement.</p>` : "<p>Pas encore de joueurs chargés.</p>"}</section>
    <section class="card"><h2>🐢 Lenteurs</h2><p>Chargement de la page chez les joueurs (médiane par joueur) :</p>${pf.length ? grHBars(pfB) : "<p class=\"hint\">Pas encore de mesures.</p>"}
    <p>Appels serveur de cet appareil : <b>${L.length}</b> mesurés · médiane <b>${med} ms</b> · lents (95 %) <b>${p95} ms</b> · échecs <b>${ko}</b></p>${slow.map(s => `<p style="margin:3px 0"><code>${E(s.p)}</code> · ${s.avg} ms en moyenne · ${s.n} appel(s)${s.ko ? " · ⚠️ " + s.ko + " échec(s)" : ""}</p>`).join("")}
    <button class="btn" style="width:auto" data-x="hlping" ${HL.busy ? "disabled" : ""}>⚡ Test de vitesse</button>${HL.ping ? `<p>${HL.ping.map(x => x + " ms").join(" · ")} → médiane <b>${hlMed(HL.ping)} ms</b></p>` : ""}</section>
    <section class="card"><h2>⚠️ Erreurs</h2><p>Joueurs ayant eu des erreurs ces dernières 24 h : <b>${er.length}</b> (${erT} erreur(s) au total).</p>${er.slice(0, 5).map(p => `<p style="margin:3px 0">${E(p.pseudo || "Joueur")} · ${p.stats.err}</p>`).join("")}
    <h3>Sur cet appareil</h3>${Object.entries(errs).sort((a, b) => b[1].t - a[1].t).slice(0, 8).map(([m, o]) => `<p style="margin:3px 0">${o.n > 1 ? "×" + o.n + " " : ""}${E(m)}<br><small>${E(dt(o.t))}</small></p>`).join("") || "<p>Aucune erreur enregistrée. 🎉</p>"}<button class="btn" style="width:auto" data-x="hlclr">Effacer le journal d’erreurs</button> <button class="btn" style="width:auto" data-x="hllat">Effacer les mesures</button></section>`; };
  onClick(async ev => { const b = ev.target.closest('[data-x^="hl"]'); if (!b || !admin() || !/^#\/admin\/appsante/.test(location.hash)) return; const x = b.dataset.x;
    if (x === "hlclr") { localStorage.removeItem("sm_errlog"); HL.msg = "Journal d’erreurs effacé."; return redrawAdm(); }
    if (x === "hllat") { localStorage.removeItem(HLK); localStorage.removeItem(PFK); HL.msg = "Mesures effacées."; return redrawAdm(); }
    if (x === "hlping") { HL.busy = true; HL.ping = []; redrawAdm(); for (let i = 0; i < 3; i++) { const t0 = Date.now(); try { await Cloud.rest("GET", "reglages?select=*&limit=1"); } catch (e) { } HL.ping.push(Date.now() - t0); } HL.busy = false; redrawAdm(); } });
  // ----- sauvegarde et restauration de la configuration
  const CBS = { msg: "", txt: "", prev: null };
  const CBN = { over: "Événements modifiés", custom: "Événements perso", maint: "Maintenance", minv: "Version minimale", flags: "Modules coupés", packs: "Packs de pièces", codes: "Codes promo", gift: "Cadeau", promos: "Promos", prog: "Surprises programmées", eco: "Économie", lig: "Ligues", news: "Nouveautés", faq: "Aide (FAQ)" };
  const cbCount = c => Object.keys(CBN).map(k => { const v = c[k]; return [k, v == null ? 0 : Array.isArray(v) ? v.length : (typeof v === "object" && k !== "gift" && k !== "maint") ? Object.keys(v).length : 1]; }).filter(x => x[1]);
  const cbSnaps = () => hlRead(CBK);
  const cbSnap = lab => { const l = cbSnaps(); l.push({ t: Date.now(), n: lab || "Instantané", c: cfgClean(CF) }); while (l.length > 5) l.shift(); try { localStorage.setItem(CBK, JSON.stringify(l)); } catch (e) { } };
  const cbParse = txt => { let o; try { o = JSON.parse(txt); } catch (e) { return { err: "Ce n’est pas un fichier de sauvegarde valide (JSON illisible)." }; } if (!o || o.app !== "ScoreMaster-config" || typeof o.cfg !== "object" || !o.cfg) return { err: "Ce fichier n’est pas une sauvegarde de configuration ScoreMaster." }; return { cfg: cfgClean(o.cfg), date: o.date, ver: o.ver }; };
  const cbDiff = (a, b) => Object.keys(CBN).filter(k => JSON.stringify(a[k] === undefined ? null : a[k]) !== JSON.stringify(b[k] === undefined ? null : b[k])).map(k => CBN[k]);
  const cbPage = () => { const c = cfgClean(CF), cnt = cbCount(c), sn = cbSnaps(), P = CBS.prev;
    return backA + `<section class="card"><h1>💾 Sauvegarde de la configuration</h1><p class="hint">Sauvegarde les réglages de l’appli (événements, promos, codes, packs, économie, ligues…). Ne contient ni comptes de joueurs ni ton code administrateur. Le fichier contient les empreintes des codes promo et les liens de paiement : garde-le pour toi.</p>${CBS.msg ? `<p>${E(CBS.msg)}</p>` : ""}
    <p>${cnt.length ? cnt.map(x => E(CBN[x[0]]) + " : <b>" + x[1] + "</b>").join(" · ") : "Configuration vide (réglages par défaut)."}</p>
    <button class="btn main" data-x="cbexp">⬇️ Télécharger la sauvegarde</button> <button class="btn" style="width:auto" data-x="cbsnap">📸 Instantané local</button></section>
    <section class="card"><h2>Restaurer</h2><input type="file" id="cbf" accept=".json,application/json"><textarea id="cbt" rows="4" placeholder="…ou colle ici le contenu de la sauvegarde">${E(CBS.txt)}</textarea><button class="btn" data-x="cbchk">🔍 Vérifier</button>
    ${P ? (P.err ? `<p>⚠️ ${E(P.err)}</p>` : `<p>Sauvegarde du ${E(P.date ? dt(new Date(P.date).getTime()) : "?")}${P.ver ? " (v" + E(P.ver) + ")" : ""} · différences avec l’actuelle : <b>${cbDiff(c, P.cfg).map(E).join(", ") || "aucune"}</b></p>${cbDiff(c, P.cfg).length ? `<button class="btn danger" data-x="cbrest">♻️ Restaurer cette configuration</button>` : ""}`) : ""}</section>
    <section class="card"><h2>Instantanés (${sn.length}/5)</h2><p class="hint">Pris automatiquement avant chaque restauration.</p>${sn.slice().reverse().map((s, i) => `<p>${E(dt(s.t))} · ${E(s.n)} · ${cbCount(s.c).length} section(s) <button class="btn" style="width:auto" data-x="cbback" data-i="${sn.length - 1 - i}">Revenir</button></p>`).join("") || "<p>Aucun.</p>"}</section>`; };
  document.addEventListener("change", ev => { const f = ev.target; if (!f || f.id !== "cbf" || !admin() || !f.files || !f.files[0]) return; const r = new FileReader(); r.onload = () => { CBS.txt = String(r.result || "").slice(0, 300000); CBS.prev = cbParse(CBS.txt); redrawAdm(); }; r.readAsText(f.files[0]); });
  onClick(async ev => { const b = ev.target.closest('[data-x^="cb"]'); if (!b || !admin() || !/^#\/admin\/confsave/.test(location.hash)) return; const x = b.dataset.x, t = document.getElementById("cbt"); if (t) CBS.txt = t.value;
    try {
      if (x === "cbexp") { const o = { app: "ScoreMaster-config", date: new Date().toISOString(), ver: Core.VERSION, cfg: cfgClean(CF) }, blob = new Blob([JSON.stringify(o, null, 1)], { type: "application/json" }), a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "scoremaster-config-" + isoJ() + ".json"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); CBS.msg = "✅ Sauvegarde téléchargée."; jrn("💾 Configuration exportée"); return redrawAdm(); }
      if (x === "cbsnap") { cbSnap("Instantané manuel"); CBS.msg = "📸 Instantané pris."; return redrawAdm(); }
      if (x === "cbchk") { CBS.prev = cbParse(CBS.txt); return redrawAdm(); }
      if (x === "cbrest") { const P = cbParse(CBS.txt); if (P.err) { CBS.prev = P; return redrawAdm(); } if (!confirm("Remplacer toute la configuration actuelle par cette sauvegarde ?")) return; cbSnap("Avant restauration"); await pubCfg(c => { Object.keys(c).forEach(k => delete c[k]); Object.assign(c, P.cfg); }); jrn("♻️ Configuration restaurée"); CBS.msg = "✅ Configuration restaurée."; CBS.prev = null; CBS.txt = ""; return redrawAdm(); }
      if (x === "cbback") { const s = cbSnaps()[Number(b.dataset.i)]; if (!s || !confirm("Revenir à cet instantané ?")) return; const cl = cfgClean(s.c); cbSnap("Avant retour"); await pubCfg(c => { Object.keys(c).forEach(k => delete c[k]); Object.assign(c, cl); }); jrn("♻️ Retour à un instantané"); CBS.msg = "✅ Instantané rétabli."; return redrawAdm(); }
    } catch (e) { CBS.msg = "⚠️ " + String((e && e.message) || e).slice(0, 140); redrawAdm(); } });
  // ----- recherche globale
  const RG = { q: "", r: null, busy: false };
  const rgNorm = s => Core.norm(String(s || ""));
  const rgPrev = o => { try { const f = ["jeu", "joueurs", "titre", "texte", "message", "motif", "raison", "type", "created_at", "date"].filter(k => o[k] != null && o[k] !== "").map(k => k + " : " + (Array.isArray(o[k]) ? o[k].join(", ") : typeof o[k] === "object" ? JSON.stringify(o[k]) : o[k])); return (f.length ? f.join(" · ") : JSON.stringify(o)).slice(0, 160); } catch (e) { return ""; } };
  async function rgRun(q) { RG.q = q; const n = rgNorm(q); RG.busy = true; RG.r = null; redrawAdm(); if (n.length < 2) { RG.busy = false; RG.r = { vide: 1 }; return redrawAdm(); } await lisBoard6();
    const r = { j: (Cloud.board || []).filter(p => rgNorm(p.pseudo).includes(n) || String(p.user_id) === q.trim()).slice(0, 12), o: SHOP.filter(x => rgNorm(x[2] + " " + x[3] + " " + keyOf(x)).includes(n)).slice(0, 12), e: [], p: [], m: [] };
    EV.forEach(e => { if (rgNorm(e[2]).includes(n)) r.e.push(e[1] + " " + e[2]); }); (CF.custom || []).forEach(c => { if (rgNorm(c.nom).includes(n)) r.e.push(c.emoji + " " + c.nom + " (perso)"); }); (CF.prog || []).forEach(c => { if (rgNorm(c.nom).includes(n)) r.e.push((c.emoji || "🎁") + " " + c.nom + " (" + c.date + ")"); });
    const g = async f => { try { return await f(); } catch (e) { return null; } }; const [pa, re, sg] = await Promise.all([g(() => Cloud.rest("GET", "parties?select=*&order=created_at.desc&limit=300")), g(() => Cloud.rest("GET", "retours?select=*&order=created_at.desc&limit=200")), g(() => Cloud.rest("GET", "signalements?select=*&order=created_at.desc&limit=200"))]);
    const hit = (l, k) => (Array.isArray(l) ? l : []).filter(o => rgNorm(JSON.stringify(o)).includes(n)).slice(0, 8).map(o => ({ k, t: rgPrev(o), o })); r.p = hit(pa, "partie"); r.m = hit(re, "retour").concat(hit(sg, "signalement")); r.ok = { p: Array.isArray(pa), m: Array.isArray(re) || Array.isArray(sg) };
    RG.r = r; RG.busy = false; if (/^#\/admin\/recherche/.test(location.hash)) redrawAdm(); }
  const rgPage = () => { const r = RG.r, sec = (t, l, f) => l && l.length ? `<section class="card"><h3>${t} (${l.length})</h3>${l.map(f).join("")}</section>` : "";
    return backA + `<section class="card"><h1>🔎 Recherche globale</h1><p class="hint">Joueur (pseudo ou identifiant), objet de la boutique, événement, partie, retour ou signalement.</p><input id="rgq" placeholder="Rechercher…" value="${E(RG.q)}"><button class="btn main" data-x="rggo" ${RG.busy ? "disabled" : ""}>${RG.busy ? "Recherche…" : "Rechercher"}</button></section>`
      + (r ? (r.vide ? `<section class="card"><p>Tape au moins 2 caractères.</p></section>` : sec("👥 Joueurs", r.j, p => `<p><a href="#/admin/joueur/${E(p.user_id)}">${E(p.pseudo || "Joueur")}</a> <small>${E(String(p.user_id).slice(0, 8))}</small></p>`) + sec("🛍️ Objets", r.o, x => `<p>${E(x[2])} <b>${E(x[3])}</b> · ${promoPrix(x, x[4])} 🪙</p>`) + sec("🗓️ Événements", r.e, t => `<p>${E(t)}</p>`) + sec("🎮 Parties", r.p, h => `<p>${E(h.t)}</p>`) + sec("💬 Retours et signalements", r.m, h => `<p>${h.k === "signalement" ? "🚩" : "💬"} ${E(h.t)}</p>`) + (!(r.j.length + r.o.length + r.e.length + r.p.length + r.m.length) ? `<section class="card"><p>Aucun résultat.</p></section>` : "") + (r.ok && (!r.ok.p || !r.ok.m) ? `<p class="hint">Certaines sources n’ont pas pu être lues (accès ou table manquante).</p>` : "")) : ""); };
  onClick(ev => { const b = ev.target.closest('[data-x="rggo"]'); if (!b || !admin() || !/^#\/admin\/recherche/.test(location.hash)) return; const i = document.getElementById("rgq"); rgRun(i ? i.value.trim() : RG.q); });
  document.addEventListener("keydown", ev => { if (ev.key === "Enter" && ev.target && ev.target.id === "rgq" && admin() && /^#\/admin\/recherche/.test(location.hash)) rgRun(ev.target.value.trim()); });
  if (PAGES.admin) { const an = PAGES.admin; PAGES.admin = function () { if (!admin()) return an.apply(this, arguments); const hs = location.hash;
    if (/^#\/admin\/appsante\/?$/.test(hs)) return hlPage(); if (/^#\/admin\/confsave\/?$/.test(hs)) return cbPage(); if (/^#\/admin\/recherche\/?$/.test(hs)) return rgPage();
    return an.apply(this, arguments); }; }
  // ---------- v2.148.0 : Lot O (admin) — Aujourd'hui, tâches, rétention, aide et nouveautés ----------
  const TKK = "sm_adm_tk", TDS = { d: null, rep: null, msg: "" }, TKS = { msg: "" }, RTS = { u: null, msg: "", busy: false }, AHS = { msg: "" };
  const tkLun = () => { const d = NOW(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; };
  const tkLoad = () => { try { const o = JSON.parse(localStorage.getItem(TKK)); return o && typeof o === "object" ? { custom: Array.isArray(o.custom) ? o.custom : [], done: o.done && typeof o.done === "object" ? o.done : {}, off: Array.isArray(o.off) ? o.off : [] } : { custom: [], done: {}, off: [] }; } catch (e) { return { custom: [], done: {}, off: [] }; } };
  const tkSave = o => { try { localStorage.setItem(TKK, JSON.stringify(o)); } catch (e) { } };
  const TK0 = [["d", "tk_rep", "🚩 Traiter les signalements", "#/admin/moderation"], ["d", "tk_att", "⏳ Activer les comptes en attente", "#/admin/fiches"], ["d", "tk_ret", "💬 Lire les retours des joueurs", "#/admin/retours"], ["d", "tk_sante", "🩺 Jeter un œil à la santé de l’appli", "#/admin/appsante"], ["w", "tk_eco", "🪙 Vérifier le suivi de l’économie", "#/admin/ecosuivi"], ["w", "tk_news", "📰 Envoyer la newsletter de la semaine", "#/admin/newsletter"], ["w", "tk_cal", "🗓️ Contrôler le calendrier des prochains jours", "#/admin/calendrier"], ["w", "tk_bak", "💾 Sauvegarder la configuration", "#/admin/confsave"], ["w", "tk_ret2", "📈 Regarder la rétention", "#/admin/retcomptes"]];
  const tkKey = f => f === "d" ? isoJ() : szJ(tkLun());
  const tkList = () => { const o = tkLoad(); return TK0.filter(t => !o.off.includes(t[1])).map(t => ({ id: t[1], f: t[0], t: t[2], h: t[3], std: 1 })).concat(o.custom.map(c => ({ id: c.id, f: c.f, t: c.t, h: "", std: 0 }))).map(t => ({ ...t, ok: o.done[t.id] === tkKey(t.f) })); };
  const tkPage = () => { const L = tkList(), sec = (f, ti) => { const l = L.filter(t => t.f === f), n = l.filter(t => t.ok).length; return `<section class="card"><h2>${ti} <small>(${n}/${l.length})</small></h2><div style="height:6px;background:#8884;border-radius:3px;margin-bottom:8px"><div style="height:6px;border-radius:3px;background:#10b981;width:${l.length ? Math.round(100 * n / l.length) : 0}%"></div></div>${l.map(t => `<p style="display:flex;gap:8px;align-items:center;margin:6px 0"><button data-x="tkok" data-i="${E(t.id)}" aria-label="Cocher" style="width:30px;height:30px;border-radius:8px;border:2px solid #10b981;background:${t.ok ? "#10b981" : "transparent"};color:#fff">${t.ok ? "✓" : ""}</button><span style="flex:1;${t.ok ? "text-decoration:line-through;opacity:.6" : ""}">${t.h ? `<a href="${E(t.h)}">${E(t.t)}</a>` : E(t.t)}</span><button class="btn danger" style="width:auto" data-x="tkdel" data-i="${E(t.id)}" aria-label="Retirer">✖</button></p>`).join("") || "<p class=\"hint\">Aucune tâche.</p>"}</section>`; };
    return backA + `<section class="card"><h1>✅ Tâches admin</h1><p class="hint">Les tâches du jour se décochent chaque jour, celles de la semaine chaque lundi. La liste est gardée sur cet appareil.</p>${TKS.msg ? `<p>${E(TKS.msg)}</p>` : ""}</section>` + sec("d", "📆 Chaque jour") + sec("w", "🗓️ Chaque semaine") + `<section class="card"><h2>Ajouter une tâche</h2><input id="tkt" maxlength="80" placeholder="Ma tâche"><select id="tkf"><option value="d">Tous les jours</option><option value="w">Toutes les semaines</option></select><button class="btn main" data-x="tkadd">Ajouter</button> <button class="btn" style="width:auto" data-x="tkreset">Remettre la liste de base</button></section>`; };
  onClick(ev => { const b = ev.target.closest('[data-x^="tk"]'); if (!b || !admin() || !/^#\/admin\/taches/.test(location.hash)) return; const x = b.dataset.x, o = tkLoad(), id = b.dataset.i, t = tkList().find(z => z.id === id);
    if (x === "tkok" && t) { if (t.ok) delete o.done[id]; else o.done[id] = tkKey(t.f); tkSave(o); }
    else if (x === "tkdel") { if (TK0.some(z => z[1] === id)) o.off.push(id); else o.custom = o.custom.filter(c => c.id !== id); tkSave(o); }
    else if (x === "tkadd") { const v = document.getElementById("tkt"), f = document.getElementById("tkf"); if (!v || !v.value.trim()) { TKS.msg = "Écris le nom de la tâche."; } else if (o.custom.length >= 20) { TKS.msg = "20 tâches perso maximum."; } else { o.custom.push({ id: "c" + Date.now().toString(36), t: v.value.trim().slice(0, 80), f: f.value === "w" ? "w" : "d" }); tkSave(o); TKS.msg = ""; } }
    else if (x === "tkreset") { o.off = []; tkSave(o); }
    redrawAdm(); });
  // ----- aujourd'hui
  const tdLoad = async () => { if (TDS.busy) return; TDS.busy = true; try { TDS.d = await rpcA("admin_dashboard", {}); } catch (e) { TDS.d = null; TDS.msg = errA(e); } try { const r = await Cloud.rest("GET", "signalements?select=id&traite=eq.false&limit=200"); TDS.rep = Array.isArray(r) ? r.length : 0; } catch (e) { TDS.rep = 0; } TDS.busy = false; TDS.at = Date.now(); if (/^#\/admin\/aujourdhui/.test(location.hash)) redrawAdm(); };
  const tdPage = () => { if (!TDS.at || Date.now() - TDS.at > 120000) { if (!TDS.busy) setTimeout(tdLoad); } const d = TDS.d, L = tkList(), j = L.filter(t => t.f === "d"), nj = j.filter(t => !t.ok).length, nw = L.filter(t => t.f === "w" && !t.ok).length, t0 = isoJ(), md = (NOW().getMonth() + 1) * 100 + NOW().getDate(), inR = (a, b, n) => a <= b ? n >= a && n <= b : (n >= a || n <= b);
    const evs = EV.filter(e => e[3] && inR(e[3], e[4], md)).map(e => e[1] + " " + e[2]).concat((CF.custom || []).filter(c => inR(c.start, c.end, md)).map(c => c.emoji + " " + c.nom)), nx = (CF.prog || []).filter(g => g.date >= t0).sort((a, b) => a.date < b.date ? -1 : 1)[0], S = ligSais().cur, bad = (d && d.attente > 0 ? 1 : 0) + (TDS.rep > 0 ? 1 : 0);
    const card = (e, v, t, h) => `<a href="${h}" style="flex:1 1 44%;padding:12px;border-radius:14px;background:#4f46e522;text-align:center;text-decoration:none;color:inherit;display:block"><div style="font-size:22px">${e}</div><b style="font-size:22px">${E(String(v))}</b><br><small>${t}</small></a>`;
    const sc = [["moderation", "🛡️", "Modération"], ["newsletter", "📰", "Newsletter"], ["calendrier", "🗓️", "Calendrier"], ["appsante", "🩺", "Santé"], ["retcomptes", "📈", "Rétention"], ["recherche", "🔎", "Recherche"], ["taches", "✅", "Tâches"], ["confsave", "💾", "Sauvegarde"]];
    return backA + `<section class="card"><h1>☀️ Aujourd’hui</h1><p class="hint">${E(new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }))}${TDS.busy ? " · ⏳ mise à jour…" : ""}</p>${TDS.msg ? `<p>⚠️ ${E(TDS.msg)}</p>` : ""}
    ${bad || nj ? `<p style="padding:10px;border-radius:12px;background:#f59e0b22">${d && d.attente > 0 ? `⏳ ${d.attente} compte(s) non activé(s) → <a href="#/admin/fiches">voir</a><br>` : ""}${TDS.rep > 0 ? `🚩 ${TDS.rep} signalement(s) à traiter → <a href="#/admin/moderation">ouvrir</a><br>` : ""}${nj ? `✅ ${nj} tâche(s) du jour restante(s) → <a href="#/admin/taches">voir</a>` : ""}</p>` : `<p class="hint">✅ Rien à traiter, bravo.</p>`}
    <div style="display:flex;flex-wrap:wrap;gap:8px">${card("🟢", d ? d.actifs24 : "…", "actifs (24 h)", "#/admin/retcomptes")}${card("🆕", d ? d.nouveaux7 : "…", "nouveaux (7 j)", "#/admin/retcomptes")}${card("👥", d ? d.comptes : "…", "comptes", "#/admin/fiches")}${card("✅", j.length - nj + "/" + j.length, "tâches du jour", "#/admin/taches")}</div></section>
    <section class="card"><h2>En ce moment</h2><p>🎉 ${evs.length ? E(evs.join(" · ")) : "Aucun événement en cours"}</p><p>🏟️ ${S.perso ? "Saison « " + E(S.nom) + " » depuis le " + szFr(S.a) : "Ligues mensuelles (" + E(S.nom) + ")"}</p><p>🎁 ${nx ? "Prochaine surprise : <b>" + E(nx.nom) + "</b> le " + szFr(nx.date) : "Aucune surprise programmée"}</p>${CF.maint && CF.maint.on ? `<p>🛠️ <b>Maintenance activée</b></p>` : ""}${nw ? `<p class="hint">${nw} tâche(s) de la semaine à faire.</p>` : ""}</section>
    <section class="card"><h2>Raccourcis</h2><div style="display:flex;flex-wrap:wrap;gap:8px">${sc.map(s => `<a class="btn" style="flex:1 1 40%;text-align:center;text-decoration:none" href="#/admin/${s[0]}">${s[1]} ${s[2]}</a>`).join("")}</div></section>`; };
  // ----- rétention
  const rtLoad = async () => { RTS.busy = true; try { await lisBoard6(); const r = await rpcA("admin_users", {}); RTS.u = Array.isArray(r) ? r : []; RTS.msg = ""; } catch (e) { RTS.u = null; RTS.msg = errA(e); } RTS.busy = false; if (/^#\/admin\/retcomptes/.test(location.hash)) redrawAdm(); };
  const rtCalc = () => { const B = {}; (Cloud.board || []).forEach(p => { B[p.user_id] = p.updated_at ? new Date(p.updated_at).getTime() : 0; }); const now = Date.now(), DAY = 864e5, U = (RTS.u || []).map(u => { const c = new Date(u.created_at).getTime(), l = Math.max(u.last ? new Date(u.last).getTime() : 0, B[u.id] || 0, c); return { c, l, conf: u.confirmed !== false }; }).filter(u => u.c > 0);
    const ret = n => { const el = U.filter(u => now - u.c >= n * DAY), ok = el.filter(u => u.l - u.c >= n * DAY); return { n: el.length, p: el.length ? Math.round(100 * ok.length / el.length) : null }; };
    const wk = [], l0 = tkLun().getTime(); for (let i = 0; i < 8; i++) { const a = l0 - i * 7 * DAY, b = a + 7 * DAY, co = U.filter(u => u.c >= a && u.c < b), f = n => { const el = co.filter(u => now - u.c >= n * DAY); return el.length && el.length >= co.length * 0.5 ? Math.round(100 * el.filter(u => u.l - u.c >= n * DAY).length / el.length) : null; }; wk.push({ d: szJ(new Date(a)), n: co.length, j1: f(1), j7: f(7), j30: f(30) }); }
    return { tot: U.length, j1: ret(1), j7: ret(7), j30: ret(30), act7: U.filter(u => now - u.l < 7 * DAY).length, dorm: U.filter(u => now - u.l >= 30 * DAY).length, never: U.filter(u => u.l - u.c < DAY && now - u.c >= DAY).length, wk }; };
  const rtPage = () => { if (RTS.u === null && !RTS.busy && !RTS.msg) setTimeout(rtLoad); const r = RTS.u ? rtCalc() : null, pc = v => v == null ? "—" : v + " %";
    return backA + `<section class="card"><h1>📈 Rétention</h1><p class="hint">Part des joueurs encore actifs 1, 7 et 30 jours après leur inscription. L’activité vient de la dernière connexion et de la dernière synchronisation du profil : c’est une estimation, légèrement basse pour ceux qui ne synchronisent jamais.</p>${RTS.msg ? `<p>⚠️ ${E(RTS.msg)}</p>` : ""}${!r ? "<p>⏳ Chargement…</p>" : ""}
    ${r ? `<div style="display:flex;flex-wrap:wrap;gap:8px">${[["Jour 1", r.j1], ["Jour 7", r.j7], ["Jour 30", r.j30]].map(([t, o]) => `<div style="flex:1 1 28%;padding:12px;border-radius:14px;background:#4f46e522;text-align:center"><b style="font-size:24px">${pc(o.p)}</b><br><small>${t}<br>sur ${o.n} joueur(s)</small></div>`).join("")}</div>
    <p>🟢 Actifs sur 7 jours : <b>${r.act7}</b> · 😴 Dormants (30 j+) : <b>${r.dorm}</b> · 👻 Jamais revenus : <b>${r.never}</b> · Total : <b>${r.tot}</b></p></section>
    <section class="card"><h2>Par semaine d’inscription</h2><div style="overflow-x:auto"><table style="width:100%;text-align:center;font-size:14px"><tr><th style="text-align:left">Semaine du</th><th>Inscrits</th><th>J1</th><th>J7</th><th>J30</th></tr>${r.wk.map(w => `<tr><td style="text-align:left">${E(szFr(w.d))}</td><td>${w.n}</td><td>${pc(w.j1)}</td><td>${pc(w.j7)}</td><td>${pc(w.j30)}</td></tr>`).join("")}</table></div><p class="hint">« — » : cohorte trop récente ou trop petite pour être mesurée.</p>
    ${grHBars(r.wk.slice().reverse().map(w => ({ l: szFr(w.d).slice(0, 5), v: w.n })))}<button class="btn" style="width:auto" data-x="rtrel">🔄 Actualiser</button>` : ""}</section>`; };
  onClick(ev => { const b = ev.target.closest('[data-x="rtrel"]'); if (!b || !admin() || !/^#\/admin\/retcomptes/.test(location.hash)) return; RTS.u = null; RTS.msg = ""; redrawAdm(); });
  // ----- aide et nouveautés (édition)
  const ahPage = () => { const N = (CF.news || []).slice().sort((a, b) => a.d < b.d ? 1 : -1), F = CF.faq || [];
    return backA + `<section class="card"><h1>❓ Aide et nouveautés</h1><p class="hint">Ce que les joueurs lisent dans Plus > Nouveautés et Plus > Aide.</p>${AHS.msg ? `<p>${E(AHS.msg)}</p>` : ""}</section>
    <section class="card"><h2>🆕 Nouveautés (${N.length}/20)</h2><input id="ahnt" maxlength="60" placeholder="Titre"><textarea id="ahnx" rows="3" maxlength="400" placeholder="Texte"></textarea><label>Date <input id="ahnd" type="date" value="${isoJ()}"></label><button class="btn main" data-x="ahnadd">Publier</button>
    ${N.map((n, i) => `<p><small>${E(nvFr(n.d))}</small> <b>${E(n.t)}</b><br>${E(n.x)} <button class="btn danger" style="width:auto" data-x="ahndel" data-i="${i}">✖</button></p>`).join("")}</section>
    <section class="card"><h2>❓ Questions fréquentes (${F.length}/20)</h2><input id="ahq" maxlength="100" placeholder="Question"><textarea id="aha" rows="3" maxlength="500" placeholder="Réponse"></textarea><button class="btn main" data-x="ahfadd">Ajouter</button>
    ${F.map((f, i) => `<p><b>${E(f.q)}</b><br>${E(f.a)} <button class="btn danger" style="width:auto" data-x="ahfdel" data-i="${i}">✖</button></p>`).join("")}<p class="hint">Six réponses de base sont toujours affichées avant les tiennes.</p></section>`; };
  onClick(async ev => { const b = ev.target.closest('[data-x^="ah"]'); if (!b || !admin() || !/^#\/admin\/aide/.test(location.hash)) return; const x = b.dataset.x, v = id => { const o = document.getElementById(id); return o ? String(o.value || "").trim() : ""; };
    try {
      if (x === "ahnadd") { const t = v("ahnt"), tx = v("ahnx"), d = v("ahnd") || isoJ(); if (!t || !tx) { AHS.msg = "Titre et texte obligatoires."; return redrawAdm(); } if ((CF.news || []).length >= 20) { AHS.msg = "20 nouveautés maximum : supprime-en une."; return redrawAdm(); } await pubCfg(c => { c.news = (c.news || []).concat([{ d, t, x: tx }]); }); jrn("🆕 Nouveauté publiée : " + t); AHS.msg = "✅ Publiée."; }
      else if (x === "ahndel") { const N = (CF.news || []).slice().sort((a, b) => a.d < b.d ? 1 : -1), z = N[Number(b.dataset.i)]; if (!z) return; await pubCfg(c => { c.news = (c.news || []).filter(n => !(n.d === z.d && n.t === z.t)); if (!c.news.length) delete c.news; }); AHS.msg = "Supprimée."; }
      else if (x === "ahfadd") { const q = v("ahq"), a = v("aha"); if (!q || !a) { AHS.msg = "Question et réponse obligatoires."; return redrawAdm(); } if ((CF.faq || []).length >= 20) { AHS.msg = "20 questions maximum."; return redrawAdm(); } await pubCfg(c => { c.faq = (c.faq || []).concat([{ q, a }]); }); jrn("❓ Question ajoutée à l’aide"); AHS.msg = "✅ Ajoutée."; }
      else if (x === "ahfdel") { const i = Number(b.dataset.i); await pubCfg(c => { (c.faq || []).splice(i, 1); if (!(c.faq || []).length) delete c.faq; }); AHS.msg = "Supprimée."; }
      redrawAdm();
    } catch (e) { AHS.msg = "⚠️ " + String((e && e.message) || e).slice(0, 140); redrawAdm(); } });
  if (PAGES.admin) { const ao = PAGES.admin; PAGES.admin = function () { if (!admin()) return ao.apply(this, arguments); const hs = location.hash;
    if (/^#\/admin\/aujourdhui\/?$/.test(hs)) return tdPage(); if (/^#\/admin\/taches\/?$/.test(hs)) return tkPage(); if (/^#\/admin\/retcomptes\/?$/.test(hs)) return rtPage(); if (/^#\/admin\/aide\/?$/.test(hs)) return ahPage();
    return ao.apply(this, arguments); }; }
  if (PAGES.admin) { const a20 = PAGES.admin; PAGES.admin = function () { if (!admin()) return a20.apply(this, arguments); const hs = location.hash;
    if (/^#\/admin\/codes\/?$/.test(hs)) return cdPage(); if (/^#\/admin\/modules\/?$/.test(hs)) return fgPage(); if (/^#\/admin\/alertes\/?$/.test(hs)) return alPage(); if (/^#\/admin\/import\/?$/.test(hs)) return imPage(); if (/^#\/admin\/cadeaux\/?$/.test(hs)) return caPage(); if (/^#\/admin\/uniques\/?$/.test(hs)) return uaPage(); if (/^#\/admin\/csv\/?$/.test(hs)) return exPage(); { const mj = hs.match(/^#\/admin\/joueur(?:\/([0-9a-f-]{36}))?\/?$/i); if (mj) return ajPage(mj[1] || ""); } if (/^#\/admin\/doublons\/?$/.test(hs)) return ajDblPage(); if (/^#\/admin\/comparer\/?$/.test(hs)) return ajCmpPage(); if (/^#\/admin\/tournois\/?$/.test(hs)) return tournoisAdm(); if (/^#\/admin\/programme\/?$/.test(hs)) return progPage(); if (/^#\/admin\/promos\/?$/.test(hs)) return promosPage(); if (/^#\/admin\/sanctions\/?$/.test(hs)) return saPage6(); if (/^#\/admin\/sondages\/?$/.test(hs)) return snPage6(); if (/^#\/admin\/triche\/?$/.test(hs)) return trPage6(); if (/^#\/admin\/economie\/?$/.test(hs)) return ecPage6(); if (/^#\/admin\/planning\/?$/.test(hs)) return plPage6(); if (/^#\/admin\/activite\/?$/.test(hs)) return acPage6(); if (/^#\/admin\/messages/.test(hs)) { const mm = hs.match(/^#\/admin\/messages\/([0-9a-f-]{36})/i); if (mm) { MA.dest = "un"; MA.uid = mm[1]; } return maPage(); }
    let h = a20.apply(this, arguments); if (FI.card && /^#\/admin\/fiche\//.test(hs)) h = h.replace('<button class="btn" data-x="fname">', '<button class="btn" data-x="fexp">📦 Exporter les données (RGPD)</button><button class="btn" data-x="fname">'); return h; }; }
  if (PAGES.admin) { const a21 = PAGES.admin; PAGES.admin = function () { const h = a21.apply(this, arguments); const m = admin() && location.hash.match(/^#\/admin\/(?:joueur|fiche)\/([0-9a-f-]{36})/i); return m && typeof h === "string" ? h + `<section class="card"><p>📚 <a href="#/admin/historique/${m[1]}">Historique complet des sanctions</a></p></section>` : h; }; }
  if (PAGES.admin) { const a22 = PAGES.admin; PAGES.admin = function () { const h = a22.apply(this, arguments); return admin() && /^#\/admin\/sondages\/?$/.test(location.hash) && typeof h === "string" ? h + sgPage() : h; }; }
})();
// ---------- v2.133.0 : Puissance 4 « comme le vrai » (plateau bleu, jetons rouges et jaunes qui tombent, victoire surlignée) ----------
(function () {
  "use strict";
  const R = 6, C = 7, esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  const css = `.c4wrap{position:relative;padding:0 0 16px;margin:8px auto;max-width:430px}
.c4wrap:before,.c4wrap:after{content:"";position:absolute;bottom:0;width:15%;height:20px;background:linear-gradient(#1e3a8a,#172554);border-radius:0 0 8px 8px}.c4wrap:before{left:5%}.c4wrap:after{right:5%}
.c4b{display:grid;grid-template-columns:repeat(7,1fr);background:linear-gradient(160deg,#2563eb,#1d4ed8 55%,#1e40af);padding:8px 8px 6px;border-radius:14px;box-shadow:0 6px 0 #1e3a8a,0 12px 24px #0006,inset 0 2px 0 #60a5fa88}
.c4c{display:flex;flex-direction:column;align-items:stretch;box-sizing:border-box;width:100%;border:0;background:none;padding:0;margin:0;border-radius:10px;cursor:pointer;color:inherit;-webkit-tap-highlight-color:transparent}.c4c:hover:not([disabled]){background:#ffffff1f}.c4c[disabled]{cursor:default}
.c4h{width:100%;aspect-ratio:1;display:flex;align-items:center;justify-content:center;position:relative}.c4h:before{content:"";width:84%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 50% 35%,#0b1a5c,#0f2a8a);box-shadow:inset 0 4px 7px #000b,0 1px 0 #60a5fa66}
.c4d{position:absolute;width:84%;aspect-ratio:1;border-radius:50%;z-index:2;box-shadow:inset 0 -4px 7px #0006,inset 0 0 0 5px #0002,inset 0 0 0 9px #ffffff1c,0 2px 3px #0005}
.c4d.r{background:radial-gradient(circle at 35% 30%,#fca5a5,#ef4444 40%,#b91c1c)}.c4d.y{background:radial-gradient(circle at 35% 30%,#fef9c3,#facc15 40%,#ca8a04)}
.c4d.fall{animation:c4f .5s cubic-bezier(.45,0,.75,1) both}@keyframes c4f{0%{transform:translateY(calc(var(--d) * -104% - 130%))}78%{transform:translateY(0)}88%{transform:translateY(-9%)}100%{transform:translateY(0)}}
.c4d.win{animation:c4w .7s ease-in-out infinite alternate;z-index:3}@keyframes c4w{from{box-shadow:inset 0 -4px 7px #0006,0 0 0 3px #fff,0 0 8px 2px #fff}to{box-shadow:inset 0 -4px 7px #0006,0 0 0 4px #fff,0 0 22px 8px #fff}}
.c4bar{display:flex;justify-content:space-between;gap:8px;font-weight:700;margin:6px 0}.c4bar span{flex:1;text-align:center;padding:6px 4px;border-radius:12px;background:#ffffff14}.c4bar .on{outline:3px solid #fde047}
.c4opt{margin:12px 0}.c4opt b{display:block;margin-bottom:6px}.c4opt button{margin:3px 4px 3px 0}.c4opt button.on{outline:3px solid #fde047}`;
  const WIN = (bd, i, p, N) => { const r0 = (i / C) | 0, c0 = i % C; let best = []; for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) { const l = [i]; for (const s of [1, -1]) { let r = r0 + dr * s, c = c0 + dc * s; while (r >= 0 && r < R && c >= 0 && c < C && bd[r * C + c] === p) { l.push(r * C + c); r += dr * s; c += dc * s; } } if (l.length > best.length) best = l; } return best.length >= N ? best : null; };
  const dropRow = (bd, c) => { for (let r = R - 1; r >= 0; r--) if (bd[r * C + c] === -1) return r; return -1; };
  const ORDER = [3, 2, 4, 1, 5, 0, 6];
  const windows = N => { const w = []; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) { const l = []; for (let k = 0; k < N; k++) { const rr = r + dr * k, cc = c + dc * k; if (rr < 0 || rr >= R || cc < 0 || cc >= C) break; l.push(rr * C + cc); } if (l.length === N) w.push(l); } return w; };
  const WCACHE = {};
  const evalo = (bd, p, N, mis) => { const W = WCACHE[N] || (WCACHE[N] = windows(N)); let s = 0; for (const w of W) { let a = 0, b = 0; for (const i of w) { if (bd[i] === p) a++; else if (bd[i] === 1 - p) b++; } if (a && !b) s += a * a * a; else if (b && !a) s -= b * b * b; } for (let r = 0; r < R; r++) { const v = bd[r * C + 3]; if (v === p) s += 3; else if (v === 1 - p) s -= 3; } return mis ? -s : s; };
  const nega = (bd, d, al, be, p, N, mis) => { let best = -1e9, bc = -1, full = true;
    for (const c of ORDER) { const r = dropRow(bd, c); if (r < 0) continue; full = false; const i = r * C + c; bd[i] = p; let v;
      if (WIN(bd, i, p, N)) v = (mis ? -1 : 1) * (1e6 + d); else if (!d) v = evalo(bd, p, N, mis); else v = -nega(bd, d - 1, -be, -al, 1 - p, N, mis)[0];
      bd[i] = -1; if (v > best) { best = v; bc = c; } if (best > al) al = best; if (al >= be) break; }
    return full ? [0, -1] : [best, bc]; };
  const choisir = (b, p, N, mis, lvl) => { const cols = ORDER.filter(c => dropRow(b, c) >= 0); if (!cols.length) return -1;
    const sur = cols.filter(c => { const r = dropRow(b, c), i = r * C + c; b[i] = p; const w = !!WIN(b, i, p, N); b[i] = -1; return mis ? !w : true; });
    if (lvl === 0) { // facile : joue un peu au hasard, mais ne se suicide pas et gagne s'il le voit
      for (const c of cols) { const r = dropRow(b, c), i = r * C + c; b[i] = p; const w = !!WIN(b, i, p, N); b[i] = -1; if (w && !mis && Math.random() < .8) return c; }
      const l = sur.length ? sur : cols; return l[Math.floor(Math.random() * l.length)]; }
    const res = nega(b.slice(), lvl === 2 ? 7 : 4, -1e9, 1e9, p, N, mis); return res[1] >= 0 ? res[1] : cols[0]; };
  function run(c) {
    const vsIA = c.players.length < 2, names = [c.players[0], vsIA ? "🤖 IA" : c.players[1]], score = [0, 0], timers = [];
    c.onStop(() => timers.forEach(clearTimeout));
    const later = (f, ms) => { timers.push(setTimeout(f, ms)); };
    const opt = { n: 4, m: 0, d: (window.SMIA && window.SMIA.level) ? Math.min(2, Math.max(0, window.SMIA.level())) : 1 };
    let b, turn, over, msg, win, anim, busy, first = 0, round = 0;
    const setup = () => { c.box.innerHTML = `<style>${css}</style><h3>🔴🟡 Puissance 4</h3><div class="c4opt"><b>Combien de jetons à aligner ?</b>${[[3, "3"], [4, "4 (classique)"], [5, "5"]].map(([v, l]) => `<button class="btn ${opt.n === v ? "on" : ""}" data-k="n" data-v="${v}">${l}</button>`).join("")}</div>
      <div class="c4opt"><b>Mode</b>${[[0, "Normal : le premier qui aligne gagne"], [1, "Misère : celui qui aligne perd"]].map(([v, l]) => `<button class="btn ${opt.m === v ? "on" : ""}" data-k="m" data-v="${v}">${l}</button>`).join("")}</div>
      ${vsIA ? `<div class="c4opt"><b>Difficulté de l’IA</b>${[[0, "😊 Facile"], [1, "🙂 Moyen"], [2, "😈 Expert"]].map(([v, l]) => `<button class="btn ${opt.d === v ? "on" : ""}" data-k="d" data-v="${v}">${l}</button>`).join("")}</div>` : ""}<button class="btn main" data-go="1">▶️ Jouer</button>`; };
    const reset = () => { b = Array(R * C).fill(-1); turn = first; over = false; msg = ""; win = []; anim = null; busy = false; first = 1 - first; draw(); if (vsIA && turn === 1) later(ia, 600); };
    const draw = () => { const canPlay = !over && !busy && !(vsIA && turn === 1);
      const cell = (r, cc) => { const i = r * C + cc, v = b[i], isNew = anim && anim.i === i; return `<div class="c4h">${v < 0 ? "" : `<i class="c4d ${v ? "y" : "r"}${win.includes(i) ? " win" : ""}${isNew ? " fall" : ""}" ${isNew ? `style="--d:${anim.r}"` : ""}></i>`}</div>`; };
      c.box.innerHTML = `<style>${css}</style><div class="c4bar"><span class="${!over && turn === 0 ? "on" : ""}">🔴 ${esc(names[0])}<br>manches : ${score[0]}</span><span class="${!over && turn === 1 ? "on" : ""}">🟡 ${esc(names[1])}<br>manches : ${score[1]}</span></div>
        <p class="big" style="text-align:center;margin:6px 0">${over ? msg : "Tour de " + (turn ? "🟡 " : "🔴 ") + esc(names[turn])}</p>
        <div class="c4wrap"><div class="c4b">${Array.from({ length: C }, (_, cc) => `<div role="button" tabindex="0" class="c4c" data-x="${cc}" aria-label="Colonne ${cc + 1}" ${canPlay && dropRow(b, cc) >= 0 ? "" : "disabled"}>${Array.from({ length: R }, (_, r) => cell(r, cc)).join("")}</div>`).join("")}</div></div>
        ${over ? `<button class="btn main" data-n="1">Manche suivante</button> <button class="btn" data-f="1">🏁 Terminer</button>` : ""}`; anim = null; };
    const place = col => { const r = dropRow(b, col); if (r < 0) return; const i = r * C + col, p = turn; b[i] = p; anim = { i, r }; busy = true; try { navigator.vibrate && navigator.vibrate(12); } catch (e) { }
      const w = WIN(b, i, p, opt.n);
      if (w) { over = true; const loser = opt.m === 1, g = loser ? 1 - p : p; score[g]++; win = w; msg = `🏆 ${esc(names[g])} gagne la manche${loser ? " (" + esc(names[p]) + " a aligné " + opt.n + ")" : ""} !`; draw(); busy = false; return; }
      if (b.every(v => v >= 0)) { over = true; msg = "🤝 Égalité : le plateau est plein."; draw(); busy = false; return; }
      turn = 1 - p; draw(); later(() => { busy = false; draw(); if (vsIA && turn === 1) later(ia, 150); }, 520); };
    const ia = () => { if (over) return; const col = choisir(b, 1, opt.n, opt.m === 1, opt.d); if (col >= 0) place(col); };
    c.box.onclick = e => { if (e.target.closest && e.target.closest("[disabled]")) return;
      const k = e.target.closest("[data-k]"); if (k) { opt[k.dataset.k] = Number(k.dataset.v); return setup(); }
      if (e.target.closest("[data-go]")) return reset(); if (e.target.closest("[data-n]")) return reset();
      if (e.target.closest("[data-f]")) return c.end({ text: score[0] === score[1] ? "Égalité" : names[score[0] > score[1] ? 0 : 1] + " remporte le Puissance 4", names, scores: score, win: score[0] !== score[1] });
      const x = e.target.closest("[data-x]"); if (!x || over || busy || (vsIA && turn === 1)) return; place(Number(x.dataset.x)); };
    setup();
  }
  const install = () => { if (!window.PLAY) return; try { Object.defineProperty(window.PLAY, "puissance4", { configurable: true, enumerable: true, get: () => run, set: () => { } }); } catch (e) { window.PLAY.puissance4 = run; } };
  install(); window.addEventListener("load", install);
  window.__p4 = { WIN, choisir, dropRow };
})();

// ---------- v2.134.0 : Jeux (Morpion, Dames, Bataille navale, Mastermind, Échecs)
// ---------- v2.134.0 : nouveaux jeux jouables : Morpion, Dames, Bataille navale, Mastermind, Échecs ----------
(function () {
  "use strict";
  if (!window.PLAY) return;
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  const rand = n => Math.floor(Math.random() * n);
  const lvl = () => { try { return Math.min(2, Math.max(0, window.SMIA && window.SMIA.level ? window.SMIA.level() : 1)); } catch (e) { return 1; } };
  const norm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const cats = () => [...(window.CAT_CARTES || []), ...(window.CAT_AUTRES || [])];
  const css = `.xg-bar{display:flex;justify-content:space-between;gap:8px;font-weight:700;margin:6px 0}.xg-bar span{flex:1;text-align:center;padding:6px 4px;border-radius:12px;background:#ffffff14}.xg-bar .on{outline:3px solid #fde047}
.xg-opt{margin:12px 0}.xg-opt b{display:block;margin-bottom:6px}.xg-opt button{margin:3px 4px 3px 0}.xg-opt button.on{outline:3px solid #fde047}
.xg-ttt{display:grid;gap:6px;max-width:380px;margin:10px auto}.xg-ttt [role=button]{aspect-ratio:1;border:0;border-radius:14px;background:#ffffff18;font-size:clamp(22px,9vw,46px);padding:0;line-height:1}.xg-ttt [role=button].w{background:#16a34a88}
.xg-chk{display:grid;grid-template-columns:repeat(8,1fr);max-width:420px;margin:10px auto;border:4px solid #78350f;border-radius:8px;overflow:hidden;box-shadow:0 8px 20px #0007}.xg-chk [role=button]{aspect-ratio:1;border:0;padding:0;margin:0;font-size:clamp(20px,8vw,40px);line-height:1;position:relative;border-radius:0}
.xg-l{background:#f5deb3}.xg-d{background:#8b5a2b}.xg-chk [role=button].sel{box-shadow:inset 0 0 0 4px #fde047}.xg-chk [role=button].dst:after{content:"";position:absolute;inset:34%;border-radius:50%;background:#22c55e;opacity:.85}.xg-chk [role=button].lm{box-shadow:inset 0 0 0 3px #38bdf8}.xg-chk [role=button].chk{background:#dc2626}
.xg-pc{display:inline-block;width:78%;aspect-ratio:1;border-radius:50%;box-shadow:inset 0 -3px 5px #0006,0 2px 3px #0007;line-height:1}.xg-pc.a{background:radial-gradient(circle at 35% 30%,#fff,#e5e7eb 45%,#9ca3af)}.xg-pc.b{background:radial-gradient(circle at 35% 30%,#6b7280,#1f2937 50%,#000)}.xg-pc i{font-style:normal;font-size:60%;display:flex;height:100%;align-items:center;justify-content:center}
.xg-sea{display:grid;grid-template-columns:repeat(10,1fr);gap:1px;max-width:400px;margin:8px auto;background:#0c4a6e;padding:2px;border-radius:8px}.xg-sea [role=button]{aspect-ratio:1;border:0;padding:0;font-size:clamp(10px,4vw,18px);background:#0369a1;color:#fff;line-height:1;border-radius:2px}.xg-sea.mini{max-width:230px}.xg-sea [role=button].s{background:#475569}.xg-sea [role=button].h{background:#b91c1c}.xg-sea [role=button].m{background:#38bdf8}.xg-sea [role=button].k{background:#7f1d1d}
.xg-mm{display:flex;gap:6px;align-items:center;justify-content:center;margin:6px 0}.xg-mm [role=button]{width:44px;height:44px;border-radius:50%;border:2px solid #fff4;background:#ffffff14;font-size:24px;padding:0;line-height:1}.xg-mm .fb{font-size:12px;width:62px;text-align:left;color:#fff}.xg-pal{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:10px 0}.xg-pal [role=button]{width:46px;height:46px;border-radius:50%;font-size:26px;padding:0;line-height:1;border:2px solid #fff4;background:#ffffff14}
.xg-ttt [role=button],.xg-chk [role=button],.xg-sea [role=button],.xg-mm [role=button],.xg-pal [role=button]{display:flex;align-items:center;justify-content:center;cursor:pointer;user-select:none;-webkit-user-select:none;box-sizing:border-box;-webkit-tap-highlight-color:transparent;color:#fff;font-family:inherit}.xg-chk [role=button]{color:inherit}.xg-sea [role=button][disabled],.xg-chk [role=button][disabled],.xg-ttt [role=button][disabled]{cursor:default}`;
  const styleOnce = () => { if (!document.getElementById("xgcss")) { const s = document.createElement("style"); s.id = "xgcss"; s.textContent = css; document.head.appendChild(s); } };
  const metaOf = {};
  const reg = (meta, aliases, run) => {
    const ex = cats().find(x => aliases.includes(norm(x.name || x.nom)));
    const id = ex ? ex.id : meta.id;
    if (window.PLAY[id]) return;           // un jeu déjà jouable est conservé
    window.PLAY[id] = run;
    if (ex) Object.assign(ex, { play: id }, ["min", "max", "dp"].reduce((o, k) => (meta[k] !== undefined ? { ...o, [k]: meta[k] } : o), {}));
    else if (typeof G === "function") G({ ...meta, id }, run);
    metaOf[id] = meta;
  };
  const wrap = (init) => c => { styleOnce(); const timers = []; c.onStop(() => timers.forEach(clearTimeout)); init(c, (f, ms) => timers.push(setTimeout(f, ms))); };
  // barre de score commune
  const bar = (names, icons, score, turn, over) => `<div class="xg-bar">${[0, 1].map(i => `<span class="${!over && turn === i ? "on" : ""}">${icons[i]} ${esc(names[i])}<br>manches : ${score[i]}</span>`).join("")}</div>`;
  const endBtns = over => over ? `<p style="text-align:center"><button class="btn main" data-n="1">Manche suivante</button> <button class="btn" data-f="1">🏁 Terminer</button></p>` : "";
  const finish = (c, names, score, nom) => c.end({ text: score[0] === score[1] ? "Égalité" : names[score[0] > score[1] ? 0 : 1] + " remporte le " + nom, names, scores: score, win: score[0] !== score[1] });

  // ================= MORPION =================
  const morpion = wrap((c, later) => {
    const vsIA = c.players.length < 2, names = [c.players[0], vsIA ? "🤖 IA" : c.players[1]], icons = ["❌", "⭕"], score = [0, 0], opt = { s: 3 }; let b, turn, over, msg, win = [], first = 0, busy = false;
    const N = () => opt.s === 3 ? 3 : 4, S = () => opt.s;
    const line = (bd, i, p) => { const r0 = (i / S()) | 0, c0 = i % S(); let best = []; for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) { const l = [i]; for (const sg of [1, -1]) { let r = r0 + dr * sg, cc = c0 + dc * sg; while (r >= 0 && r < S() && cc >= 0 && cc < S() && bd[r * S() + cc] === p) { l.push(r * S() + cc); r += dr * sg; cc += dc * sg; } } if (l.length > best.length) best = l; } return best.length >= N() ? best : null; };
    const empt = bd => bd.map((v, i) => v === -1 ? i : -1).filter(i => i >= 0);
    const mm = (bd, p, me, d, al, be) => { const e = empt(bd); if (!e.length) return [0]; let best = p === me ? -9 : 9, bi = e[0];
      for (const i of e) { bd[i] = p; let v; if (line(bd, i, p)) v = (p === me ? 1 : -1) * (10 + d); else v = mm(bd, 1 - p, me, d - 1, al, be)[0]; bd[i] = -1;
        if (p === me ? v > best : v < best) { best = v; bi = i; } if (p === me) al = Math.max(al, v); else be = Math.min(be, v); if (be <= al) break; }
      return [best, bi]; };
    const heur = (bd, p) => { const e = empt(bd); for (const q of [p, 1 - p]) for (const i of e) { bd[i] = q; const w = line(bd, i, q); bd[i] = -1; if (w) return i; } const sc = e.map(i => { const r = (i / S()) | 0, cc = i % S(); let s = 10 - Math.abs(r - (S() - 1) / 2) - Math.abs(cc - (S() - 1) / 2); for (const dr of [-1, 0, 1]) for (const dc of [-1, 0, 1]) { const rr = r + dr, c2 = cc + dc; if ((dr || dc) && rr >= 0 && rr < S() && c2 >= 0 && c2 < S() && bd[rr * S() + c2] === p) s += 2; } return s + Math.random(); }); return e[sc.indexOf(Math.max(...sc))]; };
    const setup = () => { c.box.innerHTML = `<h3>❌⭕ Morpion</h3><div class="xg-opt"><b>Grille</b>${[[3, "3×3 : 3 alignés"], [5, "5×5 : 4 alignés"]].map(([v, l]) => `<button class="btn ${opt.s === v ? "on" : ""}" data-k="s" data-v="${v}">${l}</button>`).join("")}</div><button class="btn main" data-go="1">▶️ Jouer</button>`; };
    const reset = () => { b = Array(S() * S()).fill(-1); turn = first; first = 1 - first; over = false; msg = ""; win = []; busy = false; draw(); if (vsIA && turn === 1) later(ia, 450); };
    const draw = () => { c.box.innerHTML = `${bar(names, icons, score, turn, over)}<p class="big" style="text-align:center">${over ? msg : "Tour de " + icons[turn] + " " + esc(names[turn])}</p><div class="xg-ttt" style="grid-template-columns:repeat(${S()},1fr)">${b.map((v, i) => `<div role="button" tabindex="0" data-c="${i}" class="${win.includes(i) ? "w" : ""}" ${v >= 0 || over || (vsIA && turn === 1) ? "disabled" : ""}>${v < 0 ? "" : icons[v]}</div>`).join("")}</div>${endBtns(over)}`; };
    const play = i => { const p = turn; b[i] = p; const w = line(b, i, p);
      if (w) { over = true; win = w; score[p]++; msg = `🏆 ${esc(names[p])} gagne la manche !`; } else if (!empt(b).length) { over = true; msg = "🤝 Égalité."; } else turn = 1 - p;
      draw(); if (!over && vsIA && turn === 1) later(ia, 450); };
    const ia = () => { if (over) return; const e = empt(b); let i; const L = lvl(); if (S() === 3) { i = (L === 0 && Math.random() < .5) ? e[rand(e.length)] : (e.length === 9 ? [0, 2, 4, 6, 8][rand(5)] : mm(b.slice(), 1, 1, 9, -99, 99)[1]); } else i = (L === 0 && Math.random() < .4) ? e[rand(e.length)] : heur(b, 1); play(i); };
    c.box.onclick = e => { if (e.target.closest && e.target.closest("[disabled]")) return; const k = e.target.closest("[data-k]"); if (k) { opt[k.dataset.k] = Number(k.dataset.v); return setup(); } if (e.target.closest("[data-go]") || e.target.closest("[data-n]")) return reset(); if (e.target.closest("[data-f]")) return finish(c, names, score, "Morpion");
      const x = e.target.closest("[data-c]"); if (!x || over || (vsIA && turn === 1)) return; const i = Number(x.dataset.c); if (b[i] !== -1) return; play(i); };
    setup();
  });
  reg({ id: "morpion", name: "Morpion", emoji: "❌", cat: "Duel", min: 1, max: 2, dp: 1, rules: ["But du jeu : aligner trois symboles (quatre sur la grille 5×5) en ligne, colonne ou diagonale.", "À tour de rôle, chacun pose sa croix ❌ ou son rond ⭕ dans une case vide."], scoring: ["1 point par manche gagnée."], winner: ["Le premier à aligner ses symboles gagne la manche. Plateau plein : égalité."] }, ["morpion", "tictactoe", "oxo"], morpion);

  // ================= DAMES =================
  const D4 = [[-1, -1], [-1, 1], [1, -1], [1, 1]], inb = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
  const dMoves = (bd0, p) => { const s = p === 0 ? 1 : -1, out = [], caps = [];
    const rec = (bd, i, king, taken, path, from) => { let any = false; const r0 = (i / 8) | 0, c0 = i % 8;
      for (const [dr, dc] of D4) {
        if (!king) { const r = r0 + dr, c = c0 + dc, r2 = r + dr, c2 = c + dc; if (inb(r2, c2) && bd[r * 8 + c] * s < 0 && !taken.includes(r * 8 + c) && bd[r2 * 8 + c2] === 0) { any = true; rec(bd, r2 * 8 + c2, false, [...taken, r * 8 + c], [...path, r2 * 8 + c2], from); } }
        else { let r = r0 + dr, c = c0 + dc; while (inb(r, c) && bd[r * 8 + c] === 0) { r += dr; c += dc; }
          if (inb(r, c) && bd[r * 8 + c] * s < 0 && !taken.includes(r * 8 + c)) { const cp = r * 8 + c; r += dr; c += dc; while (inb(r, c) && bd[r * 8 + c] === 0) { any = true; rec(bd, r * 8 + c, true, [...taken, cp], [...path, r * 8 + c], from); r += dr; c += dc; } } }
      }
      if (!any && taken.length) caps.push({ from, to: i, caps: taken }); };
    for (let i = 0; i < 64; i++) { const v = bd0[i]; if (v * s <= 0) continue; const bd = bd0.slice(); bd[i] = 0; rec(bd, i, Math.abs(v) === 2, [], [], i); }
    if (caps.length) { const m = Math.max(...caps.map(x => x.caps.length)); return caps.filter(x => x.caps.length === m); }
    for (let i = 0; i < 64; i++) { const v = bd0[i]; if (v * s <= 0) continue; const r0 = (i / 8) | 0, c0 = i % 8;
      if (Math.abs(v) === 1) { for (const dc of [-1, 1]) { const r = r0 - s, c = c0 + dc; if (inb(r, c) && bd0[r * 8 + c] === 0) out.push({ from: i, to: r * 8 + c, caps: [] }); } }
      else for (const [dr, dc] of D4) { let r = r0 + dr, c = c0 + dc; while (inb(r, c) && bd0[r * 8 + c] === 0) { out.push({ from: i, to: r * 8 + c, caps: [] }); r += dr; c += dc; } } }
    return out; };
  const dApply = (bd, m, p) => { const n = bd.slice(), v = n[m.from]; n[m.from] = 0; m.caps.forEach(i => { n[i] = 0; }); const row = (m.to / 8) | 0; n[m.to] = Math.abs(v) === 1 && ((p === 0 && row === 0) || (p === 1 && row === 7)) ? 2 * (p === 0 ? 1 : -1) : v; return n; };
  const dEval = (bd, p) => { let s = 0; for (let i = 0; i < 64; i++) { const v = bd[i]; if (!v) continue; const r = (i / 8) | 0, a = Math.abs(v), sg = v > 0 ? 1 : -1, adv = sg > 0 ? 7 - r : r; s += sg * (a === 2 ? 320 : 100 + adv * 4 + (Math.abs(3.5 - (i % 8)) < 2 ? 2 : 0)); } return p === 0 ? s : -s; };
  const dNega = (bd, d, al, be, p) => { const ms = dMoves(bd, p); if (!ms.length) return [-9000 - d]; if (!d) return [dEval(bd, p)]; let best = -1e9, bm = ms[0]; for (const m of ms) { const v = -dNega(dApply(bd, m, p), d - 1, -be, -al, 1 - p)[0]; if (v > best) { best = v; bm = m; } if (best > al) al = best; if (al >= be) break; } return [best, bm]; };
  window.__dames = { dMoves, dApply };
  const dames = wrap((c, later) => {
    const vsIA = c.players.length < 2, names = [c.players[0], vsIA ? "🤖 IA" : c.players[1]], icons = ["⚪", "⚫"], score = [0, 0]; let b, turn, over, msg, sel, last, quiet, first = 0, busy;
    const init = () => { const a = Array(64).fill(0); for (let i = 0; i < 64; i++) { const r = (i / 8) | 0, cc = i % 8; if ((r + cc) % 2 === 1) { if (r < 3) a[i] = -1; else if (r > 4) a[i] = 1; } } return a; };
    const reset = () => { b = init(); turn = first; first = 1 - first; over = false; msg = ""; sel = -1; last = []; quiet = 0; busy = false; draw(); if (vsIA && turn === 1) later(ia, 500); };
    const draw = () => { const ms = over ? [] : dMoves(b, turn), froms = new Set(ms.map(m => m.from)), dst = new Set(ms.filter(m => m.from === sel).map(m => m.to)), ok = !over && !(vsIA && turn === 1) && !busy;
      c.box.innerHTML = `${bar(names, icons, score, turn, over)}<p class="big" style="text-align:center">${over ? msg : "Tour de " + icons[turn] + " " + esc(names[turn]) + (ms.length && ms[0].caps.length ? " · prise obligatoire" : "")}</p><div class="xg-chk">${b.map((v, i) => { const r = (i / 8) | 0, cc = i % 8, dark = (r + cc) % 2 === 1, a = Math.abs(v); return `<div role="button" tabindex="0" class="${dark ? "xg-d" : "xg-l"} ${i === sel ? "sel" : ""} ${dst.has(i) ? "dst" : ""} ${last.includes(i) ? "lm" : ""}" data-c="${i}" ${dark && ok && (froms.has(i) || dst.has(i)) ? "" : "disabled"}>${v ? `<span class="xg-pc ${v > 0 ? "a" : "b"}">${a === 2 ? "<i>👑</i>" : ""}</span>` : ""}</div>`; }).join("")}</div>${endBtns(over)}`; };
    const move = m => { const p = turn, man = Math.abs(b[m.from]) === 1; quiet = (m.caps.length || man) ? 0 : quiet + 1; b = dApply(b, m, p); last = [m.from, m.to]; sel = -1;
      const nx = dMoves(b, 1 - p);
      if (!nx.length) { over = true; score[p]++; msg = `🏆 ${esc(names[p])} gagne la manche !`; } else if (quiet >= 40) { over = true; msg = "🤝 Égalité (aucune prise depuis longtemps)."; } else turn = 1 - p;
      draw(); if (!over && vsIA && turn === 1) later(ia, 500); };
    const ia = () => { if (over) return; const ms = dMoves(b, 1); if (!ms.length) return; const L = lvl(); let m; if (L === 0 && Math.random() < .45) m = ms[rand(ms.length)]; else m = dNega(b, [2, 4, 6][L], -1e9, 1e9, 1)[1] || ms[0]; move(m); };
    c.box.onclick = e => { if (e.target.closest && e.target.closest("[disabled]")) return; if (e.target.closest("[data-n]")) return reset(); if (e.target.closest("[data-f]")) return finish(c, names, score, "jeu de Dames"); const x = e.target.closest("[data-c]"); if (!x || over || busy || (vsIA && turn === 1)) return; const i = Number(x.dataset.c), ms = dMoves(b, turn);
      const m = sel >= 0 && ms.find(q => q.from === sel && q.to === i); if (m) return move(m); if (ms.some(q => q.from === i)) { sel = i; draw(); } };
    reset();
  });
  reg({ id: "dames", name: "Dames", emoji: "⚪", cat: "Duel", min: 1, max: 2, dp: 1, rules: ["But du jeu : capturer ou bloquer tous les pions adverses.", "Les pions avancent d'une case en diagonale. Ils capturent en sautant par-dessus un pion adverse (en avant ou en arrière). La prise est obligatoire, et il faut prendre le plus de pions possible.", "Un pion qui atteint le bord opposé devient une dame 👑 : elle se déplace et capture à distance, en diagonale."], scoring: ["1 point par manche gagnée."], winner: ["Celui qui n'a plus de pion jouable perd la manche."] }, ["dames", "damesfrancaises", "jeudedames", "draughts", "checkers"], dames);

  // ================= BATAILLE NAVALE =================
  const SHIPS = [5, 4, 3, 3, 2], SZ = 10;
  const placeFleet = () => { for (;;) { const g = Array(100).fill(-1), ships = []; let ok = true;
      for (let id = 0; id < SHIPS.length && ok; id++) { let placed = false; for (let t = 0; t < 200 && !placed; t++) { const h = Math.random() < .5, r = rand(h ? SZ : SZ - SHIPS[id] + 1), cc = rand(h ? SZ - SHIPS[id] + 1 : SZ), cells = []; for (let k = 0; k < SHIPS[id]; k++) cells.push(h ? r * SZ + cc + k : (r + k) * SZ + cc); if (cells.every(i => g[i] === -1)) { cells.forEach(i => { g[i] = id; }); ships.push({ cells, n: SHIPS[id] }); placed = true; } } ok = placed; }
      if (ok) return { g, ships }; } };
  const nav = wrap((c, later) => {
    const vsIA = c.players.length < 2, names = [c.players[0], vsIA ? "🤖 IA" : c.players[1]], score = [0, 0]; let F, shots, turn, over, msg, phase, first = 0;
    const sunk = (p, id) => F[p].ships[id].cells.every(i => shots[p][i] === 2), left = p => F[p].ships.filter((s, id) => !sunk(p, id)).length;
    const reset = () => { F = [placeFleet(), placeFleet()]; shots = [Array(100).fill(0), Array(100).fill(0)]; turn = first; first = 1 - first; over = false; msg = ""; phase = vsIA ? "play" : "pass"; draw(); if (vsIA && turn === 1) later(ia, 700); };
    const sea = (p, mine, mini) => `<div class="xg-sea ${mini ? "mini" : ""}">${Array.from({ length: 100 }, (_, i) => { const s = shots[p][i], sid = F[p].g[i]; let cl = "", tx = ""; if (mine) { if (sid >= 0) cl = "s"; if (s === 2) { cl = "h"; tx = "💥"; } else if (s === 1) { cl = "m"; tx = "·"; } } else { if (s === 2) { cl = sunk(p, sid) ? "k" : "h"; tx = sunk(p, sid) ? "🔥" : "💥"; } else if (s === 1) { cl = "m"; tx = "·"; } else if (over && sid >= 0) { cl = "s"; } }
      return `<div role="button" tabindex="0" class="${cl}" ${mine ? "disabled" : `data-c="${i}" ${s || over || (vsIA && turn === 1) || phase !== "play" ? "disabled" : ""}`}>${tx}</div>`; }).join("")}</div>`;
    const draw = () => {
      if (phase === "pass" && !over) { c.box.innerHTML = `${bar(names, ["⚓", "⚓"], score, turn, false)}<p class="big" style="text-align:center;margin:30px 0">📱 Passe le téléphone à <b>${esc(names[turn])}</b></p><p style="text-align:center"><button class="btn main" data-ready="1">Je suis prêt</button></p>`; return; }
      const en = 1 - turn; const ships = F[en].ships.map((s, id) => `<span style="opacity:${sunk(en, id) ? .35 : 1}">${"🚢".repeat(1)}${s.n}</span>`).join(" ");
      c.box.innerHTML = `${bar(names, ["⚓", "⚓"], score, turn, over)}<p class="big" style="text-align:center;margin:4px 0">${over ? msg : (msg ? esc(msg) + " · " : "") + "À " + esc(names[turn]) + " de tirer"}</p><p style="text-align:center;margin:2px 0"><small>Flotte ennemie : ${ships} (${left(en)} restant${left(en) > 1 ? "s" : ""})</small></p>${over ? sea(en, false) : sea(en, false)}<p style="text-align:center;margin:2px 0"><small>Ta flotte (${left(turn)} navire${left(turn) > 1 ? "s" : ""})</small></p>${sea(turn, true, true)}${phase === "next" && !over ? `<p style="text-align:center"><button class="btn main" data-next="1">Suite ▶️</button></p>` : ""}${endBtns(over)}`; };
    const shoot = (p, i) => { const en = 1 - p, sid = F[en].g[i]; shots[en][i] = sid >= 0 ? 2 : 1; let r;
      if (sid >= 0) r = sunk(en, sid) ? `🔥 ${names[p]} a coulé un navire de ${F[en].ships[sid].n} cases !` : `💥 ${names[p]} touche !`; else r = `💦 ${names[p]} : à l'eau`;
      msg = r; if (left(en) === 0) { over = true; score[p]++; msg = `🏆 ${esc(names[p])} a coulé toute la flotte !`; draw(); return; }
      if (vsIA) { turn = en; phase = "play"; draw(); if (turn === 1) later(ia, 900); } else { phase = "next"; draw(); } };
    const ia = () => { if (over) return; const sh = shots[0], L = lvl(), pend = []; F[0].ships.forEach((s, id) => { if (!sunk(0, id)) s.cells.forEach(i => { if (sh[i] === 2) pend.push(i); }); });
      let cand = []; if (pend.length && L > 0 || (pend.length && Math.random() < .6)) { const nb = i => { const r = (i / SZ) | 0, cc = i % SZ; return [[r - 1, cc], [r + 1, cc], [r, cc - 1], [r, cc + 1]].filter(([a, b]) => a >= 0 && a < SZ && b >= 0 && b < SZ).map(([a, b]) => a * SZ + b); };
        const set = new Set(); pend.forEach(i => nb(i).forEach(j => { if (!sh[j]) set.add(j); })); cand = [...set];
        if (pend.length >= 2) { const rows = new Set(pend.map(i => (i / SZ) | 0)), cols = new Set(pend.map(i => i % SZ)); const al = cand.filter(j => rows.size === 1 ? rows.has((j / SZ) | 0) : cols.has(j % SZ)); if (al.length) cand = al; } }
      if (!cand.length) { const free = []; for (let i = 0; i < 100; i++) if (!sh[i]) free.push(i); const par = free.filter(i => (((i / SZ) | 0) + (i % SZ)) % 2 === 0); cand = (L > 0 && par.length) ? par : free; }
      shoot(1, cand[rand(cand.length)]); };
    c.box.onclick = e => { if (e.target.closest && e.target.closest("[disabled]")) return; if (e.target.closest("[data-n]")) return reset(); if (e.target.closest("[data-f]")) return finish(c, names, score, "combat naval");
      if (e.target.closest("[data-ready]")) { phase = "play"; return draw(); } if (e.target.closest("[data-next]")) { turn = 1 - turn; phase = "pass"; msg = ""; return draw(); }
      const x = e.target.closest("[data-c]"); if (!x || over || phase !== "play" || (vsIA && turn === 1)) return; const i = Number(x.dataset.c); if (shots[1 - turn][i]) return; shoot(turn, i); };
    reset();
  });
  reg({ id: "bataille-navale", name: "Bataille navale", emoji: "🚢", cat: "Duel", min: 1, max: 2, dp: 1, rules: ["But du jeu : couler tous les navires de l'adversaire avant qu'il ne coule les tiens.", "Chaque flotte (5 navires de 5, 4, 3, 3 et 2 cases) est placée au hasard sur une grille de 10×10. À ton tour, touche une case de la grille ennemie : 💥 touché, · à l'eau, 🔥 coulé.", "À deux, on se passe le téléphone : l'écran se cache entre chaque tour."], scoring: ["1 point par manche gagnée."], winner: ["Le premier qui coule toute la flotte adverse gagne la manche."] }, ["bataillenavale", "bataillenavales", "touchecoule", "battleship"], nav);

  // ================= MASTERMIND =================
  const COL = ["🔴", "🟠", "🟡", "🟢", "🔵", "🟣", "🟤", "⚪"];
  const mmScore = (code, g) => { let b = 0, w = 0; const cc = {}, gc = {}; code.forEach((v, i) => { if (v === g[i]) b++; else { cc[v] = (cc[v] || 0) + 1; gc[g[i]] = (gc[g[i]] || 0) + 1; } }); Object.keys(gc).forEach(k => { w += Math.min(gc[k], cc[k] || 0); }); return [b, w]; };
  window.__mm = mmScore;
  const mastermind = wrap((c, later) => {
    const opt = { p: 4, k: 6, t: 10 }; let code, rows, cur;
    const setup = () => { c.box.innerHTML = `<h3>🎯 Mastermind</h3><p class="hint">Trouve la combinaison secrète de couleurs.</p><div class="xg-opt"><b>Jetons à deviner</b>${[4, 5].map(v => `<button class="btn ${opt.p === v ? "on" : ""}" data-k="p" data-v="${v}">${v}</button>`).join("")}</div><div class="xg-opt"><b>Couleurs</b>${[6, 8].map(v => `<button class="btn ${opt.k === v ? "on" : ""}" data-k="k" data-v="${v}">${v}</button>`).join("")}</div><div class="xg-opt"><b>Essais</b>${[8, 10, 12].map(v => `<button class="btn ${opt.t === v ? "on" : ""}" data-k="t" data-v="${v}">${v}</button>`).join("")}</div><button class="btn main" data-go="1">▶️ Jouer</button>`; };
    const start = () => { code = Array.from({ length: opt.p }, () => rand(opt.k)); rows = []; cur = []; draw(); };
    const draw = () => { const fin = rows.length && (rows[rows.length - 1][1][0] === opt.p), perdu = !fin && rows.length >= opt.t;
      c.box.innerHTML = `<p class="big" style="text-align:center">Essai ${Math.min(rows.length + 1, opt.t)} / ${opt.t}</p>${rows.map(([g, [b, w]]) => `<div class="xg-mm">${g.map(v => `<div role="button" tabindex="0" disabled>${COL[v]}</div>`).join("")}<span class="fb">⚫${b} ⚪${w}</span></div>`).join("")}
        ${fin || perdu ? `<div class="xg-mm">${code.map(v => `<div role="button" tabindex="0" disabled>${COL[v]}</div>`).join("")}<span class="fb">code</span></div>` : `<div class="xg-mm">${Array.from({ length: opt.p }, (_, i) => `<div role="button" tabindex="0" data-slot="${i}" style="border-style:dashed">${cur[i] !== undefined ? COL[cur[i]] : ""}</div>`).join("")}<span class="fb"></span></div>
        <div class="xg-pal">${COL.slice(0, opt.k).map((e, i) => `<div role="button" tabindex="0" data-col="${i}">${e}</div>`).join("")}</div><p style="text-align:center"><button class="btn main" data-ok="1" ${cur.length === opt.p ? "" : "disabled"}>✅ Valider</button> <button class="btn" data-back="1">⌫</button></p><p class="hint" style="text-align:center">⚫ bien placé · ⚪ bonne couleur mal placée</p>`}`; };
    c.box.onclick = e => { if (e.target.closest && e.target.closest("[disabled]")) return; const k = e.target.closest("[data-k]"); if (k) { opt[k.dataset.k] = Number(k.dataset.v); return setup(); } if (e.target.closest("[data-go]")) return start();
      const cl = e.target.closest("[data-col]"); if (cl && cur.length < opt.p) { cur.push(Number(cl.dataset.col)); return draw(); }
      const sl = e.target.closest("[data-slot]"); if (sl) { cur.splice(Number(sl.dataset.slot), 1); return draw(); } if (e.target.closest("[data-back]")) { cur.pop(); return draw(); }
      if (e.target.closest("[data-ok]") && cur.length === opt.p) { rows.push([cur, mmScore(code, cur)]); cur = []; draw(); const win = rows[rows.length - 1][1][0] === opt.p;
        if (win) return c.end({ text: `🎯 Code trouvé en ${rows.length} essai${rows.length > 1 ? "s" : ""} !`, scores: [rows.length], low: true, win: true });
        if (rows.length >= opt.t) return c.end({ text: `❌ Perdu : le code était ${code.map(v => COL[v]).join(" ")}`, scores: [opt.t + 1], low: true }); } };
    setup();
  });
  reg({ id: "mastermind", name: "Mastermind", emoji: "🎯", cat: "Solo", min: 1, max: 1, dp: 1, solo: true, low: true, rules: ["But du jeu : trouver la combinaison secrète de couleurs en un minimum d'essais.", "À chaque essai, place tes couleurs et valide. ⚫ = une couleur au bon endroit, ⚪ = une bonne couleur au mauvais endroit.", "Les couleurs peuvent se répéter dans le code."], scoring: ["Ton score est le nombre d'essais. Moins il y en a, mieux c'est."], winner: ["Tu gagnes si tu trouves le code dans le nombre d'essais permis."] }, ["mastermind", "master", "codemaker", "cerveaumaitre"], mastermind);

  // ================= ÉCHECS =================
  const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  const isW = ch => ch !== "" && ch === ch.toUpperCase();
  const KN = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]], KG = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  const startPos = () => { const b = Array(64).fill(""), back = "rnbqkbnr"; for (let i = 0; i < 8; i++) { b[i] = back[i]; b[8 + i] = "p"; b[48 + i] = "P"; b[56 + i] = back[i].toUpperCase(); } return { b, t: 0, c: { K: 1, Q: 1, k: 1, q: 1 }, ep: -1, hm: 0 }; };
  const attacked = (b, sq, byW) => { const r = (sq / 8) | 0, c = sq % 8, pc = ch => byW ? ch.toUpperCase() : ch.toLowerCase();
    const pr = byW ? r + 1 : r - 1; for (const dc of [-1, 1]) { const cc = c + dc; if (pr >= 0 && pr < 8 && cc >= 0 && cc < 8 && b[pr * 8 + cc] === pc("p")) return true; }
    for (const [dr, dc] of KN) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === pc("n")) return true; }
    for (const [dr, dc] of KG) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === pc("k")) return true; }
    for (const [dr, dc] of KG) { let rr = r + dr, cc = c + dc; while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { const v = b[rr * 8 + cc]; if (v) { const diag = dr && dc; if (v === pc("q") || (diag && v === pc("b")) || (!diag && v === pc("r"))) return true; break; } rr += dr; cc += dc; } }
    return false; };
  const kingSq = (b, w) => b.indexOf(w ? "K" : "k");
  const inCheck = (s, w) => attacked(s.b, kingSq(s.b, w), !w);
  const pseudo = s => { const { b, t } = s, w = t === 0, out = [];
    const add = (f, to, extra) => out.push({ f, t: to, ...extra });
    for (let i = 0; i < 64; i++) { const ch = b[i]; if (!ch || isW(ch) !== w) continue; const r = (i / 8) | 0, c = i % 8, k = ch.toLowerCase();
      if (k === "p") { const d = w ? -1 : 1, st = w ? 6 : 1, last = w ? 0 : 7, r1 = r + d;
        const pm = (to, cap) => { if (((to / 8) | 0) === last) for (const pp of ["q", "r", "b", "n"]) add(i, to, { p: pp, cap }); else add(i, to, { cap }); };
        if (r1 >= 0 && r1 < 8 && !b[r1 * 8 + c]) { pm(r1 * 8 + c, false); if (r === st && !b[(r + 2 * d) * 8 + c]) add(i, (r + 2 * d) * 8 + c, { dbl: true }); }
        for (const dc of [-1, 1]) { const cc = c + dc; if (cc < 0 || cc > 7 || r1 < 0 || r1 > 7) continue; const to = r1 * 8 + cc, v = b[to]; if (v && isW(v) !== w) pm(to, true); else if (to === s.ep) add(i, to, { ep: true, cap: true }); } }
      else if (k === "n") { for (const [dr, dc] of KN) { const rr = r + dr, cc = c + dc; if (rr < 0 || rr > 7 || cc < 0 || cc > 7) continue; const v = b[rr * 8 + cc]; if (!v || isW(v) !== w) add(i, rr * 8 + cc, { cap: !!v }); } }
      else if (k === "k") { for (const [dr, dc] of KG) { const rr = r + dr, cc = c + dc; if (rr < 0 || rr > 7 || cc < 0 || cc > 7) continue; const v = b[rr * 8 + cc]; if (!v || isW(v) !== w) add(i, rr * 8 + cc, { cap: !!v }); }
        const home = w ? 60 : 4; if (i === home && !attacked(b, home, !w)) { const kR = w ? "K" : "k", qR = w ? "Q" : "q";
          if (s.c[kR] && !b[home + 1] && !b[home + 2] && b[home + 3] === (w ? "R" : "r") && !attacked(b, home + 1, !w) && !attacked(b, home + 2, !w)) add(i, home + 2, { cs: "K" });
          if (s.c[qR] && !b[home - 1] && !b[home - 2] && !b[home - 3] && b[home - 4] === (w ? "R" : "r") && !attacked(b, home - 1, !w) && !attacked(b, home - 2, !w)) add(i, home - 2, { cs: "Q" }); } }
      else { for (const [dr, dc] of KG) { const diag = dr && dc; if ((k === "b" && !diag) || (k === "r" && diag)) continue; let rr = r + dr, cc = c + dc; while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { const v = b[rr * 8 + cc]; if (!v) add(i, rr * 8 + cc, { cap: false }); else { if (isW(v) !== w) add(i, rr * 8 + cc, { cap: true }); break; } rr += dr; cc += dc; } } } }
    return out; };
  const make = (s, m) => { const b = s.b.slice(), ch = b[m.f], w = s.t === 0, c = { ...s.c }; let hm = s.hm + 1, ep = -1;
    if (ch.toLowerCase() === "p" || b[m.t]) hm = 0; b[m.t] = m.p ? (w ? m.p.toUpperCase() : m.p) : ch; b[m.f] = "";
    if (m.ep) b[m.t + (w ? 8 : -8)] = ""; if (m.dbl) ep = (m.f + m.t) / 2;
    if (m.cs === "K") { b[m.t - 1] = b[m.t + 1]; b[m.t + 1] = ""; } if (m.cs === "Q") { b[m.t + 1] = b[m.t - 2]; b[m.t - 2] = ""; }
    if (ch === "K") { c.K = 0; c.Q = 0; } if (ch === "k") { c.k = 0; c.q = 0; }
    for (const [sq, key] of [[63, "K"], [56, "Q"], [7, "k"], [0, "q"]]) if (m.f === sq || m.t === sq) c[key] = 0;
    return { b, t: 1 - s.t, c, ep, hm }; };
  const legal = s => pseudo(s).filter(m => { const n = make(s, m); return !inCheck(n, s.t === 0); });
  const perft = (s, d) => { if (!d) return 1; let n = 0; for (const m of legal(s)) n += perft(make(s, m), d - 1); return n; };
  const insuff = b => { const p = b.filter(x => x && x.toLowerCase() !== "k"); return p.length === 0 || (p.length === 1 && "nb".includes(p[0].toLowerCase())); };
  const PST = i => { const r = (i / 8) | 0, c = i % 8; return 6 - (Math.abs(3.5 - r) + Math.abs(3.5 - c)) * 1.6; };
  const evalS = s => { let v = 0; for (let i = 0; i < 64; i++) { const ch = s.b[i]; if (!ch) continue; const k = ch.toLowerCase(), w = isW(ch), r = (i / 8) | 0; let x = VAL[k]; if (k === "n" || k === "b") x += PST(i) * 2; else if (k === "p") x += (w ? 6 - r : r - 1) * 6 + (Math.abs(3.5 - i % 8) < 2 ? 4 : 0); else if (k === "k") x += (r === (w ? 7 : 0) ? 8 : -8); v += w ? x : -x; } return s.t === 0 ? v : -v; };
  const order = (s, ms) => ms.map(m => [(m.cap ? 10 * (VAL[(s.b[m.t] || "p").toLowerCase()] || 100) - VAL[s.b[m.f].toLowerCase()] / 10 : 0) + (m.p ? 800 : 0), m]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  const search = (s, d, al, be, ply) => { const ms = legal(s); if (!ms.length) return [inCheck(s, s.t === 0) ? -30000 + ply : 0]; if (s.hm >= 100 || insuff(s.b)) return [0]; if (!d) return [evalS(s)]; let best = -1e9, bm = ms[0];
    for (const m of order(s, ms)) { const v = -search(make(s, m), d - 1, -be, -al, ply + 1)[0]; if (v > best) { best = v; bm = m; } if (best > al) al = best; if (al >= be) break; } return [best, bm]; };
  const GL = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟\uFE0E" };
  const chess = wrap((c, later) => {
    const vsIA = c.players.length < 2, names = [c.players[0], vsIA ? "🤖 IA" : c.players[1]], score = [0, 0]; let s, over, msg, sel, last, pro, whiteIdx = 1, flip;
    const pl = () => s.t === 0 ? whiteIdx : 1 - whiteIdx, iaTurn = () => vsIA && pl() === 1;
    const reset = () => { whiteIdx = 1 - whiteIdx; s = startPos(); over = false; msg = ""; sel = -1; last = []; pro = null; flip = vsIA && whiteIdx === 1; draw(); if (iaTurn()) later(ia, 600); };
    const draw = () => { const ms = over ? [] : legal(s), ok = !over && !iaTurn() && !pro, dst = new Set(ms.filter(m => m.f === sel).map(m => m.t)), froms = new Set(ms.map(m => m.f)), chk = !over && inCheck(s, s.t === 0) ? kingSq(s.b, s.t === 0) : -1;
      const order2 = [...Array(64).keys()]; if (flip) order2.reverse();
      const hdr = `<div class="xg-bar"><span class="${!over && pl() === 0 ? "on" : ""}">${whiteIdx === 0 ? "⚪" : "⚫"} ${esc(names[0])}<br>manches : ${score[0]}</span><span class="${!over && pl() === 1 ? "on" : ""}">${whiteIdx === 1 ? "⚪" : "⚫"} ${esc(names[1])}<br>manches : ${score[1]}</span></div>`;
      c.box.innerHTML = `${hdr}<p class="big" style="text-align:center">${over ? msg : (chk >= 0 ? "♚ Échec ! " : "") + "Aux " + (s.t === 0 ? "blancs" : "noirs") + " : " + esc(names[pl()])}</p>
        <div class="xg-chk">${order2.map(i => { const r = (i / 8) | 0, cc = i % 8, dark = (r + cc) % 2 === 1, ch = s.b[i]; return `<div role="button" tabindex="0" class="${dark ? "xg-d" : "xg-l"} ${i === sel ? "sel" : ""} ${dst.has(i) ? "dst" : ""} ${last.includes(i) ? "lm" : ""} ${i === chk ? "chk" : ""}" data-c="${i}" ${ok && (froms.has(i) || dst.has(i)) ? "" : "disabled"} aria-label="${"abcdefgh"[cc]}${8 - r}">${ch ? `<span style="color:${isW(ch) ? "#fff" : "#111"};text-shadow:${isW(ch) ? "0 0 2px #000,0 0 3px #000,0 1px 2px #000" : "0 0 1px #fff8"};">${GL[ch.toLowerCase()]}</span>` : ""}</div>`; }).join("")}</div>
        ${pro ? `<p style="text-align:center" class="big">Promotion :</p><p style="text-align:center">${["q", "r", "b", "n"].map(k => `<button class="btn main" style="width:auto;font-size:28px" data-pro="${k}"><span style="color:${s.t === 0 ? "#fff" : "#111"};text-shadow:0 0 2px #000">${GL[k]}</span></button>`).join(" ")}</p>` : ""}${endBtns(over)}`; };
    const play = m => { const w = s.t === 0, who = pl(); s = make(s, m); last = [m.f, m.t]; sel = -1; pro = null; const ms = legal(s);
      if (!ms.length) { over = true; if (inCheck(s, !w)) { score[who]++; msg = `🏆 Échec et mat ! ${esc(names[who])} gagne la manche !`; } else msg = "🤝 Pat : égalité."; }
      else if (s.hm >= 100) { over = true; msg = "🤝 Égalité (règle des 50 coups)."; } else if (insuff(s.b)) { over = true; msg = "🤝 Égalité (matériel insuffisant)."; }
      draw(); if (!over && iaTurn()) later(ia, 600); };
    const ia = () => { if (over) return; const ms = legal(s); if (!ms.length) return; const L = lvl(); let m; if (L === 0 && Math.random() < .35) m = ms[rand(ms.length)]; else m = search(s, [1, 2, 3][L], -1e9, 1e9, 0)[1] || ms[0]; play(m); };
    c.box.onclick = e => { if (e.target.closest && e.target.closest("[disabled]")) return; if (e.target.closest("[data-n]")) return reset(); if (e.target.closest("[data-f]")) return finish(c, names, score, "tournoi d'échecs");
      const pr = e.target.closest("[data-pro]"); if (pr && pro) { const m = pro.find(q => q.p === pr.dataset.pro); return m && play(m); }
      const x = e.target.closest("[data-c]"); if (!x || over || pro || iaTurn()) return; const i = Number(x.dataset.c), ms = legal(s), mv = sel >= 0 ? ms.filter(q => q.f === sel && q.t === i) : [];
      if (mv.length) { if (mv.length > 1) { pro = mv; return draw(); } return play(mv[0]); } if (ms.some(q => q.f === i)) { sel = i; draw(); } };
    reset();
  });
  window.__chess = { startPos, legal, make, perft, search, inCheck };
  reg({ id: "echecs", name: "Échecs", emoji: "♟️", cat: "Duel", min: 1, max: 2, dp: 1, rules: ["But du jeu : mettre le roi adverse en échec et mat, c'est-à-dire l'attaquer sans qu'il puisse échapper.", "Chaque pièce a son déplacement : le pion avance (et prend en diagonale), la tour va en ligne droite, le fou en diagonale, la dame dans toutes les directions, le cavalier en L et le roi d'une case. Roque, prise en passant et promotion sont gérés.", "Touche une pièce pour voir ses coups possibles, puis la case d'arrivée."], scoring: ["1 point par manche gagnée (échec et mat). Pat ou matériel insuffisant : égalité."], winner: ["Celui qui met l'autre échec et mat gagne la manche."] }, ["echecs", "chess", "jeudechecs"], chess);
})();

// ---------- v2.141.0 : nouveaux jeux (Yams, Uno, Backgammon, Dames chinoises)
(function () {
  "use strict";
  if (!window.PLAY) return;
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  const rand = n => Math.floor(Math.random() * n);
  const lvl = () => { try { return Math.min(2, Math.max(0, window.SMIA && window.SMIA.level ? window.SMIA.level() : 1)); } catch (e) { return 1; } };
  const norm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const cats = () => [...(window.CAT_CARTES || []), ...(window.CAT_AUTRES || [])];
  const css = `.xh-bar{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}.xh-bar span{flex:1;min-width:70px;text-align:center;padding:6px 4px;border-radius:12px;background:#ffffff14;font-weight:700;font-size:13px}.xh-bar .on{outline:3px solid #fde047}
.xh-dice{display:flex;gap:8px;justify-content:center;margin:12px 0}.xh-dice [role=button]{width:52px;height:52px;border-radius:12px;background:#fff;color:#111;font-size:34px;display:flex;align-items:center;justify-content:center;cursor:pointer;user-select:none;box-shadow:0 3px 6px #0006}.xh-dice [role=button].hd{outline:4px solid #fde047;transform:translateY(-6px)}
.xh-tab{width:100%;border-collapse:collapse;font-size:14px}.xh-tab td,.xh-tab th{padding:5px 4px;border-bottom:1px solid #ffffff22;text-align:center}.xh-tab td:first-child{text-align:left}.xh-tab [role=button]{display:inline-block;min-width:34px;padding:3px 6px;border-radius:8px;background:#22c55e55;cursor:pointer;font-weight:700}
.xh-hand{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:10px 0}.xh-uc{width:52px;height:76px;border-radius:10px;border:3px solid #fff;color:#fff;font-weight:800;font-size:22px;display:flex;align-items:center;justify-content:center;cursor:pointer;user-select:none;box-shadow:0 2px 5px #0006;text-shadow:0 1px 2px #0008}.xh-uc.cR{background:#dc2626}.xh-uc.cY{background:#eab308}.xh-uc.cG{background:#16a34a}.xh-uc.cB{background:#2563eb}.xh-uc.cW{background:linear-gradient(135deg,#dc2626 25%,#eab308 25% 50%,#16a34a 50% 75%,#2563eb 75%)}.xh-uc.no{opacity:.45}.xh-uc.ok{outline:3px solid #fde047}.xh-uc.back{background:#111;font-size:15px}
.xh-bg{display:grid;grid-template-columns:repeat(12,1fr);gap:2px;max-width:440px;margin:6px auto;background:#78350f;padding:4px;border-radius:8px}.xh-bg [role=button]{min-height:92px;background:#fde68a;border-radius:4px;display:flex;flex-direction:column;align-items:center;padding:2px 0;font-size:10px;color:#451a03;cursor:pointer;position:relative;box-sizing:border-box;gap:1px}.xh-bg [role=button].alt{background:#b45309;color:#fff}.xh-bg [role=button].bt{justify-content:flex-end}.xh-bg [role=button].sel{box-shadow:inset 0 0 0 3px #38bdf8}.xh-bg [role=button].dst{box-shadow:inset 0 0 0 3px #22c55e}.xh-ck{width:15px;height:15px;border-radius:50%;flex:none;box-shadow:inset 0 -2px 3px #0005}.xh-ck.a{background:#f8fafc}.xh-ck.b{background:#1f2937}
.xh-side{display:flex;gap:8px;justify-content:center;margin:6px 0}.xh-side [role=button]{padding:8px 12px;border-radius:10px;background:#ffffff1c;cursor:pointer;font-weight:700;font-size:13px}.xh-side [role=button].sel{outline:3px solid #38bdf8}.xh-side [role=button].dst{outline:3px solid #22c55e}
.xh-cc{display:block;max-width:420px;margin:8px auto}.xh-cc circle{cursor:pointer}`;
  const styleOnce = () => { if (!document.getElementById("xgcss2")) { const s = document.createElement("style"); s.id = "xgcss2"; s.textContent = css; document.head.appendChild(s); } };
  const metaOf = {};
  const reg = (meta, aliases, run) => {
    const ex = cats().find(x => aliases.includes(norm(x.name || x.nom)));
    const id = ex ? ex.id : meta.id;
    if (window.PLAY[id]) return;           // un jeu déjà jouable est conservé
    window.PLAY[id] = run;
    if (ex) Object.assign(ex, { play: id }, ["min", "max", "dp"].reduce((o, k) => (meta[k] !== undefined ? { ...o, [k]: meta[k] } : o), {}));
    else if (typeof G === "function") G({ ...meta, id }, run);
    metaOf[id] = meta;
  };
  const wrap = (init) => c => { styleOnce(); const timers = []; c.onStop(() => timers.forEach(clearTimeout)); init(c, (f, ms) => timers.push(setTimeout(f, ms))); };
  // barre de score commune
  const bar0 = (names, icons, score, turn, over) => `<div class="xg-bar">${[0, 1].map(i => `<span class="${!over && turn === i ? "on" : ""}">${icons[i]} ${esc(names[i])}<br>manches : ${score[i]}</span>`).join("")}</div>`;
  const endBtns0 = over => over ? `<p style="text-align:center"><button class="btn main" data-n="1">Manche suivante</button> <button class="btn" data-f="1">🏁 Terminer</button></p>` : "";
  const finishN = (c, names, score, nom) => { const mx = Math.max(...score), w = score.filter(x => x === mx).length === 1; c.end({ text: w ? names[score.indexOf(mx)] + " remporte " + nom : "Égalité", names, scores: score, win: w }); };
  const shuf = a => { for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const nextBtns = over => over ? `<p style="text-align:center"><button class="btn main" data-n="1">Manche suivante</button> <button class="btn" data-f="1">🏁 Terminer</button></p>` : "";
  const bar = (names, score, turn, over, unit) => `<div class="xh-bar">${names.map((n, i) => `<span class="${!over && turn === i ? "on" : ""}">${esc(n)}<br>${unit || "manches"} : ${score[i]}</span>`).join("")}</div>`;

  // ================= YAMS =================
  const YC = ["As", "Deux", "Trois", "Quatre", "Cinq", "Six", "Brelan", "Carré", "Full", "Petite suite", "Grande suite", "Yams", "Chance"];
  const YBASE = [3, 6, 9, 12, 15, 18, 17, 12, 15, 22, 22, 10, 22];
  const FACE = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
  const yCnt = d => { const n = [0, 0, 0, 0, 0, 0, 0]; d.forEach(v => n[v]++); return n; };
  const yScore = (i, d) => { const n = yCnt(d), s = d.reduce((a, b) => a + b, 0), mx = Math.max(...n), h = v => n[v] > 0;
    if (i < 6) return (i + 1) * n[i + 1]; if (i === 6) return mx >= 3 ? s : 0; if (i === 7) return mx >= 4 ? s : 0; if (i === 8) return n.includes(3) && n.includes(2) ? 25 : 0;
    if (i === 9) return [1, 2, 3].some(a => h(a) && h(a + 1) && h(a + 2) && h(a + 3)) ? 30 : 0; if (i === 10) return [1, 2].some(a => [0, 1, 2, 3, 4].every(k => h(a + k))) ? 40 : 0; if (i === 11) return mx === 5 ? 50 : 0; return s; };
  const yTot = sh => { const up = sh.slice(0, 6).reduce((a, b) => a + (b || 0), 0); return sh.reduce((a, b) => a + (b || 0), 0) + (up >= 63 ? 35 : 0); };
  const yBest = (d, sh) => { let bi = -1, bv = -1e9; sh.forEach((v, i) => { if (v !== null) return; const adj = yScore(i, d) - YBASE[i]; if (adj > bv) { bv = adj; bi = i; } }); return [bi, bv]; };
  const yHold = (d, sh) => { const n = yCnt(d), open = i => sh[i] === null;
    if (yScore(10, d) && open(10)) return [1, 1, 1, 1, 1]; if (yScore(11, d) && open(11)) return [1, 1, 1, 1, 1]; if (yScore(8, d) && open(8) && !open(11) ) return [1, 1, 1, 1, 1];
    if ((open(9) || open(10)) && !(open(6) && Math.max(...n) >= 3)) { for (const a of [2, 1, 3]) { const need = [a, a + 1, a + 2, a + 3]; if (need.every(v => n[v] > 0) && (open(9) || open(10))) { const used = {}; return d.map(v => (need.includes(v) && !used[v] && (used[v] = 1)) ? 1 : 0); } } }
    let bv = 6, bc = 0; for (let v = 6; v >= 1; v--) if (n[v] > bc || (n[v] === bc && v > bv && bc > 1)) { bc = n[v]; bv = v; } if (bc === 1) bv = Math.max(...d); return d.map(v => v === bv ? 1 : 0); };
  const yams = wrap((c, later) => {
    const P = Math.max(2, c.players.length), names = c.players.concat(Array(Math.max(0, 2 - c.players.length)).fill("🤖 IA")).slice(0, 4), isIA = i => /IA$/.test(names[i]) && i >= c.players.length;
    let sh, turn, dice, hold, rolls, over, msg;
    const reset = () => { sh = names.map(() => Array(13).fill(null)); turn = 0; dice = [1, 1, 1, 1, 1]; hold = [0, 0, 0, 0, 0]; rolls = 0; over = false; msg = ""; draw(); if (isIA(turn)) later(iaRoll, 700); };
    const total = () => sh.map(yTot);
    const draw = () => { const me = !over && !isIA(turn), tot = total();
      const rows = YC.map((nm, i) => `<tr><td>${nm}</td>${names.map((_, p) => { const v = sh[p][i]; if (v !== null) return `<td>${v}</td>`; if (p === turn && me && rolls > 0) return `<td><span role="button" tabindex="0" data-cat="${i}">${yScore(i, dice)}</span></td>`; return `<td style="opacity:.35">·</td>`; }).join("")}</tr>`).join("");
      c.box.innerHTML = `<h3>🎲 Yams</h3>${bar(names, tot, turn, over, "points")}${over ? `<p class="big" style="text-align:center">${msg}</p>` : `<p class="big" style="text-align:center">Tour de ${esc(names[turn])} · lancer ${rolls}/3</p>`}
        <div class="xh-dice">${dice.map((v, i) => `<div role="button" tabindex="0" data-h="${i}" class="${hold[i] ? "hd" : ""}" ${!me || rolls === 0 ? "disabled" : ""}>${rolls ? FACE[v] : "·"}</div>`).join("")}</div>
        ${over ? nextBtns(1) : `<p style="text-align:center"><button class="btn main" data-roll="1" ${me && rolls < 3 ? "" : "disabled"}>🎲 ${rolls ? "Relancer" : "Lancer"}</button></p><p class="hint" style="text-align:center">Touche un dé pour le garder, puis un score pour le noter.</p>`}
        <table class="xh-tab"><tr><th></th>${names.map(n => `<th>${esc(n).slice(0, 8)}</th>`).join("")}</tr>${rows}<tr><td>Bonus (≥63 en haut)</td>${sh.map(s => `<td>${s.slice(0, 6).reduce((a, b) => a + (b || 0), 0) >= 63 ? 35 : "—"}</td>`).join("")}</tr><tr><td><b>Total</b></td>${tot.map(t => `<td><b>${t}</b></td>`).join("")}</tr></table>`; };
    const roll = () => { if (rolls >= 3) return; dice = dice.map((v, i) => rolls === 0 || !hold[i] ? 1 + rand(6) : v); rolls++; draw(); };
    const note = i => { if (sh[turn][i] !== null || rolls === 0) return; sh[turn][i] = yScore(i, dice);
      if (sh.every(s => s.every(v => v !== null))) { over = true; const t = total(), mx = Math.max(...t), w = t.filter(x => x === mx).length === 1; msg = w ? `🏆 ${esc(names[t.indexOf(mx)])} gagne avec ${mx} points !` : "🤝 Égalité."; draw(); return; }
      turn = (turn + 1) % P; rolls = 0; hold = [0, 0, 0, 0, 0]; draw(); if (isIA(turn)) later(iaRoll, 700); };
    const iaRoll = () => { if (over) return; roll(); later(iaThink, 650); };
    const iaThink = () => { if (over) return; const [bi, bv] = yBest(dice, sh[turn]), L = lvl();
      const stop = rolls >= 3 || (L > 0 && (bv >= 8 || (bi >= 9 && yScore(bi, dice) > 0 && bi !== 12)) ) || (L === 0 && rolls >= 2);
      if (stop) return note(bi); hold = L === 0 ? dice.map(() => rand(2)) : yHold(dice, sh[turn]); draw(); later(iaRoll, 600); };
    c.box.onclick = e => { if (e.target.closest && e.target.closest("[disabled]")) return; if (e.target.closest("[data-n]")) return reset(); if (e.target.closest("[data-f]")) return finishN(c, names, total(), "le Yams");
      if (over || isIA(turn)) return; if (e.target.closest("[data-roll]")) return roll(); const h = e.target.closest("[data-h]"); if (h && rolls > 0 && rolls < 3) { const i = Number(h.dataset.h); hold[i] = hold[i] ? 0 : 1; return draw(); } const k = e.target.closest("[data-cat]"); if (k) note(Number(k.dataset.cat)); };
    reset();
  });
  reg({ id: "yams", name: "Yams", emoji: "🎲", cat: "Dés", min: 1, max: 4, dp: 1, rules: ["But du jeu : faire le plus de points en remplissant les 13 cases de la feuille.", "À ton tour, lance 5 dés jusqu'à 3 fois. Touche les dés à garder entre deux lancers.", "Puis note ton résultat dans une case : suites, full, carré, Yams (50)…", "Bonus de 35 points si la partie haute (As à Six) atteint 63."] }, ["yams", "yahtzee", "yam", "yatzy"], yams);

  // ================= UNO (cartes colorées) =================
  const UCOL = { R: "Rouge", Y: "Jaune", G: "Vert", B: "Bleu" }, UEM = { R: "🟥", Y: "🟨", G: "🟩", B: "🟦" };
  const uDeck = () => { const d = []; for (const c of "RYGB") { d.push(c + "0"); for (let k = 0; k < 2; k++) { for (let v = 1; v <= 9; v++) d.push(c + v); d.push(c + "S", c + "R", c + "+2"); } } for (let k = 0; k < 4; k++) d.push("W", "W+4"); return d; };
  const uCol = k => k[0], uVal = k => k.slice(1) || "W";
  const uLab = k => { const v = k.slice(1); return v === "S" ? "⛔" : v === "R" ? "🔄" : v === "" ? "🌈" : v === "+4" ? "+4" : v; };
  const uOk = (k, top, col) => uCol(k) === "W" || uCol(k) === col || (uCol(top) !== "W" && uVal(k) === uVal(top));
  const uno = wrap((c, later) => {
    const hum = c.players.length, N = Math.max(2, hum), names = c.players.concat(hum < 2 ? ["🤖 IA"] : []).slice(0, 4), isIA = i => i >= hum, score = names.map(() => 0);
    let H, deck, disc, col, dir, turn, over, msg, pick, drawn, cover, first = 0;
    const refill = () => { if (!deck.length && disc.length > 1) { const top = disc.pop(); deck = shuf(disc); disc = [top]; } };
    const take = (p, n) => { for (let i = 0; i < n; i++) { refill(); if (deck.length) H[p].push(deck.pop()); } };
    const nxt = (p, k) => ((p + (dir > 0 ? 1 : -1) * (k || 1)) % N + N) % N;
    const reset = () => { deck = shuf(uDeck()); H = names.map(() => []); for (let p = 0; p < N; p++) take(p, 7); let k; do { k = deck.pop(); if (uCol(k) === "W" || /[SR+]/.test(uVal(k))) { deck.unshift(k); k = null; } } while (!k); disc = [k]; col = uCol(k); dir = 1; turn = first % N; first++; over = false; msg = ""; pick = null; drawn = null; cover = hum > 1; draw(); if (!cover && isIA(turn)) later(iaPlay, 800); };
    const top = () => disc[disc.length - 1];
    const card = (k, i, ok, hidden) => hidden ? `<div class="xh-uc back">UNO</div>` : `<div role="button" tabindex="0" ${ok ? `data-k="${i}"` : "disabled"} class="xh-uc c${uCol(k)} ${ok ? "ok" : "no"}">${uLab(k)}</div>`;
    const draw = () => { const me = !isIA(turn), tp = top(), canAny = H[turn].some(k => uOk(k, tp, col));
      const head = `<h3>🃏 Uno</h3>${bar(names, score, turn, over)}<p style="text-align:center">Couleur : <b>${UEM[col]} ${UCOL[col]}</b> · Sens ${dir > 0 ? "↻" : "↺"} · Pioche : ${deck.length}</p><p style="text-align:center">${names.map((n, i) => i === turn ? "" : esc(n) + " : " + H[i].length + " 🂠").filter(Boolean).join(" · ")}</p>`;
      if (cover && !over) { c.box.innerHTML = head + `<p class="big" style="text-align:center">📱 Passe l’appareil à <b>${esc(names[turn])}</b></p><p style="text-align:center"><button class="btn main" data-show="1">Voir ma main</button></p>`; return; }
      c.box.innerHTML = head + `<p class="big" style="text-align:center">${over ? msg : (isIA(turn) ? "Tour de " + esc(names[turn]) + "…" : msg || "À toi, " + esc(names[turn]))}</p>
        <div class="xh-hand" style="margin:6px 0"><div class="xh-uc c${uCol(tp)}">${uLab(tp)}</div><div role="button" tabindex="0" ${me && !over && pick === null && drawn === null ? "data-draw=\"1\"" : "disabled"} class="xh-uc back">Pioche</div></div>
        ${pick !== null ? `<p style="text-align:center" class="big">Choisis une couleur :</p><p style="text-align:center">${"RYGB".split("").map(x => `<button class="btn" style="width:auto;font-size:26px" data-col="${x}">${UEM[x]}</button>`).join(" ")}</p>` : ""}
        ${over ? nextBtns(1) : me ? `<div class="xh-hand">${H[turn].map((k, i) => card(k, i, pick === null && (drawn === null ? uOk(k, tp, col) : i === drawn && uOk(k, tp, col)))).join("")}</div>${drawn !== null && pick === null ? `<p style="text-align:center"><button class="btn" data-pass="1">Passer</button></p>` : ""}` : `<div class="xh-hand">${H[turn].map(() => `<div class="xh-uc back">UNO</div>`).join("")}</div>`}`; };
    const endTurn = (p, skip) => { turn = nxt(p, 1 + (skip ? 1 : 0)); pick = null; drawn = null; cover = hum > 1 && !isIA(turn); draw(); if (!cover && isIA(turn)) later(iaPlay, 800); };
    const play = (p, i, wcol) => { const k = H[p].splice(i, 1)[0]; disc.push(k); col = uCol(k) === "W" ? wcol : uCol(k); const v = uVal(k); msg = "";
      if (!H[p].length) { over = true; score[p]++; msg = `🏆 ${esc(names[p])} gagne la manche !`; draw(); return; }
      let skip = false, nn = nxt(p, 1);
      if (v === "S") skip = true; else if (v === "R") { dir = -dir; if (N === 2) skip = true; } else if (v === "+2") { take(nn, 2); skip = true; } else if (v === "+4") { take(nn, 4); skip = true; }
      if (H[p].length === 1) msg = `UNO ! ${esc(names[p])} n’a plus qu’une carte.`;
      endTurn(p, skip); };
    const iaPlay = () => { if (over || !isIA(turn)) return; const p = turn, tp = top(), pl = H[p].map((k, i) => [k, i]).filter(([k]) => uOk(k, tp, col)), L = lvl();
      if (!pl.length) { take(p, 1); const k = H[p][H[p].length - 1]; if (uOk(k, tp, col)) { const i = H[p].length - 1, wc = bestCol(p, i); return play(p, i, wc); } return endTurn(p, false); }
      let ch; if (L === 0) ch = pl[rand(pl.length)]; else { const danger = H[nxt(p, 1)].length <= 2; pl.sort((a, b) => sc(b[0], danger) - sc(a[0], danger)); ch = pl[0]; }
      play(p, ch[1], bestCol(p, ch[1])); };
    const sc = (k, danger) => { const v = uVal(k); let s = /\d/.test(v) ? Number(v) / 10 : 1; if (danger && /[SR+]/.test(v)) s += 3; if (uCol(k) === "W") s -= 2; return s + Math.random() * .1; };
    const bestCol = (p, i) => { const n = { R: 0, Y: 0, G: 0, B: 0 }; H[p].forEach((k, j) => { if (j !== i && uCol(k) !== "W") n[uCol(k)]++; }); return Object.keys(n).sort((a, b) => n[b] - n[a])[0]; };
    c.box.onclick = e => { if (e.target.closest && e.target.closest("[disabled]")) return; if (e.target.closest("[data-n]")) return reset(); if (e.target.closest("[data-f]")) return finishN(c, names, score, "le Uno");
      if (e.target.closest("[data-show]")) { cover = false; return draw(); } if (over || isIA(turn) || cover) return;
      const cl = e.target.closest("[data-col]"); if (cl && pick !== null) { const i = pick; pick = null; return play(turn, i, cl.dataset.col); }
      if (pick !== null) return; if (e.target.closest("[data-pass]")) return endTurn(turn, false);
      if (e.target.closest("[data-draw]")) { take(turn, 1); const i = H[turn].length - 1; if (uOk(H[turn][i], top(), col)) { drawn = i; msg = "Tu peux jouer la carte piochée ou passer."; return draw(); } msg = ""; return endTurn(turn, false); }
      const k = e.target.closest("[data-k]"); if (k) { const i = Number(k.dataset.k); if (!uOk(H[turn][i], top(), col)) return; if (uCol(H[turn][i]) === "W") { pick = i; return draw(); } play(turn, i, null); } };
    reset();
  });
  reg({ id: "uno", name: "Uno", emoji: "🃏", cat: "Cartes", min: 1, max: 4, dp: 1, rules: ["But du jeu : se débarrasser de toutes ses cartes le premier.", "Pose une carte de la même couleur ou du même chiffre/symbole que la carte du dessus. Sinon, pioche.", "⛔ fait sauter un tour, 🔄 change le sens, +2 et +4 font piocher le suivant.", "🌈 joker : tu choisis la couleur."] }, ["uno", "mauvaisjoueur"], uno);
  // ================= BACKGAMMON =================
  const bgStart = () => { const p = Array(24).fill(0); p[23] = 2; p[12] = 5; p[7] = 3; p[5] = 5; p[0] = -2; p[11] = -5; p[16] = -3; p[18] = -5; return { p, bar: [0, 0], off: [0, 0] }; };
  const bgDir = pl => pl === 0 ? -1 : 1, bgSg = pl => pl === 0 ? 1 : -1;
  const bgOwn = (s, i, pl) => s.p[i] * bgSg(pl) > 0 ? Math.abs(s.p[i]) : 0, bgOpp = (s, i, pl) => s.p[i] * bgSg(pl) < 0 ? Math.abs(s.p[i]) : 0;
  const bgAllHome = (s, pl) => { if (s.bar[pl]) return false; for (let i = 0; i < 24; i++) if (bgOwn(s, i, pl) && (pl === 0 ? i > 5 : i < 18)) return false; return true; };
  const bgMoves1 = (s, pl, d) => { const out = [];
    if (s.bar[pl]) { const to = pl === 0 ? 24 - d : d - 1; if (bgOpp(s, to, pl) <= 1) out.push({ f: "bar", t: to, d }); return out; }
    const home = bgAllHome(s, pl);
    for (let i = 0; i < 24; i++) { if (!bgOwn(s, i, pl)) continue; const to = i + bgDir(pl) * d;
      if (to >= 0 && to <= 23) { if (bgOpp(s, to, pl) <= 1) out.push({ f: i, t: to, d }); }
      else if (home) { const exact = pl === 0 ? to === -1 : to === 24; let back = false; for (let j = 0; j < 24; j++) if (bgOwn(s, j, pl) && (pl === 0 ? j > i : j < i)) back = true; if (exact || !back) out.push({ f: i, t: "off", d }); } }
    return out; };
  const bgApply = (s, pl, m) => { const n = { p: s.p.slice(), bar: s.bar.slice(), off: s.off.slice() }, sg = bgSg(pl);
    if (m.f === "bar") n.bar[pl]--; else n.p[m.f] -= sg;
    if (m.t === "off") n.off[pl]++; else { if (bgOpp(n, m.t, pl) === 1) { n.p[m.t] = 0; n.bar[1 - pl]++; } n.p[m.t] += sg; }
    return n; };
  const bgFinal = (s, pl, q) => { let n = s; q.forEach(m => { n = bgApply(n, pl, m); }); return n.p.join() + "|" + n.bar.join() + "|" + n.off.join(); };
  const bgSeqs = (s, pl, dice) => { const all = [], rec = (st, rem, seq) => { let any = false; const seen = new Set();
      rem.forEach((d, k) => { if (seen.has(d)) return; seen.add(d); const ms = bgMoves1(st, pl, d); if (!ms.length) return; any = true; const r2 = rem.slice(); r2.splice(k, 1); ms.forEach(m => rec(bgApply(st, pl, m), r2, seq.concat([m]))); });
      if (!any) all.push(seq); };
    rec(s, dice, []); let L = 0; all.forEach(q => { if (q.length > L) L = q.length; }); let res = all.filter(q => q.length === L);
    if (L === 1 && dice.length === 2 && dice[0] !== dice[1]) { const mx = Math.max(...dice); if (res.some(q => q[0].d === mx)) res = res.filter(q => q[0].d === mx); }
    const uniq = new Map(); res.forEach(q => { const key = bgFinal(s, pl, q); if (!uniq.has(key)) uniq.set(key, q); }); return [...uniq.values()]; };
  const bgPip = (s, pl) => { let t = s.bar[pl] * 25; for (let i = 0; i < 24; i++) { const c = bgOwn(s, i, pl); if (c) t += c * (pl === 0 ? i + 1 : 24 - i); } return t; };
  const bgEval = (s, pl) => { const o = 1 - pl; let v = bgPip(s, o) - bgPip(s, pl) + 8 * (s.off[pl] - s.off[o]) + 10 * s.bar[o] - 12 * s.bar[pl];
    for (let i = 0; i < 24; i++) { const c = bgOwn(s, i, pl); if (c === 1) v -= 5; else if (c >= 2) v += 3; } return v; };
  const bgWinner = s => s.off[0] === 15 ? 0 : s.off[1] === 15 ? 1 : -1;
  const bgPoints = (s, w) => { const l = 1 - w; if (s.off[l] > 0) return 1; let bk = s.bar[l] > 0; for (let i = 0; i < 24; i++) if (bgOwn(s, i, l) && (w === 0 ? i <= 5 : i >= 18)) bk = true; return bk ? 3 : 2; };
  const backgammon = wrap((c, later) => {
    const vsIA = c.players.length < 2, names = [c.players[0], vsIA ? "🤖 IA" : c.players[1]], score = [0, 0], icon = ["⚪", "⚫"]; let s, turn, dice, seqs, done, over, msg, sel, first = 1, rolled;
    const reset = () => { s = bgStart(); turn = first; first = 1 - first; dice = null; seqs = []; done = 0; over = false; msg = ""; sel = null; rolled = false; draw(); if (vsIA && turn === 1) later(iaRoll, 700); };
    const srcs = () => new Set(seqs.map(q => q[0].f)), dsts = () => new Set(seqs.filter(q => sel !== null && String(q[0].f) === String(sel)).map(q => q[0].t));
    const ck = (n, k) => { const cl = k === 0 ? "a" : "b", sh = Math.min(n, 5); return Array(sh).fill(`<div class="xh-ck ${cl}"></div>`).join("") + (n > 5 ? `<small>+${n - 5}</small>` : ""); };
    const cell = (i, bt) => { const v = s.p[i], k = v > 0 ? 0 : 1, can = !over && rolled && !(vsIA && turn === 1), cls = [i % 2 ? "alt" : "", bt ? "bt" : "", can && String(sel) === String(i) ? "sel" : "", can && dsts().has(i) ? "dst" : ""].join(" ");
      return `<div role="button" tabindex="0" data-pt="${i}" class="${cls}">${bt ? "" : `<span>${i + 1}</span>`}${v ? ck(Math.abs(v), k) : ""}${bt ? `<span>${i + 1}</span>` : ""}</div>`; };
    const draw = () => { const hum = !over && !(vsIA && turn === 1), can = hum && rolled, ds = can ? dsts() : new Set();
      const top = []; for (let i = 12; i < 24; i++) top.push(cell(i, false)); const bot = []; for (let i = 11; i >= 0; i--) bot.push(cell(i, true));
      const sd = `<div class="xh-side"><div role="button" tabindex="0" data-pt="bar" class="${can && String(sel) === "bar" ? "sel" : ""}">Barre ⚪${s.bar[0]} ⚫${s.bar[1]}</div><div role="button" tabindex="0" data-pt="off" class="${ds.has("off") ? "dst" : ""}">Sortis ⚪${s.off[0]} ⚫${s.off[1]}</div></div>`;
      const dl = dice ? dice.map(d => `<span style="font-size:30px">${FACE[d]}</span>`).join(" ") : "";
      c.box.innerHTML = `<h3>🎲 Backgammon</h3>${bar(names.map((n, i) => icon[i] + " " + n), score, turn, over, "points")}<p class="big" style="text-align:center">${over ? msg : (msg || (rolled ? "Joue tes dés :" : "Tour de " + icon[turn] + " " + esc(names[turn])))}</p><p style="text-align:center">${dl}</p>
        <div class="xh-bg">${top.join("")}${bot.join("")}</div>${sd}
        ${over ? nextBtns(1) : `<p style="text-align:center">${hum && !rolled ? `<button class="btn main" data-roll="1">🎲 Lancer les dés</button>` : ""}${hum && rolled && !seqs.length ? `<button class="btn main" data-end="1">Tour suivant</button>` : ""} <button class="btn" data-f="1">🏁 Terminer</button></p>`}`; };
    const startRoll = () => { dice = [1 + rand(6), 1 + rand(6)]; if (dice[0] === dice[1]) dice = [dice[0], dice[0], dice[0], dice[0]]; seqs = bgSeqs(s, turn, dice); done = 0; rolled = true; sel = null; if (!seqs[0] || !seqs[0].length) { seqs = []; msg = "Aucun coup possible."; } else msg = ""; };
    const iaRoll = () => { if (over) return; startRoll(); draw(); if (!seqs.length) return later(endTurn, 1200); const L = lvl(); let q; if (L === 0 && Math.random() < .4) q = seqs[rand(seqs.length)]; else { let bv = -1e9; seqs.forEach(x => { let n = s; x.forEach(m => { n = bgApply(n, 1, m); }); const v = bgEval(n, 1) + Math.random() * (L === 2 ? .1 : 3); if (v > bv) { bv = v; q = x; } }); }
      q.forEach((m, k) => later(() => { if (over) return; s = bgApply(s, 1, m); done++; draw(); if (bgWinner(s) >= 0) return win(); if (k === q.length - 1) later(endTurn, 600); }, 700 * (k + 1))); };
    const win = () => { const w = bgWinner(s), p = bgPoints(s, w); over = true; score[w] += p; msg = `🏆 ${esc(names[w])} gagne ${p} point${p > 1 ? "s" : ""}${p === 2 ? " (gammon)" : p === 3 ? " (backgammon)" : ""} !`; draw(); };
    const endTurn = () => { if (over) return; turn = 1 - turn; dice = null; seqs = []; rolled = false; sel = null; msg = ""; draw(); if (vsIA && turn === 1) later(iaRoll, 700); };
    const play = m => { const rest = seqs.filter(q => q[0].f === m.f && q[0].t === m.t).map(q => q.slice(1)).filter(q => q.length); s = bgApply(s, turn, m); done++; seqs = rest; sel = null; if (bgWinner(s) >= 0) return win(); if (!seqs.length) { msg = "Coups terminés."; draw(); return later(endTurn, 700); } draw(); };
    c.box.onclick = e => { if (e.target.closest && e.target.closest("[disabled]")) return; if (e.target.closest("[data-n]")) return reset(); if (e.target.closest("[data-f]")) return finishN(c, names, score, "le Backgammon");
      if (over || (vsIA && turn === 1)) return; if (e.target.closest("[data-roll]")) { if (rolled) return; startRoll(); draw(); if (!seqs.length) later(endTurn, 1200); return; } if (e.target.closest("[data-end]")) return endTurn();
      const x = e.target.closest("[data-pt]"); if (!x || !rolled || !seqs.length) return; const k = x.dataset.pt === "bar" || x.dataset.pt === "off" ? x.dataset.pt : Number(x.dataset.pt);
      if (sel !== null && dsts().has(k)) { const m = seqs.map(q => q[0]).find(q => String(q.f) === String(sel) && q.t === k); return play(m); }
      if (srcs().has(k)) { sel = String(sel) === String(k) ? null : k; return draw(); } };
    reset();
  });
  reg({ id: "backgammon", name: "Backgammon", emoji: "🎲", cat: "Duel", min: 1, max: 2, dp: 1, rules: ["But du jeu : sortir ses 15 pions du plateau avant l'adversaire.", "Lance les dés puis déplace tes pions du nombre de points obtenus (doubles = 4 coups).", "Un point occupé par 2 pions adverses ou plus est bloqué ; un pion seul peut être capturé et doit rentrer par la barre.", "Quand tous tes pions sont dans ta maison (en bas à droite), tu peux les sortir. Gammon = 2 points, backgammon = 3."] }, ["backgammon", "tricktrack", "trictrac"], backgammon);
  window.__bgx = { bgStart, bgSeqs, bgApply, bgMoves1, bgWinner };

  // ================= DAMES CHINOISES =================
  const CCD = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];
  const ccCells = (() => { const a = []; for (let q = -8; q <= 8; q++) for (let r = -8; r <= 8; r++) { const s = -q - r; if ((q >= -4 && r >= -4 && s >= -4) || (q <= 4 && r <= 4 && s <= 4)) a.push([q, r]); } return a; })();
  const ccKey = (q, r) => q + "," + r;
  const ccSet = new Set(ccCells.map(x => ccKey(x[0], x[1])));
  const ccHome = pl => ccCells.filter(([q]) => pl === 0 ? q >= 5 : q <= -5), ccTarget = pl => ccHome(1 - pl);
  const ccStart = () => { const b = {}; ccHome(0).forEach(([q, r]) => b[ccKey(q, r)] = 0); ccHome(1).forEach(([q, r]) => b[ccKey(q, r)] = 1); return b; };
  const ccReach = (b, q0, r0) => { const res = new Set(), seen = new Set([ccKey(q0, r0)]), st = [[q0, r0]], st0 = ccKey(q0, r0), occ = k => b[k] !== undefined && k !== st0;
    for (const [dq, dr] of CCD) { const k = ccKey(q0 + dq, r0 + dr); if (ccSet.has(k) && b[k] === undefined) res.add(k); }
    while (st.length) { const [q, r] = st.pop(); for (const [dq, dr] of CCD) { const mk2 = ccKey(q + dq, r + dr), lk = ccKey(q + 2 * dq, r + 2 * dr); if (!ccSet.has(lk) || seen.has(lk)) continue; if (occ(mk2) && (b[lk] === undefined || lk === st0)) { seen.add(lk); if (lk !== st0) res.add(lk); st.push([q + 2 * dq, r + 2 * dr]); } } }
    return res; };
  const ccWin = (b, pl) => { const t = ccTarget(pl); return t.every(([q, r]) => b[ccKey(q, r)] !== undefined) && t.some(([q, r]) => b[ccKey(q, r)] === pl); };
  const ccMoves = (b, pl) => { const out = []; for (const k in b) { if (b[k] !== pl) continue; const [q, r] = k.split(",").map(Number); ccReach(b, q, r).forEach(t => out.push([k, t])); } return out; };
  const ccVal = (pl, k) => { const q = Number(k.split(",")[0]); return pl === 0 ? -q : q; };
  const ccScore = (pl, m) => { const [f, t] = m, fp = f.split(",").map(Number), tp = t.split(",").map(Number), dev = x => Math.abs(x[1] - (-x[0] - x[1])); return ccVal(pl, t) - ccVal(pl, f) - 0.15 * (dev(tp) - dev(fp)) - 0.03 * ccVal(pl, f); };
  const cc = wrap((c, later) => {
    const vsIA = c.players.length < 2, names = [c.players[0], vsIA ? "🤖 IA" : c.players[1]], score = [0, 0], col = ["#ef4444", "#3b82f6"], ic = ["🔴", "🔵"]; let b, turn, over, msg, sel, dst, first = 0, nb;
    const reset = () => { b = ccStart(); turn = first; first = 1 - first; over = false; msg = ""; sel = null; dst = new Set(); nb = 0; draw(); if (vsIA && turn === 1) later(iaPlay, 700); };
    const SZ = 22, px = (q, r) => [SZ * Math.sqrt(3) * (q + r / 2), SZ * 1.5 * r];
    const draw = () => { const pts = ccCells.map(([q, r]) => [q, r, ...px(q, r)]), mnx = Math.min(...pts.map(p => p[2])) - SZ, mxx = Math.max(...pts.map(p => p[2])) + SZ, mny = Math.min(...pts.map(p => p[3])) - SZ, mxy = Math.max(...pts.map(p => p[3])) + SZ;
      const svg = pts.map(([q, r, x, y]) => { const k = ccKey(q, r), v = b[k], d = dst.has(k), s = sel === k; return `<circle data-c="${k}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${SZ * .42}" fill="${v === undefined ? (d ? "#22c55e" : "#ffffff26") : col[v]}" stroke="${s ? "#fde047" : d ? "#22c55e" : "#0004"}" stroke-width="${s || d ? 3 : 1}"/>`; }).join("");
      c.box.innerHTML = `<h3>🔴 Dames chinoises</h3>${bar(names.map((n, i) => ic[i] + " " + n), score, turn, over)}<p class="big" style="text-align:center">${over ? msg : (msg || "Tour de " + ic[turn] + " " + esc(names[turn]))}</p><svg class="xh-cc" viewBox="${mnx} ${mny} ${mxx - mnx} ${mxy - mny}">${svg}</svg><p class="hint" style="text-align:center">Pousse tes billes dans le coin opposé. Saute par-dessus une bille pour avancer plus vite (sauts enchaînés autorisés).</p>${over ? nextBtns(1) : `<p style="text-align:center"><button class="btn" data-f="1">🏁 Terminer</button></p>`}`; };
    const move = (f, t) => { b[t] = b[f]; delete b[f]; nb++; sel = null; dst = new Set(); if (ccWin(b, turn)) { over = true; score[turn]++; msg = `🏆 ${esc(names[turn])} gagne la manche !`; return draw(); } if (nb > 400) { over = true; msg = "🤝 Partie trop longue : égalité."; return draw(); } turn = 1 - turn; msg = ""; draw(); if (vsIA && turn === 1) later(iaPlay, 600); };
    const iaPlay = () => { if (over) return; const ms = ccMoves(b, 1); if (!ms.length) { turn = 0; msg = "L’IA est bloquée."; return draw(); } const L = lvl(); let m; if (L === 0 && Math.random() < .35) m = ms[rand(ms.length)]; else { let bv = -1e9; ms.forEach(x => { const v = ccScore(1, x) + Math.random() * (L === 2 ? .05 : .6); if (v > bv) { bv = v; m = x; } }); } move(m[0], m[1]); };
    c.box.onclick = e => { if (e.target.closest && e.target.closest("[disabled]")) return; if (e.target.closest("[data-n]")) return reset(); if (e.target.closest("[data-f]")) return finishN(c, names, score, "les Dames chinoises");
      if (over || (vsIA && turn === 1)) return; const x = e.target.closest("[data-c]"); if (!x) return; const k = x.dataset.c;
      if (sel && dst.has(k)) return move(sel, k); if (b[k] === turn) { sel = k; const [q, r] = k.split(",").map(Number); dst = ccReach(b, q, r); return draw(); } sel = null; dst = new Set(); draw(); };
    reset();
  });
  reg({ id: "dames-chinoises", name: "Dames chinoises", emoji: "🔴", cat: "Duel", min: 1, max: 2, dp: 1, rules: ["But du jeu : amener ses 10 billes dans le coin opposé de l'étoile.", "À ton tour, déplace une bille d'un trou voisin, ou fais-la sauter par-dessus une bille (la tienne ou celle de l'adversaire).", "Les sauts peuvent s'enchaîner dans le même tour.", "Le premier qui remplit le coin d'en face gagne."] }, ["chinoises", "damechinoise", "dameschinoises", "chinesecheckers", "etoilechinoise"], cc);
  window.__ccx = { ccCells, ccStart, ccReach, ccMoves, ccWin, ccHome };
})();
// ---------- v2.149.0 : nouveaux jeux solo (2048, Démineur, Sudoku, Taquin) — jouables aussi en « défi du jour »
(function () {
  "use strict";
  if (!window.PLAY) return;
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  const norm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const cats = () => [...(window.CAT_CARTES || []), ...(window.CAT_AUTRES || [])];
  const css = `.xp-g{display:grid;gap:4px;margin:10px auto;max-width:360px;touch-action:none;user-select:none}.xp-g [role=button],.xp-g>div{aspect-ratio:1;display:flex;align-items:center;justify-content:center;border-radius:8px;font-weight:800;background:#ffffff18;cursor:pointer}
.xp-k{display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin:8px 0}.xp-k [role=button]{min-width:44px;padding:10px 8px;text-align:center;border-radius:10px;background:#ffffff22;font-weight:700;cursor:pointer;user-select:none}
.xp-sd{display:grid;grid-template-columns:repeat(9,1fr);max-width:380px;margin:10px auto;border:3px solid #e5e7eb;border-radius:6px;overflow:hidden}.xp-sd [role=button]{aspect-ratio:1;display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:700;border:1px solid #ffffff22;cursor:pointer;background:#ffffff0d}
.xp-sd .fx{color:#93c5fd;background:#ffffff1c}.xp-sd .sl{outline:3px solid #fde047;outline-offset:-3px}.xp-sd .bad{color:#f87171}.xp-sd .r3{border-bottom:3px solid #e5e7eb}.xp-sd .c3{border-right:3px solid #e5e7eb}`;
  const styleOnce = () => { if (!document.getElementById("xpcss")) { const s = document.createElement("style"); s.id = "xpcss"; s.textContent = css; document.head.appendChild(s); } };
  const reg = (meta, aliases, run) => { const ex = cats().find(x => aliases.includes(norm(x.name || x.nom))), id = ex ? ex.id : meta.id; if (window.PLAY[id]) return; window.PLAY[id] = run; if (ex) Object.assign(ex, { play: id }); else if (typeof G === "function") G({ ...meta, id }, run); };
  const mkRng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const take = id => { const d = window.__dchal; if (d && d.id === id) { window.__dchal = null; return d; } return null; };
  const wrap = (id, init) => c => { styleOnce(); const timers = [], ds = []; c.onStop(() => { timers.forEach(clearTimeout); ds.forEach(f => f()); });
    const dch = take(id), R = dch ? mkRng(dch.seed) : Math.random, rnd = n => Math.floor(R() * n), fin = r => { if (dch && window.__dchEnd) { try { window.__dchEnd(dch, r); } catch (e) { } } c.end(r); };
    const key = f => { if (document.addEventListener) { document.addEventListener("keydown", f); ds.push(() => document.removeEventListener("keydown", f)); } };
    init(c, { dch, R, rnd, fin, key, later: (f, ms) => timers.push(setTimeout(f, ms)) }); };
  const sec = t0 => Math.max(1, Math.round((Date.now() - t0) / 1000));
  // ================= 2048 =================
  const COL2 = { 0: "#ffffff14", 2: "#eee4da;color:#776e65", 4: "#ede0c8;color:#776e65", 8: "#f2b179", 16: "#f59563", 32: "#f67c5f", 64: "#f65e3b", 128: "#edcf72", 256: "#edcc61", 512: "#edc850", 1024: "#edc53f", 2048: "#edc22e" };
  const g2048 = wrap("2048", (c, X) => {
    let B = Array(16).fill(0), sc = 0, over = false;
    const add = () => { const e = []; B.forEach((v, i) => { if (!v) e.push(i); }); if (e.length) B[e[X.rnd(e.length)]] = X.R() < 0.9 ? 2 : 4; };
    const line = a => { const t = a.filter(Boolean), o = []; let g = 0; for (let i = 0; i < t.length; i++) { if (t[i] === t[i + 1]) { o.push(t[i] * 2); g += t[i] * 2; i++; } else o.push(t[i]); } while (o.length < 4) o.push(0); return [o, g]; };
    const move = d => { let ch = false, gain = 0; const nb = B.slice(); for (let k = 0; k < 4; k++) { const idx = [0, 1, 2, 3].map(j => d < 2 ? k * 4 + j : j * 4 + k); if (d % 2) idx.reverse(); const [o, g] = line(idx.map(i => B[i])); gain += g; idx.forEach((i, j) => { if (nb[i] !== o[j]) ch = true; nb[i] = o[j]; }); } if (!ch) return false; B = nb; sc += gain; add(); return true; };
    const can = () => B.includes(0) || B.some((v, i) => ((i & 3) < 3 && v === B[i + 1]) || (i < 12 && v === B[i + 4]));
    const draw = () => { c.box.innerHTML = `<p class="big" style="text-align:center">Score : <b>${sc}</b> · Meilleure case : ${Math.max(...B)}</p><div class="xp-g" style="grid-template-columns:repeat(4,1fr)">${B.map(v => `<div style="background:${COL2[v] || "#3c3a32;color:#f9f6f2"};font-size:${v > 999 ? 20 : 26}px">${v || ""}</div>`).join("")}</div>
      <div class="xp-k">${["⬅️", "➡️", "⬆️", "⬇️"].map((t, i) => `<div role="button" tabindex="0" data-m="${i}">${t}</div>`).join("")}</div><p style="text-align:center"><button class="btn" data-f="1">🏁 Terminer</button></p><p class="hint" style="text-align:center">Glisse sur la grille, utilise les flèches ou les boutons. Fusionne les cases identiques.</p>`; if (c.box.querySelector) { const g = c.box.querySelector(".xp-g"); if (g && g.addEventListener) { let sx, sy; g.addEventListener("touchstart", e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true }); g.addEventListener("touchend", e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; go(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 0 : 1) : (dy < 0 ? 2 : 3)); sx = null; }, { passive: true }); } } };
    const stop = () => { over = true; draw(); X.fin({ text: `🔢 Partie terminée : ${sc} points`, scores: [sc], win: true }); };
    const go = d => { if (over) return; if (move(d)) { draw(); if (!can()) stop(); } };
    c.box.onclick = e => { const m = e.target.closest && e.target.closest("[data-m]"); if (m) return go(Number(m.dataset.m)); if (e.target.closest && e.target.closest("[data-f]")) { if (!over) stop(); } };
    X.key(e => { const d = { ArrowLeft: 0, ArrowRight: 1, ArrowUp: 2, ArrowDown: 3 }[e.key]; if (d !== undefined && /#\/jouer/.test(location.hash)) { e.preventDefault(); go(d); } });
    add(); add(); draw(); window.__x2048 = { move, line, can, get B() { return B; }, set B(v) { B = v; }, get sc() { return sc; } };
  });
  reg({ id: "2048", name: "2048", emoji: "🔢", cat: "Solo", min: 1, max: 1, dp: 1, solo: true, rules: ["But du jeu : fusionner les cases pour faire le plus de points possible (et atteindre 2048 !).", "Fais glisser toute la grille : les cases avec le même nombre fusionnent et s’additionnent.", "Une nouvelle case 2 ou 4 apparaît après chaque coup. La partie s’arrête quand plus aucun coup n’est possible."], scoring: ["Ton score est la somme de toutes les fusions."], winner: ["Plus ton score est haut, mieux c’est."] }, ["2048"], g2048);
  // ================= DÉMINEUR =================
  const demineur = wrap("demineur", (c, X) => {
    const W = 9, H = 9, M = 10; let mines, rev, flg, started, t0, mode, over;
    const nbs = i => { const r = (i / W) | 0, q = i % W, o = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const y = r + a, x = q + b; if (y >= 0 && y < H && x >= 0 && x < W) o.push(y * W + x); } return o; };
    const cnt = i => nbs(i).filter(j => mines.has(j)).length;
    const init = () => { mines = new Set(); while (mines.size < M) mines.add(X.rnd(W * H)); rev = Array(W * H).fill(false); flg = Array(W * H).fill(false); started = false; mode = false; over = false; draw(); };
    const COLS = ["", "#60a5fa", "#4ade80", "#f87171", "#a78bfa", "#fb923c", "#22d3ee", "#e5e7eb", "#9ca3af"];
    const draw = () => { const left = M - flg.filter(Boolean).length; c.box.innerHTML = `<p class="big" style="text-align:center">💣 ${left} · ⏱️ ${started ? sec(t0) : 0} s</p><div class="xp-g" style="grid-template-columns:repeat(${W},1fr);touch-action:manipulation">${Array.from({ length: W * H }, (_, i) => { const m = mines.has(i); if (rev[i]) { const n = m ? 0 : cnt(i); return `<div style="background:${m ? "#ef4444" : "#ffffff30"};font-size:16px;color:${COLS[n] || "#fff"}">${m ? "💥" : n || ""}</div>`; } if (over && m) return `<div style="font-size:16px">💣</div>`; return `<div role="button" tabindex="0" data-i="${i}" style="font-size:16px;background:#6366f155">${flg[i] ? "🚩" : ""}</div>`; }).join("")}</div>
      <p style="text-align:center"><button class="btn ${mode ? "main" : ""}" data-mode="1">${mode ? "🚩 Mode drapeau : ACTIVÉ" : "👆 Mode drapeau : désactivé"}</button></p><p class="hint" style="text-align:center">Touche une case pour la découvrir. Active le mode drapeau pour marquer une mine.</p>`; };
    const reveal = i => { if (over || rev[i] || flg[i]) return; if (!started) { started = true; t0 = Date.now(); if (mines.has(i)) { mines.delete(i); for (let j = 0; j < W * H; j++) if (j !== i && !mines.has(j)) { mines.add(j); break; } } }
      if (mines.has(i)) { over = true; rev[i] = true; draw(); return X.fin({ text: "💥 Boum ! Tu as touché une mine.", scores: [sec(t0)], low: true, win: false }); }
      const st = [i]; while (st.length) { const k = st.pop(); if (rev[k] || mines.has(k)) continue; rev[k] = true; flg[k] = false; if (cnt(k) === 0) nbs(k).forEach(j => { if (!rev[j]) st.push(j); }); }
      if (rev.filter(Boolean).length === W * H - M) { over = true; draw(); return X.fin({ text: `🎉 Terrain nettoyé en ${sec(t0)} s !`, scores: [sec(t0)], low: true, win: true }); } draw(); };
    c.box.onclick = e => { if (e.target.closest && e.target.closest("[data-mode]")) { mode = !mode; return draw(); } const b = e.target.closest && e.target.closest("[data-i]"); if (!b || over) return; const i = Number(b.dataset.i); if (mode) { if (!rev[i]) { flg[i] = !flg[i]; draw(); } } else reveal(i); };
    window.__xdem = { reveal, get mines() { return mines; }, get rev() { return rev; } }; init();
  });
  reg({ id: "demineur", name: "Démineur", emoji: "💣", cat: "Solo", min: 1, max: 1, dp: 1, solo: true, low: true, rules: ["But du jeu : découvrir toutes les cases sans mine, le plus vite possible.", "Un chiffre indique combien de mines touchent la case (y compris en diagonale).", "Marque les mines avec des drapeaux grâce au bouton « mode drapeau ». Ta première case n’est jamais une mine."], scoring: ["Ton score est le temps en secondes."], winner: ["Tu gagnes si tu nettoies le terrain. Moins de secondes = mieux."] }, ["demineur"], demineur);
  // ================= SUDOKU =================
  const sudoku = wrap("sudoku", (c, X) => {
    const opt = { k: 46 }; let G0, cur, sel, t0, over;
    const gen = () => { const p = a => { const o = a.slice(); for (let i = o.length - 1; i > 0; i--) { const j = X.rnd(i + 1); [o[i], o[j]] = [o[j], o[i]]; } return o; }, bands = p([0, 1, 2]), rows = bands.flatMap(b => p([0, 1, 2]).map(r => b * 3 + r)), cols = p([0, 1, 2]).flatMap(b => p([0, 1, 2]).map(r => b * 3 + r)), dg = p([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      const full = []; rows.forEach(r => cols.forEach(q => full.push(dg[(3 * (r % 3) + ((r / 3) | 0) + q) % 9]))); const rm = new Set(); const ord = p(Array.from({ length: 81 }, (_, i) => i)); for (let i = 0; i < opt.k; i++) rm.add(ord[i]); G0 = full.map((v, i) => rm.has(i) ? 0 : v); cur = G0.slice(); sel = -1; over = false; t0 = Date.now(); };
    const bad = i => { const v = cur[i]; if (!v) return false; const r = (i / 9) | 0, q = i % 9; for (let j = 0; j < 81; j++) { if (j === i || cur[j] !== v) continue; const r2 = (j / 9) | 0, q2 = j % 9; if (r2 === r || q2 === q || (((r2 / 3) | 0) === ((r / 3) | 0) && ((q2 / 3) | 0) === ((q / 3) | 0))) return true; } return false; };
    const setup = () => { c.box.innerHTML = `<h3>🧩 Sudoku</h3><p class="hint">Remplis la grille : chaque chiffre de 1 à 9 une seule fois par ligne, colonne et bloc.</p><div class="xg-opt"><b>Difficulté</b> ${[[38, "Facile"], [46, "Moyen"], [54, "Difficile"]].map(([v, t]) => `<button class="btn ${opt.k === v ? "on" : ""}" data-k="${v}">${t}</button>`).join("")}</div><button class="btn main" data-go="1">▶️ Jouer</button>`; };
    const draw = () => { c.box.innerHTML = `<p class="big" style="text-align:center">⏱️ ${sec(t0)} s</p><div class="xp-sd">${cur.map((v, i) => `<div role="button" tabindex="0" data-i="${i}" class="${G0[i] ? "fx" : ""} ${i === sel ? "sl" : ""} ${bad(i) ? "bad" : ""} ${((i / 9) | 0) % 3 === 2 && i < 72 ? "r3" : ""} ${i % 3 === 2 && i % 9 < 8 ? "c3" : ""}">${v || ""}</div>`).join("")}</div>
      <div class="xp-k">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<div role="button" tabindex="0" data-n="${n}">${n}</div>`).join("")}<div role="button" tabindex="0" data-n="0">⌫</div></div>`; };
    const check = () => { if (cur.every(Boolean) && cur.every((_, i) => !bad(i))) { over = true; draw(); X.fin({ text: `🧩 Sudoku résolu en ${sec(t0)} s !`, scores: [sec(t0)], low: true, win: true }); } };
    const put = n => { if (over || sel < 0 || G0[sel]) return; cur[sel] = n; draw(); check(); };
    c.box.onclick = e => { const t = e.target.closest && e.target.closest.bind(e.target); if (!t) return; const k = t("[data-k]"); if (k) { opt.k = Number(k.dataset.k); return setup(); } if (t("[data-go]")) { gen(); return draw(); } const i = t("[data-i]"); if (i) { sel = Number(i.dataset.i); return draw(); } const n = t("[data-n]"); if (n) put(Number(n.dataset.n)); };
    X.key(e => { if (/^[1-9]$/.test(e.key) && /#\/jouer/.test(location.hash)) put(Number(e.key)); else if ((e.key === "Backspace" || e.key === "Delete") && /#\/jouer/.test(location.hash)) put(0); });
    window.__xsud = { put, get cur() { return cur; }, get G0() { return G0; }, bad, sel: i => { sel = i; }, check }; if (X.dch) { opt.k = 46; gen(); draw(); } else setup();
  });
  reg({ id: "sudoku", name: "Sudoku", emoji: "🧩", cat: "Solo", min: 1, max: 1, dp: 1, solo: true, low: true, rules: ["But du jeu : remplir la grille 9×9 avec les chiffres de 1 à 9.", "Chaque chiffre doit apparaître une seule fois dans chaque ligne, chaque colonne et chaque bloc de 3×3.", "Touche une case vide puis un chiffre. Les doublons s’affichent en rouge."], scoring: ["Ton score est le temps en secondes."], winner: ["Tu gagnes quand la grille est complète et correcte."] }, ["sudoku"], sudoku);
  // ================= TAQUIN =================
  const taquin = wrap("taquin", (c, X) => {
    const opt = { n: 3 }; let T, moves, over;
    const solved = () => T.every((v, i) => v === (i + 1) % (opt.n * opt.n));
    const gen = () => { const n = opt.n; T = Array.from({ length: n * n }, (_, i) => (i + 1) % (n * n)); let e = n * n - 1, last = -1; for (let k = 0; k < 120 * n; k++) { const r = (e / n) | 0, q = e % n, o = []; if (r > 0) o.push(e - n); if (r < n - 1) o.push(e + n); if (q > 0) o.push(e - 1); if (q < n - 1) o.push(e + 1); const ch = o.filter(x => x !== last), t = ch[X.rnd(ch.length)]; T[e] = T[t]; T[t] = 0; last = e; e = t; } if (solved()) return gen(); moves = 0; over = false; };
    const setup = () => { c.box.innerHTML = `<h3>🔲 Taquin</h3><p class="hint">Remets les tuiles dans l’ordre en les faisant glisser dans la case vide.</p><div class="xg-opt"><b>Taille</b> ${[3, 4].map(v => `<button class="btn ${opt.n === v ? "on" : ""}" data-k="${v}">${v}×${v}</button>`).join("")}</div><button class="btn main" data-go="1">▶️ Jouer</button>`; };
    const draw = () => { const n = opt.n; c.box.innerHTML = `<p class="big" style="text-align:center">Coups : <b>${moves}</b></p><div class="xp-g" style="grid-template-columns:repeat(${n},1fr)">${T.map((v, i) => v ? `<div role="button" tabindex="0" data-i="${i}" style="font-size:${n === 3 ? 30 : 24}px;background:#6366f1aa">${v}</div>` : `<div style="background:transparent"></div>`).join("")}</div>`; };
    c.box.onclick = e => { const t = e.target.closest && e.target.closest.bind(e.target); if (!t) return; const k = t("[data-k]"); if (k) { opt.n = Number(k.dataset.k); return setup(); } if (t("[data-go]")) { gen(); return draw(); } const b = t("[data-i]"); if (!b || over) return; const n = opt.n, i = Number(b.dataset.i), z = T.indexOf(0), same = Math.abs(i - z) === n || (Math.abs(i - z) === 1 && ((i / n) | 0) === ((z / n) | 0)); if (!same) return; T[z] = T[i]; T[i] = 0; moves++; draw(); if (solved()) { over = true; X.fin({ text: `🔲 Résolu en ${moves} coups !`, scores: [moves], low: true, win: true }); } };
    window.__xtaq = { get T() { return T; }, solved }; if (X.dch) { opt.n = 3; gen(); draw(); } else setup();
  });
  reg({ id: "taquin", name: "Taquin", emoji: "🔲", cat: "Solo", min: 1, max: 1, dp: 1, solo: true, low: true, rules: ["But du jeu : ranger les tuiles dans l’ordre, de 1 jusqu’à la dernière, la case vide en bas à droite.", "Touche une tuile voisine de la case vide pour la faire glisser.", "Choisis une grille 3×3 (facile) ou 4×4 (difficile)."], scoring: ["Ton score est le nombre de coups."], winner: ["Tu gagnes quand toutes les tuiles sont rangées. Moins de coups = mieux."] }, ["taquin", "puzzle"], taquin);
})();

// ---------- v2.139.1 : accessibilité clavier des plateaux de jeu
(function () { document.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target && e.target.matches && e.target.matches("[role=button][tabindex]") && e.target.closest(".c4wrap,.xg-ttt,.xg-chk,.xg-sea,.xg-mm,.xg-pal,.xh-dice,.xh-tab,.xh-hand,.xh-bg,.xh-side")) { e.preventDefault(); e.target.click(); } }); })();
