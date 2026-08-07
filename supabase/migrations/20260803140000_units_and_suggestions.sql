-- ═══════════════════════════════════════════════════════════════════════════
-- BASELINE v0.2 — préférences d'unités
--
-- La base reste en SI : ces colonnes ne décrivent QUE l'affichage et la
-- saisie. Aucune valeur stockée ne change quand la préférence change, sans
-- quoi les moyennes glissantes compareraient des grandeurs différentes.
-- ═══════════════════════════════════════════════════════════════════════════

alter table athlete_profile
  add column unit_mass     text not null default 'kg'
    check (unit_mass in ('kg','lb')),
  add column unit_height   text not null default 'cm'
    check (unit_height in ('cm','ftin')),
  add column unit_distance text not null default 'km'
    check (unit_distance in ('km','mi')),
  add column unit_temp     text not null default 'C'
    check (unit_temp in ('C','F')),
  add column unit_volume   text not null default 'ml'
    check (unit_volume in ('ml','floz')),
  add column unit_energy   text not null default 'kcal'
    check (unit_energy in ('kcal','kJ')),
  add column unit_speed    text not null default 'kmh'
    check (unit_speed in ('kmh','mph'));

comment on column athlete_profile.unit_mass is
  'Unité d''AFFICHAGE. Les masses sont stockées en kilogrammes, toujours.';

-- Niveau d'activité : entre dans l'estimation de la dépense énergétique
-- proposée dans la section Objectifs.
alter table athlete_profile
  add column activity_level text default 'moderate'
    check (activity_level in ('sedentary','light','moderate','active','very_active'));

-- Un objectif peut porter la valeur qui a été suggérée, pour qu'on sache
-- plus tard si la cible retenue vient d'un calcul ou d'une décision.
alter table goal
  add column suggested_min numeric,
  add column suggested_max numeric,
  add column suggestion_basis text;

comment on column goal.suggestion_basis is
  'Comment la suggestion a été obtenue (p. ex. « Mifflin-St Jeor × 1,55 »). '
  'La cible retenue reste target_min/target_max : une suggestion ne décide pas.';
