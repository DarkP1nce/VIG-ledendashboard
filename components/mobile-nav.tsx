"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Menu, X } from "lucide-react";

import { cn } from "@/lib/utils";

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="rounded-full p-2 text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-vig-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vig-navy/50 sm:hidden dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
        aria-label={open ? "Menu sluiten" : "Menu openen"}
        aria-expanded={open}
      >
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      {open && (
        <div className="absolute inset-x-4 top-full mt-1 z-50 rounded-2xl border border-zinc-200/60 bg-white/95 shadow-nav backdrop-blur-xl sm:hidden dark:border-white/5 dark:bg-zinc-950/95">
          <nav className="mx-auto flex max-w-6xl flex-col gap-1 px-6 py-4">
            {[
              { href: "/overzicht",   label: "Overzicht",    match: (p: string) => p.startsWith("/overzicht") },
              { href: "/",            label: "Bedrijven",    match: (p: string) => p === "/" || p.startsWith("/company") },
              { href: "/compare",     label: "Vergelijken",  match: (p: string) => p.startsWith("/compare") },
              { href: "/nederland",              label: "Nederland",           match: (p: string) => p.startsWith("/nederland") || p.startsWith("/horizonscan") || p.startsWith("/doorlooptijden") },
              { href: "/horizonscan",            label: "↳ Horizonscan",  match: (p: string) => p === "/horizonscan" },
              { href: "/horizonscan/sluisdruk",  label: "↳ Sluisdruk monitor",   match: (p: string) => p.startsWith("/horizonscan/sluisdruk") },
              { href: "/doorlooptijden",         label: "↳ Doorlooptijden",      match: (p: string) => p.startsWith("/doorlooptijden") },
              { href: "/submissions",  label: "Marktoegang",  match: (p: string) => p.startsWith("/submissions") },
              { href: "/databronnen", label: "Databronnen",  match: (p: string) => p.startsWith("/databronnen") },
            ].map(({ href, label, match }) => (
              <Link
                key={href}
                href={href}
                className={cn(
                  "rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  match(pathname)
                    ? "bg-vig-orange/10 text-vig-orange font-semibold dark:bg-vig-orange/20 dark:text-vig-orange-soft"
                    : "text-vig-navy hover:bg-vig-navy/5 hover:text-vig-navy dark:text-zinc-400 dark:hover:bg-zinc-800",
                )}
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
      )}
    </>
  );
}
