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

  it("n'accepte que les sept sous-commandes de la spec", () => {
    expect([...ALLOWED_SUBCOMMANDS]).toEqual([
      "scan",
      "connect",
      "status",
      "workout",
      "set-weight",
      "load",
      "unload",
    ]);
    for (const sub of ALLOWED_SUBCOMMANDS) {
      if (sub === "workout") continue; // exige une action, testée à part
      expect(accepted([sub])).toBe(true);
    }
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
