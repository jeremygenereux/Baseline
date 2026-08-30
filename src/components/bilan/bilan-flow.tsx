"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Silhouette } from "@/components/bilan/silhouette";
import { SourcesScene } from "@/components/bilan/sources-scene";

// Le corps 3D embarque three.js : chargé seulement quand une scène de module
// s'affiche, et jamais rendu côté serveur.
const BodyFocus = dynamic(
  () => import("@/components/bilan/body-focus").then((m) => m.BodyFocus),
  { ssr: false },
);
import { formatMinutes } from "@/lib/series";
import { fr } from "@/lib/rules/validity";
import type { FlowTest, SourceFreshness } from "@/lib/data/bilan-flow";
import type {
  MetricVerdict,
  ModuleResult,
  Period,
  Verdict,
  Wrapped,
} from "@/lib/rules/bilan";

/**
 * Le parcours du bilan, en mode spectacle.
 *
 * Plein écran, une scène à la fois, les éléments qui montent en cascade —
 * l'app s'efface et la période prend toute la place, comme sur une borne Neko.
 * Deux mécaniques portent le spectacle :
 *
 * - **Les temps** : une scène peut se révéler en plusieurs appuis. La synthèse
 *   donne d'abord ses trois chiffres, puis le progrès, puis ce qui recule,
 *   puis les prochaines étapes — chaque appui sur Entrée lève un rideau.
 * - **Le halo** : le fond prend la couleur du verdict dominant de la scène.
 *   Un module qui recule baigne dans le rouge avant qu'on ait lu un chiffre.
 *
 * Mais le théâtre s'arrête à la mise en scène : chaque chiffre vient du
 * moteur, chaque courbe montre les deux fenêtres réellement comparées, et ce
 * qui manque est nommé. Du wow, jamais au prix d'un mensonge.
 *
 * Tout se saute. Les écrans ne font que lire — les écritures passent par les
 * formulaires guidés, qui restent la seule porte.
 */

const VERDICT_STYLE: Record<Verdict, { color: string; label: string; glow: string | null }> = {
  "amélioré": { color: "var(--primary)", label: "en progrès", glow: "0 14px 40px -18px var(--glow-strong)" },
  "dégradé": { color: "var(--red)", label: "en recul", glow: "0 14px 40px -20px var(--glow-red)" },
  stable: { color: "var(--text-mute)", label: "stable", glow: null },
  neutre: { color: "var(--amber)", label: "décrit", glow: null },
  "sans données": { color: "var(--text-faint)", label: "sans données", glow: null },
};

/** La teinte du halo de fond. `base` : le vert discret des scènes neutres. */
type Tone = "base" | "vert" | "rouge" | "ambre";

const TONE_COLOR: Record<Tone, string> = {
  base: "var(--primary-dim)",
  vert: "var(--primary)",
  rouge: "var(--red)",
  ambre: "var(--amber)",
};

/**
 * Les mêmes teintes en hexadécimal, pour la scène 3D : three.js ne résout pas
 * les variables CSS — `var(--primary)` y devient du blanc, sans erreur.
 * Valeurs de `globals.css`, à tenir synchrones.
 */
const TONE_HEX: Record<Tone, string> = {
  base: "#00a857",
  vert: "#00e87b",
  rouge: "#ff4d4d",
  ambre: "#ffb020",
};

/** Le verdict dominant d'un module décide de la lumière de sa scène. */
function moduleTone(mod: ModuleResult): Tone {
  const { ameliore, degrade, sansDonnees } = mod.counts;
  if (degrade > ameliore) return "rouge";
  if (ameliore > degrade) return "vert";
  if (sansDonnees === mod.verdicts.length) return "ambre";
  return "base";
}

type WrappedBeat = "chiffres" | "gain" | "recul" | "etapes";

interface Scene {
  id: string;
  /** Le libellé du rail, en haut. */
  label: string;
  /** Nombre d'appuis pour révéler la scène entière. */
  beats: number;
  tone: Tone | ((beat: number) => Tone);
  render: (beat: number) => React.ReactNode;
}

