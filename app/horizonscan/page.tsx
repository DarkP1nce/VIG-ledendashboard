import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Horizonscan",
  description: "Horizonscan — vroege signalering van klinische ontwikkelingen in Nederland.",
};

export const revalidate = 86400;

export default function HorizonscanPage() {
  return (
    <div className="pb-24">
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <section className="pb-8 pt-12 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-vig-navy dark:text-zinc-400">
          Nederland · Vroege signalering
        </p>
        <h1 className="font-display mx-auto mt-4 max-w-2xl text-4xl font-bold tracking-tight text-vig-orange sm:text-5xl">
          Horizonscan
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-zinc-500 dark:text-zinc-400">
          Pagina in ontwikkeling.
        </p>
      </section>
    </div>
  );
}
