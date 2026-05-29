import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import Link from "next/link";
import "./globals.css";

import { CommandPalette } from "@/components/command-palette";
import { CurrencySwitcher } from "@/components/currency-switcher";
import { ParallaxBg } from "@/components/parallax-bg";
import { MobileNav } from "@/components/mobile-nav";
import { NavLink } from "@/components/nav-link";
import { ThemeToggle } from "@/components/theme-toggle";
import { companies } from "@/data/companies";
import { CurrencyProvider } from "@/lib/currency-context";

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
        <ParallaxBg />
        <header className="sticky top-0 z-40 px-4 pt-3 pb-3 bg-[#fcf9f8] dark:bg-[#020409]">
          <div className="mx-auto max-w-7xl">
            <div className="relative flex items-center justify-between gap-2 rounded-2xl bg-white px-3 py-2 shadow-nav dark:bg-zinc-900">
              {/* Logo */}
              <Link href="/" className="flex shrink-0 items-center">
                <img src="/vig-logo.svg" alt="Vereniging Innovatieve Geneesmiddelen" className="h-12 w-auto" />
              </Link>
              {/* Desktop nav */}
              <nav className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-0.5 text-sm sm:flex">
                <NavLink href="/overzicht" icon="overzicht">Overzicht</NavLink>
                <NavLink href="/" icon="bedrijven">Bedrijven</NavLink>
                <NavLink href="/compare" icon="vergelijken">Vergelijken</NavLink>
                <NavLink href="/nederland" icon="nederland">Nederland</NavLink>
                <NavLink href="/submissions" icon="marktoegang">Marktoegang</NavLink>
              </nav>
              {/* Controls */}
              <div className="ml-auto flex shrink-0 items-center gap-1.5">
                <CommandPalette companies={companies} />
                <ThemeToggle />
                <MobileNav />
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
                    { href: "/submissions", label: "Marktoegang" },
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
      </CurrencyProvider>
      </body>
    </html>
  );
}