export function BilanFlow({
  period,
  modules,
  wrapped,
  who5Done,
  tests,
  meshUrl,
  sources,
  onComplete,
}: {
  period: Period;
  modules: ModuleResult[];
  wrapped: Wrapped;
  who5Done: boolean;
  tests: FlowTest[];
  /** Le dernier scan ZOZO signé — remplace la silhouette quand il existe. */
  meshUrl?: string | null;
  /** La fraîcheur des sources — la scène « Sources » s'en nourrit. */
  sources?: SourceFreshness[];
  /** Action serveur appelée à « Terminer le bilan » — c'est elle qui inscrit
      la date dont l'accueil se sert pour dire « dû depuis N jours ». */
  onComplete?: () => Promise<void>;
}) {
  const router = useRouter();
  const [pos, setPos] = useState({ scene: 0, beat: 0 });

  // La synthèse ne compte que les temps qui ont quelque chose à révéler.
  const wrappedBeats: WrappedBeat[] = useMemo(
    () => [
      "chiffres" as const,
      ...(wrapped.topGain ? ["gain" as const] : []),
      ...(wrapped.topLoss ? ["recul" as const] : []),
      ...(wrapped.nextSteps.length > 0 ? ["etapes" as const] : []),
    ],
    [wrapped],
  );

  const scenes: Scene[] = useMemo(
    () => [
      {
        id: "intro",
        label: period === "hebdo" ? "La semaine" : "Le mois",
        beats: 1,
        tone: "base",
        render: () => (
          <IntroScene period={period} wrapped={wrapped} tests={tests} who5Done={who5Done} />
        ),
      },
      // Le bilan commence par mettre les données à jour : ce que la scène
      // Sources écrit, les modules le lisent — router.refresh() recharge les
      // props serveur sans perdre la position dans le parcours.
      ...(sources && sources.length > 0
        ? [
            {
              id: "sources",
              label: "Les sources",
              beats: 1,
              tone: "base" as const,
              render: () => <SourcesScene sources={sources} today={wrapped.to} />,
            },
          ]
        : []),
      ...(period === "mensuel"
        ? [
            {
              id: "tests",
              label: "Les tests",
              beats: 1,
              tone: "base" as const,
              render: () => <TestsScene tests={tests} />,
            },
          ]
        : []),
      ...modules.map(
        (mod, i): Scene => ({
          id: `module:${mod.key}`,
          label: mod.label,
          beats: 1,
          tone: moduleTone(mod),
          render: () => (
            <ModuleScene
              mod={mod}
              index={i}
              total={modules.length}
              who5Done={who5Done}
              meshUrl={meshUrl ?? null}
            />
          ),
        }),
      ),
      {
        id: "wrapped",
        label: "Synthèse",
        beats: wrappedBeats.length,
        // La lumière suit le rideau : verte sur le progrès, rouge sur le
        // recul, puis la couleur du solde de la période.
        tone: (beat: number) => {
          const current = wrappedBeats[beat];
          if (current === "gain") return "vert";
          if (current === "recul") return "rouge";
          return wrapped.counts.degrade > wrapped.counts.ameliore ? "rouge" : "vert";
        },
        render: (beat: number) => (
          <WrappedScene wrapped={wrapped} visible={wrappedBeats.slice(0, beat + 1)} />
        ),
      },
    ],
    [period, modules, wrapped, tests, who5Done, wrappedBeats, meshUrl, sources],
  );

  const scene = scenes[pos.scene];
  // Le corps 3D vit HORS du `key` de scène : un canvas remonté à chaque
  // module épuise les contextes WebGL (« Context Lost », constaté). Un seul
  // canvas persiste, et seule la cible de caméra change.
  const currentModule = scene.id.startsWith("module:")
    ? modules.find((m) => `module:${m.key}` === scene.id) ?? null
    : null;
  const lastScene = pos.scene === scenes.length - 1;
  const lastBeat = pos.beat === scene.beats - 1;
  const tone = typeof scene.tone === "function" ? scene.tone(pos.beat) : scene.tone;

  // Le rail avance au temps, pas à la scène : la synthèse se remplit appui
  // par appui au lieu de sauter de 6/7 à 7/7.
  const totalBeats = scenes.reduce((a, s) => a + s.beats, 0);
  const doneBeats =
    scenes.slice(0, pos.scene).reduce((a, s) => a + s.beats, 0) + pos.beat + 1;

  const advance = useCallback(() => {
    if (!lastBeat) setPos((p) => ({ ...p, beat: p.beat + 1 }));
    else if (lastScene) {
      // La trace d'abord, la sortie ensuite — mais sans bloquer la sortie si
      // l'écriture échoue : le parcours reste terminable hors ligne.
      void onComplete?.().catch(() => {});
      router.push("/bilan");
    } else setPos((p) => ({ scene: p.scene + 1, beat: 0 }));
  }, [lastBeat, lastScene, router, onComplete]);

  const back = useCallback(() => {
    setPos((p) =>
      p.beat > 0
        ? { ...p, beat: p.beat - 1 }
        : p.scene > 0
          ? { scene: p.scene - 1, beat: 0 }
          : p,
    );
  }, []);

  // Le clavier mène la séance : flèches et Entrée avancent, Échap sort.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowRight" || e.key === "Enter") advance();
      else if (e.key === "ArrowLeft") back();
      else if (e.key === "Escape") router.push("/bilan");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [advance, back, router]);

  return (
    <div className="bilan-stage fixed inset-0 z-50 flex flex-col">
      {/* Les halos superposés — un seul est allumé, la transition croise. */}
      {(["base", "vert", "rouge", "ambre"] as const).map((t) => (
        <div key={t} className={`bilan-halo bilan-halo--${t} ${tone === t ? "bilan-halo--on" : ""}`} />
      ))}
      <div className="bilan-dust" />

      {/* Le rail : où l'on en est, et la sortie. */}
      <header className="relative mx-auto w-full max-w-6xl px-6 pt-6 sm:px-10">
        <div className="flex items-center justify-between gap-4">
          <p className="font-data text-[11px] tracking-[0.22em] text-[var(--text-faint)] uppercase">
            Baseline · bilan {period === "hebdo" ? "hebdomadaire" : "mensuel"}
          </p>
          <Link
            href="/bilan"
            className="font-data text-[11px] text-[var(--text-faint)] transition-colors duration-[120ms] hover:text-[var(--text)]"
          >
            Quitter · Échap
          </Link>
        </div>
        <div className="bilan-rail mt-4">
          <span style={{ width: `${(doneBeats / totalBeats) * 100}%` }} />
        </div>
        <div className="mt-2 flex items-baseline justify-between">
          <p className="font-data text-[10px] text-[var(--text-faint)]">
            {pos.scene + 1} / {scenes.length}
          </p>
          <p className="font-data text-[10px] tracking-wide text-[var(--text-mute)] uppercase">
            {scene.label}
          </p>
        </div>
      </header>

      {/* Le corps, persistant à travers les scènes de module. */}
      {meshUrl && currentModule ? (
        <div
          className="pointer-events-none absolute top-24 bottom-24 z-10 hidden w-80 items-center lg:flex"
          style={{ right: "max(2.5rem, calc(50% - 36rem + 2.5rem))" }}
        >
          <BodyFocus
            url={meshUrl}
            module={currentModule.key}
            color={TONE_HEX[moduleTone(currentModule)]}
            className="h-[460px] w-full"
          />
        </div>
      ) : null}

      {/* La scène. La clé rejoue la cascade à chaque scène — pas à chaque
          temps : ce qui est déjà révélé reste en place. */}
      <div className="relative flex-1 overflow-y-auto">
        <div key={scene.id} className="mx-auto w-full max-w-6xl px-6 py-10 sm:px-10">
          {scene.render(pos.beat)}
        </div>
      </div>

      {/* La rampe : avancer, revenir, sauter. */}
      <footer className="relative mx-auto w-full max-w-6xl px-6 pb-8 sm:px-10">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={back}
            disabled={pos.scene === 0 && pos.beat === 0}
            className="rounded-lg border border-[var(--border)] px-4 py-2.5 text-sm text-[var(--text-mute)] transition-colors duration-[120ms] hover:border-[var(--border-hi)] hover:text-[var(--text)] disabled:opacity-30"
          >
            ← Retour
          </button>
          <button
            type="button"
            onClick={advance}
            className={`flex-1 rounded-lg border border-[var(--primary-dim)] bg-[var(--primary-dim)]/15 px-6 py-2.5 text-sm font-medium text-[var(--primary)] transition-all duration-[160ms] hover:bg-[var(--primary-dim)]/30 ${pos.scene === 0 ? "bilan-pulse" : ""}`}
          >
            {pos.scene === 0
              ? "Commencer"
              : lastScene && lastBeat
                ? "Terminer le bilan"
                : lastScene
                  ? "Révéler la suite →"
                  : "Continuer →"}
          </button>
          <span className="font-data hidden text-[10px] text-[var(--text-faint)] sm:block">
            ← → ou Entrée
          </span>
        </div>
      </footer>
    </div>
  );
}

