import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /**
   * `next build` et `next dev` partagent `.next` par défaut : lancer un build
   * pendant que le serveur de dev tourne écrase les chunks du runtime React et
   * la page cesse de s'hydrater, sans erreur visible autre qu'un 404 sur
   * `main-app.js`. Le script `build` isole donc sa sortie.
   */
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

export default nextConfig;
