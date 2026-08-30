import { completeBilan } from "@/app/bilan/actions";
import { BilanFlow } from "@/components/bilan/bilan-flow";
import { loadBilanFlow } from "@/lib/data/bilan-flow";

export const dynamic = "force-dynamic";

/** Plein écran, comme l'hebdomadaire — la scène des tests en plus. */
export default async function BilanMensuel() {
  const today = new Date().toLocaleDateString("en-CA");
  const { modules, wrapped, who5Done, tests, meshUrl, sources } = await loadBilanFlow("mensuel", today);

  return (
    <BilanFlow
      period="mensuel"
      modules={modules}
      wrapped={wrapped}
      who5Done={who5Done}
      tests={tests}
      meshUrl={meshUrl}
      sources={sources}
      onComplete={completeBilan.bind(null, "mensuel")}
    />
  );
}
