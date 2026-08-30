"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useLoader, useThree } from "@react-three/fiber";
import { Grid, Html, OrbitControls } from "@react-three/drei";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import * as THREE from "three";

/**
 * Visualiseur de scan corporel (v0.2).
 *
 * Le maillage est posé au sol, centré, à son échelle réelle : la règle
 * graduée à côté n'est lisible que si la scène est métrique. On n'ajuste
 * jamais la taille pour « faire joli » — un avatar redimensionné mentirait
 * sur la seule chose que le fichier apporte de sûr.
 */

type Shading = "matte" | "wire" | "normals";

/**
 * Une mensuration à afficher sur l'avatar.
 *
 * `frac` situe le site en fraction de la hauteur mesurée du maillage — les
 * étiquettes suivent le scan, pas une constante en mètres. Les valeurs
 * viennent de la cascade de `data/body.ts` (ruban manuel d'abord, ZOZO
 * ensuite) ; la provenance s'affiche en toutes lettres.
 */
export interface MeshMeasurement {
  label: string;
  cm: number;
  frac: number;
  side: "left" | "right";
  source: "manuel" | "zozo";
}

function MeasurementLabels({
  measurements,
  heightM,
}: {
  measurements: MeshMeasurement[];
  heightM: number;
}) {
  return (
    <>
      {measurements.map((m) => (
        <Html
          key={m.label}
          position={[m.side === "left" ? -0.52 : 0.52, m.frac * heightM, 0]}
          center
          zIndexRange={[10, 0]}
          style={{ pointerEvents: "none", whiteSpace: "nowrap" }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              flexDirection: m.side === "left" ? "row" : "row-reverse",
              gap: "6px",
              transform: m.side === "left" ? "translateX(-50%)" : "translateX(50%)",
            }}
          >
            <div style={{ textAlign: m.side === "left" ? "right" : "left" }}>
              <p
                className="font-data"
                style={{ fontSize: "11px", lineHeight: 1.1, color: "var(--text)" }}
              >
                {m.cm.toFixed(1).replace(".", ",")}
                <span style={{ color: "var(--text-faint)", fontSize: "9px" }}> cm</span>
              </p>
              <p style={{ fontSize: "9px", color: "var(--text-mute)", lineHeight: 1.2 }}>
                {m.label}
                <span style={{ color: "var(--text-faint)" }}>
                  {" "}
                  · {m.source === "manuel" ? "ruban" : "scan"}
                </span>
              </p>
            </div>
            {/* Le trait de rappel, vers le corps. */}
            <span
              aria-hidden
              style={{
                display: "block",
                width: "34px",
                height: "1px",
                background: "var(--border-hi)",
              }}
            />
            <span
              aria-hidden
              style={{
                display: "block",
                width: "3px",
                height: "3px",
                borderRadius: "999px",
                background: "var(--primary-dim)",
              }}
            />
          </div>
        </Html>
      ))}
    </>
  );
}

function Mesh({
  url,
  shading,
  onMeasured,
}: {
  url: string;
  shading: Shading;
  onMeasured: (heightM: number) => void;
}) {
  const object = useLoader(OBJLoader, url);
  const { invalidate } = useThree();

  const prepared = useMemo(() => {
    const clone = object.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    // Centré sur X/Z, posé sur le sol en Y : le maillage garde ses mètres.
    clone.position.set(-center.x, -box.min.y, -center.z);

    clone.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.computeVertexNormals();
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });

    return { clone, heightM: size.y };
  }, [object]);

  useEffect(() => {
    onMeasured(prepared.heightM);
    invalidate();
  }, [prepared, onMeasured, invalidate]);

  const material = useMemo(() => {
    if (shading === "wire") {
      return new THREE.MeshBasicMaterial({
        color: "#00e87b",
        wireframe: true,
        transparent: true,
        opacity: 0.35,
      });
    }
    if (shading === "normals") return new THREE.MeshNormalMaterial({ flatShading: false });
    return new THREE.MeshStandardMaterial({
      color: "#8fa3ad",
      roughness: 0.75,
      metalness: 0.05,
    });
  }, [shading]);

  useEffect(() => {
    prepared.clone.traverse((child) => {
      if (child instanceof THREE.Mesh) child.material = material;
    });
    invalidate();
  }, [prepared, material, invalidate]);

  return <primitive object={prepared.clone} />;
}

