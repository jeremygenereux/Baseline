-- ═══════════════════════════════════════════════════════════════════════════
-- BASELINE — vues d'agrégation hockey (§3.6)
-- Reproduisent les onglets « Performances Individuelles » et
-- « Performances sur la Saison » du fichier Numbers.
-- ═══════════════════════════════════════════════════════════════════════════

create view v_hockey_game_summary as
select
  g.id, g.played_on, g.week_no,
  sum(s.duration_s)                                  as toi_s,
  sum(s.duration_s)::numeric / nullif(sum(s.duration_s + s.rest_s),0) as ice_share,
  avg(s.duration_s)                                  as avg_shift_s,
  max(s.duration_s)                                  as longest_shift_s,
  min(s.duration_s)                                  as shortest_shift_s,
  sum(s.rest_s)                                      as rest_total_s,
  avg(s.rest_s)                                      as rest_avg_s,
  sum(s.time_oz_s)                                   as oz_s,
  sum(s.time_dz_s)                                   as dz_s,
  sum(s.goals) as g_, sum(s.assists) as a_, sum(s.points) as p_,
  sum(s.sog) as sog, sum(s.blocks) as bs,
  sum(s.passes_attempted) as passes, sum(s.passes_completed) as psc,
  sum(s.hits) as hits, sum(s.giveaways) as gv,
  sum(s.plus_minus) as plus_minus, sum(s.pim_s) as pim_s,
  sum(s.distance_m)                                  as distance_total_m,
  avg(s.distance_m)                                  as distance_avg_m,
  avg(s.max_speed_kmh)                               as vmax_avg,
  avg(s.explosivity_index)                           as explosivity_avg,
  avg(s.hr_min)                                      as hr_min_avg,
  avg(s.hr_max)                                      as hr_max_avg,
  sum(s.calories)                                    as kcal_total,
  avg(s.calories)                                    as kcal_per_shift,
  count(*)                                           as shift_count
from hockey_game g join hockey_shift s on s.game_id = g.id
where s.period_label is distinct from 'E'            -- exclure l'échauffement
group by g.id;

-- Onglet « Performances sur la Saison »
create view v_hockey_season_summary as
select
  g.season,
  g.calibre,
  count(distinct sm.id)                              as games,
  sum(sm.toi_s)                                      as toi_s,
  avg(sm.toi_s)                                      as toi_avg_s,
  avg(sm.avg_shift_s)                                as avg_shift_s,
  sum(sm.shift_count)                                as shift_count,
  sum(sm.g_) as g_, sum(sm.a_) as a_, sum(sm.p_) as p_,
  sum(sm.sog) as sog, sum(sm.bs) as bs,
  sum(sm.passes) as passes, sum(sm.psc) as psc,
  case when sum(sm.passes) > 0
       then sum(sm.psc)::numeric / sum(sm.passes) end as pass_pct,
  sum(sm.hits) as hits, sum(sm.gv) as gv,
  sum(sm.plus_minus)                                 as plus_minus,
  sum(sm.pim_s)                                      as pim_s,
  sum(sm.distance_total_m)                           as distance_total_m,
  avg(sm.distance_avg_m)                             as distance_avg_m,
  avg(sm.vmax_avg)                                   as vmax_avg,
  avg(sm.explosivity_avg)                            as explosivity_avg,
  sum(sm.kcal_total)                                 as kcal_total
from v_hockey_game_summary sm
join hockey_game g on g.id = sm.id
group by g.season, g.calibre;

-- §3.2 note d'implémentation : la bio-impédance se lit en moyenne glissante 7 j,
-- jamais en valeur brute du jour.
create view v_body_scan_7d as
select
  b.measured_at,
  b.weight_kg                                        as weight_raw_kg,
  avg(b.weight_kg)      over w                       as weight_7d_kg,
  avg(b.fat_pct)        over w                       as fat_pct_7d,
  avg(b.fat_mass_kg)    over w                       as fat_mass_7d_kg,
  avg(b.muscle_mass_kg) over w                       as muscle_mass_7d_kg
from body_scan b
window w as (
  order by b.measured_at
  range between interval '6 days' preceding and current row
);
