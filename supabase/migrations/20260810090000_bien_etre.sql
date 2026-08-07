-- ═══════════════════════════════════════════════════════════════════════════
-- BASELINE v0.3 — bien-être mental (WHO-5)
--
-- Le bilan hebdomadaire demande un état mental au même titre qu'une tension :
-- mesuré par un instrument nommé, pas par une humeur en texte libre. Le WHO-5
-- (OMS, 1998) tient en cinq questions, se score de 0 à 100, et possède des
-- seuils publiés — c'est l'échelle la plus courte qui ait été validée.
--
-- Table de SAISIE MANUELLE : écrite par un humain, jamais par une machine —
-- même invariant que vitals_daily (voir lib/metrics/registry.ts).
-- ═══════════════════════════════════════════════════════════════════════════

create table wellbeing_entry (
  measured_on date primary key,

  -- Les cinq réponses, sur l'échelle officielle 0-5
  -- (0 = à aucun moment … 5 = tout le temps).
  who5_q1 smallint not null check (who5_q1 between 0 and 5),
  who5_q2 smallint not null check (who5_q2 between 0 and 5),
  who5_q3 smallint not null check (who5_q3 between 0 and 5),
  who5_q4 smallint not null check (who5_q4 between 0 and 5),
  who5_q5 smallint not null check (who5_q5 between 0 and 5),

  -- Score brut × 4 → 0-100. Stocké plutôt que recalculé à la lecture : c'est
  -- lui que les séries lisent, et une formule qui changerait ne doit pas
  -- réécrire l'histoire.
  who5_score smallint not null check (who5_score between 0 and 100),

  notes text,
  created_at timestamptz not null default now()
);

comment on table wellbeing_entry is
  'Bien-être mental WHO-5. Saisie MANUELLE uniquement — jamais écrite par un '
  'import. Le score vaut somme(q1..q5) × 4 ; sous 52, l''OMS parle de '
  'bien-être faible.';

alter table wellbeing_entry enable row level security;

create policy wellbeing_entry_authenticated_all on wellbeing_entry
  for all to authenticated using (true) with check (true);

-- Les grands privilèges par défaut du schéma datent d'avant cette table :
-- chaque table créée depuis se les donne explicitement.
grant all on table wellbeing_entry to anon, authenticated, service_role;
