-- BASELINE v0.2 — écriture ensembliste d'un import
--
-- Cinq ans d'export Apple font environ 18 000 couples (jour, champ). Appeler
-- `apply_imported_vital` une fois par couple ferait 18 000 allers-retours
-- réseau. Le lot se règle en une passe côté base.

create or replace function apply_imported_vitals(p_rows jsonb)
returns table (written int, skipped int)
language plpgsql
as $$
declare
  r         jsonb;
  ok        boolean;
  n_written int := 0;
  n_skipped int := 0;
begin
  for r in select * from jsonb_array_elements(p_rows) loop
    ok := apply_imported_vital(
      (r->>'day')::date,
      r->>'field',
      (r->>'value')::numeric
    );
    if ok then n_written := n_written + 1; else n_skipped := n_skipped + 1; end if;
  end loop;
  return query select n_written, n_skipped;
end;
$$;

grant execute on function apply_imported_vitals(jsonb) to service_role;

-- Même règle pour la nutrition, qui vit dans sa propre table.
create or replace function apply_imported_nutrition(p_rows jsonb)
returns table (written int, skipped int)
language plpgsql
as $$
declare
  r          jsonb;
  v_day      date;
  v_field    text;
  v_value    numeric;
  v_current  numeric;
  v_imported text[];
  n_written  int := 0;
  n_skipped  int := 0;
begin
  for r in select * from jsonb_array_elements(p_rows) loop
    v_day   := (r->>'day')::date;
    v_field := r->>'field';
    v_value := (r->>'value')::numeric;

    if v_field not in ('kcal','protein_g','carbs_g','fat_g') then
      raise exception 'Colonne non importable : %', v_field;
    end if;

    insert into nutrition_daily (measured_on) values (v_day)
      on conflict (measured_on) do nothing;

    execute format('select %I, imported_fields from nutrition_daily where measured_on = $1', v_field)
      into v_current, v_imported using v_day;

    if v_current is not null and not (v_field = any(v_imported)) then
      n_skipped := n_skipped + 1;
      continue;
    end if;

    execute format(
      'update nutrition_daily set %I = $2, imported_fields = '
      '(select array_agg(distinct f) from unnest(imported_fields || $3::text[]) f) '
      'where measured_on = $1', v_field
    ) using v_day, v_value, array[v_field];

    n_written := n_written + 1;
  end loop;
  return query select n_written, n_skipped;
end;
$$;

grant execute on function apply_imported_nutrition(jsonb) to service_role;
