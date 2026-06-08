import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import Link from "next/link";
import "./globals.css";

import { CommandPalette } from "@/components/command-palette";
import { CurrencySwitcher } from "@/components/currency-switcher";
import { ParallaxBg } from "@/components/parallax-bg";
import { MobileNav } from "@/components/mobile-nav";
import { NavMenuBar } from "@/components/nav-menu-bar";
import { ThemeToggle } from "@/components/theme-toggle";
import { companies } from "@/data/companies";
import { CurrencyProvider } from "@/lib/currency-context";
import { GlobalSearchProvider } from "@/components/global-search/global-search-context";
import { DrugSearchBar } from "@/components/global-search/drug-search-bar";
import { DrugSlideOver } from "@/components/global-search/drug-slide-over";
import { Info } from "lucide-react";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000",
  ),
  title: {
    default: "VIG Ledendashboard",
    template: "%s · VIG Ledendashboard",
  },
  description:
    "Financieel overzicht van beursgenoteerde leden van de Vereniging Innovatieve Geneesmiddelen. Omzet, R&D-investeringen en geografische verdeling per kwartaal en per jaar.",
  openGraph: {
    type: "website",
    siteName: "VIG Ledendashboard",
    title: "VIG Ledendashboard",
    description:
      "Financieel overzicht van beursgenoteerde leden van de Vereniging Innovatieve Geneesmiddelen.",
  },
  twitter: {
    card: "summary_large_image",
    title: "VIG Ledendashboard",
    description:
      "Financieel overzicht van beursgenoteerde leden van de Vereniging Innovatieve Geneesmiddelen.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="nl" className={plusJakartaSans.variable} suppressHydrationWarning>
      <body className="min-h-screen bg-[#fcf9f8] font-sans text-vig-navy antialiased dark:bg-[#020409] dark:text-zinc-100">
      <CurrencyProvider>
      <GlobalSearchProvider>
        <DrugSlideOver />
        <ParallaxBg />
        <header className="sticky top-0 z-40 px-4 pt-3 pb-4 backdrop-blur-sm">
          <div className="mx-auto max-w-7xl">
            <div className="grid grid-cols-[1fr_auto_1fr] items-center rounded-2xl bg-white/95 px-3 py-2 shadow-[0_4px_24px_-4px_rgba(0,0,0,0.10),0_0_0_1px_rgba(0,0,0,0.04)] ring-1 ring-black/[0.04] dark:bg-zinc-900/95 dark:shadow-[0_4px_24px_-4px_rgba(0,0,0,0.4),0_0_0_1px_rgba(255,255,255,0.04)] dark:ring-white/[0.05]">
              {/* Logo */}
              <Link href="/overzicht" className="flex items-center">
                <img src="/vig-logo.svg" alt="Vereniging Innovatieve Geneesmiddelen" className="h-12 w-auto" />
              </Link>
              {/* Desktop nav — altijd gecentreerd */}
              <nav className="hidden sm:block">
                <NavMenuBar />
              </nav>
              {/* Search + controls */}
              <div className="flex items-center justify-end gap-1.5">
                <CommandPalette companies={companies} />
                <ThemeToggle />
                <MobileNav />
                <div className="hidden xl:flex xl:items-center xl:gap-1.5">
                  <DrugSearchBar />
                  <Link
                    href="/uitleg"
                    title="Begrippen & uitleg"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-400 transition-all hover:-translate-y-0.5 hover:border-zinc-300 hover:text-vig-navy hover:shadow-sm dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-500 dark:hover:text-zinc-200"
                  >
                    <Info className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-6 pb-16 pt-4">{children}</main>

        {/* Floating currency switcher */}
        <div className="fixed bottom-6 right-6 z-50">
          <CurrencySwitcher />
        </div>

        <footer className="mt-32 bg-vig-navy">
          <div className="mx-auto max-w-7xl px-6 pb-8 pt-16">

            {/* ── Main grid ── */}
            <div className="grid grid-cols-1 gap-10 text-center sm:text-left lg:grid-cols-[2fr_1fr_1fr_1fr]">

              {/* Col 1: Logo + omschrijving */}
              <div>
                <Link href="/" className="inline-flex items-center justify-center sm:justify-start">
                  <img
                    src="/vig-logo.svg"
                    alt="Vereniging Innovatieve Geneesmiddelen"
                    className="h-10 w-auto brightness-0 invert"
                  />
                </Link>
                <p className="mx-auto mt-5 max-w-xs text-sm leading-relaxed text-white/50 sm:mx-0">
                  Financieel overzicht van beursgenoteerde leden van de Vereniging Innovatieve Geneesmiddelen — omzet, R&amp;D en klinische pijplijn.
                </p>
              </div>

              {/* Col 2: Navigatie */}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-vig-orange">
                  Navigatie
                </p>
                <ul className="mt-5 space-y-3 text-sm">
                  {[
                    { href: "/overzicht", label: "Overzicht" },
                    { href: "/",          label: "Bedrijven" },
                    { href: "/compare",   label: "Vergelijken" },
                    { href: "/nederland", label: "Nederland" },
                    { href: "/submissions",  label: "Marktoegang" },
                    { href: "/databronnen", label: "Databronnen" },
                  ].map(({ href, label }) => (
                    <li key={href}>
                      <Link
                        href={href}
                        className="text-white/55 transition-colors hover:text-white"
                      >
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Col 3: Data */}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-vig-orange">
                  Data
                </p>
                <ul className="mt-5 space-y-3 text-sm text-white/55">
                  <li>Yahoo Finance</li>
                  <li>Kwartaal- &amp; jaardata</li>
                  <li>Verversing elke 12 uur</li>
                  <li className="flex items-center justify-center gap-2 sm:justify-start">
                    <span className="relative flex h-2 w-2 shrink-0">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                    </span>
                    Live koersen
                  </li>
                </ul>
              </div>

              {/* Col 4: Over VIG */}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-vig-orange">
                  Over VIG
                </p>
                <ul className="mt-5 space-y-3 text-sm">
                  <li>
                    <a
                      href="https://www.vig.nl"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-white/55 transition-colors hover:text-white"
                    >
                      vig.nl
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://www.vig.nl/leden"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-white/55 transition-colors hover:text-white"
                    >
                      Leden
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://www.vig.nl/nieuws"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-white/55 transition-colors hover:text-white"
                    >
                      Nieuws
                    </a>
                  </li>
                </ul>
              </div>
            </div>

            {/* ── Disclaimer + copyright ── */}
            <div className="mt-14 border-t border-white/10 pt-8">
              <div className="flex items-center justify-center gap-2 sm:justify-start">
                <span className="h-1.5 w-1.5 rounded-full bg-vig-orange" />
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/35">
                  Disclaimer
                </p>
              </div>
              <p className="mx-auto mt-3 max-w-3xl text-center text-xs leading-relaxed text-white/25 sm:mx-0 sm:text-left">
                Dit dashboard is uitsluitend bedoeld ter informatie en vormt geen beleggingsadvies,
                aanbeveling tot koop of verkoop, of enige andere financiële dienst. Financiële data
                wordt automatisch opgehaald via Yahoo Finance en kan vertraagd, onvolledig of
                onnauwkeurig zijn. Koersen, omzetcijfers en R&amp;D-uitgaven zijn gebaseerd op
                gepubliceerde kwartaal- en jaarverslagen; afwijkingen ten opzichte van officiële
                bronnen zijn mogelijk. De Vereniging Innovatieve Geneesmiddelen (VIG) aanvaardt geen
                aansprakelijkheid voor beslissingen genomen op basis van de informatie op dit dashboard.
              </p>
              <p className="mt-6 text-center text-xs text-white/20" suppressHydrationWarning>
                &copy; {new Date().getFullYear()} Vereniging Innovatieve Geneesmiddelen
                &nbsp;·&nbsp; Data via Yahoo Finance
                &nbsp;·&nbsp; Verversing elke 12 uur
              </p>
            </div>

          </div>
        </footer>
      </GlobalSearchProvider>
      </CurrencyProvider>
      </body>
    </html>
  );
}

