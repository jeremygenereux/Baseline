import type { Metadata } from "next";
import { Archivo, Geist, Martian_Mono } from "next/font/google";
import "./globals.css";
import { CommandPalette } from "@/components/command-palette";
import { SiteNav } from "@/components/site-nav";
import { ProfileBadge } from "@/components/profile/profile-badge";
import { UnitsProvider } from "@/components/units-provider";
import { loadUnitPreferences } from "@/lib/data/profile";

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

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Les préférences descendent depuis la racine : sans ça, choisir « livres »
  // ne changeait ni l'affichage ni la saisie ailleurs que sur /profil.
  const units = await loadUnitPreferences();

  return (
    <html
      lang="fr"
      className={`${archivo.variable} ${martianMono.variable} ${geistSans.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <UnitsProvider units={units}>
        <SiteNav badge={<ProfileBadge />} />
        {children}
        <CommandPalette />
        </UnitsProvider>
      </body>
    </html>
  );
}
