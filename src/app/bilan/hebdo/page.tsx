import { completeBilan } from "@/app/bilan/actions";
import { BilanFlow } from "@/components/bilan/bilan-flow";
import { loadBilanFlow } from "@/lib/data/bilan-flow";

export const dynamic = "force-dynamic";

/**
 * Plein écran : le parcours recouvre la navigation. La page ne rend rien
 * d'autre — le retour passe par « Quitter » ou Échap, gérés par le parcours.
 */
export default async function BilanHebdo() {
  const today = new Date().toLocaleDateString("en-CA");
  const { modules, wrapped, who5Done, tests, meshUrl, sources } = await loadBilanFlow("hebdo", today);

  return (
    <BilanFlow
      period="hebdo"
      modules={modules}
      wrapped={wrapped}
      who5Done={who5Done}
      tests={tests}
      meshUrl={meshUrl}
      sources={sources}
      onComplete={completeBilan.bind(null, "hebdo")}
    />
  );
}
