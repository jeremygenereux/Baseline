# BaseLine

Dashboard de performance athlétique personnel. La spec de référence est
`BaseLine_Spec_MVP.md` (v0.1, août 2026) — les commentaires du code renvoient à
ses sections (§4, §5, §7…).

**Ce que fait l'app, dans l'ordre :** saisir une mesure en moins de 30 s, la
valider contre des règles de protocole avant de l'enregistrer, croiser les
mesures pour produire un verdict actionnable. Toute fonctionnalité qui n'aide
pas à saisir, valider ou croiser est hors MVP (§2.3).

## Structure

```
src/lib/rules/       moteurs — fonctions pures, ni React ni Supabase
  validity.ts        §5 · les 7 portes de validité + le blocage préventif
  hri.ts             §4.1 · indice de préparation hockey 0-100
  alerts.ts          §4.2 · les 12 règles d'alerte
  vo2max.ts          §4.3 · décomposition relatif / absolu
  engine.ts          point d'entrée + agrégations glissantes
src/lib/fixtures/    jeu de test de référence du 1er août 2026 (§9)
supabase/migrations/ schéma §3, vues d'agrégation, RLS
```

## Règles non négociables

- **Une mesure invalide est enregistrée, jamais silencieusement écartée** :
  elle sort de toutes les moyennes et s'affiche barrée avec son motif (§5).
- **Jamais de score composite dont une composante manque** — le HRI affiche
  `— (données insuffisantes)` plutôt qu'un chiffre faux (§4.1).
- **VO₂max toujours relatif ET absolu côte à côte** (§4.3).
- **Le lime `--voltra` n'apparaît que sur des données de l'appareil Voltra**
  (§7.2). La couleur encode la provenance.
- **Le mono sur toutes les valeurs numériques, sans exception** (§7.3).
- Composition corporelle : moyenne glissante 7 j par défaut, jamais la valeur
  brute du jour (§3.2).

## Commandes

```bash
npm run dev:local              # Supabase + Next + onglets, tout en un
npm run dev:local -- --reset   # BD à neuf (migrations) puis seeds
npm run dev:local -- --seed    # rejoue les seeds sans toucher au schéma
npm run stop                   # arrête le stack Supabase de BaseLine

npm test                       # Vitest — moteurs et parseurs (§1.2)
npm run typecheck
npm run build                  # écrit dans .next-build, isolé du serveur de dev
```

## Cohabitation avec les autres projets

Chaque projet local a son bloc de ports. BaseLine a été déplacé sur 5443x
parce qu'Asteryx One utilise les défauts du CLI et entrait en collision sur
l'API, la base, le shadow, le Studio **et** le port Next.

| Projet | Supabase | `project_id` | Next |
|---|---|---|---|
| Asteryx One | 5432x (défauts) | `asteryx-one` | 3000 |
| Brunos | 5442x | `Brunos` | 3001 |
| **BaseLine** | **5443x** | `Baseline` | **3002** |

Une variable `NEXT_PUBLIC_SUPABASE_URL` ou `SUPABASE_SERVICE_ROLE_KEY`
exportée dans le shell **a priorité sur `.env.local`**, dans Next comme dans
Node. L'app lirait alors la base d'un autre projet sans rien signaler :
`scripts/dev.sh` refuse de démarrer dans ce cas.

Le CLI Supabase agit selon le **répertoire courant** — `supabase db reset`
lancé du mauvais dossier effacerait l'autre projet. `scripts/dev.sh` vérifie
donc `project_id` avant toute action et refuse de s'exécuter ailleurs.

`npm run dev:local` **remplace automatiquement** un serveur de dev BaseLine
déjà en cours : c'est le nôtre, dans notre dossier, rien à protéger. Un
processus étranger sur le même port est en revanche refusé et nommé.

