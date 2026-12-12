'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Eye,
  History,
  Play,
  ShieldX,
  Trash2,
  X,
} from 'lucide-react';
import { AppNavbar } from '@/components/AppNavbar';
import { useAppStore } from '@/components/AppStoreProvider';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { CookingModeModal } from '@/components/CookingModeModal';
import { HistoryRecord, RecipeCandidate } from '@/lib/types';

export default function HistoryPage() {
  const { history, deleteHistoryRecord, clearHistory } = useAppStore();
  const [confirmClear, setConfirmClear] = useState(false);
  const [inspecting, setInspecting] = useState<HistoryRecord | null>(null);
  const [cookingRecipe, setCookingRecipe] = useState<RecipeCandidate | null>(
    null
  );

  return (
    <div className="min-h-screen bg-[var(--bg-ivory)] pb-24 text-[var(--text-charcoal)] md:pb-8">
      <AppNavbar />

      <main id="main" className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-editorial text-3xl text-[var(--text-charcoal)]">
              Generation History
            </h1>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Every candidate checked by UseFirst (distinct from your Saved Recipes).
            </p>
          </div>

          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--badge-danger-border)] bg-[var(--badge-danger-bg)] px-3.5 py-2 text-xs font-medium text-[var(--badge-danger-text)]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear all history</span>
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface)] p-10 text-center">
            <History className="mx-auto h-8 w-8 text-[var(--text-muted)]" />
            <p className="mt-3 text-sm font-medium text-[var(--text-charcoal)]">
              No generation history yet
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Generate recipes in the Cooking Workspace to see accepted and rejected records here.
            </p>
            <Link
              href="/app"
              className="mt-5 inline-block rounded-xl bg-[var(--primary-forest)] px-4 py-2 text-xs font-semibold text-white"
            >
              Go to Cook Workspace
            </Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {history.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 shadow-xs"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    {item.status === 'accepted' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--badge-passed-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--badge-passed-text)]">
                        <CheckCircle2 className="h-3 w-3" />
                        <span>Accepted • {item.score}/100</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--badge-danger-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--badge-danger-text)]">
                        <ShieldX className="h-3 w-3" />
                        <span>Rejected</span>
                      </span>
                    )}
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {new Date(item.generatedAt).toLocaleString()} •{' '}
                      {item.pantrySnapshotCount} pantry items
                    </span>
                  </div>
                  <h2 className="mt-2 text-base font-semibold text-[var(--text-charcoal)]">
                    {item.recipeName}
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setInspecting(item)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-1.5 text-xs font-medium text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Reopen</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteHistoryRecord(item.id)}
                    className="rounded-xl p-2 text-[var(--text-muted)] hover:bg-[var(--badge-danger-bg)] hover:text-[var(--badge-danger-text)]"
                    aria-label={`Delete ${item.recipeName}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>

      {/* Reopen Modal */}
      {inspecting && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
              <div>
                <h2 className="font-editorial text-xl text-[var(--text-charcoal)]">
                  {inspecting.recipeName}
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  {inspecting.status === 'accepted'
                    ? `Accepted • Rescue Score ${inspecting.score}/100`
                    : `Rejected: ${inspecting.validation.reasonCodes.join(', ')}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspecting(null)}
                className="rounded-lg p-1 text-[var(--text-muted)]"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {!inspecting.validation.passed && (
              <ul className="mt-4 list-disc space-y-1 pl-5 text-xs text-[var(--badge-danger-text)]">
                {inspecting.validation.humanReadableExplanation.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            )}

            {inspecting.candidate.ingredients && (
              <div className="mt-4">
                <h3 className="text-xs font-semibold uppercase text-[var(--text-muted)]">
                  Ingredients
                </h3>
                <ul className="mt-2 space-y-1 text-xs">
                  {inspecting.candidate.ingredients.map((ing, i) => (
                    <li key={i}>
                      {ing.ingredientName} — {ing.quantity} {ing.unit}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {inspecting.candidate.steps && (
              <div className="mt-4">
                <h3 className="text-xs font-semibold uppercase text-[var(--text-muted)]">
                  Steps
                </h3>
                <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-xs">
                  {inspecting.candidate.steps.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ol>
              </div>
            )}

            <div className="mt-6 flex justify-end gap-2">
              {inspecting.status === 'accepted' &&
                inspecting.candidate.steps &&
                inspecting.candidate.ingredients && (
                  <button
                    type="button"
                    onClick={() => {
                      const c = inspecting.candidate as RecipeCandidate;
                      setInspecting(null);
                      setCookingRecipe(c);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-forest)] px-4 py-2 text-xs font-medium text-white"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>Open Cooking Mode</span>
                  </button>
                )}
              <button
                type="button"
                onClick={() => setInspecting(null)}
                className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <CookingModeModal
        open={Boolean(cookingRecipe)}
        recipe={cookingRecipe}
        onClose={() => setCookingRecipe(null)}
      />

      <ConfirmDialog
        open={confirmClear}
        title="Clear all generation history?"
        description="This permanently removes your generated recipe history from this device. Your saved recipes will not be affected."
        confirmLabel="Clear History"
        destructive
        onConfirm={() => {
          setConfirmClear(false);
          void clearHistory();
        }}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}
