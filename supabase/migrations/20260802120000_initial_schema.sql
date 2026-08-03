-- ═══════════════════════════════════════════════════════════════════════════
-- BASELINE v0.1 — schéma initial (§3 de BaseLine_Spec_MVP.md)
-- ═══════════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- Postgres n'autorise pas de sous-requête dans une colonne générée.
-- On passe par une fonction immutable (voir jump_test.best_cm, §3.4).
create or replace function array_max_numeric(arr numeric[])
returns numeric
language sql
immutable
as $$ select max(v) from unnest(arr) as v $$;

-- ─────────────────────────────────────────────────────────────
-- §3.1 Profil et référentiels
-- ─────────────────────────────────────────────────────────────

create table athlete_profile (
  id              uuid primary key default gen_random_uuid(),
  full_name       text not null,
  dob             date not null,
  height_cm       numeric(5,1) not null,
  hr_max          int,                    -- 193, mesuré au CPET (pas 220-âge)
  hr_rest_base    int,                    -- baseline glissant 28 j
  vt1_hr          int,                    -- seuil ventilatoire ~157 bpm
  z2_ceiling_hr   int,                    -- plafond strict Z2 = 135
  vo2max_lab      numeric(4,1),           -- 47.7 (CPET UdeS 2024-12-03)
  vo2max_lab_date date,
  vo2max_lab_abs  int,                    -- 2969 mL/min ← critique, voir §4.3
  hr_max_is_default boolean not null default false,  -- avertissement permanent §6.5
  created_at      timestamptz default now()
);

-- Zones FC dérivées, recalculées si hr_max change
create table hr_zone (
  id         serial primary key,
  zone       text not null,               -- 'Z1'..'Z5'
  hr_min     int not null,
  hr_max     int not null,
  purpose    text,
  unique (zone)
);

-- ─────────────────────────────────────────────────────────────
-- §3.2 Composition corporelle
-- ─────────────────────────────────────────────────────────────

create table body_scan (
  id              uuid primary key default gen_random_uuid(),
  measured_at     timestamptz not null,
  weight_kg       numeric(5,2) not null,
  fat_pct         numeric(4,1),
  fat_mass_kg     numeric(5,2),
  muscle_mass_kg  numeric(5,2),
  bone_mass_kg    numeric(5,2),
  water_pct       numeric(4,1),
  -- segmentaire (Withings Body Scan 2)
  muscle_trunk_kg numeric(5,2),
  muscle_arm_l_kg numeric(5,2),
  muscle_arm_r_kg numeric(5,2),
  muscle_leg_l_kg numeric(5,2),
  muscle_leg_r_kg numeric(5,2),
  fat_trunk_kg    numeric(5,2),
  fat_arm_l_kg    numeric(5,2),
  fat_arm_r_kg    numeric(5,2),
  fat_leg_l_kg    numeric(5,2),
  fat_leg_r_kg    numeric(5,2),
  source          text not null default 'withings',
  unique (measured_at)
);
create index on body_scan (measured_at desc);

create table circumference (
  id          uuid primary key default gen_random_uuid(),
  measured_on date not null,
  site        text not null,   -- 'bras_contracte_d','poitrine','taille','cuisse_g','mollet_d'...
  value_cm    numeric(5,1) not null,
  unique (measured_on, site)
);

-- ─────────────────────────────────────────────────────────────
-- §3.3 Force isométrique — le cœur
-- ─────────────────────────────────────────────────────────────

create table test_setup (
  id             uuid primary key default gen_random_uuid(),
  test_type      text not null,        -- 'imtp','knee_ext','hip_add','hip_abd'
  label          text not null,        -- 'IMTP-A' (repère gaffer)
  cable_length   text,                 -- valeur affichée par le Voltra
  anchor_height  text,
  foot_position  text,
  joint_angles   text,                 -- 'genou 135° / hanche 145°'
  photo_url      text,
  active         boolean default true,
  created_at     timestamptz default now()
);

