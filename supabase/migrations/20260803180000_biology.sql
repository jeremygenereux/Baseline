-- ═══════════════════════════════════════════════════════════════════════════
-- BASELINE v0.2 — Biologie
--
-- Le §7.1 dit que la référence visuelle de l'app, ce sont les rapports du CPET
-- de l'UdeS et de l'Hôpital Sainte-Croix : « chaque ligne porte une valeur, une
-- plage de référence, et un indicateur d'écart ». Cette section affiche les
-- vrais rapports avec ce dispositif.
-- ═══════════════════════════════════════════════════════════════════════════

-- ─────────────────────────────────────────────────────────────
-- Catalogue des marqueurs
-- ─────────────────────────────────────────────────────────────

create table biomarker (
  code        text primary key,
  label       text not null,
  category    text not null,
  -- Facultative : un indice calculé comme le HOMA-IR n'a pas de dimension.
  unit        text,
  -- Plages « usuelles » de repli, utilisées SEULEMENT si le rapport n'en
  -- fournit pas. Les vraies plages sont propres au laboratoire et à sa
  -- méthode : c'est le rapport qui fait foi, pas ce catalogue.
  ref_low     numeric,
  ref_high    numeric,
  -- Plage visée en contexte de longévité, souvent plus étroite que la plage
  -- de normalité clinique. Affichée à part, jamais confondue avec elle.
  optimal_low  numeric,
  optimal_high numeric,
  /** Sens de lecture : 'higher_better', 'lower_better', 'range'. */
  direction   text not null default 'range'
    check (direction in ('higher_better','lower_better','range')),
  description text,
  sort_order  int not null default 100
);

-- ─────────────────────────────────────────────────────────────
-- Bilans et résultats
-- ─────────────────────────────────────────────────────────────

create table blood_panel (
  id           uuid primary key default gen_random_uuid(),
  drawn_on     date not null,
  lab          text,
  ordered_by   text,
  fasting      boolean,
  storage_path text,            -- PDF du rapport, bucket privé `labs`
  original_name text,
  notes        text,
  created_at   timestamptz not null default now(),
  unique (drawn_on, lab)
);
create index on blood_panel (drawn_on desc);

create table biomarker_result (
  id            uuid primary key default gen_random_uuid(),
  panel_id      uuid not null references blood_panel(id) on delete cascade,
  code          text not null references biomarker(code),
  value         numeric not null,
  -- Unité et plage TELLES QUE RAPPORTÉES par le laboratoire. Deux labos ne
  -- mesurent pas pareil : recalculer un écart contre une plage générique
  -- fabriquerait des anomalies qui n'existent pas.
  unit          text,
  ref_low       numeric,
  ref_high      numeric,
  /** Drapeau imprimé par le labo, conservé tel quel pour comparaison. */
  lab_flag      text,
  notes         text,
  unique (panel_id, code)
);
create index on biomarker_result (code);

-- ─────────────────────────────────────────────────────────────
-- RLS et privilèges
-- ─────────────────────────────────────────────────────────────

do $$
declare t text;
begin
  foreach t in array array['biomarker','blood_panel','biomarker_result']
  loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy %I on %I for all to authenticated using (true) with check (true)',
      t || '_authenticated_all', t
    );
  end loop;
end $$;

grant all on table biomarker, blood_panel, biomarker_result
  to anon, authenticated, service_role;

insert into storage.buckets (id, name, public, file_size_limit)
values ('labs', 'labs', false, 26214400)   -- 25 Mo
on conflict (id) do nothing;

-- ─────────────────────────────────────────────────────────────
-- Catalogue de départ — panel courant d'un bilan sanguin
--
-- Les plages sont des repères usuels adultes, en unités SI courantes au
-- Québec. Elles ne remplacent jamais celles du rapport.
-- ─────────────────────────────────────────────────────────────

