"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#09090B] text-[#FAFAFA] flex items-center justify-center px-6">
        <div className="max-w-md text-center space-y-4">
          <h1 className="text-xl font-semibold">Application error</h1>
          <p className="text-sm text-zinc-400">Something interrupted the studio shell. You can retry loading.</p>
          <button
            type="button"
            onClick={reset}
            className="px-4 py-2 rounded-lg bg-[#8B5CF6] text-white text-sm font-medium"
          >
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