// ─── Scènes ──────────────────────────────────────────────────────

/** La cascade : chaque enfant reçoit son délai d'entrée. */
function Rise({ order, children }: { order: number; children: React.ReactNode }) {
  return (
    <div className="bilan-rise" style={{ "--rise-delay": `${order * 110}ms` } as React.CSSProperties}>
      {children}
    </div>
  );
}

function IntroScene({
  period,
  wrapped,
  tests,
  who5Done,
}: {
  period: Period;
  wrapped: Wrapped;
  tests: FlowTest[];
  who5Done: boolean;
}) {
  const dueTests = tests.filter((t) => t.due).length;
  const aFaire = [
    period === "mensuel" && dueTests > 0
      ? `${dueTests} test${dueTests > 1 ? "s" : ""} à refaire`
      : null,
    who5Done ? null : "le WHO-5",
  ].filter(Boolean);

  return (
    <div className="space-y-8 pt-6 text-center">
      <Rise order={0}>
        <p className="font-data text-xs tracking-[0.3em] text-[var(--primary)] uppercase">
          {wrapped.from} → {wrapped.to}
        </p>
      </Rise>

      <div className="relative">
        {/* Les ondes du scan, derrière le titre. */}
        {[220, 340, 460].map((d, i) => (
          <span
            key={d}
            aria-hidden
            className="bilan-radar"
            style={{ width: d, height: d, animationDelay: `${i * 1.4}s` }}
          />
        ))}
        <h1 className="font-display relative text-5xl leading-tight tracking-tight sm:text-6xl">
          {/* Chaque mot monte à son tour — la question se pose, elle ne s'affiche pas. */}
          {["Est-ce", "que", "ça"].map((mot, i) => (
            <span key={mot} className="bilan-rise inline-block" style={{ "--rise-delay": `${120 + i * 160}ms` } as React.CSSProperties}>
              {mot}&nbsp;
            </span>
          ))}
          <br />
          <span className="bilan-rise inline-block" style={{ "--rise-delay": "600ms" } as React.CSSProperties}>
            s&apos;améliore&nbsp;?
          </span>
        </h1>
      </div>

      <Rise order={2}>
        <p className="mx-auto max-w-md text-sm leading-relaxed text-[var(--text-mute)]">
          {period === "hebdo" ? "Ta semaine" : "Ton mois"}, comparé
          {period === "hebdo" ? "e" : ""} à la période précédente, système par système.
          Sous 2 % d&apos;écart, le verdict est « stable » — jamais une tendance inventée.
        </p>
      </Rise>

      <Rise order={3}>
        <div className="mx-auto grid max-w-md grid-cols-2 gap-px overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--border)]">
          <div className="bg-[var(--surface)] p-5">
            <p className="font-data text-3xl">
              <CountUp value={wrapped.coverage.measured} />
              <span className="text-sm text-[var(--text-faint)]"> / {wrapped.coverage.total}</span>
            </p>
            <p className="mt-1 text-[10px] tracking-wide text-[var(--text-faint)] uppercase">
              mesures couvertes
            </p>
          </div>
          <div className="bg-[var(--surface)] p-5">
            <p className="text-sm leading-relaxed">
              {aFaire.length > 0 ? aFaire.join(" · ") : "tout est à jour"}
            </p>
            <p className="mt-1 text-[10px] tracking-wide text-[var(--text-faint)] uppercase">
              à faire pendant ce bilan
            </p>
          </div>
        </div>
      </Rise>
    </div>
  );
}

