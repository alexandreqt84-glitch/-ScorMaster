-- ScoreMaster : tables des comptes joueurs. À coller dans Supabase > SQL Editor > Run (peut être relancé sans risque, même si les tables existent déjà).

create table if not exists public.parties (
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (owner, id)
);
create table if not exists public.reglages (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  entries jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists public.profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  pseudo text not null,
  avatar text,
  stats jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- ACCÈS À L'API : depuis 2026, Supabase n'expose plus automatiquement les nouvelles tables de « public » (erreur 42501 « permission denied for table »).
-- Il faut donc donner le droit d'accès explicitement. Les policies ci-dessous (RLS) restent là pour que chacun ne voie / ne modifie que ce qu'il a le droit.
-- L'appli n'utilise que des joueurs CONNECTÉS (authenticated) : on ne donne RIEN à « anon » (visiteurs non connectés).
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on table public.parties, public.reglages, public.profiles to authenticated, service_role;
revoke all on table public.parties, public.reglages, public.profiles from anon;

alter table public.parties  enable row level security;
alter table public.reglages enable row level security;
alter table public.profiles enable row level security;

-- chacun ne modifie que SES parties et SES réglages (les réglages restent privés)
drop policy if exists "parties perso"  on public.parties;
drop policy if exists "parties lisibles" on public.parties;
drop policy if exists "reglages perso" on public.reglages;
create policy "parties perso"  on public.parties  for all to authenticated using (owner = auth.uid())   with check (owner = auth.uid());
create policy "reglages perso" on public.reglages for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- le classement général est lisible par tous les joueurs connectés ; chacun ne modifie que son profil
drop policy if exists "profils lisibles" on public.profiles;
drop policy if exists "profil perso"     on public.profiles;
create policy "profils lisibles" on public.profiles for select to authenticated using (true);
create policy "profil perso"     on public.profiles for all    to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- profils des autres joueurs : toutes les parties sont LISIBLES par les joueurs connectés (lecture seule ; on ne peut écrire que les siennes)
create policy "parties lisibles" on public.parties for select to authenticated using (true);

-- ============ BANNISSEMENTS (v2.17.0) : à relancer après la mise à jour (sans risque) ============
-- 1) Qui est admin : une seule fois, à la main dans le SQL Editor (l'appli te montre ta ligne toute prête dans Mode admin > Bannis) :
--      insert into public.admins (user_id) values ('TON-UUID') on conflict do nothing;
create table if not exists public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
create table if not exists public.bans (
  user_id uuid primary key references auth.users(id) on delete cascade,
  pseudo text, reason text, banned_at timestamptz not null default now()
);
grant select on table public.admins to authenticated, service_role;
grant select, insert, update, delete on table public.bans to authenticated, service_role;
revoke all on table public.admins, public.bans from anon;
alter table public.admins enable row level security;
alter table public.bans   enable row level security;

create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public
  as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;
create or replace function public.is_banned(uid uuid) returns boolean language sql stable security definer set search_path = public
  as $$ select exists (select 1 from public.bans where user_id = uid) $$;
grant execute on function public.is_admin(), public.is_banned(uuid) to authenticated, service_role;

drop policy if exists "admins voir soi" on public.admins;
drop policy if exists "bans lisibles"   on public.bans;
drop policy if exists "bans admin"      on public.bans;
create policy "admins voir soi" on public.admins for select to authenticated using (user_id = auth.uid());
create policy "bans lisibles"   on public.bans   for select to authenticated using (true);
create policy "bans admin"      on public.bans   for all    to authenticated using (public.is_admin()) with check (public.is_admin());

-- un joueur banni ne peut plus ÉCRIRE (parties, réglages, profil) et disparaît du classement et des parties lisibles par les autres
drop policy if exists "parties perso"    on public.parties;
drop policy if exists "reglages perso"   on public.reglages;
drop policy if exists "profil perso"     on public.profiles;
drop policy if exists "profils lisibles" on public.profiles;
drop policy if exists "parties lisibles" on public.parties;
create policy "parties perso"    on public.parties  for all to authenticated using (owner = auth.uid())   with check (owner = auth.uid()   and not public.is_banned(auth.uid()));
create policy "reglages perso"   on public.reglages for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and not public.is_banned(auth.uid()));
create policy "profil perso"     on public.profiles for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and not public.is_banned(auth.uid()));
create policy "profils lisibles" on public.profiles for select to authenticated using (not public.is_banned(user_id));
create policy "parties lisibles" on public.parties  for select to authenticated using (not public.is_banned(owner));

