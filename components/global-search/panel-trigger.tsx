"use client";

import { Search } from "lucide-react";
import { useGlobalSearch } from "./global-search-context";

export function PanelTrigger({ stofnaam }: { stofnaam: string }) {
  const { openPanel } = useGlobalSearch();
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); openPanel(stofnaam); }}
      title={`Snel overzicht: ${stofnaam}`}
      className="ml-1.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-zinc-300 opacity-0 transition-opacity hover:bg-zinc-100 hover:text-vig-navy group-hover:opacity-100 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
    >
      <Search className="h-3 w-3" />
    </button>
  );
}
