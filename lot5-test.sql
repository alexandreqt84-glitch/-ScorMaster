-- Test du lot 5 sur un Postgres de test (pas sur Supabase). Il faut d'abord un faux schéma auth (auth.users, auth.identities, auth.uid()) et les rôles anon / authenticated / service_role,
-- puis : psql -f supabase.sql (deux fois de suite, sans erreur), puis ce fichier. Attendu : e-mail changé, 2e signalement du même joueur refusé en 24 h, B ne voit pas les signalements de A.
insert into auth.users(id,email,email_confirmed_at) values ('11111111-1111-1111-1111-111111111111','a@scoremaster.app',now()),('22222222-2222-2222-2222-222222222222','b@scoremaster.app',now());
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select set_recovery_email('  Alex.QT@Gmail.com ');
insert into signalements(cible,motif,type,detail) values ('22222222-2222-2222-2222-222222222222','Triche','joueur','détail');
insert into signalements(cible,motif) values ('22222222-2222-2222-2222-222222222222','Spam');   -- doit échouer (déjà signalé aujourd'hui)
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select count(*) from signalements;                                                              -- doit donner 0
