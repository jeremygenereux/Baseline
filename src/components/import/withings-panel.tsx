"use client";

import { useState, useTransition } from "react";

import {
  beginAuthorization,
  completeAuthorization,
  disconnectWithings,
  syncNow,
  type WithingsActionResult,
} from "@/app/importer/withings-actions";
import type { WithingsStatus } from "@/lib/data/withings";

/**
 * Connexion et synchronisation Withings.
 *
 * Withings refuse `localhost` comme URL de redirection : la page de retour
 * atterrit donc forcément hors de l'app. Plutôt que d'exiger un hébergement
 * public, on récupère le code par collage — c'est la seule étape manuelle, et
 * elle ne dure que le temps d'un copier-coller.
 */

const nf = new Intl.NumberFormat("fr-CA");

export function WithingsPanel({ status }: { status: WithingsStatus }) {
  const [result, setResult] = useState<WithingsActionResult | null>(null);
  const [authUrl, setAuthUrl] = useState<string | null>(null);
  const [pasted, setPasted] = useState("");
  const [pending, startTransition] = useTransition();

  if (!status.configured) {
    return <NotConfigured />;
  }

  const run = (fn: () => Promise<WithingsActionResult>) => {
    setResult(null);
    startTransition(async () => setResult(await fn()));
  };

  return (
    <div className="space-y-5 p-5">
      {status.connection ? (
        <Connected status={status} />
      ) : (
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-[var(--text-mute)]">
            L&apos;autorisation se donne sur le site de Withings. BaseLine ne voit jamais
            tes identifiants de compte : elle reçoit un code à usage unique, valable
            trente secondes, qu&apos;elle échange contre des jetons.
          </p>

          <ol className="space-y-3 text-sm text-[var(--text-mute)]">
            <li className="flex gap-3">
              <Step n={1} />
              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    startTransition(async () => {
                      const res = await beginAuthorization();
                      if (res.ok) {
                        setAuthUrl(res.url);
                        window.open(res.url, "_blank", "noopener");
                      } else {
                        setResult({ ok: false, message: res.message });
                      }
                    });
                  }}
                  className="rounded-lg border border-[var(--primary)] px-4 py-2 text-sm text-[var(--primary)] transition-colors duration-[120ms] hover:bg-[var(--primary)] hover:text-black disabled:opacity-40"
                >
                  Ouvrir la page d&apos;autorisation Withings
                </button>
                {authUrl ? (
                  <p className="mt-2 text-xs text-[var(--text-faint)]">
                    Un onglet s&apos;est ouvert. S&apos;il a été bloqué,{" "}
                    <a href={authUrl} target="_blank" rel="noopener noreferrer" className="underline">
                      ouvre-le à la main
                    </a>
                    .
                  </p>
                ) : null}
              </div>
            </li>

            <li className="flex gap-3">
              <Step n={2} />
              <p className="leading-relaxed">
                Connecte-toi et accorde l&apos;accès. Withings te renvoie vers ton URL de
                rappel — <span className="font-data text-xs">{status.redirectUri}</span> —
                qui affichera probablement une erreur. C&apos;est normal : cette page
                n&apos;a rien à afficher.
              </p>
            </li>

            <li className="flex gap-3">
              <Step n={3} />
              <div className="min-w-0 flex-1">
                <p className="leading-relaxed">
                  Copie l&apos;<span className="text-[var(--text)]">URL complète</span> de
                  la barre d&apos;adresse et colle-la ici, sans attendre.
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <input
                    value={pasted}
                    onChange={(e) => setPasted(e.target.value)}
                    placeholder="https://…?code=…&state=…"
                    className="font-data min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-xs outline-none focus:border-[var(--primary)]"
                  />
                  <button
                    type="button"
                    disabled={pending || pasted.trim() === ""}
                    onClick={() => run(() => completeAuthorization(pasted))}
                    className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm transition-colors duration-[120ms] hover:border-[var(--primary)] disabled:opacity-40"
                  >
                    Connecter
                  </button>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[var(--text-faint)]">
                  Le code expire en trente secondes. S&apos;il est refusé, refais
                  l&apos;étape 1 — rien n&apos;est cassé.
                </p>
              </div>
            </li>
          </ol>
        </div>
      )}

      {status.connection ? (
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={pending}
            onClick={() => run(syncNow)}
            className="rounded-lg border border-[var(--primary)] px-4 py-2 text-sm text-[var(--primary)] transition-colors duration-[120ms] hover:bg-[var(--primary)] hover:text-black disabled:opacity-40"
          >
            {pending ? "Synchronisation…" : "Synchroniser maintenant"}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => run(disconnectWithings)}
            className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--text-mute)] transition-colors duration-[120ms] hover:border-[var(--red)] hover:text-[var(--red)] disabled:opacity-40"
          >
            Déconnecter
          </button>
        </div>
      ) : null}

      {result ? (
        <div
          className={`rounded-lg border p-4 ${
            result.ok ? "border-[var(--primary-dim)]" : "border-[var(--red)]"
          }`}
        >
          <p className={`text-sm ${result.ok ? "" : "text-[var(--red)]"}`}>{result.message}</p>
          {result.sync ? <SyncDetail sync={result.sync} /> : null}
        </div>
      ) : null}
    </div>
  );
}

