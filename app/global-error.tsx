"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html>
      <body className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center font-sans">
        <h2 className="text-xl font-semibold">Er ging iets mis</h2>
        <p className="max-w-sm text-sm text-gray-500">{error.message}</p>
        <pre className="max-w-xl overflow-auto rounded-lg bg-gray-100 p-4 text-left text-xs text-gray-600">
          {error.stack}
        </pre>
        <button
          onClick={reset}
          className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-medium text-white"
        >
          Opnieuw proberen
        </button>
      </body>
    </html>
  );
}
