-- ═══════════════════════════════════════════════════════════════════════════
-- BASELINE — RLS activé même en mono-utilisateur (§1.2)
-- Toutes les tables sont verrouillées ; seul un utilisateur authentifié lit
-- et écrit. La clé `anon` seule ne donne accès à rien.
-- ═══════════════════════════════════════════════════════════════════════════

-- Les migrations ne tournent pas sous le rôle `postgres` : les privilèges par
-- défaut de Supabase ne s'appliquent pas aux objets créés ici. On accorde
-- explicitement, sinon même `service_role` se prend un « permission denied ».
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables    in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;
grant all on all functions in schema public to anon, authenticated, service_role;

-- L'accès effectif reste décidé par les politiques ci-dessous : `anon` a le
-- privilège SQL mais aucune politique, donc ne lit rien. `service_role`
-- contourne RLS — il n'est utilisé que côté serveur (seed, cron).
do $$
declare t text;
begin
  foreach t in array array[
    'athlete_profile','hr_zone','body_scan','circumference','test_setup',
    'isometric_test','jump_test','aerobic_test','vitals_daily','nutrition_daily',
    'training_session','exercise_set','recovery_log','supplement_log',
    'hockey_game','hockey_period','hockey_shift','alert','adherence_log'
  ]
  loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy %I on %I for all to authenticated using (true) with check (true)',
      t || '_authenticated_all', t
    );
  end loop;
end $$;
