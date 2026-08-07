-- ═══════════════════════════════════════════════════════════════════════════
-- BASELINE v0.2 — import Apple Santé
-- ═══════════════════════════════════════════════════════════════════════════

-- ─────────────────────────────────────────────────────────────
-- 1. La SDNN n'est pas la RMSSD
-- ─────────────────────────────────────────────────────────────
-- Apple Santé n'expose qu'une seule métrique de variabilité cardiaque :
-- HeartRateVariabilitySDNN — l'écart-type des intervalles NN. Bevel et la
-- plupart des bagues rapportent la RMSSD, qui mesure la variation d'un
-- battement au suivant. Les deux vivent sur des échelles différentes et ne se
-- moyennent pas ensemble.
--
-- Écrire une SDNN dans `hrv_rmssd` corromprait silencieusement toute la
-- composante récupération du HRI (§4.1) et la règle HRV_DROP (§4.2) : la
-- moyenne 28 jours mélangerait deux grandeurs. Colonne distincte.
alter table vitals_daily add column hrv_sdnn numeric(5,1);

comment on column vitals_daily.hrv_sdnn is
  'VFC en SDNN (Apple Santé). Ne jamais moyenner avec hrv_rmssd — grandeurs différentes.';

alter table vitals_daily add column rem_sleep_min    int;
alter table vitals_daily add column spo2_pct         numeric(4,1);
alter table vitals_daily add column respiratory_rate numeric(4,1);
alter table vitals_daily add column hydration_ml     int;

-- ─────────────────────────────────────────────────────────────
-- 2. Un import ne doit jamais écraser une saisie manuelle
-- ─────────────────────────────────────────────────────────────
-- Certaines journées sont saisies à la main dans /saisir. Un réimport d'Apple
-- Santé les recouvrirait sans bruit. On garde donc la trace de ce que l'import
-- a écrit : il ne peut réécrire que ses propres colonnes, ou combler un vide.
alter table vitals_daily
  add column imported_fields text[] not null default '{}';
alter table nutrition_daily
  add column imported_fields text[] not null default '{}';

comment on column vitals_daily.imported_fields is
  'Colonnes issues d''un import. Ce qui n''y figure pas a été saisi à la main et ne sera jamais écrasé.';

-- ─────────────────────────────────────────────────────────────
-- 3. Journal des imports
-- ─────────────────────────────────────────────────────────────
create table import_batch (
  id             uuid primary key default gen_random_uuid(),
  imported_at    timestamptz not null default now(),
  provider       text not null,            -- 'apple_health', 'bevel', …
  export_date    date,                     -- date d'export déclarée par la source
  records_seen   bigint not null default 0,
  days_written   int not null default 0,
  first_day      date,
  last_day       date,
  -- Ce que l'export contenait mais que BaseLine ne sait pas encore lire.
  -- Se regarder soi-même ignorer des données vaut mieux que les perdre.
  unmapped       jsonb not null default '[]'::jsonb,
  skipped        jsonb not null default '[]'::jsonb,
  notes          text
);
create index on import_batch (imported_at desc);

alter table import_batch enable row level security;
grant select, insert, update, delete on import_batch to service_role;

-- Fonction d'écriture : applique la règle « ne jamais écraser une saisie
-- manuelle » côté base, pour qu'elle tienne quel que soit l'appelant.
create or replace function apply_imported_vital(
  p_day date,
  p_field text,
  p_value numeric
) returns boolean
language plpgsql
as $$
declare
  v_current   numeric;
  v_imported  text[];
begin
  if p_field not in (
    'hrv_rmssd','hrv_sdnn','rhr','recovery_pct','sleep_score','sleep_total_min',
    'deep_sleep_min','rem_sleep_min','steps','bp_systolic','bp_diastolic',
    'spo2_pct','respiratory_rate','hydration_ml'
  ) then
    raise exception 'Colonne non importable : %', p_field;
  end if;

  insert into vitals_daily (measured_on) values (p_day)
    on conflict (measured_on) do nothing;

  execute format('select %I, imported_fields from vitals_daily where measured_on = $1', p_field)
    into v_current, v_imported using p_day;

  -- Valeur existante saisie à la main : on la laisse intacte.
  if v_current is not null and not (p_field = any(v_imported)) then
    return false;
  end if;

  execute format(
    'update vitals_daily set %I = $2, imported_fields = '
    '(select array_agg(distinct f) from unnest(imported_fields || $3::text[]) f) '
    'where measured_on = $1', p_field
  ) using p_day, p_value, array[p_field];

  return true;
end;
$$;

grant execute on function apply_imported_vital(date, text, numeric) to service_role;