function TestsScene({ tests }: { tests: FlowTest[] }) {
  return (
    <div className="space-y-6">
      <Rise order={0}>
        <h2 className="font-display text-3xl tracking-tight">Les tests du mois</h2>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-mute)]">
          Dans l&apos;ordre : ce qui se mesure au repos avant ce qui fatigue. Chaque test
          revient ici une fois enregistré — et chacun se saute.
        </p>
      </Rise>

      <div className="space-y-3">
        {tests.map((t, i) => (
          <Rise key={t.key} order={i + 1}>
            <Link
              href={t.href}
              className="card card--interactive flex items-center gap-5 px-5 py-4"
              style={
                t.due && !t.doneToday
                  ? { boxShadow: "0 10px 30px -16px var(--glow-amber)" }
                  : undefined
              }
            >
              <span
                className="font-data flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs"
                style={{
                  borderColor: t.doneToday ? "var(--primary)" : "var(--border-hi)",
                  color: t.doneToday ? "var(--primary)" : "var(--text-faint)",
                  boxShadow: t.doneToday ? "0 0 14px var(--glow)" : undefined,
                }}
              >
                {t.doneToday ? "✓" : i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-base">{t.label}</span>
                <span className="font-data mt-1 block text-[11px] text-[var(--text-faint)]">
                  ≈ {t.estimatedMin} min ·{" "}
                  {t.doneToday
                    ? "fait aujourd'hui"
                    : t.daysAgo == null
                      ? "jamais fait"
                      : `il y a ${t.daysAgo} j`}
                </span>
              </span>
              {t.due && !t.doneToday ? (
                <span className="font-data text-[10px] tracking-wide text-[var(--amber)] uppercase">
                  dû
                </span>
              ) : null}
              <span className="font-data text-sm text-[var(--text-faint)]">→</span>
            </Link>
          </Rise>
        ))}
      </div>
    </div>
  );
}

