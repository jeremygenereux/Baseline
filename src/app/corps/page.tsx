import Link from "next/link";

import { BodyMap } from "@/components/body/body-map";
import { MeshSection, type MeshWithUrl } from "@/components/body/mesh-section";
import { TrendChart } from "@/components/body/trend-chart";
import { Card, CardHeader } from "@/components/ui/card";
import { SystemShell } from "@/components/health/system-shell";
import { loadSystem } from "@/lib/data/system";
import { systemFor } from "@/lib/systems";
import { loadBody } from "@/lib/data/body";
import { SCAN_BUCKET, loadMeshes, loadProfile, signedUrl } from "@/lib/data/profile";
import { fr } from "@/lib/rules/validity";
import { fromSi, unitLabel } from "@/lib/unit-fields";

export const dynamic = "force-dynamic";

const SITE_LABELS: Record<string, string> = {
  cou: "Cou",
  epaules: "Épaules",
  poitrine: "Poitrine",
  taille: "Taille",
  taille_basse: "Taille basse",
  hanches: "Hanches",
  bras_g: "Bras G",
  bras_d: "Bras D",
  avant_bras_g: "Avant-bras G",
  avant_bras_d: "Avant-bras D",
  cuisse_g: "Cuisse G",
  cuisse_d: "Cuisse D",
  mollet_g: "Mollet G",
  mollet_d: "Mollet D",
  cheville_g: "Cheville G",
  cheville_d: "Cheville D",
};

/**
 * Où chaque site vit sur l'avatar, en fraction de la hauteur du maillage.
 * Répartis gauche/droite pour que les étiquettes ne se marchent pas dessus.
 */
const SITE_ANNOTATIONS: Record<string, { frac: number; side: "left" | "right" }> = {
  cou: { frac: 0.87, side: "left" },
  epaules: { frac: 0.815, side: "right" },
  poitrine: { frac: 0.73, side: "right" },
  bras_g: { frac: 0.68, side: "left" },
  bras_d: { frac: 0.675, side: "right" },
  taille: { frac: 0.625, side: "right" },
  taille_basse: { frac: 0.578, side: "right" },
  avant_bras_g: { frac: 0.56, side: "left" },
  avant_bras_d: { frac: 0.53, side: "right" },
  hanches: { frac: 0.52, side: "left" },
  cuisse_g: { frac: 0.44, side: "left" },
  cuisse_d: { frac: 0.435, side: "right" },
  mollet_g: { frac: 0.21, side: "left" },
  mollet_d: { frac: 0.205, side: "right" },
  cheville_g: { frac: 0.055, side: "left" },
  cheville_d: { frac: 0.05, side: "right" },
};

/** Les circonférences qui habillent chaque segment de la carte Withings. */
const SEGMENT_SITES: Record<string, string[]> = {
  trunk: ["poitrine", "taille", "hanches"],
  arm_l: ["bras_g", "avant_bras_g"],
  arm_r: ["bras_d", "avant_bras_d"],
  leg_l: ["cuisse_g", "mollet_g"],
  leg_r: ["cuisse_d", "mollet_d"],
};

function pct(value: number | null): string {
  if (value == null) return "—";
  return `${value >= 0 ? "+" : ""}${fr(value, 1)} %`;
}

