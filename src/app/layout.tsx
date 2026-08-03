import type { Metadata } from "next";
import Link from "next/link";
import { Archivo, Geist, Martian_Mono } from "next/font/google";
import "./globals.css";
import { CommandPalette } from "@/components/command-palette";

// §7.3 — trois polices, trois rôles.
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  weight: ["600", "700"],
});

const martianMono = Martian_Mono({
  variable: "--font-martian-mono",
  subsets: ["latin"],
});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "BaseLine",
  description: "Dashboard de performance athlétique — instrument de mesure avec garde-fous.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`${archivo.variable} ${martianMono.variable} ${geistSans.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <header className="border-b border-[var(--border)]">
          <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
            <div className="flex items-baseline gap-5">
              <Link href="/" className="font-display text-sm tracking-[0.18em]">
                BASELINE
              </Link>
              <Link
                href="/corps"
                className="text-sm text-[var(--text-mute)] transition-colors duration-[120ms] hover:text-[var(--text)]"
              >
                Corps
              </Link>
              <Link
                href="/force"
                className="text-sm text-[var(--text-mute)] transition-colors duration-[120ms] hover:text-[var(--text)]"
              >
                Force
              </Link>
              <Link
                href="/hockey"
                className="text-sm text-[var(--text-mute)] transition-colors duration-[120ms] hover:text-[var(--text)]"
              >
                Hockey
              </Link>
              <Link
                href="/aerobie"
                className="text-sm text-[var(--text-mute)] transition-colors duration-[120ms] hover:text-[var(--text)]"
              >
                Aérobie
              </Link>
            </div>
            <Link
              href="/saisir"
              className="font-data text-xs text-[var(--text-mute)] transition-colors duration-[120ms] hover:text-[var(--text)]"
            >
              Saisir ⌘K
            </Link>
          </div>
        </header>
        {children}
        <CommandPalette />
      </body>
    </html>
  );
}
