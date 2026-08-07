import { redirect } from "next/navigation";

/**
 * Ancienne route, conservée en redirection.
 *
 * Un signet ou un lien collé quelque part ne doit pas tomber sur une page
 * manquante — la cible vit dans `lib/systems.ts`, avec les autres.
 */
export default function Redirection() {
  redirect("/entrainement#recuperation");
}
