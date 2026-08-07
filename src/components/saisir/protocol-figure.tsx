import type { FigureKey } from "@/lib/protocols";

/**
 * Les pictogrammes des protocoles.
 *
 * Dessinés à la main en SVG plutôt qu'illustrés : une position se montre en
 * quelques traits, et un trait suit la charte — un dessin importé ne le ferait
 * pas. Le vert marque **ce qu'il faut regarder** : l'angle, la hauteur, le
 * repère. Le reste est en gris.
 */

const S = {
  body: "var(--text-faint)",
  accent: "var(--primary)",
  guide: "var(--border-hi)",
};

export function ProtocolFigure({ figure }: { figure: FigureKey }) {
  return (
    <div className="flex justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-hi)] p-4">
      <svg
        viewBox="0 0 120 100"
        className="h-32 w-auto"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        role="img"
        aria-label={LABELS[figure]}
      >
        {FIGURES[figure]}
      </svg>
    </div>
  );
}

const LABELS: Record<FigureKey, string> = {
  "assis-repos": "Position assise, dos au dossier, pieds à plat",
  brassard: "Brassard au bras, à hauteur du cœur",
  "voltra-imtp": "Tirage médian : genoux à 130°, hanches à 145°",
  "voltra-adducteurs": "Test d'adduction, sangle à la cheville",
  saut: "Saut vertical, mains aux hanches",
  ruban: "Ruban parallèle au sol, à plat sur la peau",
  chrono: "Temps d'attente",
};

