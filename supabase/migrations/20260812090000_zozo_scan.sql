-- ═══════════════════════════════════════════════════════════════════════════
-- BASELINE v0.4 — les scans ZOZO importés
--
-- ZOZO Fit exporte un CSV par compte : un scan par ligne, avec le poids, le
-- gras estimé et quinze circonférences. C'est une TABLE MACHINE — l'import y
-- écrit, jamais l'humain. La table `circumference` (saisie manuelle) prime
-- dans la cascade, comme `body_scan` prime sur `health_daily` : même serrure,
-- même sens.
--
-- Stockage en SI : le CSV arrive en pouces et en livres quand l'app est
-- réglée en impérial — la conversion se fait à l'import, jamais à la lecture.
-- ═══════════════════════════════════════════════════════════════════════════

create table zozo_scan (
  measured_at timestamptz primary key,

  height_cm     numeric(5, 1),
  weight_kg     numeric(5, 2),
  body_fat_pct  numeric(4, 2),
  bmi           numeric(4, 2),

  neck_cm        numeric(5, 1),
  shoulders_cm   numeric(5, 1),
  chest_cm       numeric(5, 1),
  upper_waist_cm numeric(5, 1),
  lower_waist_cm numeric(5, 1),
  hips_cm        numeric(5, 1),
  upper_arm_l_cm numeric(5, 1),
  upper_arm_r_cm numeric(5, 1),
  forearm_l_cm   numeric(5, 1),
  forearm_r_cm   numeric(5, 1),
  thigh_l_cm     numeric(5, 1),
  thigh_r_cm     numeric(5, 1),
  calf_l_cm      numeric(5, 1),
  calf_r_cm      numeric(5, 1),
  ankle_l_cm     numeric(5, 1),
  ankle_r_cm     numeric(5, 1),

  created_at timestamptz not null default now()
);

comment on table zozo_scan is
  'Scans ZOZO Fit importés du CSV du compte. Table MACHINE : l''import y '
  'écrit, jamais l''humain — `circumference` (saisie manuelle) prime dans la '
  'cascade. Valeurs en SI, converties à l''import.';

alter table zozo_scan enable row level security;

create policy zozo_scan_authenticated_all on zozo_scan
  for all to authenticated using (true) with check (true);

grant all on table zozo_scan to anon, authenticated, service_role;
