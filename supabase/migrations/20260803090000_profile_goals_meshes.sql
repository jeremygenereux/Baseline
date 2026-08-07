-- ═══════════════════════════════════════════════════════════════════════════
-- BASELINE v0.2 — profil enrichi, objectifs personnalisables, maillages 3D
-- ═══════════════════════════════════════════════════════════════════════════

-- ─────────────────────────────────────────────────────────────
-- Profil : informations de base et photo
-- ─────────────────────────────────────────────────────────────

alter table athlete_profile
  add column sex             text,
  add column blood_type      text,
  add column avatar_path     text,   -- objet dans le bucket `avatars`
  add column email           text,
  add column phone           text,
  add column emergency_name  text,
  add column emergency_phone text,
  add column allergies       text,
  add column conditions      text,
  add column notes           text,
  add column updated_at      timestamptz default now();

comment on column athlete_profile.blood_type is
  'Groupe sanguin (A+, O-, …). Information de sécurité, jamais utilisée par une règle.';
comment on column athlete_profile.avatar_path is
  'Chemin dans le bucket privé `avatars`. Servi par URL signée, jamais public.';

-- ─────────────────────────────────────────────────────────────
-- Objectifs : un couloir cible par métrique
--
-- Remplace `weight_target_min_kg` / `weight_target_max_kg`, qui n'auraient pas
-- passé l'échelle : chaque nouvel objectif aurait demandé deux colonnes.
-- ─────────────────────────────────────────────────────────────

create table goal (
  id           uuid primary key default gen_random_uuid(),
  metric       text not null unique,
  label        text not null,
  unit         text,
  target_min   numeric,
  target_max   numeric,
  active       boolean not null default true,
  notes        text,
  updated_at   timestamptz not null default now(),
  -- Un couloir à l'envers ne veut rien dire.
  constraint goal_corridor_ordered
    check (target_min is null or target_max is null or target_min <= target_max),
  -- Un objectif actif sans aucune borne serait muet : autant le désactiver.
  constraint goal_active_has_bound
    check (not active or target_min is not null or target_max is not null)
);

-- Reprise des bornes de poids si elles avaient été renseignées.
insert into goal (metric, label, unit, target_min, target_max, active)
select 'weight_kg', 'Poids', 'kg', weight_target_min_kg, weight_target_max_kg, true
from athlete_profile
where weight_target_min_kg is not null or weight_target_max_kg is not null;

alter table athlete_profile
  drop column weight_target_min_kg,
  drop column weight_target_max_kg;

-- ─────────────────────────────────────────────────────────────
-- Maillages 3D — scans ZOZO Fit et autres
-- ─────────────────────────────────────────────────────────────

create table body_mesh (
  id            uuid primary key default gen_random_uuid(),
  captured_on   date not null,
  storage_path  text not null unique,   -- objet dans le bucket `scans`
  original_name text,
  source        text not null default 'zozofit',
  file_bytes    int,
  vertex_count  int,
  face_count    int,
  -- Boîte englobante, en mètres. La hauteur sert de contrôle d'échelle
  -- contre la taille du profil : un maillage hors échelle est inexploitable.
  height_m      numeric(5,3),
  width_m       numeric(5,3),
  depth_m       numeric(5,3),
  notes         text,
  created_at    timestamptz not null default now()
);
create index on body_mesh (captured_on desc);

comment on table body_mesh is
  'Un maillage par capture. La topologie doit être stable entre deux captures '
  'pour qu''une comparaison sommet-à-sommet ait un sens : `vertex_count` sert '
  'de premier contrôle.';

-- ─────────────────────────────────────────────────────────────
-- RLS et privilèges, comme le reste du schéma
-- ─────────────────────────────────────────────────────────────

do $$
declare t text;
begin
  foreach t in array array['goal','body_mesh']
  loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy %I on %I for all to authenticated using (true) with check (true)',
      t || '_authenticated_all', t
    );
  end loop;
end $$;

grant all on table goal, body_mesh to anon, authenticated, service_role;

-- ─────────────────────────────────────────────────────────────
-- Stockage : deux buckets privés
--
-- Privés, donc servis par URL signée. Un maillage corporel et une photo de
-- profil n'ont aucune raison d'être devinables par URL.
-- ─────────────────────────────────────────────────────────────

insert into storage.buckets (id, name, public, file_size_limit)
values
  ('scans',   'scans',   false, 52428800),   -- 50 Mo
  ('avatars', 'avatars', false, 5242880)     -- 5 Mo
on conflict (id) do nothing;
