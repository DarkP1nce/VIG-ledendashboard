import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Nederland",
};

export default function NederlandPage() {
  return (
    <div className="pt-10">
      <h1 className="font-display text-3xl font-semibold tracking-tight text-vig-navy">
        Nederland
      </h1>
      <p className="mt-2 text-sm text-zinc-500">
        Deze pagina is nog in ontwikkeling.
      </p>
    </div>
  );
}