`next dev` et `next build` ne partagent pas leur dossier de sortie : un build
lancé pendant que le serveur de dev tourne écraserait son runtime React et la
page cesserait de s'hydrater, sans autre symptôme qu'un 404 sur `main-app.js`.

## État

**Les 12 étapes de la §10 sont livrées.** Écrans : `/` Aujourd'hui, `/corps`,
`/force`, `/hockey` (+ match, + import CSV), `/aerobie`, `/saisir` (8
formulaires, `⌘K`). Pont CLI Voltra sur `/api/voltra/run`, local uniquement —
et branché dans le test isométrique guidé : mode isométrique, charge, relâche,
rapatriement du pic en newtons (`lib/voltra/isometric.ts`, lbf × 4,4482).
La liste blanche ne pilote que ce que les tests exigent (`set-mode` accepte
`isometric` seul) et refuse `load --force` : l'app ne contourne jamais une
barrière de sécurité de l'appareil, y compris l'acceptation du risque
physique, qui se fait soi-même dans un terminal.

**v0.2, hors spec** : `/recuperation`, `/biologie`, `/dossier`, `/profil`,
`/importer` (Apple Santé), `/sante` (exploration), `/liens` (corrélations).

**v0.3 — le recentrage** : BaseLine est un **OS de longévité**, pas un tracker
temps réel (Bevel et la montre le font déjà). Deux visages :

