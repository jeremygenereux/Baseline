"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { uploadAvatar, type ActionResult } from "@/app/profil/actions";

/** Photo de profil. Bucket privé, servie par URL signée. */
export function AvatarUpload({
  url,
  initials,
}: {
  url: string | null;
  initials: string;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();

  function onPick(file: File) {
    const form = new FormData();
    form.set("file", file);
    setResult(null);
    startTransition(async () => {
      const res = await uploadAvatar(form);
      setResult(res);
      if (res.ok) router.refresh();
    });
  }

  return (
    <div className="flex items-center gap-4">
      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border border-[var(--border-hi)] bg-[var(--surface-hi)]">
        {url ? (
          // Pas `next/image` : son optimiseur sert les images via
          // `/_next/image?url=…`, un point d'entrée public et mis en cache.
          // Y faire passer une URL signée mettrait une photo privée derrière
          // une URL publique — l'inverse de ce que le bucket privé cherche.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={url}
            alt="Photo de profil"
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="font-display flex h-full w-full items-center justify-center text-xl text-[var(--text-mute)]">
            {initials}
          </span>
        )}
      </div>

      <div className="min-w-0 space-y-2">
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onPick(file);
          }}
        />
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={pending}
          className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs text-[var(--text-mute)] transition-colors duration-[120ms] hover:border-[var(--border-hi)] hover:text-[var(--text)] disabled:opacity-40"
        >
          {pending ? "Téléversement…" : url ? "Changer la photo" : "Ajouter une photo"}
        </button>
        <p className="text-xs text-[var(--text-faint)]">
          JPEG, PNG ou WebP, 5 Mo max. Stockage privé, jamais d&apos;URL publique.
        </p>
        {result && !result.ok ? (
          <p className="text-xs text-[var(--red)]">{result.message}</p>
        ) : null}
      </div>
    </div>
  );
}
