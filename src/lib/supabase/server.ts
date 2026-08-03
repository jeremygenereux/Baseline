import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

/**
 * Client Supabase côté serveur.
 *
 * L'app est mono-utilisateur et tourne en local (§1.1) : plutôt qu'un flux
 * d'authentification, les écritures passent par des Server Actions qui portent
 * la clé `service_role`. Le RLS reste actif — c'est lui qui protège la base si
 * elle est un jour exposée — mais `service_role` le contourne côté serveur.
 *
 * `server-only` fait échouer le build si ce module est importé depuis un
 * composant client : la clé ne doit jamais atteindre le navigateur.
 */
export function serverDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont requis. " +
        "En local : `supabase status` donne les deux.",
    );
  }

  return createClient<Database>(url, key, { auth: { persistSession: false } });
}
