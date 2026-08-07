import { describe, expect, it } from "vitest";

import {
  LBF_TO_N,
  isometricAttemptsSince,
  unwrapWorkoutList,
} from "@/lib/voltra/isometric";

/** Extrait réel de `voltra workout list --json` (CLI 0.2.10, 1er août 2026). */
const REAL_OUTPUT = {
  list: [
    {
      actionIds: [33],
      actionNames: ["Free Exercises"],
      avgPullForceLbs: 38.3,
      connectionMode: "single",
      durationSec: 5,
      endTime: "2026-08-01T23:19:09",
      id: 275562,
      maxPullForceLbs: 45.3,
      repCount: 2,
      setCount: 1,
      startTime: "2026-08-01T23:19:01",
      unit: "LBS",
      workoutType: 1,
      workoutTypeName: "Weight Training",
    },
    {
      durationSec: 8,
      endTime: "2026-08-01T22:40:20",
      id: 275550,
      maxPullForceLbs: 276.6,
      repCount: 1,
      startTime: "2026-08-01T22:40:12",
      workoutType: 5,
      workoutTypeName: "Isometric",
    },
    {
      durationSec: 7,
      endTime: "2026-08-01T22:36:44",
      id: 275548,
      maxPullForceLbs: 251.1,
      repCount: 1,
      startTime: "2026-08-01T22:36:37",
      workoutType: 5,
      workoutTypeName: "Isometric",
    },
  ],
};

describe("lecture des essais isométriques", () => {
  it("ne retient que les sets isométriques — l'échauffement aux poids reste dehors", () => {
    const attempts = isometricAttemptsSince(
      unwrapWorkoutList(REAL_OUTPUT),
      "2026-08-01T00:00:00",
    );
    expect(attempts).toHaveLength(2);
    expect(attempts.every((a) => a.peakForceLbs > 200)).toBe(true);
  });

  it("convertit en newtons avec le facteur exact, arrondi au newton", () => {
    const [premier] = isometricAttemptsSince(
      unwrapWorkoutList(REAL_OUTPUT),
      "2026-08-01T00:00:00",
    );
    // 251,1 lbf × 4,4482216153 = 1116,95 N → 1117
    expect(premier.peakForceN).toBe(Math.round(251.1 * LBF_TO_N));
    expect(premier.peakForceN).toBe(1117);
  });

  it("rend du plus ancien au plus récent — le dernier de la liste est l'essai courant", () => {
    const attempts = isometricAttemptsSince(
      unwrapWorkoutList(REAL_OUTPUT),
      "2026-08-01T00:00:00",
    );
    expect(attempts.map((a) => a.id)).toEqual([275548, 275550]);
    expect(attempts[attempts.length - 1].peakForceN).toBe(Math.round(276.6 * LBF_TO_N));
  });

  it("écarte ce qui précède l'ouverture du panneau", () => {
    // Un essai d'il y a trois jours n'est pas l'essai qu'on vient de faire.
    const attempts = isometricAttemptsSince(
      unwrapWorkoutList(REAL_OUTPUT),
      "2026-08-01T22:38:00",
    );
    expect(attempts.map((a) => a.id)).toEqual([275550]);
  });

  it("encaisse une sortie inattendue sans inventer d'essai", () => {
    expect(isometricAttemptsSince(unwrapWorkoutList(null), "2026-01-01T00:00:00")).toEqual([]);
    expect(isometricAttemptsSince(unwrapWorkoutList({ raw: "texte" }), "2026-01-01T00:00:00")).toEqual([]);
    expect(
      isometricAttemptsSince(
        unwrapWorkoutList({ list: [{ workoutTypeName: "Isometric" }] }),
        "2026-01-01T00:00:00",
      ),
    ).toEqual([]);
  });
});
