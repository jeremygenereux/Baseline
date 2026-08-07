/**
 * BASELINE — protocoles guidés (v0.3)
 *
 * Un test mal exécuté ne produit pas une donnée imprécise : il produit une
 * donnée **fausse**, et rien à l'écran ne le signalera. Une tension prise le
 * bras ballant surestime de dix millimètres ; un IMTP tiré genoux trop fléchis
 * mesure autre chose que ce qu'on croit mesurer.
 *
 * D'où ces protocoles : chaque étape dit **quoi faire**, et surtout **ce qui
 * change si on la rate**. C'est ce second point qui transforme une consigne en
 * raison de la suivre.
 *
 * Le contenu vit ici, séparé de l'écran, pour la même raison que les moteurs :
 * il se relit, se corrige et se teste sans toucher au rendu.
 */

export type FigureKey =
  | "assis-repos"
  | "brassard"
  | "voltra-imtp"
  | "voltra-adducteurs"
  | "saut"
  | "ruban"
  | "chrono";

export interface ProtocolStep {
  id: string;
  title: string;
  /** Consignes, à l'impératif, une action par ligne. */
  instructions: string[];
  /** Ce qui change si l'étape est ratée. C'est ça qui fait suivre la consigne. */
  why?: string;
  figure?: FigureKey;
  /** Minuterie, quand l'étape en demande une. */
  durationSec?: number;
}

export interface Protocol {
  key: string;
  label: string;
  /** Ce que le test mesure, en une phrase. */
  purpose: string;
  equipment: string[];
  estimatedMin: number;
  /** À quelle fréquence il vaut la peine d'être refait. */
  cadence: "hebdomadaire" | "mensuel" | "trimestriel" | "annuel";
  steps: ProtocolStep[];
}