function ModuleScene({
  mod,
  index,
  total,
  who5Done,
  meshUrl,
}: {
  mod: ModuleResult;
  index: number;
  total: number;
  who5Done: boolean;
  meshUrl: string | null;
}) {
  const tone = moduleTone(mod);
  const color = TONE_COLOR[tone];

  return (
    <div className="relative space-y-6">
      {/* Le numéro du module en filigrane, contour seul. */}
      <span
        aria-hidden
        className="bilan-watermark font-display pointer-events-none absolute -top-8 right-0 text-[9rem] leading-none font-bold"
      >
        0{index + 1}
      </span>

      <Rise order={0}>
        <p className="font-data text-[11px] tracking-[0.22em] text-[var(--primary)] uppercase">
          Module {index + 1} / {total} — {mod.label}
        </p>
        <h2 className="font-display mt-2 max-w-xl text-3xl leading-snug tracking-tight sm:text-4xl">
          {mod.question}
        </h2>
      </Rise>

      <div className="flex items-start gap-8">
        <div className="min-w-0 flex-1 space-y-6">
          <Rise order={1}>
            <p className="text-base leading-relaxed text-[var(--text-mute)]">{mod.headline}</p>
          </Rise>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {mod.verdicts.map((v, i) => (
              <Rise key={v.key} order={i + 2}>
                <VerdictCard v={v} />
              </Rise>
            ))}
          </div>
        </div>

        {/* La pièce maîtresse : la zone examinée bat dans la couleur du
            verdict dominant. Cachée quand l'écran est trop étroit pour deux
            colonnes — le spectacle ne pousse jamais les chiffres dehors. */}
        {/* L'espace du corps : le canvas persistant flotte à cette place —
            le réserver ici évite que les cartes passent dessous. */}
        <div className="hidden w-80 shrink-0 lg:block" aria-hidden>
          {!meshUrl ? (
            <Rise order={1}>
              <Silhouette module={mod.key} color={color} className="h-auto w-full" />
            </Rise>
          ) : null}
        </div>
      </div>

      {mod.key === "mental" && !who5Done ? (
        <Rise order={mod.verdicts.length + 2}>
          <Link
            href="/saisir?f=wellbeing&bilan=1"
            className="card card--interactive block px-5 py-4 text-center text-sm"
            style={{
              borderColor: "var(--primary-dim)",
              boxShadow: "0 10px 30px -14px var(--glow-strong)",
            }}
          >
            Passer le WHO-5 maintenant — 2 min →
          </Link>
        </Rise>
      ) : null}
    </div>
  );
}

