-- BASELINE — les codes Withings identifiés cessent d'être « à nommer »
--
-- `withings_connection.unknown_types` a été écrit lors de la dernière
-- synchronisation, avant que la table officielle des `meastype` soit connue.
-- Onze des treize codes qu'elle contient sont depuis lus (155, 168, 169, 170,
-- 196, 226, 227…) ou écartés en connaissance de cause (173-175).
--
-- Les laisser en place ferait redemander à l'écran d'import ce à quoi on a
-- déjà répondu — et un écran qui redemande finit par n'être plus lu.
--
-- On filtre plutôt que de vider : **197 et 198 restent inconnus** et doivent
-- continuer d'être affichés avec leur échantillon. Aucune mesure n'est touchée
-- ici, seulement la liste de ce qui reste à identifier.

update withings_connection
set unknown_types = coalesce(
  (
    select jsonb_agg(entry)
    from jsonb_array_elements(unknown_types) as entry
    where (entry ->> 'type')::int not in (
      -- Désormais lus, d'après la table officielle des meastype
      4, 12, 73, 130, 135, 136, 137, 138, 139,
      155, 167, 168, 169, 170, 196, 226, 227, 229,
      -- Écartés volontairement : segmentaire, cinq valeurs par séance
      173, 174, 175
    )
  ),
  '[]'::jsonb
)
where id = 1;

comment on column withings_connection.unknown_types is
  'Codes meastype rencontrés que BaseLine ne sait pas nommer, avec un '
  'échantillon de valeur. Réécrit à chaque synchronisation. Les codes écartés '
  'volontairement (DELIBERATELY_UNMAPPED) n''y figurent pas : ils sont '
  'identifiés, pas inconnus.';
