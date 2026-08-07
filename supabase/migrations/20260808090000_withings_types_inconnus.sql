-- BASELINE v0.3 — garder trace des mesures Withings non reconnues
--
-- La synchronisation les rapportait à l'écran puis les oubliait. Or c'est
-- précisément l'information qui permet de les nommer : le code seul ne dit
-- rien, mais « code 226, dernière valeur 1743 » se reconnaît d'un coup d'œil
-- dans l'app Withings.
--
-- Deviner la correspondance écrirait une valeur sous un mauvais nom — on
-- collecte donc la preuve au lieu de supposer.

alter table withings_connection
  add column unknown_types jsonb not null default '[]'::jsonb;

comment on column withings_connection.unknown_types is
  'Codes de mesure Withings non catalogués, avec un échantillon de valeur. Sert à les identifier avant de les ajouter à MEASURE_TYPES.';
