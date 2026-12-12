export default function LoadingPage() {
  return (
    <div
      className="flex min-h-[60vh] items-center justify-center bg-[var(--bg-ivory)] px-4 py-12"
      role="status"
      aria-live="polite"
    >
      <div className="w-full max-w-2xl space-y-4">
        <div className="h-8 w-48 animate-pulse rounded-xl bg-[var(--bg-warm)]" />
        <div className="h-40 w-full animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)]" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="h-32 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)]" />
          <div className="h-32 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)]" />
        </div>
        <span className="sr-only">Loading UseFirst…</span>
      </div>
    </div>
  );
}