const FIGURES: Record<FigureKey, React.ReactNode> = {
  "assis-repos": (
    <>
      {/* Chaise */}
      <path d="M38 84 V44 M38 44 H72 M72 44 V84" stroke={S.guide} strokeWidth="2" />
      <path d="M38 62 H72" stroke={S.guide} strokeWidth="2" />
      {/* Corps */}
      <circle cx="52" cy="30" r="7" stroke={S.body} strokeWidth="2" />
      <path d="M52 37 V62" stroke={S.body} strokeWidth="2.5" />
      {/* Dos contre le dossier */}
      <path d="M52 40 L40 40" stroke={S.accent} strokeWidth="2" strokeDasharray="2 3" />
      {/* Cuisse et jambe : pieds à plat */}
      <path d="M52 62 H76 V84" stroke={S.body} strokeWidth="2.5" />
      <path d="M70 84 H84" stroke={S.accent} strokeWidth="3" />
      {/* Avant-bras posé */}
      <path d="M52 46 H80" stroke={S.body} strokeWidth="2" />
      <path d="M56 52 H92" stroke={S.guide} strokeWidth="2" />
    </>
  ),

  brassard: (
    <>
      {/* Buste */}
      <circle cx="34" cy="24" r="7" stroke={S.body} strokeWidth="2" />
      <path d="M34 31 V64" stroke={S.body} strokeWidth="2.5" />
      {/* Cœur, repère de hauteur */}
      <circle cx="40" cy="44" r="3" fill={S.accent} />
      <path d="M40 44 H104" stroke={S.accent} strokeWidth="1.5" strokeDasharray="3 3" />
      {/* Bras posé, brassard à hauteur du cœur */}
      <path d="M34 38 L62 44 H96" stroke={S.body} strokeWidth="2.5" />
      <rect x="64" y="37" width="18" height="14" rx="3" stroke={S.accent} strokeWidth="2.5" />
      {/* Table */}
      <path d="M56 54 H108" stroke={S.guide} strokeWidth="2" />
    </>
  ),

  // De profil : les deux angles qui définissent le test — hanche et genou — ne
  // sont visibles que de côté. De face, la position ne se lit pas.
  "voltra-imtp": (
    <>
      {/* Sol et plaque d'ancrage, sous la barre */}
      <path d="M10 90 H110" stroke={S.guide} strokeWidth="2" />
      <rect x="55" y="84" width="16" height="6" rx="1" stroke={S.guide} strokeWidth="2" />
      {/* Sangle tendue, sans mou */}
      <path d="M63 84 V61" stroke={S.accent} strokeWidth="2" />
      {/* Tête et tronc : hanches en arrière, dos plat incliné */}
      <circle cx="56" cy="18" r="6" stroke={S.body} strokeWidth="2" />
      <path d="M53 24 L40 54" stroke={S.body} strokeWidth="2.5" />
      {/* Bras tendu, vertical jusqu'à la barre */}
      <path d="M51 30 L58 60" stroke={S.body} strokeWidth="2" />
      {/* Cuisse et tibia : genou en avant */}
      <path d="M40 54 L56 72 L52 90" stroke={S.body} strokeWidth="2.5" />
      {/* Barre à mi-cuisse, devant le corps */}
      <path d="M50 60 H80" stroke={S.accent} strokeWidth="3.5" />
      {/* Les deux angles qui définissent la position */}
      <path d="M46 40 a16 16 0 0 1 2 20" stroke={S.accent} strokeWidth="1.5" />
      <text x="10" y="46" fill={S.accent} fontSize="9" fontFamily="monospace">
        145°
      </text>
      <path d="M48 63 a14 14 0 0 0 2 18" stroke={S.accent} strokeWidth="1.5" />
      <text x="24" y="80" fill={S.accent} fontSize="9" fontFamily="monospace">
        130°
      </text>
    </>
  ),

  "voltra-adducteurs": (
    <>
      <path d="M14 88 H106" stroke={S.guide} strokeWidth="2" />
      <circle cx="44" cy="24" r="7" stroke={S.body} strokeWidth="2" />
      <path d="M44 31 V54" stroke={S.body} strokeWidth="2.5" />
      {/* Jambe fixe et jambe testée */}
      <path d="M44 54 L38 88" stroke={S.body} strokeWidth="2.5" />
      <path d="M44 54 L66 76" stroke={S.accent} strokeWidth="3" />
      {/* Sangle à la cheville, tirée vers l'extérieur */}
      <rect x="62" y="72" width="10" height="8" rx="2" stroke={S.accent} strokeWidth="2" />
      <path d="M72 76 H100" stroke={S.accent} strokeWidth="2" strokeDasharray="3 3" />
      <path d="M94 71 L100 76 L94 81" stroke={S.accent} strokeWidth="2" />
    </>
  ),

  saut: (
    <>
      <path d="M14 88 H106" stroke={S.guide} strokeWidth="2" />
      {/* Position basse, mi-cuisse */}
      <circle cx="40" cy="42" r="6" stroke={S.guide} strokeWidth="2" />
      <path d="M40 48 V62 M40 62 L34 74 L36 88 M40 62 L46 74 L44 88" stroke={S.guide} strokeWidth="2" />
      {/* Position haute */}
      <circle cx="82" cy="20" r="6" stroke={S.body} strokeWidth="2" />
      <path d="M82 26 V46 M82 46 L77 66 M82 46 L87 66" stroke={S.body} strokeWidth="2.5" />
      {/* Mains aux hanches */}
      <path d="M82 34 L74 40 M82 34 L90 40" stroke={S.accent} strokeWidth="2.5" />
      {/* Hauteur mesurée */}
      <path d="M104 20 V70" stroke={S.accent} strokeWidth="1.5" strokeDasharray="3 3" />
      <path d="M100 24 L104 20 L108 24 M100 66 L104 70 L108 66" stroke={S.accent} strokeWidth="1.5" />
    </>
  ),

  ruban: (
    <>
      {/* Tronc */}
      <path d="M44 14 C36 34 36 62 44 86" stroke={S.body} strokeWidth="2.5" />
      <path d="M76 14 C84 34 84 62 76 86" stroke={S.body} strokeWidth="2.5" />
      {/* Ruban parallèle au sol */}
      <path d="M30 50 H90" stroke={S.accent} strokeWidth="3" />
      {/* Repère d'horizontalité */}
      <path d="M30 44 V56 M90 44 V56" stroke={S.accent} strokeWidth="1.5" />
      <path d="M22 50 H30 M90 50 H98" stroke={S.guide} strokeWidth="1.5" strokeDasharray="2 3" />
      {/* Le mauvais : ruban oblique */}
      <path d="M34 72 L86 64" stroke={S.guide} strokeWidth="2" strokeDasharray="3 3" />
      <path d="M56 76 L64 68 M56 68 L64 76" stroke={S.guide} strokeWidth="1.5" />
    </>
  ),

  chrono: (
    <>
      <circle cx="60" cy="54" r="28" stroke={S.body} strokeWidth="2.5" />
      <path d="M52 18 H68" stroke={S.body} strokeWidth="2.5" />
      <path d="M60 22 V26" stroke={S.body} strokeWidth="2.5" />
      <path d="M60 54 V36" stroke={S.accent} strokeWidth="3" />
      <path d="M60 54 L74 62" stroke={S.accent} strokeWidth="2.5" />
      <circle cx="60" cy="54" r="2.5" fill={S.accent} />
    </>
  ),
};
