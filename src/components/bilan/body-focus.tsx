"use client";

import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import * as THREE from "three";

import type { ModuleKey } from "@/lib/rules/bilan";

/**
 * Le corps du bilan : ton scan ZOZO, cadré sur le système examiné.
 *
 * Même règle que le visualiseur de `/corps` : le maillage garde ses mètres,
 * on ne le redimensionne jamais. Ce qui change ici, c'est le regard — la
 * caméra cadre la zone du module, et une **orbe** y flotte, dont la lumière
 * éclaire réellement la surface du maillage. La couleur de l'orbe est celle
 * du verdict dominant : un cœur baigné de rouge dit « ce système recule »
 * sur ton propre corps.
 *
 * Les zones sont des fractions de la hauteur mesurée du maillage — elles
 * suivent le scan, pas une constante magique en mètres.
 */

const FOCUS: Record<ModuleKey, { y: number; z: number; dist: number; fov: number }> = {
  cardio: { y: 0.72, z: 0.11, dist: 0.95, fov: 35 },
  sommeil: { y: 0.92, z: 0.08, dist: 0.7, fov: 35 },
  corps: { y: 0.55, z: 0.12, dist: 2.3, fov: 35 },
  entrainement: { y: 0.42, z: 0.09, dist: 1.25, fov: 35 },
  mental: { y: 0.92, z: 0.08, dist: 0.7, fov: 35 },
};

function Body({
  url,
  moduleKey,
  color,
}: {
  url: string;
  moduleKey: ModuleKey;
  color: string;
}) {
  const object = useLoader(OBJLoader, url);
  const focus = FOCUS[moduleKey];

  const prepared = useMemo(() => {
    const clone = object.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    clone.position.set(-center.x, -box.min.y, -center.z);

    const material = new THREE.MeshStandardMaterial({
      color: "#4a575f",
      roughness: 0.85,
      metalness: 0.05,
    });
    clone.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.computeVertexNormals();
        child.material = material;
      }
    });

    return { clone, heightM: size.y };
  }, [object]);

  const h = prepared.heightM;

  return (
    <>
      <primitive object={prepared.clone} />
      <Orb x={0} y={focus.y * h} z={focus.z} color={color} />
      <Rig targetY={focus.y * h} dist={focus.dist} h={h} full={moduleKey === "corps"} />
    </>
  );
}

/** L'orbe : une sphère émissive dont la lumière éclaire le maillage. */
function Orb({ x, y, z, color }: { x: number; y: number; z: number; color: string }) {
  const core = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Mesh>(null);
  const reduced = useMemo(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );

  useFrame(({ clock }) => {
    if (reduced) return;
    const t = clock.getElapsedTime();
    const pulse = 1 + 0.18 * Math.sin(t * 2.1);
    core.current?.scale.setScalar(pulse);
    halo.current?.scale.setScalar(1.6 + 0.5 * Math.sin(t * 2.1));
    const m = halo.current?.material as THREE.MeshBasicMaterial | undefined;
    if (m) m.opacity = 0.16 + 0.08 * Math.sin(t * 2.1);
  });

  return (
    <group position={[x, y, z]}>
      <mesh ref={core}>
        <sphereGeometry args={[0.022, 24, 24]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <mesh ref={halo}>
        <sphereGeometry args={[0.05, 24, 24]} />
        <meshBasicMaterial color={color} transparent opacity={0.2} depthWrite={false} />
      </mesh>
      {/* C'est elle qui « pose » la lueur sur la peau du maillage. */}
      <pointLight color={color} intensity={2.6} distance={0.9} decay={2} />
    </group>
  );
}

/**
 * La caméra glisse vers la zone du module — le canvas persiste d'une scène à
 * l'autre, alors le regard voyage sur le corps au lieu de couper.
 */
function Rig({
  targetY,
  dist,
  h,
  full,
}: {
  targetY: number;
  dist: number;
  h: number;
  full: boolean;
}) {
  const { camera } = useThree();
  const goal = useRef({ pos: new THREE.Vector3(), look: new THREE.Vector3() });
  const look = useRef(new THREE.Vector3(0, targetY, 0));
  const reduced = useMemo(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );

  useEffect(() => {
    const y = full ? h * 0.52 : targetY + 0.02;
    goal.current.pos.set(0.22, y + 0.06, dist);
    goal.current.look.set(0, full ? h * 0.5 : targetY, 0);
    if (reduced) {
      camera.position.copy(goal.current.pos);
      look.current.copy(goal.current.look);
      camera.lookAt(look.current);
    }
  }, [camera, targetY, dist, h, full, reduced]);

  useFrame(() => {
    if (reduced) return;
    camera.position.lerp(goal.current.pos, 0.07);
    look.current.lerp(goal.current.look, 0.07);
    camera.lookAt(look.current);
  });

  return null;
}

export function BodyFocus({
  url,
  module: moduleKey,
  color,
  className,
}: {
  url: string;
  module: ModuleKey;
  color: string;
  className?: string;
}) {
  // Note de vérification : un onglet que le navigateur juge caché
  // (`visibilityState === "hidden"`) ne délivre aucun `requestAnimationFrame`
  // — la boucle de rendu ne tourne pas et le canvas reste vide. C'est l'état
  // permanent du panneau de test piloté ; au premier plan d'un vrai
  // navigateur, le rendu démarre normalement.
  return (
    <div className={className} aria-hidden>
      <Canvas
        // Fond transparent : le halo de la scène du bilan reste visible
        // derrière le corps — le maillage flotte dans le décor, sans boîte.
        gl={{ alpha: true, antialias: true }}
        dpr={[1, 2]}
        camera={{ position: [0.22, 1.2, 1], fov: 35, near: 0.05, far: 20 }}
        style={{ background: "transparent" }}
      >
        <ambientLight intensity={0.32} />
        <directionalLight position={[1.5, 2.5, 2]} intensity={0.7} />
        <directionalLight position={[-2, 1, -1.5]} intensity={0.25} color="#00e87b" />
        <Suspense fallback={null}>
          <Body url={url} moduleKey={moduleKey} color={color} />
        </Suspense>
      </Canvas>
    </div>
  );
}
