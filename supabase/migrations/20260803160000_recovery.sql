-- ═══════════════════════════════════════════════════════════════════════════
-- BASELINE v0.2 — module Récupération
--
-- `recovery_log` existe depuis le §3.5 mais n'a jamais eu de source de saisie.
-- Les règles SAUNA_CONFLICT, PBM_ORDER et SPA_TEMP (§4.2) sont écrites et
-- testées depuis l'étape 4 et restaient muettes faute de données.
-- ═══════════════════════════════════════════════════════════════════════════

alter table recovery_log
  -- Le booléen `hypervolt` ne disait ni combien de temps ni quand : la durée
  -- et l'instant sont ce qui permet de situer la séance dans la soirée.
  add column hypervolt_min  int,
  add column hypervolt_at   timestamptz,
  add column sauna_rounds   int,
  add column pbm_distance_cm int,
  add column notes          text,
  add column created_at     timestamptz not null default now();

comment on column recovery_log.sauna_at is
  'Instant de la séance. Requis par SAUNA_CONFLICT : la règle mesure l''écart '
  'avec la fin de la dernière séance de résistance.';
comment on column recovery_log.pbm_at is
  'Requis par PBM_ORDER : la lumière rouge doit précéder le spa.';

-- L'heure de coucher habituelle situe le spa dans la soirée. Le §4.2 vise
-- 1 à 2 h avant le coucher ; sans cette référence, on ne peut pas le dire.
alter table athlete_profile
  add column habitual_bedtime time;

-- Le panneau et les protocoles utilisés, pour ne pas ressaisir à chaque fois.
create table recovery_preset (
  id          uuid primary key default gen_random_uuid(),
  modality    text not null check (modality in ('sauna','spa','pbm','hypervolt','mobility')),
  label       text not null,
  duration_min int,
  temp_c      numeric(4,1),
  target      text,
  distance_cm int,
  active      boolean not null default true,
  unique (modality, label)
);

alter table recovery_preset enable row level security;
create policy recovery_preset_authenticated_all on recovery_preset
  for all to authenticated using (true) with check (true);
grant all on table recovery_preset to anon, authenticated, service_role;

-- Repères de départ, tirés des messages du §4.2.
insert into recovery_preset (modality, label, duration_min, temp_c, target, distance_cm)
values
  ('spa',       'Spa 40 °C',              18, 40.0, null, null),
  ('sauna',     'Sauna',                  20, 80.0, null, null),
  ('pbm',       'Rouge G4 — corps entier', 10, null, 'corps_entier', 30),
  ('pbm',       'Rouge G4 — genoux',      10, null, 'genoux', 15),
  ('hypervolt', 'Hypervolt 3',             8, null, null, null),
  ('mobility',  'Mobilité',               15, null, null, null)
on conflict (modality, label) do nothing;
