import { describe, expect, it } from "vitest";

import {
  ALLOWED_SUBCOMMANDS,
  VOLTRA_COMMANDS,
  checkVoltraArgs,
} from "@/lib/voltra/allowlist";

const accepted = (args: unknown) => checkVoltraArgs(args).ok;

describe("liste blanche du pont Voltra (§8)", () => {
  it("accepte les commandes que le MVP émet", () => {
    expect(accepted(VOLTRA_COMMANDS.status)).toBe(true);
    expect(accepted(VOLTRA_COMMANDS.scan)).toBe(true);
    expect(accepted(VOLTRA_COMMANDS.workoutList)).toBe(true);
    expect(
      accepted(
        VOLTRA_COMMANDS.aggregateSets("2026-08-01T00:00:00Z", "2026-08-03T00:00:00Z"),
      ),
    ).toBe(true);
  });

  it("n'accepte que les sous-commandes déclarées — chaque ajout est un choix", () => {
    expect([...ALLOWED_SUBCOMMANDS]).toEqual([
      "scan",
      "connect",
      "reconnect",
      "status",
      "workout",
      "set-weight",
      "set-mode",
      "load",
      "unload",
      "finish-training",
    ]);
    for (const sub of ALLOWED_SUBCOMMANDS) {
      if (sub === "workout") continue; // exige une action, testée à part
      if (sub === "set-mode") continue; // exige un mode, testé à part
      expect(accepted([sub])).toBe(true);
    }
  });

  it("ne pilote que le mode isométrique — le seul qu'un test guidé exige", () => {
    expect(accepted(["set-mode", "isometric", "--json"])).toBe(true);
    expect(accepted(["set-mode", "weightTraining", "--json"])).toBe(false);
    expect(accepted(["set-mode", "rowing"])).toBe(false);
    expect(accepted(["set-mode"])).toBe(false);
  });

  it("refuse « load --force » : jamais de contournement d'une barrière physique", () => {
    // --force applique la charge câble hors zéro. C'est un garde-fou de
    // l'appareil, pas une préférence d'interface.
    expect(accepted(["load", "--json"])).toBe(true);
    expect(accepted(["load", "--force", "--json"])).toBe(false);
    expect(accepted(["load", "--json", "--force"])).toBe(false);
  });

  it("a retiré « workout show » : le CLI 0.2.10 ne la connaît pas", () => {
    expect(accepted(["workout", "show", "275562", "--json"])).toBe(false);
  });

  it("refuse toute sous-commande hors liste", () => {
    for (const sub of ["doctor", "update", "skills", "config", "daemon", "logs", "help"]) {
      const result = checkVoltraArgs([sub, "--json"]);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.reason).toContain("non autorisée");
    }
  });

  it("refuse `update` et `skills` — le CLI écrit dans les répertoires d'agents", () => {
    expect(accepted(["update"])).toBe(false);
    expect(accepted(["skills", "install"])).toBe(false);
  });

  it("refuse les caractères de shell, même sans shell", () => {
    for (const evil of [
      ["status", "; rm -rf /"],
      ["status", "$(whoami)"],
      ["status", "`id`"],
      ["status", "a|b"],
      ["status", "a&b"],
      ["status", "a>b"],
      ["status", "../../etc/passwd"],
      ["status", "--device-id=x y"],
      ["status", "\n"],
    ]) {
      const result = checkVoltraArgs(evil);
      expect(result.ok, `attendu refusé : ${JSON.stringify(evil)}`).toBe(false);
    }
  });

  it("restreint les actions de workout", () => {
    expect(accepted(["workout", "list", "--json"])).toBe(true);
    expect(accepted(["workout", "aggregate-sets", "--json"])).toBe(true);
    expect(accepted(["workout"])).toBe(false);
    expect(accepted(["workout", "delete"])).toBe(false);
  });

  it("borne le nombre et la longueur des arguments", () => {
    expect(accepted(Array(20).fill("status"))).toBe(false);
    expect(accepted(["status", "x".repeat(65)])).toBe(false);
    expect(accepted(["status", "x".repeat(64)])).toBe(true);
  });

  it("refuse une entrée qui n'est pas un tableau de chaînes", () => {
    expect(accepted([])).toBe(false);
    expect(accepted("status")).toBe(false);
    expect(accepted(null)).toBe(false);
    expect(accepted(["status", 42])).toBe(false);
    expect(accepted(["status", null])).toBe(false);
  });

  it("laisse passer les horodatages ISO et les identifiants d'appareil", () => {
    expect(accepted(["connect", "AA:BB:CC:DD:EE:FF"])).toBe(true);
    expect(accepted(["workout", "aggregate-sets", "--start", "2026-08-01T14:30:00+00:00"])).toBe(
      true,
    );
    expect(accepted(["set-weight", "22.5"])).toBe(true);
  });
});