/** Règle graduée de 20 cm, posée à côté du sujet. */
function HeightRuler({ heightM }: { heightM: number }) {
  const ticks = useMemo(() => {
    const out: number[] = [];
    for (let y = 0.2; y <= Math.ceil(heightM * 5) / 5 + 0.001; y += 0.2) out.push(y);
    return out;
  }, [heightM]);

  return (
    <group position={[0.55, 0, 0]}>
      <mesh position={[0, heightM / 2, 0]}>
        <boxGeometry args={[0.004, heightM, 0.004]} />
        <meshBasicMaterial color="#2c373e" />
      </mesh>
      {ticks.map((y) => (
        <mesh key={y} position={[0.03, y, 0]}>
          <boxGeometry args={[0.06, 0.003, 0.003]} />
          <meshBasicMaterial color={Math.abs(y % 1) < 0.01 ? "#00a857" : "#2c373e"} />
        </mesh>
      ))}
    </group>
  );
}

function Scene({
  url,
  shading,
  onMeasured,
  heightM,
  measurements,
}: {
  url: string;
  shading: Shading;
  onMeasured: (h: number) => void;
  heightM: number | null;
  measurements: MeshMeasurement[];
}) {
  const ref = useRef<THREE.Group>(null);

  return (
    <>
      <color attach="background" args={["#07090a"]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[2, 3, 2]} intensity={1.5} castShadow />
      <directionalLight position={[-2, 1.5, -2]} intensity={0.5} color="#00e87b" />

      <group ref={ref}>
        <Suspense fallback={null}>
          <Mesh url={url} shading={shading} onMeasured={onMeasured} />
        </Suspense>
        {heightM ? <HeightRuler heightM={heightM} /> : null}
        {heightM && measurements.length > 0 ? (
          <MeasurementLabels measurements={measurements} heightM={heightM} />
        ) : null}
      </group>

      <Grid
        args={[4, 4]}
        cellSize={0.1}
        cellColor="#141a1e"
        sectionSize={0.5}
        sectionColor="#1e262b"
        fadeDistance={6}
        infiniteGrid
        position={[0, 0, 0]}
      />

      <OrbitControls
        makeDefault
        target={[0, (heightM ?? 1.7) / 2, 0]}
        minDistance={0.8}
        maxDistance={8}
        enablePan={false}
      />
    </>
  );
}

const SHADINGS: { value: Shading; label: string }[] = [
  { value: "matte", label: "Mat" },
  { value: "wire", label: "Filaire" },
  { value: "normals", label: "Normales" },
];

export function MeshViewer({
  url,
  expectedHeightM,
  vertexCount,
  measurements = [],
}: {
  url: string;
  expectedHeightM: number | null;
  vertexCount: number | null;
  measurements?: MeshMeasurement[];
}) {
  const [shading, setShading] = useState<Shading>("matte");
  const [heightM, setHeightM] = useState<number | null>(expectedHeightM);
  const [showMeasures, setShowMeasures] = useState(true);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {measurements.length > 0 ? (
            <button
              type="button"
              aria-pressed={showMeasures}
              onClick={() => setShowMeasures((v) => !v)}
              className={`rounded-lg border px-3 py-1.5 text-xs transition-colors duration-[120ms] ${
                showMeasures
                  ? "border-[var(--primary-dim)] bg-[var(--primary-dim)]/15 text-[var(--primary)]"
                  : "border-[var(--border)] bg-[var(--surface-hi)] text-[var(--text-mute)] hover:border-[var(--border-hi)] hover:text-[var(--text)]"
              }`}
            >
              Mesures
            </button>
          ) : null}
          {SHADINGS.map((s) => (
            <button
              key={s.value}
              type="button"
              aria-pressed={shading === s.value}
              onClick={() => setShading(s.value)}
              className={`rounded-lg border px-3 py-1.5 text-xs transition-colors duration-[120ms] ${
                shading === s.value
                  ? "border-[var(--primary-dim)] bg-[var(--primary-dim)]/15 text-[var(--primary)]"
                  : "border-[var(--border)] bg-[var(--surface-hi)] text-[var(--text-mute)] hover:border-[var(--border-hi)] hover:text-[var(--text)]"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <p className="font-data text-xs text-[var(--text-mute)]">
          {heightM ? `${heightM.toFixed(3).replace(".", ",")} m` : "—"}
          {vertexCount ? ` · ${vertexCount.toLocaleString("fr-CA")} sommets` : ""}
        </p>
      </div>

      <div className="h-[460px] overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--bg)]">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [0, 1.1, 2.6], fov: 40, near: 0.05, far: 50 }}
        >
          <Scene
            url={url}
            shading={shading}
            onMeasured={setHeightM}
            heightM={heightM}
            measurements={showMeasures ? measurements : []}
          />
        </Canvas>
      </div>

      <p className="text-xs leading-relaxed text-[var(--text-faint)]">
        Glisse pour tourner, molette pour zoomer. La scène est à l&apos;échelle réelle et
        la règle est graduée tous les 20 cm, trait vert au mètre : le maillage n&apos;est
        jamais redimensionné pour l&apos;affichage.
      </p>
    </div>
  );
}
