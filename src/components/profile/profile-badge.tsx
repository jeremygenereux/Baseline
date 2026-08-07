import Link from "next/link";

import { avatarUrl, loadProfile } from "@/lib/data/profile";

/** Pastille de profil en haut à droite — photo si elle existe, initiales sinon. */
export async function ProfileBadge() {
  let url: string | null = null;
  let initials = "?";

  try {
    const profile = await loadProfile();
    url = await avatarUrl(profile);
    const parts = profile.fullName.trim().split(/\s+/).filter(Boolean);
    if (parts.length > 0) {
      initials = (parts[0][0] + (parts[1]?.[0] ?? "")).toUpperCase();
    }
  } catch {
    // L'en-tête ne doit jamais empêcher une page de s'afficher.
  }

  return (
    <Link
      href="/profil"
      aria-label="Mon profil"
      className="relative block h-8 w-8 overflow-hidden rounded-full border border-[var(--border-hi)] bg-[var(--surface-hi)] transition-colors duration-[120ms] hover:border-[var(--primary-dim)]"
    >
      {url ? (
        // Voir avatar-upload.tsx : une URL signée ne passe pas par
        // l'optimiseur, qui la republierait derrière une URL publique.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="h-full w-full object-cover" />
      ) : (
        <span className="font-data flex h-full w-full items-center justify-center text-[11px] text-[var(--text-mute)]">
          {initials}
        </span>
      )}
    </Link>
  );
}
