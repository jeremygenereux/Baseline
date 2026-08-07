-- ═══════════════════════════════════════════════════════════════════════════
-- BASELINE v0.2 — marqueurs réellement dosés par l'Hôpital Sainte-Croix
--
-- Mon catalogue initial était une supposition. Confronté aux vrais rapports,
-- il manquait tout le différentiel leucocytaire, les indices érythrocytaires
-- et le chlorure — et l'hématocrite y était en pourcentage alors que le labo
-- le rend en rapport.
-- ═══════════════════════════════════════════════════════════════════════════

-- L'hématocrite du DCML est un rapport (0,487), pas un pourcentage.
update marker
set unit = null,
    ref_low = 0.410, ref_high = 0.530,
    optimal_low = 0.420, optimal_high = 0.500,
    description = 'Rendu en rapport par le DCML, pas en pourcentage.'
where code = 'hematocrit';

insert into marker (code, label, category, unit, ref_low, ref_high, optimal_low, optimal_high, direction, sort_order, panel_kind, description) values
  -- Indices érythrocytaires
  ('mcv','VGM — volume globulaire moyen','Hématologie','fL',78,102,82,95,'range',46,'blood',null),
  ('mch','TGMH — hémoglobine corpusculaire moyenne','Hématologie','pg',27,33,28,32,'range',47,'blood',null),
  ('mchc','CGMH — concentration corpusculaire moyenne','Hématologie','g/L',325,370,330,360,'range',48,'blood',null),
  ('mpv','VPM — volume plaquettaire moyen','Hématologie','fL',8.9,12.6,9.0,12.0,'range',49,'blood',null),
  ('rdw','DVE — distribution volumétrique érythrocytaire','Hématologie','%',11.5,14.5,11.5,13.5,'lower_better',50,'blood',null),
  -- Différentielle leucocytaire
  ('neutrophils','Neutrophiles','Différentielle','10⁹/L',1.80,7.00,2.00,6.00,'range',55,'blood',null),
  ('lymphocytes','Lymphocytes','Différentielle','10⁹/L',1.00,4.80,1.50,3.50,'range',56,'blood',null),
  ('monocytes','Monocytes','Différentielle','10⁹/L',0.10,0.85,0.20,0.70,'range',57,'blood',null),
  ('eosinophils','Éosinophiles','Différentielle','10⁹/L',0.02,0.44,0.02,0.30,'range',58,'blood',null),
  ('basophils','Basophiles','Différentielle','10⁹/L',0.00,0.15,0.00,0.10,'range',59,'blood',null),
  ('nrbc','Globules rouges nucléés','Différentielle','10⁹/L',0.00,0.05,0.00,0.00,'lower_better',60,'blood',null),
  -- Électrolytes manquants
  ('chloride','Chlorure','Électrolytes','mmol/L',98,107,98,106,'range',94,'blood',null),
  -- Pseudocholinestérase et phénotypage
  ('pseudocholinesterase','Pseudocholinestérase','Enzymes','U/L',43.0,69.0,null,null,'range',100,'blood','Butyrylcholinestérase sérique.'),
  ('dibucaine_number','Nombre de dibucaïne','Enzymes',null,0.78,0.85,null,null,'range',101,'blood','Inhibition par la dibucaïne — sert au phénotypage.'),
  ('fluoride_number','Nombre de fluorure','Enzymes',null,0.57,0.64,null,null,'range',102,'blood','Inhibition par le fluorure.'),
  ('chloride_number','Rapport chlorure/choli.','Enzymes',null,0.11,0.20,null,null,'range',103,'blood','Inhibition par le chlorure.')
on conflict (code) do nothing;

-- Le DFG du DCML est rendu en mL/min, pas normalisé à la surface corporelle
-- dans l'intitulé imprimé : on garde son libellé.
update marker
set label = 'DFG estimé (CKD-EPI 2021)',
    unit = 'mL/min',
    description = 'Équation CKD-EPI 2021 — ne tient compte que de l''âge et du sexe.'
where code = 'egfr';
