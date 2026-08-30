# BASELINE — vision long terme

*Document vivant. Rédigé le 3 août 2026, après la livraison du MVP v0.1.*

---

## 1. L'ambition

BaseLine doit devenir une **plateforme de longévité personnelle** — au niveau de
ce que fait Neko Health, et si possible au-delà sur ce qui compte pour moi.

Ce qui distingue l'ambition d'un tracker de plus : Neko mesure une fois par an
dans une clinique. BaseLine mesure en continu, avec mes propres instruments, et
garde la mémoire longue. La clinique a de meilleurs capteurs ; moi j'ai la
série temporelle et le contexte.

À terme, mes propres protocoles de scan — notamment **le suivi de la peau**,
avec mes propres modèles, pour surveiller l'évolution des grains de beauté et
des lésions. Le dépistage précoce du mélanome est exactement le genre de
problème où une série photographique standardisée et régulière bat une visite
annuelle.

## 2. Ce que BaseLine n'est pas, et ne sera pas

**Ce n'est pas un produit.** Aucune commercialisation, aucune levée, aucun
utilisateur payant. Cette contrainte est une liberté : elle dispense de la
conformité HIPAA, du RGPD en tant que responsable de traitement, de la
certification dispositif médical, et de toutes les restrictions qui rendent les
apps de santé grand public timides. Je peux calculer ce que je veux, afficher
ce que je veux, et me tromper à mes frais.

**Ce n'est pas un journal quotidien.** Je ne remplace aucune app existante.
Bevel reste mon hub quotidien, Apple Santé reste l'agrégateur système. BaseLine
sert aux **tests hebdomadaires et mensuels** : je mesure, je compare à mon
baseline, je décide. L'usage est celui d'un instrument de laboratoire qu'on
sort pour une session, pas d'une montre qu'on porte.

**Ce n'est pas un dispositif médical.** Les seuils sont des repères
d'entraînement issus de la littérature, pas des diagnostics.

**Accès :** strictement personnel. Au plus, deux ou trois amis avec leur propre
compte, leurs propres données, sans partage entre comptes. Jamais d'inscription
ouverte.

## 3. Le rôle réel : centraliser, pas remplacer

Mes données vivent dans une douzaine d'apps. BaseLine ne cherche pas à les
remplacer mais à **récupérer leurs exports et croiser ce qu'elles ne croisent
pas**.

| App | Ce qu'elle couvre | Ce que BaseLine en tire |
|---|---|---|
| **Bevel** | Hub quotidien : nutrition, biologie, sommeil, VFC, bien-être, santé sexuelle, entraînements | Biomarqueurs sanguins, vitaux, nutrition |
| **Apple Santé** | Agrégateur système, sommeil, FC, pas | Sommeil détaillé, vitaux, activité |
| **Withings** | Composition corporelle segmentaire | Masse par segment, tendances |
| **ZOZO Fit** | Scan 3D | Maillage, circonférences, forme |
| **Beyond+ / Voltra** | Force isométrique | Pic, RFD, temps au pic — déjà branché |
| **Beep** | Tests VO₂max | Paliers, VO₂max estimé |
| **MyJumpLab** | CMJ | Hauteur de saut |
| **HockeyTracker** | Performance sur glace | Shifts, FC, distance — déjà branché par CSV |
| **SwimUp** | Natation | Volume, allure |
| **Slopes** | Snowboard | Dénivelé, vitesse, volume |
| **AllTrails** | Randonnée | Distance, dénivelé |
| **Hyperice** | Hypervolt 3 | Séances de percussion |
| **RougeCare** | Panneau Tabletop Rouge G4 | Séances de photobiomodulation |
| **HidrateSpark Pro** | Hydratation | Volume quotidien |
| **Progress Pics** | Suivi photo | Séries standardisées |

**Trou identifié :** aucune app ne suit le **sauna et le spa**. Les règles
`SAUNA_CONFLICT`, `PBM_ORDER` et `SPA_TEMP` du §4.2 existent déjà mais n'ont
aucune source de données. C'est le premier module à construire.

## 4. Ce que les références font bien

### Bevel — la section Biologie

Bevel 3.0 permet de téléverser des bilans sanguins et en **extrait
automatiquement les biomarqueurs**, qui atterrissent dans un onglet Biologie
couvrant plus de 100 marqueurs — métaboliques, cardiovasculaires, hormonaux,
nutritionnels. Son **âge biologique** est recalculé chaque semaine à partir des
données de wearables, des habitudes et du sang.

Le détail à voler : **les biomarqueurs sanguins sont pondérés selon leur
fraîcheur.** Moins de six mois, poids plein ; au-delà, décote progressive.
C'est exactement la règle de péremption du §4.1 appliquée à la biologie, et ça
règle proprement le problème d'un bilan de 2023 qui pèserait autant qu'un bilan
de la semaine dernière.

### Withings — la trajectoire corporelle