-- ============ SÉCURITÉ (v2.19.0) : limites de taille et pseudos propres (relançable sans risque) ============
-- Un joueur malveillant peut écrire directement dans l'API avec sa propre clé : la base refuse donc les données énormes ou piégées.
-- « not valid » = les lignes déjà présentes ne sont pas vérifiées, seules les nouvelles écritures le sont.
do $$ begin
  begin alter table public.parties  add constraint parties_taille  check (pg_column_size(data) < 200000 and char_length(id) between 1 and 80) not valid; exception when duplicate_object then null; end;
  begin alter table public.reglages add constraint reglages_taille check (pg_column_size(entries) < 2000000) not valid; exception when duplicate_object then null; end;
  begin alter table public.profiles add constraint profiles_pseudo  check (char_length(pseudo) between 1 and 30 and pseudo !~ '[<>"]') not valid; exception when duplicate_object then null; end;
  alter table public.profiles drop constraint if exists profiles_taille;   -- v2.21 : la vignette de photo (quelques Ko) est dans stats
  begin alter table public.profiles add constraint profiles_taille  check (pg_column_size(stats) < 40000 and char_length(coalesce(avatar, '')) < 16) not valid; exception when duplicate_object then null; end;
  begin alter table public.bans     add constraint bans_texte      check (char_length(coalesce(reason, '')) <= 200 and char_length(coalesce(pseudo, '')) <= 60) not valid; exception when duplicate_object then null; end;
end $$;
-- Deux joueurs ne peuvent pas avoir le même pseudo (même en changeant les majuscules) : empêche de se faire passer pour un autre.
-- Si des doublons existent déjà, l'index n'est pas créé : un message s'affiche (corrige les doublons puis relance).
do $$ begin
  create unique index if not exists profiles_pseudo_uq on public.profiles (lower(pseudo));
exception when unique_violation then raise notice 'Pseudos en double : index non créé. Renomme ou supprime les doublons puis relance ce script.';
end $$;
-- À régler dans le tableau de bord Supabase (pas possible en SQL) : Authentication › Rate Limits (limiter les inscriptions),
-- Authentication › Attack Protection (CAPTCHA si tu as beaucoup d'inscriptions abusives).

-- ============ VISITEURS (v2.20.0) : qui a ouvert le site (comptes ET visiteurs sans compte), visible seulement par l'admin ============
-- Pas de serveur : chaque appareil appelle la fonction ping_visit() une fois par session. Les visiteurs n'ont AUCUN accès direct à la table.
create table if not exists public.visiteurs (
  vid text primary key,
  user_id uuid references auth.users(id) on delete set null,
  pseudo text, dev text, ua text, ip text,
  first timestamptz not null default now(),
  last  timestamptz not null default now(),
  n int not null default 1,
  banned boolean not null default false,
  reason text
);
alter table public.visiteurs enable row level security;
grant select, update, delete on table public.visiteurs to authenticated, service_role;
revoke all on table public.visiteurs from anon;
drop policy if exists "visiteurs admin" on public.visiteurs;
create policy "visiteurs admin" on public.visiteurs for all to authenticated using (public.is_admin()) with check (public.is_admin());

create or replace function public.ping_visit(p_vid text, p_dev text default null) returns json
language plpgsql security definer set search_path = public as $$
declare
  h json := nullif(current_setting('request.headers', true), '')::json;
  v_ip text := left(coalesce(trim(split_part(coalesce(h->>'x-forwarded-for', ''), ',', 1)), ''), 64);
  v_ua text := left(coalesce(h->>'user-agent', ''), 160);
  v_uid uuid := auth.uid();
  v_ps text; r public.visiteurs%rowtype;
begin
  if p_vid is null or p_vid !~ '^[A-Za-z0-9_-]{8,40}$' then return json_build_object('ok', false); end if;
  if v_uid is not null then select pseudo into v_ps from public.profiles where user_id = v_uid; end if;
  select * into r from public.visiteurs where vid = p_vid;
  if not found then
    -- anti-remplissage : au plus 20 nouveaux appareils par heure et par adresse IP
    if v_ip <> '' and (select count(*) from public.visiteurs where ip = v_ip and first > now() - interval '1 hour') >= 20 then return json_build_object('ok', false); end if;
    insert into public.visiteurs (vid, user_id, pseudo, dev, ua, ip) values (p_vid, v_uid, left(v_ps, 30), left(regexp_replace(coalesce(p_dev, ''), '[<>"]', '', 'g'), 40), regexp_replace(v_ua, '[<>"]', '', 'g'), v_ip)
      returning * into r;
  else
    update public.visiteurs set last = now(), n = n + case when r.last < now() - interval '30 minutes' then 1 else 0 end,
      user_id = coalesce(v_uid, user_id), pseudo = coalesce(left(v_ps, 30), pseudo), ip = case when v_ip <> '' then v_ip else ip end,
      dev = coalesce(nullif(left(regexp_replace(coalesce(p_dev, ''), '[<>"]', '', 'g'), 40), ''), dev), ua = regexp_replace(v_ua, '[<>"]', '', 'g')
      where vid = p_vid returning * into r;
  end if;
  return json_build_object('ok', true, 'banned', (r.banned or (v_uid is not null and public.is_banned(v_uid))), 'reason', coalesce(r.reason, (select reason from public.bans where user_id = v_uid), ''));
end $$;
revoke all on function public.ping_visit(text, text) from public;
grant execute on function public.ping_visit(text, text) to anon, authenticated, service_role;