function VerdictCard({ v }: { v: MetricVerdict }) {
  const style = VERDICT_STYLE[v.verdict];
  const showValue = (x: number) => (v.minutes ? formatMinutes(x) : fr(x, v.decimals));

  return (
    <div
      className="flex h-full flex-col rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
      style={style.glow ? { boxShadow: style.glow } : undefined}
    >
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm">{v.label}</p>
        <p
          className="font-data shrink-0 text-[10px] tracking-wide uppercase"
          style={{ color: style.color }}
        >
          {style.label}
        </p>
      </div>

      <p className="font-data mt-2 text-3xl" style={{ color: v.now == null ? "var(--text-faint)" : undefined }}>
        {v.now == null ? (
          "—"
        ) : v.minutes ? (
          showValue(v.now)
        ) : (
          <CountUp value={v.now} decimals={v.decimals} />
        )}
        <span className="ml-1 text-xs text-[var(--text-faint)]">{v.unit}</span>
      </p>

      {v.before != null && v.now != null ? (
        <p className="font-data mt-1 text-[11px] text-[var(--text-mute)]">
          {showValue(v.before)} → {showValue(v.now)}
          {v.deltaPct != null && Math.abs(v.deltaPct) >= 0.5 ? (
            <span className="ml-2" style={{ color: style.color }}>
              {v.deltaPct > 0 ? "+" : ""}
              {fr(v.deltaPct, 0)} %
            </span>
          ) : null}
        </p>
      ) : null}

      {v.spark.now.length + v.spark.before.length >= 3 ? (
        <Sparkline before={v.spark.before} now={v.spark.now} color={style.color} />
      ) : null}

      <p className="mt-auto pt-2 text-xs leading-relaxed text-[var(--text-mute)]">{v.sentence}</p>
      {v.coverage > 0 ? (
        <p className="font-data mt-1 text-[10px] text-[var(--text-faint)]">
          {v.coverage} j mesuré{v.coverage > 1 ? "s" : ""}
        </p>
      ) : null}
    </div>
  );
}

