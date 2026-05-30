"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LayoutDashboard, Building2, ArrowLeftRight, Globe, FileCheck, Database } from "lucide-react";

const ICONS: Record<string, React.ReactNode> = {
  overzicht:    <LayoutDashboard className="h-3.5 w-3.5" />,
  bedrijven:    <Building2 className="h-3.5 w-3.5" />,
  vergelijken:  <ArrowLeftRight className="h-3.5 w-3.5" />,
  nederland:    <Globe className="h-3.5 w-3.5" />,
  marktoegang:  <FileCheck className="h-3.5 w-3.5" />,
  databronnen:  <Database className="h-3.5 w-3.5" />,
};

export function NavLink({ href, children, icon }: { href: string; children: React.ReactNode; icon?: string }) {
  const pathname = usePathname();
  const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vig-orange/50",
        active
          ? "bg-vig-orange text-white"
          : "text-vig-navy hover:bg-vig-navy/5 dark:text-zinc-300 dark:hover:bg-white/10",
      )}
    >
      {icon && ICONS[icon]}
      {children}
    </Link>
  );
}