function Connected({ status }: { status: WithingsStatus }) {
  const c = status.connection!;
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="Compte" value={c.withingsUser} />
        <Stat
          label="Dernière synchro"
          value={
            c.lastSyncAt
              ? new Date(c.lastSyncAt).toLocaleString("fr-CA", {
                  timeZone: "America/Toronto",
                  dateStyle: "short",
                  timeStyle: "short",
                })
              : "jamais"
          }
        />
        <Stat label="Dernière mesure" value={c.lastMeasureOn ?? "—"} />
        <Stat label="Jeton" value={c.stale ? "à renouveler" : "valide"} />
      </div>
      {c.unknownTypes.length > 0 ? (
        <div className="mt-3 rounded-lg border border-[var(--amber)] p-4">
          <p className="text-xs text-[var(--amber)]">
            {c.unknownTypes.length} mesure{c.unknownTypes.length > 1 ? "s" : ""} que
            BaseLine ne sait pas encore nommer
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-mute)]">
            Withings les identifie par un code. Deviner à quoi il correspond écrirait la
            valeur sous un mauvais nom — voici donc la preuve brute. Retrouve la valeur
            dans ton app Withings, dis-moi ce que c&apos;est, et je l&apos;ajoute.
          </p>
          <ul className="mt-2 space-y-1">
            {c.unknownTypes.map((u) => (
              <li key={u.type} className="font-data text-[11px] text-[var(--text-faint)]">
                code {u.type} · {nf.format(u.count)} mesure
                {u.count > 1 ? "s" : ""} · dernière valeur{" "}
                <span className="text-[var(--text-mute)]">{u.sample}</span> le {u.lastDay}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <p className="text-xs leading-relaxed text-[var(--text-faint)]">
        Le jeton d&apos;accès expire toutes les trois heures et se renouvelle tout seul à
        la synchronisation suivante. Le jeton de rafraîchissement vaut un an — passé un an
        sans synchroniser, il faudra réautoriser.
      </p>
    </div>
  );
}

function SyncDetail({ sync }: { sync: NonNullable<WithingsActionResult["sync"]> }) {
  return (
    <div className="mt-3 space-y-3">
      <p className="font-data text-xs text-[var(--text-mute)]">
        {sync.from} → {sync.to} · {sync.pages} page{sync.pages > 1 ? "s" : ""}
      </p>

      {sync.metrics.length > 0 ? (
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {sync.metrics.map((m) => (
            <span key={m.metric} className="text-xs text-[var(--text-mute)]">
              {m.label}{" "}
              <span className="font-data text-[var(--text-faint)]">{nf.format(m.days)} j</span>
            </span>
          ))}
        </div>
      ) : null}

      {sync.skipped.length > 0 ? (
        <div className="rounded-lg border border-[var(--amber)] p-3">
          <p className="text-xs text-[var(--amber)]">Groupes écartés</p>
          <ul className="mt-1 space-y-1">
            {sync.skipped.map((s) => (
              <li key={s.reason} className="text-[11px] leading-relaxed text-[var(--text-mute)]">
                {nf.format(s.count)} · {s.reason}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {sync.unknownTypes.length > 0 ? (
        <details>
          <summary className="cursor-pointer text-xs text-[var(--text-mute)]">
            {sync.unknownTypes.length} type
            {sync.unknownTypes.length > 1 ? "s" : ""} de mesure que BaseLine ne lit pas encore
          </summary>
          <p className="font-data mt-1 text-[11px] text-[var(--text-faint)]">
            {sync.unknownTypes.map((u) => `${u.type} (${nf.format(u.count)})`).join(" · ")}
          </p>
        </details>
      ) : null}

      {/* Distinct des inconnus : ceux-là sont identifiés, et écartés pour une
          raison qui tient. L'écran la donne au lieu de les mêler à ce qui reste
          à nommer. */}
      {sync.excludedTypes.length > 0 ? (
        <details>
          <summary className="cursor-pointer text-xs text-[var(--text-mute)]">
            {sync.excludedTypes.length} type
            {sync.excludedTypes.length > 1 ? "s" : ""} écarté
            {sync.excludedTypes.length > 1 ? "s" : ""} volontairement
          </summary>
          <ul className="mt-1 space-y-1">
            {sync.excludedTypes.map((e) => (
              <li key={e.type} className="text-[11px] leading-relaxed text-[var(--text-faint)]">
                <span className="font-data">code {e.type}</span> · {nf.format(e.count)} mesure
                {e.count > 1 ? "s" : ""} — {e.reason}
                {e.samples.length > 1 ? (
                  <span className="font-data block text-[var(--text-mute)]">
                    dernière séance : {e.samples.join(" · ")}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

function NotConfigured() {
  return (
    <div className="space-y-3 p-5">
      <p className="text-sm text-[var(--text-mute)]">
        Trois variables à ajouter dans <span className="font-data">.env.local</span>, puis
        relancer le serveur de dev :
      </p>
      <pre className="font-data overflow-x-auto rounded-lg border border-[var(--border)] p-3 text-[11px] text-[var(--text-mute)]">
{`WITHINGS_CLIENT_ID=…
WITHINGS_CLIENT_SECRET=…
WITHINGS_REDIRECT_URI=https://…`}
      </pre>
      <p className="text-xs leading-relaxed text-[var(--text-faint)]">
        L&apos;URL de rappel doit être exactement celle déclarée dans ton application
        Withings. Elle ne peut pas pointer vers <span className="font-data">localhost</span>{" "}
        ni vers une adresse IP privée : Withings les refuse. Elle n&apos;a en revanche pas
        besoin d&apos;afficher quoi que ce soit — le code se récupère dans la barre
        d&apos;adresse.
      </p>
      <p className="text-xs leading-relaxed text-[var(--text-faint)]">
        Le secret reste sur ce disque. Il ne part jamais vers Withings : les appels
        d&apos;authentification portent une signature HMAC calculée avec lui.
      </p>
    </div>
  );
}

function Step({ n }: { n: number }) {
  return (
    <span className="font-data mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[var(--border-hi)] text-[10px] text-[var(--text-mute)]">
      {n}
    </span>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] tracking-wide text-[var(--text-faint)] uppercase">{label}</p>
      <p className="font-data mt-1 text-sm">{value}</p>
    </div>
  );
}
