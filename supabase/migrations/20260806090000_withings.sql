-- ═══════════════════════════════════════════════════════════════════════════
-- BASELINE v0.2 — connexion Withings
-- ═══════════════════════════════════════════════════════════════════════════
--
-- Une seule ligne : cette app est personnelle, et le compte Withings de son
-- propriétaire est le seul qui la concerne. Le `userid` rendu par Withings est
-- conservé pour vérifier qu'un réauthentification vise bien le même compte.
--
-- Les jetons vivent en base et pas dans un fichier d'environnement : le jeton
-- d'accès expire en trois heures et doit être réécrit à chaque rafraîchissement.
-- Le `client_secret`, lui, reste dans `.env.local` — il ne transite jamais vers
-- Withings (les appels sont signés), et n'a rien à faire dans la base.

create table withings_connection (
  id             int primary key default 1,
  withings_user  text not null,
  access_token   text not null,
  refresh_token  text not null,
  scope          text,
  -- Instant d'expiration du jeton d'accès, pas sa durée : une durée relative
  -- devient fausse dès qu'on la relit.
  expires_at     timestamptz not null,
  connected_at   timestamptz not null default now(),
  last_sync_at   timestamptz,
  -- Borne haute du dernier import, pour ne redemander que le nouveau.
  last_measure_on date,
  constraint withings_connection_singleton check (id = 1)
);

alter table withings_connection enable row level security;
grant select, insert, update, delete on withings_connection to service_role;

comment on table withings_connection is
  'Jetons OAuth Withings. Une seule ligne : app personnelle, un seul compte.';
