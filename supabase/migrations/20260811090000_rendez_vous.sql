-- ═══════════════════════════════════════════════════════════════════════════
-- BASELINE v0.3 — la mémoire du rituel
--
-- L'accueil devient le rendez-vous : « bilan hebdo dû depuis 3 jours » exige
-- de savoir quand le dernier a été TERMINÉ — pas quand une mesure a été prise.
-- Une mesure isolée n'est pas un bilan ; seul « Terminer le bilan » en est un.
-- ═══════════════════════════════════════════════════════════════════════════

create table bilan_run (
  id uuid primary key default gen_random_uuid(),
  period text not null check (period in ('hebdo', 'mensuel')),
  completed_on date not null,
  created_at timestamptz not null default now(),
  -- Un seul bilan par période et par jour : le refaire le même jour est une
  -- relecture, pas un nouveau rendez-vous.
  unique (period, completed_on)
);

comment on table bilan_run is
  'Bilans terminés (bouton « Terminer le bilan »). C''est ce qui permet de '
  'dire « dû depuis N jours » sans l''inventer.';

alter table bilan_run enable row level security;

create policy bilan_run_authenticated_all on bilan_run
  for all to authenticated using (true) with check (true);

grant all on table bilan_run to anon, authenticated, service_role;
