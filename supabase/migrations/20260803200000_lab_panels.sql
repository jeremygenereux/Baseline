-- ═══════════════════════════════════════════════════════════════════════════
-- BASELINE v0.2 — généralisation : un bilan n'est pas forcément sanguin
--
-- Le §7.1 nomme deux références visuelles ensemble : « les rapports du CPET de
-- l'UdeS et les bilans de l'Hôpital Sainte-Croix ». Ils ont la même forme —
-- une valeur, une plage, un indicateur d'écart — et méritent la même table.
--
-- Garder `blood_panel` pour y ranger un CPET serait un nom qui ment.
-- ═══════════════════════════════════════════════════════════════════════════

alter table blood_panel rename to lab_panel;
alter table biomarker_result rename to panel_result;
alter table biomarker rename to marker;

alter table lab_panel
  add column kind text not null default 'blood'
    check (kind in ('blood','cpet','urine','imaging','other')),
  -- Un CPET produit aussi une mesure comparable de VO₂max, qui vit dans
  -- `aerobic_test` et alimente le §4.3 et le HRI. Le panel porte le rapport
  -- complet ; le lien évite de dupliquer la mesure.
  add column aerobic_test_id uuid references aerobic_test(id) on delete set null,
  add column performed_by text,
  add column protocol text;

comment on column lab_panel.aerobic_test_id is
  'Le VO₂max comparable reste dans aerobic_test — une seule source pour les '
  'moyennes et la décomposition du §4.3. Ce lien pointe vers le rapport complet.';

-- La contrainte d'unicité doit tenir compte du type : on peut avoir un bilan
-- sanguin et un CPET le même jour au même endroit.
alter table lab_panel drop constraint if exists blood_panel_drawn_on_lab_key;
alter table lab_panel add constraint lab_panel_unique_per_day
  unique (drawn_on, lab, kind);

-- Un marqueur appartient à un type de bilan : le formulaire de saisie
-- n'affiche pas la ferritine dans un CPET.
alter table marker
  add column panel_kind text not null default 'blood'
    check (panel_kind in ('blood','cpet','urine','imaging','other'));

-- ─────────────────────────────────────────────────────────────
-- Marqueurs d'épreuve d'effort cardiorespiratoire
--
-- Les plages sont laissées vides là où elles dépendent trop de l'âge, du sexe
-- et du protocole. Une plage inventée produirait un indicateur d'écart faux,
-- ce qui est pire que pas d'indicateur du tout.
-- ─────────────────────────────────────────────────────────────

insert into marker (code, label, category, unit, ref_low, ref_high, optimal_low, optimal_high, direction, sort_order, panel_kind, description) values
  -- Capacité aérobie
  ('cpet_vo2max_rel','VO₂max relatif','Capacité aérobie','mL/kg/min',null,null,45,null,'higher_better',10,'cpet','Cible pré-saison 45 mL/kg/min (§4.1).'),
  ('cpet_vo2max_abs','VO₂max absolu','Capacité aérobie','mL/min',null,null,null,null,'higher_better',11,'cpet','La grandeur physiologique — insensible au poids (§4.3).'),
  ('cpet_vo2max_pct_pred','VO₂max % du prédit','Capacité aérobie','%',85,null,100,null,'higher_better',12,'cpet','Rapporté à la norme d''âge et de sexe du laboratoire.'),
  ('cpet_peak_power','Puissance maximale','Capacité aérobie','W',null,null,null,null,'higher_better',13,'cpet',null),
  ('cpet_peak_power_rel','Puissance relative','Capacité aérobie','W/kg',null,null,4.0,null,'higher_better',14,'cpet',null),
  -- Seuils
  ('cpet_vt1_hr','VT1 — fréquence cardiaque','Seuils','bpm',null,null,null,null,'range',20,'cpet','Premier seuil ventilatoire. Borne haute du travail de base.'),
  ('cpet_vt1_vo2','VT1 — VO₂','Seuils','mL/kg/min',null,null,null,null,'higher_better',21,'cpet',null),
  ('cpet_vt1_pct_vo2max','VT1 en % du VO₂max','Seuils','%',55,null,65,null,'higher_better',22,'cpet','Plus il est haut, plus la base aérobie est développée.'),
  ('cpet_vt1_power','VT1 — puissance','Seuils','W',null,null,null,null,'higher_better',23,'cpet',null),
  ('cpet_vt2_hr','VT2 / RCP — fréquence cardiaque','Seuils','bpm',null,null,null,null,'range',24,'cpet','Second seuil, point de compensation respiratoire.'),
  ('cpet_vt2_pct_vo2max','VT2 en % du VO₂max','Seuils','%',75,null,85,null,'higher_better',25,'cpet',null),
  ('cpet_vt2_power','VT2 — puissance','Seuils','W',null,null,null,null,'higher_better',26,'cpet',null),
  -- Cardiovasculaire
  ('cpet_hr_max','FC maximale atteinte','Cardiovasculaire','bpm',null,null,null,null,'range',30,'cpet','Mesurée, pas estimée — c''est elle qui calibre les zones (§6.5).'),
  ('cpet_hr_rest','FC de repos','Cardiovasculaire','bpm',null,70,null,60,'lower_better',31,'cpet',null),
  ('cpet_hr_recovery_1min','Récupération FC à 1 min','Cardiovasculaire','bpm',12,null,20,null,'higher_better',32,'cpet','Sous 12 bpm de chute, le pronostic se dégrade.'),
  ('cpet_o2_pulse','Pouls d''oxygène maximal','Cardiovasculaire','mL/battement',null,null,null,null,'higher_better',33,'cpet','Substitut du volume d''éjection systolique.'),
  ('cpet_bp_max_systolic','Pression systolique maximale','Cardiovasculaire','mmHg',null,220,null,200,'lower_better',34,'cpet',null),
  -- Ventilation
  ('cpet_ve_max','Ventilation maximale','Ventilation','L/min',null,null,null,null,'higher_better',40,'cpet',null),
  ('cpet_breathing_reserve','Réserve ventilatoire','Ventilation','%',15,null,20,null,'higher_better',41,'cpet','Sous 15 %, une limitation ventilatoire est possible.'),
  ('cpet_ve_vco2_slope','Pente VE/VCO₂','Ventilation',null,null,30,null,26,'lower_better',42,'cpet','Efficience ventilatoire. Élevée : signal cardiopulmonaire.'),
  ('cpet_rer_max','Quotient respiratoire maximal','Ventilation',null,1.10,null,1.15,null,'higher_better',43,'cpet','Sous 1,10, l''effort n''était probablement pas maximal.'),
  ('cpet_spo2_min','SpO₂ minimale','Ventilation','%',94,null,96,null,'higher_better',44,'cpet',null),
  -- Déroulé
  ('cpet_duration_s','Durée du test','Déroulé','s',480,null,600,null,'higher_better',50,'cpet','Un protocole en rampe vise 8 à 12 min.'),
  ('cpet_rpe_max','RPE final','Déroulé',null,17,null,18,null,'higher_better',51,'cpet','Sous 17, l''effort maximal est douteux.'),
  ('cpet_lactate_max','Lactate maximal','Déroulé','mmol/L',8,null,null,null,'higher_better',52,'cpet',null)
on conflict (code) do nothing;

comment on table lab_panel is
  'Un rapport de laboratoire, quel qu''il soit : bilan sanguin, CPET, autre. '
  'La forme est la même — des valeurs, des plages, des indicateurs d''écart.';
