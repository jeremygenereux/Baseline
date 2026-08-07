"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { NAV_GROUPS, TOOLS, groupForPath } from "@/lib/navigation";

/**
 * En-tête à deux étages.
 *
 * Le premier dit où l'on est dans l'app — quatre questions, pas neuf écrans.
 * Le second n'apparaît qu'une fois dans un groupe, et montre ses sections.
 * C'est la logique d'Apple Santé : une hiérarchie qui reste courte à chaque
 * niveau plutôt qu'une liste qui s'allonge à chaque fonctionnalité.
 */
export function SiteNav({ badge }: { badge?: ReactNode }) {
  const pathname = usePathname() ?? "/";
  const active = groupForPath(pathname);

  return (
    <header className="border-b border-[var(--border)]">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-baseline gap-5">
          <Link href="/" className="font-display text-sm tracking-[0.18em]">
            BASELINE
          </Link>
          <Link
            href="/"
            className={`text-sm transition-colors duration-[120ms] hover:text-[var(--text)] ${
              pathname === "/" ? "text-[var(--text)]" : "text-[var(--text-mute)]"
            }`}
          >
            Aujourd&apos;hui
          </Link>
          {NAV_GROUPS.map((group) => (
            <Link
              key={group.key}
              href={group.href}
              className={`text-sm transition-colors duration-[120ms] hover:text-[var(--text)] ${
                active?.key === group.key ? "text-[var(--text)]" : "text-[var(--text-mute)]"
              }`}
            >
              {group.label}
            </Link>
          ))}
        </div>
        <div className="flex shrink-0 items-center gap-4">
          <Link
            href="/saisir"
            className={`font-data text-xs transition-colors duration-[120ms] hover:text-[var(--text)] ${
              active?.key === TOOLS.key ? "text-[var(--text)]" : "text-[var(--text-mute)]"
            }`}
          >
            Saisir ⌘K
          </Link>
          {badge}
        </div>
      </div>

      {active ? (
        <div className="border-t border-[var(--border)]">
          <nav className="mx-auto flex w-full max-w-5xl flex-wrap gap-5 px-4 py-2 sm:px-6">
            {active.items.map((item) => {
              const route = item.href.split("#")[0];
              const current = pathname === route || pathname.startsWith(`${route}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.hint}
                  className={`font-data text-xs transition-colors duration-[120ms] hover:text-[var(--text)] ${
                    current ? "text-[var(--primary)]" : "text-[var(--text-mute)]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      ) : null}
    </header>
  );
}
