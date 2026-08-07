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

## 5. Architecture cible

Les écrans à venir, par ordre de valeur :

**Biologie** — bilans sanguins téléversés en PDF, extraction des marqueurs,
plages de référence, indicateur d'écart façon rapport de labo (§7.1), et
pondération par fraîcheur. C'est la section qui manque le plus : le §7.1 dit
que la référence visuelle de l'app, ce sont les rapports du CPET de l'UdeS et
de l'Hôpital Sainte-Croix — autant afficher les vrais.

**Sleep Lab** — stades, régularité, comparaison à ma propre plage. Alimenté par
export Apple Santé.

**Trajectoire** — projection des tendances poids, composition, force, VO₂max, et
ce qu'elles impliquent à 3, 6 et 12 mois.

**Récupération** — sauna, spa, photobiomodulation, percussion. Le trou actuel.

**Peau** — séries photographiques standardisées, cartographie des grains de
beauté, détection de changement d'une session à l'autre. À terme, modèles
propres. C'est le module le plus ambitieux et le plus utile.

**Onboarding** — un parcours d'entrée qui explique ce que fait l'app, connecte
les sources, et pose les repères physiologiques. Priorité haute : c'est le seul
endroit où l'app se présente.

**Import unifié** — un point d'entrée unique pour les exports des douze apps,
avec détection de format et prévisualisation, sur le modèle de l'import CSV
hockey déjà construit.

## 6. Direction visuelle

Le §7 tient toujours : **instrument de laboratoire, pas application de
fitness.** À y ajouter, une exigence de raffinement à la Apple — minimalisme
strict, hiérarchie typographique nette, mouvement rare et intentionnel, densité
d'information élevée sans encombrement.

Le sérieux vient de la retenue : peu de couleurs, peu d'animations, beaucoup de
blanc tournant, et des chiffres qui respirent. Chaque élément qui brille doit
avoir mérité de briller.

## 7. Principes non négociables

Ils viennent du MVP et ne changent pas :

1. **Une mesure invalide est enregistrée et affichée barrée, jamais effacée.**
2. **Jamais de score composite dont une composante manque.**
3. **Le stockage est en SI ; les unités ne sont qu'un affichage.**
4. **Une donnée absente ne ressemble jamais à un zéro mesuré.**
5. **Une suggestion dit toujours d'où vient son chiffre.**
6. **Rien de reconstruit n'est présenté comme mesuré.**
7. **La couleur encode la provenance** — le lime n'est que du Voltra.

Ces règles sont ce qui sépare un instrument d'un tableau de bord décoratif.
