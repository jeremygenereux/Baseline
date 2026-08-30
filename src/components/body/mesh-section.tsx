"use client";

import dynamic from "next/dynamic";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { deleteMesh, uploadMesh, type ActionResult } from "@/app/profil/actions";
import { TextField } from "@/components/ui/form-controls";
import type { MeshRecord } from "@/lib/profile-types";
import { fr } from "@/lib/rules/validity";

/** Le canvas WebGL ne se rend pas côté serveur. */
const MeshViewer = dynamic(
  () => import("@/components/body/mesh-viewer").then((m) => m.MeshViewer),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[460px] items-center justify-center rounded-lg border border-[var(--border)] text-sm text-[var(--text-faint)]">
        Chargement du visualiseur…
      </div>
    ),
  },
);

export interface MeshWithUrl extends MeshRecord {
  url: string | null;
}

export function MeshSection({
  meshes,
  profileHeightCm,
  measurements = [],
}: {
  meshes: MeshWithUrl[];
  profileHeightCm: number | null;
  measurements?: import("@/components/body/mesh-viewer").MeshMeasurement[];
}) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(meshes[0]?.id ?? null);
  const [capturedOn, setCapturedOn] = useState(new Date().toLocaleDateString("en-CA"));
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  const selected = meshes.find((m) => m.id === selectedId) ?? null;

  function onPick(file: File) {
    const form = new FormData();
    form.set("file", file);
    form.set("capturedOn", capturedOn);
    form.set("source", "zozofit");
    setResult(null);
    startTransition(async () => {
      const res = await uploadMesh(form);
      setResult(res);
      if (res.ok) router.refresh();
      if (input.current) input.current.value = "";
    });
  }

  function remove(id: string) {
    setResult(null);
    startTransition(async () => {
      const res = await deleteMesh(id);
      setResult(res);
      if (res.ok) {
        setSelectedId((current) => (current === id ? null : current));
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-5">
      {selected?.url ? (
        <MeshViewer
          key={selected.id}
          url={selected.url}
          expectedHeightM={selected.heightM}
          vertexCount={selected.vertexCount}
          measurements={measurements}
        />
      ) : (
        <div className="flex h-[220px] items-center justify-center rounded-lg border border-dashed border-[var(--border)] px-6 text-center text-sm text-[var(--text-faint)]">
          {meshes.length === 0
            ? "Aucun scan 3D. Téléverse un .obj exporté depuis ZOZO Fit."
            : "Sélectionne un scan pour l'afficher."}
        </div>
      )}

      {/* ── Téléversement ── */}
      <div className="space-y-3 rounded-lg border border-[var(--border)] p-4">
        <TextField
          label="Date de capture"
          type="date"
          value={capturedOn}
          onChange={(e) => setCapturedOn(e.target.value)}
        />
        <input
          ref={input}
          type="file"
          accept=".obj"
          className="block w-full text-xs text-[var(--text-mute)] file:mr-3 file:rounded-lg file:border file:border-[var(--border)] file:bg-[var(--surface-hi)] file:px-3 file:py-2 file:text-xs file:text-[var(--text)]"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onPick(file);
          }}
          disabled={pending}
        />
        <p className="text-xs leading-relaxed text-[var(--text-faint)]">
          Le fichier est refusé si sa hauteur s&apos;écarte de plus de 5 % de la taille du
          profil
          {profileHeightCm ? ` (${fr(profileHeightCm, 1)} cm)` : ""} : un maillage hors
          échelle produirait un avatar plausible et des comparaisons fausses. Les unités
          courantes — mètres, centimètres, millimètres, pouces — sont reconnues.
        </p>
      </div>

      {result ? (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            result.ok
              ? "border-[var(--primary-dim)]/50 bg-[var(--primary-dim)]/10 text-[var(--primary)]"
              : "border-[var(--red)]/40 bg-[var(--red)]/10 text-[var(--red)]"
          }`}
        >
          {result.message}
        </div>
      ) : null}

      {/* ── Captures ── */}
      {meshes.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="text-left text-[var(--text-mute)]">
                <th className="pb-3 font-normal">Capture</th>
                <th className="pb-3 text-right font-normal">Sommets</th>
                <th className="pb-3 text-right font-normal">Hauteur</th>
                <th className="pb-3 text-right font-normal">Poids fichier</th>
                <th className="pb-3" />
              </tr>
            </thead>
            <tbody>
              {meshes.map((m) => {
                const topologyMatches =
                  meshes.length > 1 &&
                  m.vertexCount != null &&
                  m.vertexCount === meshes[0].vertexCount;
                return (
                  <tr key={m.id} className="border-t border-[var(--border)]">
                    <td className="py-3">
                      <button
                        type="button"
                        onClick={() => setSelectedId(m.id)}
                        className={`text-left ${
                          m.id === selectedId
                            ? "text-[var(--primary)]"
                            : "hover:text-[var(--text)]"
                        }`}
                      >
                        <span className="font-data">{m.capturedOn}</span>
                        <span className="ml-2 text-xs text-[var(--text-faint)]">
                          {m.source}
                        </span>
                      </button>
                    </td>
                    <td className="font-data py-3 text-right">
                      {m.vertexCount?.toLocaleString("fr-CA") ?? "—"}
                      {topologyMatches ? (
                        <span
                          className="ml-1 text-[10px] text-[var(--primary)]"
                          title="Même topologie que la capture la plus récente : comparaison sommet-à-sommet possible"
                        >
                          ●
                        </span>
                      ) : null}
                    </td>
                    <td className="font-data py-3 text-right text-[var(--text-mute)]">
                      {m.heightM == null ? "—" : `${fr(m.heightM * 100, 1)} cm`}
                    </td>
                    <td className="font-data py-3 text-right text-[var(--text-mute)]">
                      {m.fileBytes == null ? "—" : `${(m.fileBytes / 1e6).toFixed(1)} Mo`}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => remove(m.id)}
                        disabled={pending}
                        className="text-xs text-[var(--text-faint)] transition-colors duration-[120ms] hover:text-[var(--red)] disabled:opacity-40"
                      >
                        Supprimer
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {meshes.length > 1 ? (
            <p className="mt-3 text-xs leading-relaxed text-[var(--text-faint)]">
              Le point vert marque une capture qui partage sa topologie avec la plus
              récente. Tant que ce compte est identique, le sommet n° 7412 désigne le même
              point anatomique d&apos;une fois sur l&apos;autre — c&apos;est ce qui rendra
              la carte de différences possible.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
