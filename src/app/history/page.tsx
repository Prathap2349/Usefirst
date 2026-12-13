'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Eye,
  History,
  Play,
  Search,
  ShieldX,
  Trash2,
  X,
} from 'lucide-react';
import { AppNavbar } from '@/components/AppNavbar';
import { useAppStore } from '@/components/AppStoreProvider';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { CookingModeModal } from '@/components/CookingModeModal';
import { HistoryRecord, RecipeCandidate } from '@/lib/types';
import { TranslationKey } from '@/lib/i18n/types';

export default function HistoryPage() {
  const { t, history, deleteHistoryRecord, clearHistory } = useAppStore();
  const [confirmClear, setConfirmClear] = useState(false);
  const [inspecting, setInspecting] = useState<HistoryRecord | null>(null);
  const [cookingRecipe, setCookingRecipe] = useState<RecipeCandidate | null>(
    null
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'accepted' | 'rejected'>('all');

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return history.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (q && !item.recipeName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [history, searchQuery, statusFilter]);

  return (
    <div className="min-h-screen bg-[var(--bg-ivory)] pb-24 text-[var(--text-charcoal)] md:pb-8">
      <AppNavbar />

      <main id="main" className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-editorial text-3xl text-[var(--text-charcoal)] sm:text-4xl">
              {t('history.title')}
            </h1>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {t('history.subtitle')}
            </p>
          </div>

          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--badge-danger-border)] bg-[var(--badge-danger-bg)] px-4 py-2 text-xs font-medium text-[var(--badge-danger-text)]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t('history.clearAll')}</span>
            </button>
          )}
        </div>

        {history.length > 0 && (
          <div className="uf-panel-muted flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('history.searchPlaceholder')}
                aria-label={t('history.searchPlaceholder')}
                className="uf-input w-full pl-10 text-xs"
              />
            </div>
            <div
              className="inline-flex flex-wrap items-center gap-1 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] p-1"
              role="group"
              aria-label={t('common.filter')}
            >
              {(
                [
                  { key: 'all', labelKey: 'common.all' },
                  { key: 'accepted', labelKey: 'history.accepted' },
                  { key: 'rejected', labelKey: 'history.rejected' },
                ] as { key: 'all' | 'accepted' | 'rejected'; labelKey: TranslationKey }[]
              ).map((status) => (
                <button
                  key={status.key}
                  type="button"
                  onClick={() => setStatusFilter(status.key)}
                  aria-pressed={statusFilter === status.key}
                  className={`min-h-[36px] rounded-[7px] px-3 py-1.5 text-xs transition ${
                    statusFilter === status.key
                      ? 'bg-[var(--sage-soft)] font-semibold text-[var(--link-forest)]'
                      : 'font-medium text-[var(--text-muted)] hover:text-[var(--text-charcoal)]'
                  }`}
                >
                  {t(status.labelKey)}
                </button>
              ))}
            </div>
          </div>
        )}

        {filteredHistory.length === 0 ? (
          <div className="uf-panel border-dashed py-12 text-center">
            <History className="mx-auto h-8 w-8 text-[var(--text-muted)]" />
            <p className="mt-3 text-sm font-medium text-[var(--text-charcoal)]">
              {history.length === 0
                ? t('history.emptyTitle')
                : t('history.emptyFiltered')}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {history.length === 0
                ? t('history.emptyBody')
                : t('history.emptyFilteredBody')}
            </p>
            <Link
              href="/app"
              className="uf-btn uf-btn-primary mt-5 min-h-[44px] text-xs"
            >
              {t('history.goToCook')}
            </Link>
          </div>
        ) : (
          <div className="uf-panel py-2">
            <ul className="divide-y divide-[var(--border-subtle)]">
              {filteredHistory.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      {item.status === 'accepted' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--badge-passed-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--badge-passed-text)]">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>{t('history.acceptedScore', { score: item.score ?? 0 })}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--badge-danger-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--badge-danger-text)]">
                          <ShieldX className="h-3 w-3" />
                          <span>{t('history.rejected')}</span>
                        </span>
                      )}
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {new Date(item.generatedAt).toLocaleString()} •{' '}
                        {t('history.pantryCount', { count: item.pantrySnapshotCount })}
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
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3.5 py-2 text-xs font-medium text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>{t('history.reopen')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteHistoryRecord(item.id)}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl p-2 text-[var(--text-muted)] hover:bg-[var(--badge-danger-bg)] hover:text-[var(--badge-danger-text)]"
                      aria-label={`${t('common.delete')} ${item.recipeName}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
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
                    ? t('history.acceptedScore', { score: inspecting.score ?? 0 })
                    : `${t('history.rejected')}: ${inspecting.validation.reasonCodes.join(', ')}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspecting(null)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg p-1 text-[var(--text-muted)]"
                aria-label={t('common.close')}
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
                  {t('cooking.ingredients')}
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
                  {t('results.cookingSteps')}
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
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--primary-forest)] px-4 py-2 text-xs font-medium text-white"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>{t('results.openCookingMode')}</span>
                  </button>
                )}
              <button
                type="button"
                onClick={() => setInspecting(null)}
                className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium"
              >
                {t('common.close')}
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
        title={t('history.clearConfirmTitle')}
        description={t('history.clearConfirmDesc')}
        confirmLabel={t('history.clearAll')}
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
