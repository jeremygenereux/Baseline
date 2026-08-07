-- ═══════════════════════════════════════════════════════════════════════════
-- BASELINE v0.2 — carnet de vaccination et historique des médicaments
-- ═══════════════════════════════════════════════════════════════════════════

-- ─────────────────────────────────────────────────────────────
-- Vaccination
-- ─────────────────────────────────────────────────────────────

create table immunization (
  id           uuid primary key default gen_random_uuid(),
  -- 'vaccine' : une dose reçue. 'natural' : immunité acquise par l'infection,
  -- qui compte dans le dossier sans qu'aucun vaccin n'ait été administré.
  kind         text not null default 'vaccine'
    check (kind in ('vaccine','natural')),
  /** Groupe d'antigènes, p. ex. 'dcat_polio', 'covid19', 'hpv'. */
  antigen      text not null,
  antigen_label text not null,
  product      text,
  administered_on date,
  dose_no      int,
  dose_ml      numeric(4,2),
  route        text,          -- 'im', 'sc', 'oral'
  lot          text,
  site         text,          -- lieu d'administration
  provider     text,
  /** Lecture incertaine sur le carnet papier — la donnée est là, pas sûre. */
  uncertain    boolean not null default false,
  notes        text,
  created_at   timestamptz not null default now()
);
create index on immunization (antigen, administered_on desc);

comment on column immunization.uncertain is
  'Le carnet papier est manuscrit : une date ou un lot mal lu reste consigné, '
  'mais marqué comme incertain plutôt que présenté comme sûr.';

-- ─────────────────────────────────────────────────────────────
-- Médicaments
--
-- Distinct de `supplement_log`, qui journalise une prise quotidienne. Ici on
-- garde l'ordonnance : ce qui a été prescrit, quand, et si ça a été servi.
-- ─────────────────────────────────────────────────────────────

create table prescription (
  id            uuid primary key default gen_random_uuid(),
  drug          text not null,
  strength      text,
  form          text,           -- capsule, comprimé, caplet…
  category      text,
  prescribed_on date,
  /** Une ordonnance non servie appartient au dossier : elle a existé. */
  status        text not null default 'dispensed'
    check (status in ('dispensed','not_dispensed','active','stopped')),
  started_on    date,
  stopped_on    date,
  pharmacy      text,
  prescriber    text,
  indication    text,
  notes         text,
  created_at    timestamptz not null default now()
);
create index on prescription (prescribed_on desc);

-- ─────────────────────────────────────────────────────────────
-- RLS et privilèges
-- ─────────────────────────────────────────────────────────────

do $$
declare t text;
begin
  foreach t in array array['immunization','prescription']
  loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy %I on %I for all to authenticated using (true) with check (true)',
      t || '_authenticated_all', t
    );
  end loop;
end $$;

grant all on table immunization, prescription to anon, authenticated, service_role;
