-- ═══════════════════════════════════════════════════════════════════════════
-- BASELINE v0.3 — une seule vérité par mesure
-- ═══════════════════════════════════════════════════════════════════════════
--
-- L'INVARIANT que cette migration installe :
--
--   `health_daily`, `sleep_night`, `health_workout` sont écrites par les
--   machines et JAMAIS par un humain.
--
--   `vitals_daily`, `nutrition_daily`, `body_scan`, `circumference` sont
--   écrites par un humain et JAMAIS par une machine.
--
-- Pourquoi ça vaut mieux que `imported_fields` : un import ne peut plus écraser
-- une saisie parce qu'il n'écrit pas dans cette table, au lieu de devoir se
-- souvenir de ne pas le faire. C'est la différence entre une serrure et une
-- note sur la porte.
--
-- ÉTAT CONSTATÉ AVANT MIGRATION (vérifié, pas supposé) :
--   · `vitals_daily` : 3 245 lignes, dont ZÉRO saisie manuelle. Le mécanisme
--     anti-écrasement ne protégeait rien.
--   · `vitals_daily.source` = 'bevel' sur 100 % des lignes, alors que tout
--     provient d'un import Apple. La colonne censée porter la provenance
--     mentait — c'était le `default` du §3 qui traînait.
--   · Zéro orphelin : chaque valeur de `vitals_daily` et `nutrition_daily` a
--     son équivalent dans `health_daily`. Le nettoyage est sans perte.
--   · Onze exceptions, toutes dans `sleep_total_min` : des siestes de 1, 12,
--     12, 17, 27, 34, 34, 38, 50, 68 et 73 minutes, absentes de `sleep_night`.
--     Elles ne sont PAS remontées : une « nuit » d'une minute tirerait la
--     moyenne nocturne vers le bas et fausserait le score du jour.

-- ─────────────────────────────────────────────────────────────
-- 1. Effacer ce que l'import avait écrit
-- ─────────────────────────────────────────────────────────────
-- Sans ça, le résolveur traiterait 3 245 lignes importées comme des saisies
-- manuelles prioritaires : le problème serait inversé, pas résolu.

update vitals_daily set
  hrv_rmssd        = null,
  hrv_sdnn         = null,
  rhr              = null,
  recovery_pct     = null,
  sleep_score      = null,
  sleep_total_min  = null,
  deep_sleep_min   = null,
  rem_sleep_min    = null,
  steps            = null,
  bp_systolic      = null,
  bp_diastolic     = null,
  spo2_pct         = null,
  respiratory_rate = null,
  hydration_ml     = null,
  imported_fields  = '{}';

update nutrition_daily set
  kcal            = null,
  protein_g       = null,
  carbs_g         = null,
  fat_g           = null,
  imported_fields = '{}';

-- ─────────────────────────────────────────────────────────────
-- 2. Supprimer les lignes devenues vides
-- ─────────────────────────────────────────────────────────────
-- `illness` est le seul champ que l'import n'a jamais rempli : les journées
-- qui le portent restent, ce sont de vraies déclarations.

delete from vitals_daily
 where hrv_rmssd is null and hrv_sdnn is null and rhr is null
   and recovery_pct is null and sleep_score is null and sleep_total_min is null
   and deep_sleep_min is null and rem_sleep_min is null and steps is null
   and bp_systolic is null and bp_diastolic is null and spo2_pct is null
   and respiratory_rate is null and hydration_ml is null
   and illness = false;

delete from nutrition_daily
 where kcal is null and protein_g is null and carbs_g is null and fat_g is null;

-- ─────────────────────────────────────────────────────────────
-- 3. La provenance cesse de mentir
-- ─────────────────────────────────────────────────────────────
update vitals_daily    set source = 'manuel';
update nutrition_daily set source = 'manuel';

alter table vitals_daily    alter column source set default 'manuel';
alter table nutrition_daily alter column source set default 'manuel';

-- ─────────────────────────────────────────────────────────────
-- 4. Inscrire l'invariant en base
-- ─────────────────────────────────────────────────────────────
comment on table vitals_daily is
  'SAISIE MANUELLE UNIQUEMENT. Aucun import n''écrit ici — voir lib/metrics/registry.ts. Les mesures importées vivent dans health_daily.';
comment on table nutrition_daily is
  'SAISIE MANUELLE UNIQUEMENT. Aucun import n''écrit ici — voir lib/metrics/registry.ts.';
comment on table body_scan is
  'SAISIE MANUELLE UNIQUEMENT (scan complet, dont le segmentaire qui n''existe nulle part ailleurs).';
comment on table health_daily is
  'ÉCRITE PAR LES MACHINES UNIQUEMENT — import Apple Santé et synchro Withings.';

comment on column vitals_daily.imported_fields is
  'Vestige. Toujours vide depuis que l''import n''écrit plus ici. Conservé le temps de retirer les RPC apply_imported_*.';
