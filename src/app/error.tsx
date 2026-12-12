'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error('[UseFirst Route Error]', error);
  }, [error]);

  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-[var(--bg-ivory)] px-4 py-12 text-[var(--text-charcoal)]">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--badge-danger-bg)] text-[var(--badge-danger-text)]">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="font-editorial mt-4 text-2xl text-[var(--text-charcoal)]">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          An unexpected error occurred while loading this page. Your local pantry and saved recipes remain safe on this device.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => retry()}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary-forest)] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[var(--primary-forest-dark)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Try again</span>
          </button>
          <Link
            href="/app"
            className="inline-flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-4 py-2.5 text-xs font-medium text-[var(--text-charcoal)] transition hover:bg-[var(--bg-warm)]"
          >
            Back to UseFirst
          </Link>
        </div>
      </div>
    </div>
  );
}
