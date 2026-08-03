-- ═══════════════════════════════════════════════════════════════════════════
-- BASELINE — couloir de poids cible
--
-- La règle WEIGHT_DRIFT (§4.2) compare la tendance 7 jours à un « couloir
-- cible » que le schéma du §3 ne stocke nulle part : sans ces deux colonnes,
-- la règle est muette par construction.
-- ═══════════════════════════════════════════════════════════════════════════

alter table athlete_profile
  add column weight_target_min_kg numeric(5,2),
  add column weight_target_max_kg numeric(5,2);

comment on column athlete_profile.weight_target_min_kg is
  'Plancher du couloir de poids cible. NULL = règle WEIGHT_DRIFT désactivée.';
comment on column athlete_profile.weight_target_max_kg is
  'Plafond du couloir de poids cible. NULL = règle WEIGHT_DRIFT désactivée.';