Health Mate s'organise en quatre temps : **Measure, Act, Improve, Repeat**.
L'écran de composition corporelle affiche une **silhouette annotée** avec les
pourcentages de gras et de muscle par bras, jambes et tronc — c'est exactement
la carte segmentaire du §6.2, déjà construite. Leur *Health Improvement Score*
consolide tout en un chiffre, avec des sous-scores par domaine.

Le détail à voler : la **projection de trajectoire**. Ne pas seulement montrer
où j'en suis, mais où la tendance actuelle me mène.

### Apple Santé — le laboratoire du sommeil

Apple Santé couvre plus de 100 métriques sur une douzaine de catégories, avec
les **stades de sommeil** (REM, profond, core), la régularité du coucher, et
depuis iOS 26.4 une **heure de coucher moyenne**. Son panneau *Vitals*
superpose cinq métriques nocturnes sur un même graphique : FC, fréquence
respiratoire, température du poignet, oxygène sanguin, durée de sommeil.

Le détail à voler : **Vitals compare chaque nuit à ta propre plage normale**,
pas à une norme de population. C'est le principe de BaseLine, appliqué au
sommeil.

## 5. Réorientation — le test comme objet de première classe

*Ajouté le 6 août 2026, relecture PO après la v0.3.*

### Le diagnostic