insert into biomarker (code, label, category, unit, ref_low, ref_high, optimal_low, optimal_high, direction, sort_order, description) values
  -- Métabolisme
  ('glucose_fasting','Glucose à jeun','Métabolisme','mmol/L',3.9,5.6,4.2,5.0,'range',10,'Glycémie après 8 h de jeûne.'),
  ('hba1c','HbA1c','Métabolisme','%',4.0,5.6,4.6,5.2,'lower_better',11,'Glycémie moyenne sur ~3 mois.'),
  ('insulin_fasting','Insuline à jeun','Métabolisme','pmol/L',18,173,18,60,'lower_better',12,'Élevée avant le glucose en cas de résistance.'),
  ('homa_ir','HOMA-IR','Métabolisme',null,null,2.0,null,1.0,'lower_better',13,'Indice de résistance à l''insuline, calculé.'),
  -- Lipides
  ('chol_total','Cholestérol total','Lipides','mmol/L',null,5.2,null,5.2,'lower_better',20,null),
  ('ldl','LDL','Lipides','mmol/L',null,3.4,null,2.0,'lower_better',21,'Cible plus basse en prévention.'),
  ('hdl','HDL','Lipides','mmol/L',1.0,null,1.3,null,'higher_better',22,null),
  ('triglycerides','Triglycérides','Lipides','mmol/L',null,1.7,null,1.0,'lower_better',23,null),
  ('apob','ApoB','Lipides','g/L',null,1.0,null,0.8,'lower_better',24,'Compte de particules athérogènes — plus prédictif que le LDL.'),
  ('lpa','Lp(a)','Lipides','nmol/L',null,75,null,50,'lower_better',25,'Génétiquement déterminée, à mesurer une fois.'),
  -- Inflammation
  ('crp_hs','CRP ultrasensible','Inflammation','mg/L',null,3.0,null,1.0,'lower_better',30,'Inflammation systémique de bas grade.'),
  ('homocysteine','Homocystéine','Inflammation','µmol/L',5,15,5,9,'lower_better',31,null),
  -- Hématologie
  ('hemoglobin','Hémoglobine','Hématologie','g/L',135,175,140,170,'range',40,null),
  ('hematocrit','Hématocrite','Hématologie','%',40,52,42,50,'range',41,null),
  ('ferritin','Ferritine','Hématologie','µg/L',30,400,50,150,'range',42,'Basse : réserves de fer épuisées. Haute : inflammation possible.'),
  ('rbc','Globules rouges','Hématologie','10¹²/L',4.5,5.9,4.6,5.6,'range',43,null),
  ('wbc','Globules blancs','Hématologie','10⁹/L',4.0,11.0,4.5,7.5,'range',44,null),
  ('platelets','Plaquettes','Hématologie','10⁹/L',150,400,180,320,'range',45,null),
  -- Reins et foie
  ('creatinine','Créatinine','Reins','µmol/L',60,110,65,100,'range',50,'Élevée chez les sujets musclés sans que ce soit rénal.'),
  ('egfr','DFG estimé','Reins','mL/min/1,73m²',90,null,90,null,'higher_better',51,null),
  ('urea','Urée','Reins','mmol/L',2.5,7.1,3.0,6.5,'range',52,null),
  ('alt','ALT','Foie','U/L',null,50,null,30,'lower_better',60,'Monte transitoirement après une grosse séance.'),
  ('ast','AST','Foie','U/L',null,40,null,30,'lower_better',61,'Idem — à ne pas lire sans le contexte d''entraînement.'),
  ('ggt','GGT','Foie','U/L',null,60,null,25,'lower_better',62,null),
  ('bilirubin_total','Bilirubine totale','Foie','µmol/L',5,21,5,18,'range',63,null),
  -- Hormones
  ('testosterone_total','Testostérone totale','Hormones','nmol/L',8.6,29.0,15.0,29.0,'higher_better',70,null),
  ('testosterone_free','Testostérone libre','Hormones','pmol/L',196,636,300,636,'higher_better',71,null),
  ('shbg','SHBG','Hormones','nmol/L',18,54,20,45,'range',72,null),
  ('cortisol_am','Cortisol matinal','Hormones','nmol/L',140,690,200,500,'range',73,null),
  ('tsh','TSH','Hormones','mUI/L',0.4,4.0,0.8,2.5,'range',74,null),
  ('ft4','T4 libre','Hormones','pmol/L',10,25,12,22,'range',75,null),
  ('ft3','T3 libre','Hormones','pmol/L',3.5,6.5,4.0,6.0,'range',76,null),
  ('igf1','IGF-1','Hormones','nmol/L',13,45,20,40,'range',77,null),
  -- Nutriments
  ('vitamin_d','Vitamine D (25-OH)','Nutriments','nmol/L',75,250,100,150,'higher_better',80,'Faible au Québec l''hiver sans supplémentation.'),
  ('vitamin_b12','Vitamine B12','Nutriments','pmol/L',148,650,400,650,'higher_better',81,null),
  ('folate','Folate','Nutriments','nmol/L',10,45,15,45,'higher_better',82,null),
  ('magnesium','Magnésium','Nutriments','mmol/L',0.7,1.0,0.85,1.0,'range',83,null),
  ('zinc','Zinc','Nutriments','µmol/L',11,18,13,18,'range',84,null),
  ('iron','Fer sérique','Nutriments','µmol/L',10,30,14,28,'range',85,null),
  -- Électrolytes
  ('sodium','Sodium','Électrolytes','mmol/L',135,145,137,143,'range',90,null),
  ('potassium','Potassium','Électrolytes','mmol/L',3.5,5.1,3.8,4.8,'range',91,null),
  ('calcium','Calcium','Électrolytes','mmol/L',2.15,2.55,2.2,2.5,'range',92,null),
  ('albumin','Albumine','Électrolytes','g/L',35,50,40,50,'range',93,null),
  -- Créatine kinase : lecture impossible sans le contexte d'entraînement
  ('ck','Créatine kinase','Muscle','U/L',30,200,30,200,'range',95,'Monte fortement 24-72 h après une séance excentrique. Ne se lit pas isolément.')
on conflict (code) do nothing;

comment on table biomarker_result is
  'La plage stockée ici est celle du rapport. Le catalogue ne sert que de '
  'repli quand le rapport n''en fournit pas.';