- **La consultation** — le rituel vit dans `/bilan`, plein écran façon Neko :
  la scène « Sources » d'abord (dépôt d'export.zip lu sur la machine, sync
  Withings, fraîcheur par app, orbe de progression indexée sur les octets
  réellement lus — la mécanique d'import vit dans `use-apple-import.ts`,
  partagée avec `/importer`), puis hebdo (revue module par module + WHO-5) ou
  mensuel (les 4 tests guidés d'abord, puis la revue). Les scènes de module
  affichent le scan ZOZO en 3D (canvas unique persistant — un canvas par scène
  épuise les contextes WebGL), orbe sur la zone du système, silhouette SVG en
  repli. `rules/bilan.ts` compare période contre période
  précédente avec **le sens du mieux déclaré à l'avance** — une FC qui baisse
  est un progrès, un poids ne se juge que contre son couloir, et sous 2 % on
  dit « stable ». « Terminer le bilan » inscrit `bilan_run` : c'est cette date
  qui permet à l'accueil de dire « dû depuis N jours » sans l'inventer.
- **L'atlas** — le reste du temps, des tendances à la Bevel : l'accueil met le
  **rendez-vous** en premier, puis l'état des systèmes en **anneaux de
  bandes** (`data/atlas.ts` : la part des indicateurs dans leur bonne bande —
  un compte, jamais un score composite ; la couleur vient du pire). `/sante`
  est la porte des tendances ; les cinq pages système restent, en sous-pages.

Navigation à quatre : **Bilan · Santé · Saisir · Profil** (`navigation.ts`).
Le WHO-5 (`wellbeing_entry`, saisie manuelle) est le seul questionnaire :
échelle OMS mot pour mot, seuil publié (52), jamais de langage diagnostique.

### Corrélations : ce qui empêche la pêche

`rules/hypotheses.ts` déclare **à l'avance** les paires testées, avec décalage,
sens attendu et justification. Croiser les 70 mesures entre elles ferait 5 000
tests dont 250 seraient « significatifs » par hasard. Trois garde-fous :
minimum 25 jours appariés, correction de Benjamini-Hochberg sur le lot,
et jamais de coefficient sans son `n`, son intervalle et sa valeur q.

Spearman plutôt que Pearson : une seule nuit blanche déplace moins un rang
qu'une valeur. Et une limite qu'on ne peut que dire — les séries quotidiennes
sont autocorrélées, donc les p sont optimistes.

### Withings — deux contraintes de l'API

- **`localhost` et les IP privées sont refusés comme URL de rappel.** La
  redirection atterrit donc hors de l'app ; le code se récupère par collage
  depuis la barre d'adresse. Il expire en 30 s.
- **L'API répond HTTP 200 même sur un refus** — le verdict est dans `status`,
  où 0 seul veut dire réussi. Vérifié contre l'API réelle : un mauvais
  `client_id` rend `200 / status 503`.

Le `client_secret` ne part jamais : les appels sont signés en HMAC-SHA256
(paramètres triés par nom, valeurs jointes par des virgules). Il vit dans
`.env.local`, jamais en base. Deux pièges de `getmeas` : `category = 2` est un
**objectif**, pas une mesure, et `attrib = 1` veut dire que la balance ignore
qui s'est pesé.

### Indicateurs plutôt que mesures brutes

`rules/indicators.ts` situe une valeur sur une **échelle nommée** au lieu
d'afficher un nombre nu. Trois règles : une bande porte toujours le repère de
ses seuils (affiché à l'écran), un indicateur sans données dit ce qui lui
manque, et une mesure de laboratoire prime sur une estimation d'appareil — le
CPET à 47,7 l'emporte sur les 38,8 de la montre.

Les mesures brutes restent, repliées derrière « Voir les N mesures ».

### Une seule vérité par mesure

**L'invariant :** `health_daily`, `sleep_night`, `health_workout` et
`zozo_scan` sont écrites par les machines et **jamais** par un humain.
`vitals_daily`, `nutrition_daily`, `body_scan` et `circumference` sont écrites
par un humain et **jamais** par une machine. Les circonférences ont leur
cascade dans `data/body.ts` : le ruban manuel prime sur le CSV ZOZO à date
égale, la « précédente » d'un delta vient toujours d'un jour antérieur — pas
de l'autre source du même jour. Un import ne peut plus écraser une saisie parce qu'il n'écrit pas dans
cette table — une serrure plutôt qu'une note sur la porte.

`lib/metrics/registry.ts` déclare, pour chaque clé logique, une **liste
ordonnée de sources : l'ordre est la priorité**. `lib/metrics/resolve.ts`
l'applique et retient la provenance de chaque point. Les deux sont purs, donc
testés — contrairement à toute la couche `lib/data/`, qui importe `server-only`
et reste hors de portée de Vitest.

Tout écran lit par `lib/data/metrics.ts` → `loadSeries()`. Lire une table
directement, c'est réintroduire le défaut d'origine : `/corps` annonçait
« aucun scan » pendant que `/sante` montrait neuf ans du même poids.

Trois pièges déjà rencontrés, à ne pas réintroduire :

- **Une lecture paginée doit trier sur une clé unique.** Sur `measured_on` seul,
  PostgreSQL peut rendre un ordre différent d'une page à l'autre : une ligne
  disparaît sans le moindre signal. Constaté — 368 jours de pas lus comme 367.
  `health_daily` se trie sur `(measured_on, metric)`.

- **PostgREST tronque à `max_rows` = 1 000 sans rien signaler.** Toute lecture
  susceptible de dépasser mille lignes passe par `selectAll` (`data/unwrap.ts`).
  Neuf ans d'historique quotidien font trois mille journées.
- **La SDNN d'Apple n'est pas la RMSSD.** Colonnes distinctes, jamais
  moyennées ensemble. Le rapport 7 j ÷ 28 j étant sans dimension, `rules/hrv.ts`
  choisit *une* métrique par calcul et l'affiche.

Hors MVP, par la §2.2 : saisie shift-par-shift, body map 3D, HealthKit, Apple
TV, Bevel, météo/iCal, galerie de photos.

À faire avant que l'app soit pleinement utile :
- saisir tes circonférences ZOZO et tes vitaux du jour ;
- refaire les tests isométriques dans les règles (les trois du 1er août sont
  invalides, donc le HRI reste neutralisé) ;
- renseigner le couloir de poids cible, sinon `WEIGHT_DRIFT` reste muette.
