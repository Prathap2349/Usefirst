import Link from 'next/link';
import { UtensilsCrossed } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[75vh] items-center justify-center bg-[var(--bg-ivory)] px-4 py-12 text-[var(--text-charcoal)]">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--sage-soft)] text-[var(--primary-forest)]">
          <UtensilsCrossed className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-[var(--accent-turmeric)]">
          404 — Page not found
        </p>
        <h1 className="font-editorial mt-2 text-2xl text-[var(--text-charcoal)]">
          This kitchen shelf is empty
        </h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          The page you are looking for does not exist or may have moved.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/app"
            className="rounded-xl bg-[var(--primary-forest)] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[var(--primary-forest-dark)]"
          >
            Open Kitchen Workspace
          </Link>
          <Link
            href="/"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-4 py-2.5 text-xs font-medium text-[var(--text-charcoal)] transition hover:bg-[var(--bg-warm)]"
          >
            Go Home
          </Link>
        </div>
      </div>
    </div>
  );
}
