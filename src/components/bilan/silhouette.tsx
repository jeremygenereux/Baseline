import type { ModuleKey } from "@/lib/rules/bilan";

/**
 * La silhouette du bilan — la pièce maîtresse des scènes de module.
 *
 * Dessinée à la main en SVG, comme les pictogrammes de protocole : quelques
 * traits gris, et **la zone du système examiné qui bat** dans la couleur du
 * verdict dominant. Le corps entier reste visible — on examine une partie,
 * jamais un organe hors contexte.
 *
 * La couleur n'est pas décorative : elle vient du verdict du module. Un cœur
 * qui bat rouge dit « ce système recule » avant qu'un chiffre soit lu.
 */

const BODY = "var(--border-hi)";

export function Silhouette({
  module: moduleKey,
  color,
  className,
}: {
  module: ModuleKey;
  color: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 120 240"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      role="img"
      aria-label={ARIA[moduleKey]}
    >
      {/* Le corps, en retrait. */}
      <g stroke={BODY} strokeWidth="2">
        <circle cx="60" cy="24" r="13" />
        <path d="M40 50 Q60 44 80 50" />
        <path d="M43 50 C41 78 45 96 48 112" />
        <path d="M77 50 C79 78 75 96 72 112" />
        <path d="M48 112 Q60 118 72 112" />
        {/* Bras */}
        <path d="M41 52 C32 72 30 92 34 110" />
        <path d="M79 52 C88 72 90 92 86 110" />
        {/* Jambes */}
        <path d="M50 116 C48 152 48 188 51 224" />
        <path d="M70 116 C72 152 72 188 69 224" />
        <path d="M58 122 C57 156 57 192 58 224" />
        <path d="M62 122 C63 156 63 192 62 224" />
        <path d="M46 224 H58 M62 224 H74" />
      </g>

      {/* Le système examiné, dans la couleur de son verdict. */}
      <g style={{ filter: `drop-shadow(0 0 9px ${color})` }}>{FOCUS(color)[moduleKey]}</g>
    </svg>
  );
}

const ARIA: Record<ModuleKey, string> = {
  cardio: "Silhouette, cœur en évidence",
  sommeil: "Silhouette, tête et croissant de lune en évidence",
  corps: "Silhouette, tronc en évidence",
  entrainement: "Silhouette, jambes en évidence",
  mental: "Silhouette, esprit en évidence",
};

const FOCUS = (c: string): Record<ModuleKey, React.ReactNode> => ({
  cardio: (
    <>
      {/* Le cœur, légèrement à gauche du sternum, et ses ondes. */}
      <circle cx="55" cy="64" r="4.5" fill={c} className="bilan-focus" />
      <circle cx="55" cy="64" r="9" stroke={c} strokeWidth="1.5" className="bilan-ripple" />
      <circle
        cx="55"
        cy="64"
        r="9"
        stroke={c}
        strokeWidth="1.5"
        className="bilan-ripple"
        style={{ animationDelay: "1.3s" }}
      />
      {/* Un battement d'ECG traverse la poitrine. */}
      <path
        d="M38 80 H50 L54 72 L58 88 L62 76 L66 80 H82"
        stroke={c}
        strokeWidth="1.5"
        className="bilan-focus"
      />
    </>
  ),

  sommeil: (
    <>
      <circle cx="60" cy="24" r="13" stroke={c} strokeWidth="2.5" className="bilan-focus" />
      {/* Croissant de lune, au-dessus de l'épaule. */}
      <path
        d="M94 16 a10 10 0 1 0 7 17 a8 8 0 1 1 -7 -17"
        fill={c}
        opacity="0.85"
        className="bilan-focus"
      />
    </>
  ),

  corps: (
    <>
      <path d="M43 50 C41 78 45 96 48 112" stroke={c} strokeWidth="3" className="bilan-focus" />
      <path d="M77 50 C79 78 75 96 72 112" stroke={c} strokeWidth="3" className="bilan-focus" />
      <path d="M48 112 Q60 118 72 112" stroke={c} strokeWidth="3" className="bilan-focus" />
      <path d="M40 50 Q60 44 80 50" stroke={c} strokeWidth="3" className="bilan-focus" />
    </>
  ),

  entrainement: (
    <>
      {/* Les cuisses — le moteur du patin comme du saut. */}
      <path d="M50 116 C48 148 48 168 50 184" stroke={c} strokeWidth="3.5" className="bilan-focus" />
      <path d="M70 116 C72 148 72 168 70 184" stroke={c} strokeWidth="3.5" className="bilan-focus" />
      <path d="M58 122 C57 150 57 168 58 182" stroke={c} strokeWidth="2" className="bilan-focus" />
      <path d="M62 122 C63 150 63 168 62 182" stroke={c} strokeWidth="2" className="bilan-focus" />
    </>
  ),

  mental: (
    <>
      <circle cx="60" cy="24" r="13" stroke={c} strokeWidth="2.5" className="bilan-focus" />
      {/* Trois traits qui rayonnent — l'esprit, pas un organe. */}
      <path d="M60 5 V-1" stroke={c} strokeWidth="2" className="bilan-focus" />
      <path d="M45 10 L41 6" stroke={c} strokeWidth="2" className="bilan-focus" style={{ animationDelay: "0.5s" }} />
      <path d="M75 10 L79 6" stroke={c} strokeWidth="2" className="bilan-focus" style={{ animationDelay: "1s" }} />
    </>
  ),
});
