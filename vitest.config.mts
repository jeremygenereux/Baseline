import { defineConfig } from "vitest/config";

// §1.2 — Vitest sur le moteur de règles uniquement.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["src/lib/**/*.test.ts"],
  },
});