create table isometric_test (
  id               uuid primary key default gen_random_uuid(),
  performed_at     timestamptz not null,
  test_type        text not null,      -- 'imtp','knee_ext','hip_add','hip_abd'
  side             text not null,      -- 'bilateral','left','right'
  attempt_no       int not null,
  setup_id         uuid references test_setup(id),
  -- métriques brutes du Voltra
  peak_force_n     numeric(7,2) not null,
  rfd_100ms        numeric(9,2),
  time_to_peak_s   numeric(6,3),
  impulse_100ms    numeric(7,2),
  relative_force_pct numeric(5,1),
  test_duration_s  int,                -- 10 ou 15
  bodyweight_kg    numeric(5,2),       -- poids saisi DANS l'appareil
  -- validité (calculée par le moteur, §5)
  is_valid         boolean,
  validity_flags   text[],
  notes            text
);
create index on isometric_test (performed_at desc, test_type, side);

-- ─────────────────────────────────────────────────────────────
-- §3.4 Saut, aérobie, vitaux, nutrition
-- ─────────────────────────────────────────────────────────────

create table jump_test (
  id            uuid primary key default gen_random_uuid(),
  performed_at  timestamptz not null,
  protocol      text not null default 'CMJ',   -- 'CMJ','SJ','DJ'
  attempts_cm   numeric(4,1)[] not null,
  best_cm       numeric(4,1) generated always as (array_max_numeric(attempts_cm)) stored,
  source        text default 'myjumplab'
);
create index on jump_test (performed_at desc);

create table aerobic_test (
  id                uuid primary key default gen_random_uuid(),
  performed_at      timestamptz not null,
  protocol          text not null,     -- 'leger20m','30-15ift','cpet','field'
  bodyweight_kg     numeric(5,2) not null,
  stage_reached     numeric(4,1),
  vo2max_rel        numeric(4,1),      -- mL/kg/min
  vo2max_abs        int generated always as
                      (round(vo2max_rel * bodyweight_kg)::int) stored,  -- ← §4.3
  -- Un CPET mesure l'absolu directement (2969 mL/min). Le recalculer depuis un
  -- relatif arrondi donnerait 2972 et fausserait la décomposition du §4.3.
  vo2max_abs_measured int,
  vift_kmh          numeric(4,1),
  hr_max_observed   int,
  rq_max            numeric(4,2),
  temp_c            numeric(4,1),
  surface           text,
  is_valid          boolean,
  validity_flags    text[],
  notes             text
);
create index on aerobic_test (performed_at desc);

create table vitals_daily (
  measured_on     date primary key,
  hrv_rmssd       numeric(5,1),
  rhr             int,
  recovery_pct    int,
  sleep_score     int,
  sleep_total_min int,
  deep_sleep_min  int,
  steps           int,
  bp_systolic     int,
  bp_diastolic    int,
  illness         boolean not null default false,  -- requis par HRV_REBOUND (§4.2)
  source          text default 'bevel'
);

create table nutrition_daily (
  measured_on  date primary key,
  kcal         int,
  protein_g    numeric(6,1),
  carbs_g      numeric(6,1),
  fat_g        numeric(6,1),
  source       text default 'bevel'
);

-- ─────────────────────────────────────────────────────────────
-- §3.5 Entraînement et récupération
-- ─────────────────────────────────────────────────────────────

create table training_session (
  id            uuid primary key default gen_random_uuid(),
  performed_at  timestamptz not null,
  modality      text not null,   -- 'resistance','z2','hiit','power','swim','walk','mobility','sauna'
  split         text,            -- 'upper','lower','arms_delts','full_body'
  duration_min  int,
  rir_target    int,
  rpe           int,
  volume_load   numeric(9,1),    -- Σ (charge × reps)
  location      text,            -- 'home_gym','world_gym','aqua_complexe'
  completed     boolean default true,
  calendar_uid  text,            -- lien vers l'événement iCal
  notes         text
);
create index on training_session (performed_at desc);

create table exercise_set (
  id           uuid primary key default gen_random_uuid(),
  session_id   uuid references training_session(id) on delete cascade,
  exercise     text not null,
  set_no       int not null,
  weight_kg    numeric(6,2),
  reps         int,
  rir          int,
  equipment    text             -- 'voltra','barbell','dumbbell','leg_press','bands'
);
create index on exercise_set (session_id);

create table recovery_log (
  performed_on date primary key,
  sauna_min    int,
  sauna_temp_c int,
  sauna_at     timestamptz,     -- requis par SAUNA_CONFLICT (§4.2)
  spa_min      int,
  spa_temp_c   numeric(4,1),
  spa_at       timestamptz,     -- requis par PBM_ORDER (§4.2)
  pbm_min      int,
  pbm_target   text,
  pbm_at       timestamptz,
  hypervolt    boolean default false,
  mobility_min int
);