function WrappedScene({
  wrapped,
  visible,
}: {
  wrapped: Wrapped;
  visible: WrappedBeat[];
}) {
  const { counts } = wrapped;
  const dernierTemps = visible[visible.length - 1] === "etapes" || visible.length === 4;

  return (
    <div className="space-y-6">
      <Rise order={0}>
        <p className="font-data text-[11px] tracking-[0.22em] text-[var(--primary)] uppercase">
          Synthèse — {wrapped.from} → {wrapped.to}
        </p>
        <h2 className="font-display mt-2 text-3xl tracking-tight sm:text-4xl">
          Ce que la période raconte
        </h2>
      </Rise>

      <Rise order={1}>
        <div className="flex flex-col items-center justify-center gap-10 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 sm:flex-row">
          {/* L'anneau se dessine : chaque segment est un compte réel — vert
              pour ce qui progresse, rouge pour ce qui recule, gris pour le
              reste. Pas un score composite : une répartition. */}
          <RingGauge
            segments={[
              { frac: counts.ameliore / Math.max(1, wrapped.coverage.measured), color: "var(--primary)" },
              { frac: counts.degrade / Math.max(1, wrapped.coverage.measured), color: "var(--red)" },
              {
                frac:
                  (wrapped.coverage.measured - counts.ameliore - counts.degrade) /
                  Math.max(1, wrapped.coverage.measured),
                color: "var(--border-hi)",
              },
            ]}
          >
            <p className="font-data text-5xl">
              <CountUp value={wrapped.coverage.measured} />
            </p>
            <p className="mt-1 text-[10px] tracking-wide text-[var(--text-faint)] uppercase">
              mesures jugées
            </p>
          </RingGauge>

          <div className="space-y-4">
            {(
              [
                { n: counts.ameliore, label: "en progrès", color: "var(--primary)" },
                { n: counts.stable, label: "stables", color: "var(--text)" },
                { n: counts.degrade, label: "en recul", color: counts.degrade > 0 ? "var(--red)" : "var(--text)" },
              ] as const
            ).map((c) => (
              <div key={c.label} className="flex items-baseline gap-4">
                <p className="font-data w-14 text-right text-4xl" style={{ color: c.color }}>
                  <CountUp value={c.n} />
                </p>
                <p className="text-[11px] tracking-wide text-[var(--text-faint)] uppercase">
                  {c.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </Rise>

      {/* Les rideaux suivants — chacun monte quand son temps arrive. */}
      {visible.includes("gain") && wrapped.topGain ? (
        <Rise order={0}>
          <div
            className="rounded-xl border border-[var(--primary-dim)] bg-[var(--surface)] p-5"
            style={{ boxShadow: "0 16px 50px -16px var(--glow-strong)" }}
          >
            <p className="font-data text-[10px] tracking-[0.22em] text-[var(--primary)] uppercase">
              Le progrès de la période
            </p>
            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-3">
              <p className="font-display text-2xl">{wrapped.topGain.label}</p>
              {wrapped.topGain.deltaPct != null ? (
                <p className="font-data text-2xl text-[var(--primary)]">
                  {wrapped.topGain.deltaPct > 0 ? "+" : ""}
                  {fr(wrapped.topGain.deltaPct, 0)} %
                </p>
              ) : null}
            </div>
            <p className="mt-1 text-sm leading-relaxed text-[var(--text-mute)]">
              {wrapped.topGain.sentence}
            </p>
            {wrapped.topGain.spark.now.length >= 2 ? (
              <Sparkline
                before={wrapped.topGain.spark.before}
                now={wrapped.topGain.spark.now}
                color="var(--primary)"
                tall
              />
            ) : null}
          </div>
        </Rise>
      ) : null}

      {visible.includes("recul") && wrapped.topLoss ? (
        <Rise order={0}>
          <div
            className="rounded-xl border border-[var(--red)]/40 bg-[var(--surface)] p-5"
            style={{ boxShadow: "0 16px 50px -20px var(--glow-red)" }}
          >
            <p className="font-data text-[10px] tracking-[0.22em] text-[var(--red)] uppercase">
              À reprendre en main
            </p>
            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-3">
              <p className="font-display text-2xl">{wrapped.topLoss.label}</p>
              {wrapped.topLoss.deltaPct != null ? (
                <p className="font-data text-2xl text-[var(--red)]">
                  {wrapped.topLoss.deltaPct > 0 ? "+" : ""}
                  {fr(wrapped.topLoss.deltaPct, 0)} %
                </p>
              ) : null}
            </div>
            <p className="mt-1 text-sm leading-relaxed text-[var(--text-mute)]">
              {wrapped.topLoss.sentence}
            </p>
            {wrapped.topLoss.spark.now.length >= 2 ? (
              <Sparkline
                before={wrapped.topLoss.spark.before}
                now={wrapped.topLoss.spark.now}
                color="var(--red)"
                tall
              />
            ) : null}
          </div>
        </Rise>
      ) : null}

      {visible.includes("etapes") && wrapped.nextSteps.length > 0 ? (
        <Rise order={0}>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <p className="font-data text-[10px] tracking-[0.22em] text-[var(--text-faint)] uppercase">
              Prochaines étapes
            </p>
            <ol className="mt-3 space-y-3">
              {wrapped.nextSteps.map((s, i) => (
                <li key={s.text} className="flex gap-3 text-sm">
                  <span className="font-data mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[var(--border-hi)] text-[10px] text-[var(--text-faint)]">
                    {i + 1}
                  </span>
                  <span className="leading-relaxed">
                    {s.text}
                    {s.href ? (
                      <>
                        {" "}
                        <Link href={s.href} className="text-[var(--primary)] underline">
                          y aller →
                        </Link>
                      </>
                    ) : null}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </Rise>
      ) : null}

      {dernierTemps ? (
        <Rise order={1}>
          <p className="text-xs leading-relaxed text-[var(--text-faint)]">
            Synthèse sur {wrapped.coverage.measured} mesures sur {wrapped.coverage.total} suivies
            {wrapped.coverage.measured < wrapped.coverage.total
              ? " — ce qui manque est nommé dans les modules, pas passé sous silence."
              : "."}
          </p>
        </Rise>
      ) : null}
    </div>
  );
}

// ─── Instruments ─────────────────────────────────────────────────

/**
 * Un chiffre qui compte jusqu'à sa valeur.
 *
 * Le compte s'arrête net si l'utilisateur a demandé moins de mouvement — la
 * préférence système coupe l'animation, pas seulement les transitions CSS.
 */
function CountUp({ value, decimals = 0 }: { value: number; decimals?: number }) {
  const [shown, setShown] = useState(0);
  const raf = useRef<number | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(value);
      return;
    }
    const start = performance.now();
    const duration = 900;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(value * eased);
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    // `requestAnimationFrame` est suspendu dans un onglet en arrière-plan :
    // sans ce filet, un bilan ouvert puis ramené au premier plan afficherait
    // des zéros gelés. Le minuteur, lui, finit toujours par tomber.
    const settle = window.setTimeout(() => setShown(value), duration + 120);
    return () => {
      if (raf.current != null) cancelAnimationFrame(raf.current);
      window.clearTimeout(settle);
    };
  }, [value]);

  return <>{fr(shown, decimals)}</>;
}

/**
 * Un anneau qui se dessine, segment par segment.
 *
 * Chaque segment est une fraction réelle (des comptes, jamais un score
 * composite). L'animation part d'un anneau vide et déroule chaque arc avec un
 * léger décalage — le garde-fou reduced-motion coupe la transition et
 * l'anneau apparaît complet.
 */
function RingGauge({
  segments,
  size = 180,
  stroke = 12,
  children,
}: {
  segments: { frac: number; color: string }[];
  size?: number;
  stroke?: number;
  children?: React.ReactNode;
}) {
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    // Un minuteur, pas un `requestAnimationFrame` : celui-ci est suspendu dans
    // un onglet en arrière-plan et l'anneau resterait vide — le même piège que
    // le compteur, découvert de la même façon.
    const id = window.setTimeout(() => setDrawn(true), 60);
    return () => window.clearTimeout(id);
  }, []);

  const r = (size - stroke) / 2;
  const C = 2 * Math.PI * r;
  let acc = 0;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--border)"
          strokeWidth={stroke}
        />
        {segments
          .filter((s) => s.frac > 0)
          .map((s, i) => {
            const len = s.frac * C;
            const offset = -acc * C;
            acc += s.frac;
            return (
              <circle
                key={i}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={s.color}
                strokeWidth={stroke}
                strokeLinecap={s.frac < 1 ? "round" : "butt"}
                strokeDasharray={drawn ? `${len} ${C - len}` : `0 ${C}`}
                strokeDashoffset={offset}
                style={{
                  transition: "stroke-dasharray 1.1s cubic-bezier(0.22, 1, 0.36, 1)",
                  transitionDelay: `${250 + i * 220}ms`,
                }}
              />
            );
          })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {children}
      </div>
    </div>
  );
}

/**
 * Les deux fenêtres comparées : la précédente en retrait, la courante en
 * couleur du verdict, séparées d'un trait. C'est la comparaison du moteur,
 * dessinée — pas une décoration.
 */
function Sparkline({
  before,
  now,
  color,
  tall = false,
}: {
  before: number[];
  now: number[];
  color: string;
  tall?: boolean;
}) {
  const all = [...before, ...now];
  if (all.length < 2) return null;
  const min = Math.min(...all);
  const max = Math.max(...all);
  const span = max - min || 1;
  const H = 30;
  const y = (v: number) => 3 + (H - 6) * (1 - (v - min) / span);
  const x = (i: number) => (all.length === 1 ? 50 : (i / (all.length - 1)) * 100);

  const path = (values: number[], offset: number) =>
    values.map((v, i) => `${i === 0 ? "M" : "L"}${x(offset + i).toFixed(2)},${y(v).toFixed(2)}`).join(" ");

  const split = before.length > 0 ? x(before.length - 0.5) : null;

  return (
    <svg
      viewBox={`0 0 100 ${H}`}
      preserveAspectRatio="none"
      className={`mt-3 w-full ${tall ? "h-14" : "h-9"}`}
      aria-hidden
    >
      {split != null ? (
        <line x1={split} y1="0" x2={split} y2={H} stroke="var(--border-hi)" strokeWidth="0.5" strokeDasharray="2 2" />
      ) : null}
      {before.length >= 2 ? (
        <path d={path(before, 0)} fill="none" stroke="var(--text-faint)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      ) : null}
      {now.length >= 2 ? (
        <path d={path(now, before.length)} fill="none" stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      ) : null}
      {now.length >= 1 ? (
        <circle cx={x(all.length - 1)} cy={y(now[now.length - 1])} r="1.6" fill={color} />
      ) : null}
    </svg>
  );
}
