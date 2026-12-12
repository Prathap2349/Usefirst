'use client';

import Link from 'next/link';
import { useEffect } from 'react';

export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error('[UseFirst Global Error]', error);
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-[#F7F3EA] px-4 py-12 text-[#272B27] antialiased">
        <div className="w-full max-w-md rounded-2xl border border-[#E3DBCD] bg-white p-6 text-center shadow-sm">
          <h1 className="text-2xl font-semibold text-[#272B27]">
            Something went wrong
          </h1>
          <p className="mt-2 text-sm text-[#5C635D]">
            UseFirst hit an unexpected application error. You can try reloading or return to your kitchen workspace.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => retry()}
              className="rounded-xl bg-[#204B38] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#163729]"
            >
              Try again
            </button>
            <Link
              href="/app"
              className="rounded-xl border border-[#E3DBCD] bg-[#F7F3EA] px-4 py-2.5 text-xs font-medium text-[#272B27] hover:bg-[#EFE9DC]"
            >
              Back to UseFirst
            </Link>
          </div>
        </div>
      </body>
    </html>
  );
}
