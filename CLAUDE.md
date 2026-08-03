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

`next dev` et `next build` ne partagent pas leur dossier de sortie : un build
lancé pendant que le serveur de dev tourne écraserait son runtime React et la
page cesserait de s'hydrater, sans autre symptôme qu'un 404 sur `main-app.js`.

## État

**Les 12 étapes de la §10 sont livrées.** Écrans : `/` Aujourd'hui, `/corps`,
`/force`, `/hockey` (+ match, + import CSV), `/aerobie`, `/saisir` (8
formulaires, `⌘K`). Pont CLI Voltra sur `/api/voltra/run`, local uniquement.

Hors MVP, par la §2.2 : saisie shift-par-shift, body map 3D, HealthKit, Apple
TV, Bevel, météo/iCal, galerie de photos.

À faire avant que l'app soit pleinement utile :
- saisir tes circonférences ZOZO et tes vitaux du jour ;
- refaire les tests isométriques dans les règles (les trois du 1er août sont
  invalides, donc le HRI reste neutralisé) ;
- renseigner le couloir de poids cible, sinon `WEIGHT_DRIFT` reste muette.
