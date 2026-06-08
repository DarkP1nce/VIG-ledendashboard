"use client";
import { Info } from "lucide-react";
import { cn } from "@/lib/utils";

export function InfoTooltip({
  title,
  children,
  className,
  side = "top",
  align = "center",
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
  side?: "top" | "bottom";
  align?: "center" | "left" | "right";
}) {
  const posClass   = side === "top" ? "bottom-full mb-2" : "top-full mt-2";
  const alignClass =
    align === "center" ? "left-1/2 -translate-x-1/2" :
    align === "left"   ? "left-0"  :
                         "right-0";

  return (
    <span className={cn("group relative inline-flex items-center", className)}>
      <Info
        aria-hidden
        className="h-3.5 w-3.5 cursor-default text-zinc-400 transition-colors duration-150 group-hover:text-vig-navy dark:text-zinc-500 dark:group-hover:text-zinc-300"
      />
      <span
        role="tooltip"
        className={cn(
          "pointer-events-none absolute z-50 w-72 rounded-xl border border-zinc-200 bg-white p-3.5 shadow-xl",
          "opacity-0 transition-opacity duration-150 group-hover:opacity-100",
          "dark:border-zinc-700 dark:bg-zinc-900",
          posClass,
          alignClass,
        )}
      >
        <span className="block border-b border-zinc-100 pb-2 text-[11px] font-semibold uppercase tracking-wide text-vig-navy dark:border-zinc-800 dark:text-zinc-100">
          {title}
        </span>
        <span className="mt-2 block text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
          {children}
        </span>
      </span>
    </span>
  );
}