export default async function Corps() {
  const today = new Date().toLocaleDateString("en-CA");
  const [body, meshes, profile, system] = await Promise.all([
    loadBody(today),
    loadMeshes(),
    loadProfile(),
    loadSystem("corps", today),
  ]);

  // La base reste en kilogrammes ; seule la lecture suit la préférence.
  const massUnit = unitLabel("mass", profile.units);
  const showMass = (kg: number | null) =>
    kg == null ? null : fromSi(kg, "mass", profile.units);

  const meshesWithUrls: MeshWithUrl[] = await Promise.all(
    meshes.map(async (m) => ({ ...m, url: await signedUrl(SCAN_BUCKET, m.storagePath) })),
  );

  // Les mensurations, prêtes pour l'avatar : la cascade de data/body.ts a
  // déjà tranché entre le ruban et le scan — ici, on ne fait que placer.
  const circBySite = new Map(body.circumferences.map((c) => [c.site, c]));
  const meshMeasurements = body.circumferences
    .filter((c) => SITE_ANNOTATIONS[c.site])
    .map((c) => ({
      label: SITE_LABELS[c.site] ?? c.site,
      cm: c.latestCm,
      frac: SITE_ANNOTATIONS[c.site].frac,
      side: SITE_ANNOTATIONS[c.site].side,
      source: c.source,
    }));

  const panneaux = (
    <>
      {body.scanCount === 0 ? (
        <Card className="p-6">
          <p className="text-sm text-[var(--text-mute)]">
            Aucun scan corporel enregistré.{" "}
            <Link href="/saisir?f=body-scan" className="text-[var(--primary)] underline">
              En saisir un
            </Link>
            .
          </p>
        </Card>
      ) : null}

      {/* Moyennes 7 j — jamais la valeur brute par défaut (§3.2). */}
      <Card>
        <CardHeader
          title="Composition"
          aside={
            body.latestDay
              ? `moyennes 7 j · dernier scan ${body.latestDay}`
              : "moyennes 7 jours"
          }
        />
        <div className="grid grid-cols-2 gap-px bg-[var(--border)] sm:grid-cols-3">
          {[
            { label: "Poids", value: showMass(body.weight7d), unit: massUnit },
            { label: "Masse maigre", value: showMass(body.leanMass7d), unit: massUnit },
            { label: "Masse grasse", value: showMass(body.fatMass7d), unit: massUnit },
          ].map((m) => (
            <div key={m.label} className="bg-[var(--surface)] p-5">
              <p className="font-data text-[11px] tracking-[0.16em] text-[var(--text-mute)]">
                {m.label.toUpperCase()}
              </p>
              <p className="font-data mt-2 text-2xl">
                {m.value == null ? "—" : fr(m.value, 1)}
                <span className="ml-1 text-xs text-[var(--text-faint)]">{m.unit}</span>
              </p>
            </div>
          ))}
        </div>
        <details className="border-t border-[var(--border)] px-5 py-3">
          <summary className="cursor-pointer text-xs text-[var(--text-mute)]">
            Voir la valeur brute du dernier scan
          </summary>
          <p className="font-data mt-2 text-xs text-[var(--text-faint)]">
            {body.weightRaw == null
              ? "—"
              : `${fr(showMass(body.weightRaw)!, 2)} ${massUnit}`}
            {body.fatPctRaw == null ? "" : ` · ${fr(body.fatPctRaw, 1)} % de gras`}
            {" — valeur d'un seul jour, dominée par l'hydratation et le glycogène."}
          </p>
        </details>
      </Card>

      <Card>
        <CardHeader title="Scan 3D" aside="ZOZO Fit · .obj" />
        <div className="p-5">
          <MeshSection
            meshes={meshesWithUrls}
            profileHeightCm={profile.heightCm}
            measurements={meshMeasurements}
          />
        </div>
      </Card>

      <Card>
        <CardHeader title="Carte segmentaire" aside="survol pour le détail" />
        <div className="p-5">
          <BodyMap segments={body.segments} />
        </div>

        <div className="overflow-x-auto border-t border-[var(--border)]">
          <table className="w-full min-w-[420px] text-sm">
            <thead>
              <tr className="text-left text-[var(--text-mute)]">
                <th className="px-5 py-3 font-normal">Segment</th>
                <th className="px-5 py-3 text-right font-normal">Muscle</th>
                <th className="px-5 py-3 text-right font-normal">Gras</th>
                <th className="px-5 py-3 text-right font-normal">Circonférences</th>
                <th className="px-5 py-3 text-right font-normal">Δ 30 j</th>
                <th className="px-5 py-3 text-right font-normal">Δ 90 j</th>
              </tr>
            </thead>
            <tbody>
              {body.segments.map((s) => (
                <tr key={s.key} className="border-t border-[var(--border)]">
                  <td className="px-5 py-3">{s.label}</td>
                  <td className="font-data px-5 py-3 text-right">
                    {s.muscleKg == null ? "—" : `${fr(s.muscleKg, 2)}`}
                  </td>
                  <td className="font-data px-5 py-3 text-right text-[var(--text-mute)]">
                    {s.fatKg == null ? "—" : `${fr(s.fatKg, 2)}`}
                  </td>
                  {/* La masse vient de la Withings, le tour vient du ruban ou
                      du scan ZOZO : le même membre, enfin sur la même ligne. */}
                  <td className="font-data px-5 py-3 text-right text-[var(--text-mute)]">
                    {(SEGMENT_SITES[s.key] ?? [])
                      .map((site) => circBySite.get(site))
                      .filter((c): c is NonNullable<typeof c> => c != null)
                      .map((c) => `${fr(c.latestCm, 1)}`)
                      .join(" · ") || "—"}
                  </td>
                  <td className="font-data px-5 py-3 text-right text-[var(--text-mute)]">
                    {pct(s.delta30Pct)}
                  </td>
                  <td className="font-data px-5 py-3 text-right text-[var(--text-mute)]">
                    {pct(s.delta90Pct)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader title="Tendances" aside="poids · maigre · gras" />
        <div className="p-5">
          <TrendChart trend={body.trend} />
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Circonférences"
          aside={
            body.circumferences.length
              ? `${body.circumferences.length} sites`
              : undefined
          }
        />
        <div className="p-5">
          {body.circumferences.length === 0 ? (
            <p className="text-sm text-[var(--text-mute)]">
              Aucune circonférence enregistrée.{" "}
              <Link
                href="/saisir?f=circumference"
                className="text-[var(--primary)] underline"
              >
                En saisir
              </Link>{" "}
              — ZOZO Fit ou ruban.
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[var(--text-mute)]">
                  <th className="pb-3 font-normal">Site</th>
                  <th className="pb-3 text-right font-normal">Actuel</th>
                  <th className="pb-3 text-right font-normal">Δ vs précédent</th>
                </tr>
              </thead>
              <tbody>
                {body.circumferences.map((c) => {
                  const delta =
                    c.previousCm == null ? null : c.latestCm - c.previousCm;
                  return (
                    <tr key={c.site} className="border-t border-[var(--border)]">
                      <td className="py-3">
                        {SITE_LABELS[c.site] ?? c.site}
                        <span className="font-data ml-2 text-[10px] text-[var(--text-faint)]">
                          {c.source === "manuel" ? "ruban" : "scan"} · {c.measuredOn}
                        </span>
                      </td>
                      <td className="font-data py-3 text-right">{fr(c.latestCm, 1)} cm</td>
                      <td className="font-data py-3 text-right text-[var(--text-mute)]">
                        {delta == null
                          ? "—"
                          : `${delta >= 0 ? "+" : ""}${fr(delta, 1)} cm`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      <p className="text-xs text-[var(--text-faint)]">
        La galerie de photos standardisées et le comparateur avant/après du §6.2 demandent
        du stockage de fichiers : reportés en v0.2, avec le comparateur de maillages ZOZO.
      </p>
    </>
  );

  // Les panneaux propres au corps passent en `before` : ils répondent à la
  // question du système. La liste complète des mesures — dont tout ce que la
  // balance Withings rapporte — vient après, comme sur les trois autres écrans.
  return (
    <SystemShell system={systemFor("corps")!} snapshot={system} before={panneaux} />
  );
}
