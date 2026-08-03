import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

// eslint-config-next v15 expose des configs héritées : on passe par FlatCompat.
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({ baseDirectory: __dirname });

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    ignores: [
      ".next/**",
      ".next-build/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      "supabase/.temp/**", // artefacts runtime du CLI Supabase
      "src/lib/database.types.ts", // généré par `supabase gen types`
    ],
  },
];

export default eslintConfig;
