"use client";

import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <h2 className="text-xl font-semibold text-vig-navy">Er ging iets mis</h2>
      <p className="max-w-sm text-sm text-zinc-500">{error.message}</p>
      <pre className="max-w-xl overflow-auto rounded-lg bg-zinc-100 p-4 text-left text-xs text-zinc-600">
        {error.stack}
      </pre>
      <button
        onClick={reset}
        className="rounded-lg bg-vig-orange px-4 py-2 text-sm font-medium text-white"
      >
        Opnieuw proberen
      </button>
    </div>
  );
}
