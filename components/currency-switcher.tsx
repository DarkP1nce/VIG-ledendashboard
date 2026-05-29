"use client";

import { useDisplayCurrency } from "@/lib/currency-context";
import type { DisplayCurrency } from "@/lib/fx";
import { cn } from "@/lib/utils";

const OPTIONS: { value: DisplayCurrency; label: string }[] = [
  { value: "original", label: "Origineel" },
  { value: "USD", label: "USD" },
  { value: "EUR", label: "EUR" },
];

export function CurrencySwitcher() {
  const { displayCurrency, setDisplayCurrency } = useDisplayCurrency();

  return (
    <div className="flex items-center rounded-full border border-zinc-200 bg-zinc-100/80 p-0.5 text-xs font-medium dark:border-zinc-700 dark:bg-zinc-800">
      {OPTIONS.map((opt) => (
        <button
          key={opt.value}
          onClick={() => setDisplayCurrency(opt.value)}
          className={cn(
            "rounded-full px-2.5 py-1 transition duration-[160ms] ease-out active:scale-[0.97]",
            displayCurrency === opt.value
              ? "bg-vig-navy text-white shadow-sm dark:bg-white dark:text-vig-navy"
              : "text-zinc-600 hover:text-vig-navy dark:text-zinc-400 dark:hover:text-white",
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
