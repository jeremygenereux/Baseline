-- ═══════════════════════════════════════════════════════════════════════════
-- BASELINE v0.2 — couche générique des mesures Apple Santé
-- ═══════════════════════════════════════════════════════════════════════════
--
-- Apple exporte une centaine de types. Leur donner à chacun une colonne du §3
-- demanderait une migration par type et finirait par tordre le schéma pour des
-- mesures dont aucune règle ne se sert.
--
-- Deux couches, donc, et le partage est explicite :
--
--   `health_daily`  — l'archive. Tout ce qu'Apple a donné, tel quel.
--   `vitals_daily`, `nutrition_daily` — ce que les moteurs du §4 jugent.
--
-- L'import écrit les deux. Les tables du §3 restent la référence pour le HRI
-- et les alertes ; `health_daily` est ce qu'on explore.

create table health_metric (
  key       text primary key,
  label     text not null,
  unit      text not null default '',
  category  text not null,
  agg       text not null,
  decimals  int not null default 1,
  note      text
);

create table health_daily (
  measured_on date not null,
  metric      text not null references health_metric(key) on delete cascade,
  value       numeric not null,
  samples     int,
  sources     text[] not null default '{}',
  primary key (measured_on, metric)
);
create index on health_daily (metric, measured_on desc);

-- ─────────────────────────────────────────────────────────────
-- Sommeil, nuit par nuit
-- ─────────────────────────────────────────────────────────────
-- Le sommeil ne tient pas dans une valeur quotidienne : ce sont des phases,
-- et l'heure du coucher compte autant que la durée.
create table sleep_night (
  night_on      date primary key,        -- le matin où la nuit se termine
  total_min     int not null,
  core_min      int not null default 0,
  deep_min      int not null default 0,
  rem_min       int not null default 0,
  awake_min     int not null default 0,
  in_bed_min    int not null default 0,
  bedtime_hour  numeric(4,2),            -- heure locale décimale : 23,5 = 23 h 30
  wake_hour     numeric(4,2),
  segments      int not null default 0,
  source        text
);

-- ─────────────────────────────────────────────────────────────
-- Séances
-- ─────────────────────────────────────────────────────────────
-- Les `<Workout>` d'Apple ne sont pas des `<Record>` : ils portent leurs
-- statistiques dans des balises imbriquées. Ils méritent leur propre table —
-- une séance a une durée, une distance et une intensité, pas une valeur.
create table health_workout (
  id           uuid primary key default gen_random_uuid(),
  started_at   timestamptz not null,
  ended_at     timestamptz not null,
  activity     text not null,
  duration_min numeric(7,1) not null,
  distance_km  numeric(8,3),
  energy_kcal  numeric(7,1),
  avg_hr       int,
  max_hr       int,
  source       text,
  -- Un réimport ne doit pas dupliquer une séance déjà connue.
  unique (started_at, activity, source)
);
create index on health_workout (started_at desc);

alter table health_metric   enable row level security;
alter table health_daily    enable row level security;
alter table sleep_night     enable row level security;
alter table health_workout  enable row level security;

grant select, insert, update, delete on health_metric  to service_role;
grant select, insert, update, delete on health_daily   to service_role;
grant select, insert, update, delete on sleep_night    to service_role;
grant select, insert, update, delete on health_workout to service_role;