create table supplement_log (
  id           uuid primary key default gen_random_uuid(),
  taken_on     date not null,
  item         text not null,
  dose         numeric(8,2),
  unit         text,            -- 'mg','mcg','IU','g'
  time_of_day  text             -- 'am','pm'
);
create index on supplement_log (taken_on desc);

-- ─────────────────────────────────────────────────────────────
-- §3.6 Hockey — calqué sur le fichier Numbers
-- ─────────────────────────────────────────────────────────────

create table hockey_game (
  id             text primary key,          -- 'IMU-B-H2026-S06'
  played_on      date not null,
  start_time     timestamptz,
  league         text,                      -- 'Intra-Muros'
  season         text,                      -- 'Hiver 2026'
  calibre        text,                      -- 'B'
  week_no        int,
  venue          text,
  surface        text,
  city           text,
  team_home      text,
  team_away      text,
  score_home     int,
  score_away     int,
  is_home        boolean,
  video_url      text                       -- source des timestamps YT
);

create table hockey_period (
  id            uuid primary key default gen_random_uuid(),
  game_id       text references hockey_game(id) on delete cascade,
  label         text not null,              -- 'Échauffement','1re Période','Entracte',...
  seq           int not null,
  yt_start_s    int,
  yt_end_s      int,
  duration_s    int,
  clock_time    timestamptz,
  mpp_s         int,                        -- minutes par période
  score_home    int,
  score_away    int
);
create index on hockey_period (game_id, seq);

create table hockey_shift (
  id                uuid primary key default gen_random_uuid(),
  game_id           text references hockey_game(id) on delete cascade,
  period_label      text,
  shift_no          int,
  ht_id             int,                    -- identifiant HT séquentiel
  start_time        timestamptz,
  end_time          timestamptz,
  duration_s        int,
  rest_s            int,
  time_oz_s         int,                    -- zone offensive
  time_dz_s         int,                    -- zone défensive
  -- box score
  goals             int default 0,
  assists           int default 0,
  points            int default 0,
  sog               int default 0,
  blocks            int default 0,
  passes_attempted  int default 0,
  passes_completed  int default 0,
  hits              int default 0,
  giveaways         int default 0,
  team_gf           int default 0,          -- hors avantage numérique
  team_ga           int default 0,
  plus_minus        int default 0,
  bodychecks        int default 0,
  pim_s             int default 0,
  manpower          text,                   -- 'Égalité','Avantage','Désavantage'
  -- charge physique
  distance_m        numeric(7,2),
  avg_speed_kmh     numeric(5,2),
  max_speed_kmh     numeric(5,2),
  explosivity_index numeric(6,2),           -- Vmax / durée
  hr_min            int,
  hr_max            int,
  hr_amplitude      int,
  calories          int,
  -- provenance
  yt_start_s        int,
  yt_end_s          int,
  highlight         boolean default false,
  observation       text
);
create index on hockey_shift (game_id, ht_id);

-- ─────────────────────────────────────────────────────────────
-- §3.7 Alertes et adhérence
-- ─────────────────────────────────────────────────────────────

create table alert (
  id            uuid primary key default gen_random_uuid(),
  raised_on     date not null,
  rule_id       text not null,
  severity      text not null,        -- 'red','amber','info','positive'
  title         text not null,
  body          text,
  metric_value  numeric,
  threshold     numeric,
  source_ref    text,                 -- référence scientifique si applicable
  acknowledged  boolean default false,
  unique (raised_on, rule_id)
);
create index on alert (raised_on desc);

create table adherence_log (
  logged_on       date primary key,
  main_session    boolean default false,   -- 3 pts
  cardio          boolean default false,   -- 2 pts
  steps_target    boolean default false,   -- 2 pts
  sleep_target    boolean default false,   -- 2 pts
  recovery        boolean default false,   -- 1 pt
  supplements     boolean default false,   -- 1 pt
  score           int generated always as (
                    (case when main_session then 3 else 0 end) +
                    (case when cardio       then 2 else 0 end) +
                    (case when steps_target then 2 else 0 end) +
                    (case when sleep_target then 2 else 0 end) +
                    (case when recovery     then 1 else 0 end) +
                    (case when supplements  then 1 else 0 end)
                  ) stored
);