export const PROTOCOLS: Protocol[] = [
  // ─────────────────────────────────────────────────────────────
  {
    key: "blood-pressure",
    label: "Tension artérielle",
    purpose:
      "La pression dans tes artères au repos — le marqueur cardiovasculaire le plus " +
      "prédictif qu'un appareil grand public sache mesurer.",
    equipment: ["Tensiomètre à brassard", "Une chaise avec dossier", "Une table"],
    estimatedMin: 8,
    cadence: "mensuel",
    steps: [
      {
        id: "avant",
        title: "Une demi-heure avant",
        instructions: [
          "Pas de café, pas de tabac, pas d'effort.",
          "Vide ta vessie.",
        ],
        why:
          "Un café remonte la systolique de 5 à 10 mmHg pendant une heure, et une " +
          "vessie pleine de 10 à 15. Ces écarts dépassent ce qu'on cherche à mesurer.",
        figure: "chrono",
      },
      {
        id: "repos",
        title: "Cinq minutes assis, sans rien faire",
        instructions: [
          "Assieds-toi, dos contre le dossier.",
          "Pieds à plat au sol, jambes non croisées.",
          "Ne parle pas, ne regarde pas ton téléphone.",
        ],
        why:
          "Croiser les jambes ajoute 2 à 8 mmHg. Parler pendant la mesure en ajoute " +
          "autant. Le dos non soutenu fait monter la diastolique.",
        figure: "assis-repos",
        durationSec: 300,
      },
      {
        id: "brassard",
        title: "Place le brassard",
        instructions: [
          "Bras nu — ne roule pas la manche en garrot.",
          "Bord inférieur du brassard à deux centimètres au-dessus du pli du coude.",
          "Brassard à hauteur du cœur, avant-bras posé sur la table.",
          "Serré : deux doigts doivent passer, pas plus.",
        ],
        why:
          "Un bras qui pend sous le niveau du cœur surestime de 5 à 10 mmHg ; un bras " +
          "trop haut sous-estime d'autant. Un brassard lâche gonfle la lecture.",
        figure: "brassard",
      },
      {
        id: "mesures",
        title: "Trois mesures, une minute d'écart",
        instructions: [
          "Lance la première mesure et ne bouge pas.",
          "Attends une minute complète.",
          "Recommence deux fois.",
        ],
        why:
          "La première mesure est presque toujours la plus haute — c'est la réaction " +
          "au brassard lui-même. C'est la moyenne des deux dernières qui compte, et " +
          "c'est celle que tu saisiras.",
        figure: "brassard",
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  {
    key: "isometric",
    label: "Test isométrique",
    purpose:
      "La force que tu produis sans que le muscle change de longueur — le pic, mais " +
      "aussi la vitesse à laquelle tu l'atteins.",
    equipment: ["Voltra", "Sangle", "Point d'ancrage bas"],
    estimatedMin: 12,
    cadence: "hebdomadaire",
    steps: [
      {
        id: "echauffement",
        title: "Échauffe-toi",
        instructions: [
          "Cinq minutes de cardio léger.",
          "Deux tirages à environ la moitié de ton maximum.",
          "Un tirage à 80 %, puis une minute de repos.",
        ],
        why:
          "Un IMTP à froid sous-estime le pic de 5 à 10 % et fausse surtout la montée " +
          "de force — le RFD est bien plus sensible à l'échauffement que le pic.",
        figure: "chrono",
      },
      {
        id: "montage-imtp",
        title: "Monte le Voltra — tirage médian",
        instructions: [
          "Ancre la sangle au sol, barre à mi-cuisse.",
          "Pieds écartés à la largeur des hanches, sous la barre.",
          "Genoux à environ 130°, hanches à 145°.",
          "Dos plat, poitrine haute, bras tendus.",
        ],
        why:
          "L'angle des genoux décide de ce que tu mesures. Trop fléchi, tu testes les " +
          "quadriceps ; trop tendu, la chaîne postérieure. Reprends le même angle à " +
          "chaque séance, sinon les séries ne se comparent pas.",
        figure: "voltra-imtp",
      },
      {
        id: "consigne",
        title: "La consigne compte autant que la position",
        instructions: [
          "Prends la tension de la sangle sans tirer — pas de mou.",
          "Au signal : « pousse le sol le plus fort et le plus vite possible ».",
          "Tiens cinq secondes.",
          "Repos complet d'une minute entre les essais.",
        ],
        why:
          "« Le plus vite possible » donne un meilleur RFD, « le plus fort possible » " +
          "un meilleur pic. Demander les deux est le compromis retenu — mais change de " +
          "consigne et tes courbes deviennent incomparables.",
        figure: "voltra-imtp",
        durationSec: 5,
      },
      {
        id: "essais",
        title: "Trois essais valides",
        instructions: [
          "Refais l'essai si tu as pris de l'élan, ou s'il y avait du mou.",
          "Garde les trois meilleurs essais propres.",
        ],
        why:
          "Les sept portes de validité du §5 écartent d'elles-mêmes un essai avec " +
          "contre-mouvement — mais un essai écarté reste enregistré, barré, avec son motif.",
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  {
    key: "jump",
    label: "Saut CMJ",
    purpose:
      "La puissance de tes jambes, et surtout sa chute — un CMJ en baisse de plus de " +
      "10 % signale une fatigue neuromusculaire avant que tu ne la sentes.",
    equipment: ["MyJumpLab", "Trépied ou mur", "Deux mètres de dégagement"],
    estimatedMin: 8,
    cadence: "hebdomadaire",
    steps: [
      {
        id: "montage",
        title: "Place le téléphone",
        instructions: [
          "Téléphone à deux mètres, à hauteur de hanche.",
          "Ton corps entier dans le cadre, du sol à la tête.",
          "Même emplacement à chaque séance.",
        ],
        why:
          "L'app mesure le temps de vol. Un cadrage qui coupe les pieds au décollage " +
          "ou à la réception fausse la hauteur, sans le signaler.",
        figure: "saut",
      },
      {
        id: "execution",
        title: "Le saut",
        instructions: [
          "Mains aux hanches, et elles y restent.",
          "Descends vite jusqu'à mi-cuisse.",
          "Saute le plus haut possible, sans pause en bas.",
          "Réception jambes tendues, au même endroit.",
        ],
        why:
          "Les bras libres ajoutent 10 % de hauteur. Une pause en bas supprime le " +
          "cycle étirement-détente, et le saut ne mesure plus la même qualité.",
        figure: "saut",
      },
      {
        id: "essais",
        title: "Trois sauts",
        instructions: [
          "Trente secondes de repos entre chaque.",
          "Saisis les trois — l'app garde le meilleur.",
        ],
        why:
          "Un seul saut est trop bruité pour suivre une tendance. Trois donnent un " +
          "maximum stable à quelques millimètres près.",
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  {
    key: "circumference",
    label: "Circonférences",
    purpose:
      "Où le corps change de forme — un poids stable peut cacher deux centimètres " +
      "de moins à la taille et deux de plus aux cuisses.",
    equipment: ["Ruban de couturier ou scan ZOZO", "Un miroir"],
    estimatedMin: 10,
    cadence: "mensuel",
    steps: [
      {
        id: "quand",
        title: "Toujours dans les mêmes conditions",
        instructions: [
          "Le matin, à jeun, après être allé aux toilettes.",
          "Avant tout entraînement.",
        ],
        why:
          "Une séance de bras gonfle le tour de bras d'un bon centimètre pendant des " +
          "heures. Mesurer après l'entraînement, c'est mesurer la congestion.",
        figure: "chrono",
      },
      {
        id: "ruban",
        title: "Tiens le ruban correctement",
        instructions: [
          "Ruban à plat sur la peau, sans comprimer.",
          "Parallèle au sol — vérifie dans le miroir.",
          "Relâche complètement le muscle.",
          "Lis à la fin d'une expiration normale.",
        ],
        why:
          "Un ruban serré retire un à deux centimètres, un ruban oblique en ajoute " +
          "autant. C'est plus que la variation qu'on cherche à suivre sur un mois.",
        figure: "ruban",
      },
      {
        id: "reperes",
        title: "Les repères anatomiques",
        instructions: [
          "Taille : au plus étroit, entre la dernière côte et la crête iliaque.",
          "Hanches : au plus large des fessiers.",
          "Bras : à mi-distance entre l'acromion et l'olécrane, bras pendant.",
          "Cuisse : à mi-distance entre le pli inguinal et le genou.",
        ],
        why:
          "Deux centimètres plus haut sur la cuisse changent la mesure de trois " +
          "centimètres. Le repère compte plus que la précision du ruban.",
        figure: "ruban",
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  {
    key: "aerobic",
    label: "Test aérobie",
    purpose: "Ta cylindrée — le débit d'oxygène que ton corps sait utiliser à l'effort.",
    equipment: ["Gymnase ou piste", "Cônes", "Bande sonore du protocole"],
    estimatedMin: 25,
    cadence: "trimestriel",
    steps: [
      {
        id: "avant",
        title: "Les conditions",
        instructions: [
          "Pas de séance intense dans les 48 heures.",
          "Même surface et même chaussures qu'au test précédent.",
          "Note la température : elle entre dans la validité.",
        ],
        why:
          "Au-delà de 25 °C, un test de terrain sous-estime le VO₂max de plusieurs " +
          "points. La porte de validité V_TEMP du §5 le refusera d'elle-même.",
        figure: "chrono",
      },
      {
        id: "echauffement",
        title: "Échauffe-toi dix minutes",
        instructions: [
          "Cinq minutes de course facile.",
          "Trois accélérations progressives.",
          "Mobilité des chevilles et des hanches.",
        ],
        why:
          "Un test maximal à froid donne un palier de moins et un risque de blessure " +
          "de plus.",
      },
      {
        id: "test",
        title: "Le test",
        instructions: [
          "Suis la bande sonore, sans anticiper les bips.",
          "Va jusqu'à l'épuisement réel.",
          "Note le dernier palier complété, pas celui entamé.",
        ],
        why:
          "S'arrêter à 95 % de son maximum coûte un palier entier, soit environ " +
          "3 mL/kg/min. Le test ne vaut que s'il est mené au bout.",
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────
  {
    key: "wellbeing",
    label: "Bien-être mental",
    purpose:
      "Ton bien-être mental des deux dernières semaines, mesuré par le WHO-5 de " +
      "l'OMS — l'échelle la plus courte qui ait été validée, avec des seuils publiés.",
    equipment: ["Deux minutes au calme, sans interruption"],
    estimatedMin: 2,
    cadence: "hebdomadaire",
    steps: [
      {
        id: "periode",
        title: "Pense aux deux dernières semaines",
        instructions: [
          "Les questions portent sur les quatorze derniers jours, pas sur ce matin.",
          "Balaie la période entière : les bons jours comme les mauvais.",
        ],
        why:
          "Répondre sur l'humeur du moment mesure la météo, pas le climat. C'est la " +
          "fenêtre de deux semaines qui rend les scores comparables d'une fois à l'autre.",
      },
      {
        id: "instinct",
        title: "Réponds d'instinct",
        instructions: [
          "Première réponse qui vient — il n'y a pas de bonne réponse.",
          "Ne calcule pas de moyenne entre deux choix : prends le plus proche.",
        ],
        why:
          "Délibérer pousse les réponses vers le milieu de l'échelle et aplatit la " +
          "série : un score qui ne bouge jamais ne dit plus rien.",
      },
    ],
  },
];

export const PROTOCOL_BY_KEY = new Map(PROTOCOLS.map((p) => [p.key, p]));

export function protocolFor(key: string): Protocol | null {
  return PROTOCOL_BY_KEY.get(key) ?? null;
}

/**
 * Le bilan mensuel : les tests qui valent d'être refaits ensemble.
 *
 * Les enchaîner dans cet ordre n'est pas arbitraire — la tension et les
 * circonférences se prennent au repos, et un IMTP les fausserait pour l'heure
 * qui suit. Ce qui fatigue vient en dernier.
 */
export const MONTHLY_BILAN = [
  "blood-pressure",
  "circumference",
  "isometric",
  "jump",
] as const;

export function monthlyProtocols(): Protocol[] {
  return MONTHLY_BILAN.map((key) => PROTOCOL_BY_KEY.get(key)).filter(
    (p): p is Protocol => p != null,
  );
}

export function totalMinutes(protocols: Protocol[]): number {
  return protocols.reduce((a, p) => a + p.estimatedMin, 0);
}