La v0.3 a posé les deux visages (la consultation, l'atlas) et le spectacle du
bilan. Mais un écart demeure avec le besoin initial — un health OS où l'on
**fait des tests** à la Neko : le test n'est pas encore un objet de première
classe. Ses symptômes :

- Les résultats de tests sont dilués dans les systèmes : l'IMTP vit quelque
  part dans Entraînement, la tension quelque part dans Cardio. **Aucune fiche
  ne raconte un test** — dernier résultat, historique, protocole, cadence,
  bouton refaire. Neko, c'est d'abord ça.
- « Saisir » est une entrée de premier niveau alors que c'est un outil. Dans
  un health OS on ne « saisit » pas : on **passe un test** ou on **connecte
  une source**. La correction de valeur importée est un geste rare.
- Les cadences sont codées en dur (`hebdomadaire`, `mensuel`…) alors que le
  besoin est « le temps que *je* règle pour *mes* tests ».
- Le Dossier est orphelin : biologie et CPET sont en réalité des **résultats
  de tests de laboratoire** — des fiches de test à cadence annuelle, pas une
  section à part.

### La cible

Trois objets, et rien d'autre au premier niveau :

| Objet | Question | Écran |
|---|---|---|
| **Le bilan** | quand est mon prochain rendez-vous, et que dit-il ? | `/bilan` — inchangé |
| **Les tests** | que sais-je mesurer, à quelle cadence, et où en est chacun ? | `/tests` — à construire |
| **L'atlas** | comment vont mes systèmes entre deux bilans ? | `/sante` — inchangé |

`/tests` est la bibliothèque : chaque test a sa **fiche** — protocole, cadence
réglable, historique de résultats avec tendance, validité, provenance, bouton
« refaire ». Le bilan devient une *séquence de fiches dues* ; l'atlas reste la
lecture continue. La saisie de correction descend dans `⌘K` et Profil.

## 6. Les tests à venir — fabriqués maison

L'ambition long terme : remplacer un à un les outils tiers par nos propres
protocoles de mesure, caméra et capteurs en tête. La règle de fabrication est
la même pour tous :

> **Capture → analyse → mesure candidate → confirmation humaine → table de
> saisie.** La machine propose, l'humain confirme — l'invariant
> machine/humain tient : un pipeline maison écrit dans les tables de saisie,
> comme le pont Voltra.

Et la règle de bascule : **un outil maison ne remplace l'outil de référence
qu'après validation en parallèle** — N sessions où l'on mesure avec les deux,
l'erreur moyenne affichée, la bascule quand elle est sous le seuil déclaré à
l'avance. BaseLine s'applique sa propre méthode.

### Par la caméra (pose estimation, navigateur — MediaPipe/wasm)

| Test | Remplace | Comment | Bascule quand |
|---|---|---|---|
| **Saut vertical** | MyJumpLab | vidéo 240 ips, temps de vol par détection du contact des pieds ; h = g·t²/8 | erreur < 1 cm sur 10 sessions parallèles |
| **Mobilité / ROM** | — | squat profond, flexion avant, épaule : angles articulaires sur vidéo guidée | n/a (pas de référence — protocole figé dès le départ) |
| **Posture** | — | photo face + profil standardisées : tête avancée, épaules, bassin | n/a |
| **Équilibre unipodal** | — | durée + amplitude d'oscillation, yeux ouverts/fermés | n/a |
| **Vitesse de barre (VBT)** | — | suivi de barre sur vidéo, profil charge-vitesse — complément du Voltra | comparé au mode isocinétique Voltra |
| **Sprint court / agilité** | — | franchissement de deux repères au sol, chrono par CV | n/a |

### Par le rig photo (trépied, positions marquées, éclairage constant)

| Test | Remplace | Comment |
|---|---|---|
| **Photos de progrès** | Progress Pics | protocole de pose guidé, contrôle qualité d'éclairage à la capture — la galerie §6.2 enfin |
| **Peau** | — | mêmes photos + macro : cartographie des grains de beauté, appariement entre sessions, alerte sur changement de taille/couleur/bord. **Jamais un diagnostic** — une alerte dit « montre ça à un dermatologue », rien d'autre |
| **Mensurations 3D** | ZOZO Fit | deux voies à évaluer : photogrammétrie locale (COLMAP, lourd, offline) ou modèle paramétrique ajusté sur silhouettes (SMPL — plus stable pour des circonférences). Sortie `.obj` aux mètres (le garde-fou des 5 % existe), **circonférences extraites du maillage par plans de coupe** — déterministe, donc testable | 
| **Posture 3D** | — | sous-produit du scan : asymétries d'épaules/bassin mesurées sur le maillage |

Bascule ZOZO : 5 scans parallèles, écart moyen par site < 1 cm.

### Sans caméra

| Test | Comment | Garde-fou |
|---|---|---|
| **Temps de réaction** | simple/choix, à l'écran — trivial et validé | cadence trimestrielle, effet d'apprentissage nommé à l'écran |
| **Cognitif (Stroop, n-back)** | à l'écran | idem — les scores montent par entraînement au test, pas par santé |
| **Profil force-vitesse** | modes isocinétiques du Voltra, déjà dans la liste blanche CLI | protocole guidé comme l'isométrique |
| **Grip** | Voltra, poignée | idem |

### L'infrastructure commune

- **Capture guidée dans le navigateur** (getUserMedia + cadrage superposé +
  contrôle qualité : lumière, distance, cadence) — un composant, tous les
  tests CV l'utilisent.
- **Analyse locale.** Pose estimation en wasm dans la page ; la
  photogrammétrie, trop lourde, passe par un **CLI compagnon local** derrière
  un pont à liste blanche, sur le modèle exact du pont Voltra.
- **Rien ne part dans un nuage.** Les vidéos et photos restent sur la
  machine ; seule la mesure confirmée est écrite.
- **iOS/watchOS plus tard** : capture native 240 ips, LiDAR/TrueDepth pour le
  scan, HealthKit en direct — quand le besoin de l'export.zip disparaîtra.

## 7. Roadmap

| Version | Nom | Contenu | Sortie quand |
|---|---|---|---|
| **v0.4** | Le protocole | `/tests` (bibliothèque + fiches + cadences réglables), nav resserrée (Bilan · Tests · Santé · Profil), MyJumpLab CSV, module sauna/spa (le trou du §3) | les 4 tests actuels ont leur fiche et leur cadence réglée |
| **v0.5** | L'œil | socle capture+pose ; **saut vertical maison** en validation parallèle contre MyJumpLab ; temps de réaction ; équilibre | l'erreur du saut est mesurée et affichée |
| **v0.6** | Le rig | protocole photo standardisé, photos de progrès, posture ; **peau v1** (cartographie + diff entre sessions) | deux sessions de rig comparées |
| **v0.7** | La forme | mensurations 3D maison, validation contre ZOZO, circonférences extraites du maillage | 5 scans parallèles sous 1 cm d'écart moyen |
| **v0.8** | Compagnon | app iOS/watchOS de capture, HealthKit direct | l'export.zip devient optionnel |

### La pratique git qui va avec

À partir de v0.4 : `main` reste toujours livrable ; **une branche par
expérience risquée** (`exp/jump-cv`, `exp/scan-smpl`), fusionnée seulement
quand la validation parallèle est concluante — sinon la branche meurt et le
constat va dans ce document. L'incrémental sûr se commit directement sur
`main`, souvent et petit ; un tag par version (`v0.4.0`…). Les expériences CV
produisent des artefacts lourds (vidéos d'essai, maillages) : ils vivent hors
dépôt, seuls les scripts et les mesures de validation sont versionnés.

## 8. Direction visuelle

Le §7 tient toujours : **instrument de laboratoire, pas application de
fitness.** À y ajouter, une exigence de raffinement à la Apple — minimalisme
strict, hiérarchie typographique nette, mouvement rare et intentionnel, densité
d'information élevée sans encombrement.

Le sérieux vient de la retenue : peu de couleurs, peu d'animations, beaucoup de
blanc tournant, et des chiffres qui respirent. Chaque élément qui brille doit
avoir mérité de briller.

## 9. Principes non négociables

Ils viennent du MVP et ne changent pas :

1. **Une mesure invalide est enregistrée et affichée barrée, jamais effacée.**
2. **Jamais de score composite dont une composante manque.**
3. **Le stockage est en SI ; les unités ne sont qu'un affichage.**
4. **Une donnée absente ne ressemble jamais à un zéro mesuré.**
5. **Une suggestion dit toujours d'où vient son chiffre.**
6. **Rien de reconstruit n'est présenté comme mesuré.**
7. **La couleur encode la provenance** — le lime n'est que du Voltra.

Ces règles sont ce qui sépare un instrument d'un tableau de bord décoratif.
