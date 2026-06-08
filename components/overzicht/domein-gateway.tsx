import Link from "next/link";
import { ArrowRight } from "lucide-react";

const cardBase =
  "rounded-2xl border border-zinc-200/70 bg-white shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:hover:translate-y-0 motion-reduce:transition-none dark:border-white/5 dark:bg-zinc-900/60";

export function DomeinGateway() {
  return (
    <Link href="/domein/oncologie" className={`${cardBase} group flex items-center justify-between p-5`}>
      <div>
        <p className="font-display text-4xl font-semibold tabular-nums tracking-tight text-vig-navy dark:text-zinc-100">
          16
        </p>
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
          therapeutische domeinen
        </p>
      </div>
      <ArrowRight className="h-5 w-5 shrink-0 text-zinc-300 transition-colors group-hover:text-vig-orange dark:text-zinc-600 dark:group-hover:text-vig-orange" />
    </Link>
  );
}
