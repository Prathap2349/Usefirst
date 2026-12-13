'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Calendar,
  LayoutDashboard,
  Loader2,
  Sparkles,
  Wand2,
  WifiOff,
  X,
} from 'lucide-react';
import { AppNavbar } from '@/components/AppNavbar';
import { useAppStore } from '@/components/AppStoreProvider';
import { KitchenAssistantDrawer } from '@/components/KitchenAssistantDrawer';
import { PantrySection } from '@/components/PantrySection';
import { PreferencesSection } from '@/components/PreferencesSection';
import { ResultsSection } from '@/components/ResultsSection';
import { getLocalizedIngredientName, INGREDIENT_BY_ID } from '@/lib/ingredients/dictionary';
import { analyseRequest } from '@/lib/recipes/requestIntent';
import { parseLaneResponse } from '@/lib/recipes/fetchLane';
import {
  GenerateRecipesResponse,
  RequestedDishResult,
} from '@/lib/types';

// The server budgets 20s for generation inside a 25s route. Allow a little
// more than that, then fail with a message instead of spinning forever.
const GENERATE_TIMEOUT_MS = 30_000;

export default function AppWorkspacePage() {
  const {
    hydrated,
    isOnline,
    user,
    pantry,
    preferences,
    setPreferences,
    addOrMergePantryItem,
    updatePantryItem,
    adjustPantryQuantity,
    removePantryItem,
    loadSamplePantry,
    recordGenerationRun,
    savedRecipes,
    history,
    uiLanguage,
    t,
  } = useAppStore();

  const [freeTextRequest, setFreeTextRequest] = useState(() => {
    if (typeof window === 'undefined') return '';
    try {
      const q = new URLSearchParams(window.location.search).get('q')?.trim();
      return q ? q.slice(0, 400) : '';
    } catch {
      return '';
    }
  });
  const [loading, setLoading] = useState(false);
  const [laneALoading, setLaneALoading] = useState(false);
  const [laneBLoading, setLaneBLoading] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [onboardingDismissed, setOnboardingDismissed] = useState(() => {
    if (typeof window === 'undefined') return true;
    try {
      return window.localStorage.getItem('usefirst_onboarding_dismissed') === '1';
    } catch {
      return false;
    }
  });
  const [backupReminderDismissed, setBackupReminderDismissed] = useState(() => {
    if (typeof window === 'undefined') return true;
    try {
      return (
        window.localStorage.getItem('usefirst_backup_reminder_dismissed') === '1'
      );
    } catch {
      return false;
    }
  });
  const [requestedDish, setRequestedDish] =
    useState<RequestedDishResult | null>(null);
  const [result, setResult] = useState<GenerateRecipesResponse | null>(null);

  const pantryInputRef = useRef<HTMLInputElement | null>(null);
  const topErrorAlertRef = useRef<HTMLDivElement | null>(null);
  const bottomErrorAlertRef = useRef<HTMLDivElement | null>(null);
  const initialQueryHandledRef = useRef(false);

  const handleGenerate = async (overridePrompt?: string) => {
    if (loading) return;
    setErrorBanner(null);

    if (pantry.length === 0) {
      setErrorBanner(
        'Your pantry is empty. Add 3 ingredients (or click "Load sample pantry") before generating recipes.'
      );
      if (overridePrompt) {
        requestAnimationFrame(() => {
          topErrorAlertRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          topErrorAlertRef.current?.focus();
        });
      } else {
        pantryInputRef.current?.focus();
      }
      return;
    }

    if (pantry.some((i) => !Number.isFinite(i.quantity) || i.quantity <= 0)) {
      setErrorBanner('All pantry ingredients must have valid positive quantities.');
      return;
    }

    const requestText = (overridePrompt ?? freeTextRequest).trim();
    if (requestText.length > 400) {
      setErrorBanner('Your cooking request must be 400 characters or fewer.');
      return;
    }

    setLoading(true);
    setRequestedDish(null);
    setResult(null);

    const recentRecipeNames: string[] = [];
    const seenRecent = new Set<string>();
    for (const h of history) {
      const trimmed = h.recipeName?.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!seenRecent.has(key)) {
        seenRecent.add(key);
        recentRecipeNames.push(trimmed);
        if (recentRecipeNames.length >= 10) break;
      }
    }

    const intentPreview = analyseRequest({
      freeTextRequest: requestText,
      pantry,
      preferences,
    });
    const isSpecific = intentPreview.kind === 'specific';

    setLaneBLoading(true);
    if (isSpecific) setLaneALoading(true);

    const ratedRecipes = savedRecipes
      .filter((r) => typeof r.rating === 'number')
      .map((r) => ({ name: r.candidate.name, rating: r.rating as number }))
      .slice(0, 50);

    const fetchLane = async (lane: 'requested' | 'pantry') => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return {
          ok: false as const,
          status: 0,
          errorMessage:
            'You are currently offline. Reconnect to generate new AI recipes.',
        };
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), GENERATE_TIMEOUT_MS);
      try {
        const res = await fetch('/api/generate-recipes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            pantry,
            preferences,
            freeTextRequest: requestText,
            uiLanguage,
            recentRecipeNames,
            ratedRecipes,
            lane,
          }),
        });
        return await parseLaneResponse(res);
      } catch (err) {
        if (controller.signal.aborted) {
          return {
            ok: false as const,
            status: 0,
            errorMessage:
              'Recipe generation took too long and was cancelled. Please try again with a shorter request.',
          };
        }
        throw err;
      } finally {
        clearTimeout(timer);
      }
    };

    try {
      const laneBPromise = fetchLane('pantry')
        .then((parsed) => {
          if (!parsed.ok) {
            setErrorBanner(parsed.errorMessage);
            return;
          }
          const data = parsed.data;
          setResult(data);
          recordGenerationRun(data, pantry.length);
          if (data.status === 'error' && data.errorMessage) {
            setErrorBanner(data.errorMessage);
          }
        })
        .catch(() => {
          setErrorBanner(
            'Unable to reach the UseFirst recipe server. Please check your connection and try again.'
          );
        })
        .finally(() => {
          setLaneBLoading(false);
        });

      const laneAPromise = isSpecific
        ? fetchLane('requested')
            .then((parsed) => {
              if (parsed.ok && parsed.data.requestedDish) {
                setRequestedDish(parsed.data.requestedDish);
              }
            })
            .catch(() => {
              // Lane A error does not block Lane B
            })
            .finally(() => {
              setLaneALoading(false);
            })
        : Promise.resolve();

      await Promise.allSettled([laneAPromise, laneBPromise]);
    } finally {
      setLoading(false);
      setLaneALoading(false);
      setLaneBLoading(false);
    }
  };

  const handleGenerateRef = useRef(handleGenerate);
  useEffect(() => {
    handleGenerateRef.current = handleGenerate;
  });

  useEffect(() => {
    if (!hydrated || initialQueryHandledRef.current) return;
    initialQueryHandledRef.current = true;
    if (freeTextRequest.trim().length > 0 && pantry.length > 0) {
      const timer = setTimeout(() => {
        void handleGenerateRef.current(freeTextRequest.trim());
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [hydrated, freeTextRequest, pantry.length]);

  const todayItems = pantry.filter((p) => p.priority === 'Today');
  const soonItems = pantry.filter((p) => p.priority === 'Soon');
  const expiringItems = pantry.filter((p) => Boolean(p.expiryDate));
  const todayCount = todayItems.length;
  const soonCount = soonItems.length;

  const QUICK_PROMPTS = [
    { label: t('cook.chip.quickBreakfast'), prompt: 'Suggest a quick Indian breakfast using my pantry.' },
    { label: t('cook.chip.lunchIdeas'), prompt: 'Suggest comforting Indian lunch ideas using what I have.' },
    { label: t('cook.chip.dinnerIdeas'), prompt: 'Suggest practical Indian dinner recipes using my pantry.' },
    { label: t('cook.chip.snacks'), prompt: 'Suggest light Indian snacks using my pantry ingredients.' },
    { label: t('cook.chip.somethingDifferent'), prompt: 'Suggest a creative Indian home-style twist using my ingredients.' },
    { label: t('cook.chip.useToday'), prompt: 'Prioritize using all ingredients marked Today in delicious dishes.' },
    { label: t('cook.chip.surpriseMe'), prompt: 'Surprise me with a practical recipe using my pantry and preferences.' },
  ];

  const triggerQuickAction = (prompt: string) => {
    setFreeTextRequest(prompt);
    void handleGenerate(prompt);
  };

  return (
    <div className="min-h-screen bg-[var(--bg-ivory)] pb-36 text-[var(--text-charcoal)] md:pb-10">
      <AppNavbar />

      <main id="main" className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        {!isOnline && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-2xl border border-[var(--badge-warn-border)] bg-[var(--badge-warn-bg)] px-4 py-3 text-xs font-medium text-[var(--badge-warn-text)]"
          >
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t('common.offlineBanner')}</span>
          </div>
        )}

        {hydrated &&
          !user &&
          !backupReminderDismissed &&
          pantry.length + savedRecipes.length >= 4 && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--text-muted)]"
            >
              <span>
                Your pantry and saved recipes are stored on this device.{' '}
                <Link
                  href="/settings"
                  className="font-semibold text-[var(--primary-forest)] underline"
                >
                  Export a JSON backup
                </Link>{' '}
                in Settings anytime.
              </span>
              <button
                type="button"
                onClick={() => {
                  setBackupReminderDismissed(true);
                  try {
                    window.localStorage.setItem(
                      'usefirst_backup_reminder_dismissed',
                      '1'
                    );
                  } catch {
                    // Ignore storage errors
                  }
                }}
                aria-label="Dismiss backup reminder"
                className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-warm)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

        {hydrated &&
          pantry.length === 0 &&
          history.length === 0 &&
          !onboardingDismissed && (
            <section
              aria-label="Getting started with UseFirst"
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-xs"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-turmeric)]">
                    First time here?
                  </p>
                  <h2 className="mt-0.5 text-sm font-semibold text-[var(--text-charcoal)]">
                    Three quick steps to cook with what you have
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOnboardingDismissed(true);
                    try {
                      window.localStorage.setItem('usefirst_onboarding_dismissed', '1');
                    } catch {
                      // Ignore storage errors
                    }
                  }}
                  className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-warm)]"
                  aria-label="Dismiss getting started guide"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-3">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] p-3">
                  <span className="font-semibold text-[var(--primary-forest)]">1. Add ingredients</span>
                  <p className="mt-0.5 text-[var(--text-muted)]">
                    Search in English or Tamil, or click &ldquo;Load sample pantry&rdquo;.
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] p-3">
                  <span className="font-semibold text-[var(--primary-forest)]">2. Set preferences</span>
                  <p className="mt-0.5 text-[var(--text-muted)]">
                    Pick diet, allergies, cooking time, and available burners.
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] p-3">
                  <span className="font-semibold text-[var(--primary-forest)]">3. Generate</span>
                  <p className="mt-0.5 text-[var(--text-muted)]">
                    AI suggests recipes and our backend engine checks every rule.
                  </p>
                </div>
              </div>
            </section>
          )}
        {/* Compact Kitchen Status Bar */}
        <div className="uf-panel-muted flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div>
              <span className="text-[var(--text-muted)]">{t('nav.pantry')}:</span>{' '}
              <strong className="text-[var(--text-charcoal)]">{pantry.length}</strong>
            </div>
            <span className="hidden h-3.5 w-px bg-[var(--border-subtle)] sm:inline-block" />
            <div className="flex items-center gap-3">
              <span className="font-medium text-[var(--badge-danger-text)]">
                {todayCount} {t('common.today')}
              </span>
              <span className="font-medium text-[var(--badge-warn-text)]">
                {soonCount} {t('common.soon')}
              </span>
            </div>
            <span className="hidden h-3.5 w-px bg-[var(--border-subtle)] sm:inline-block" />
            <div className="hidden gap-3 text-[var(--text-muted)] sm:flex">
              <span>{t('nav.saved')}: <strong className="text-[var(--text-charcoal)]">{savedRecipes.length}</strong></span>
              <span>{t('nav.history')}: <strong className="text-[var(--text-charcoal)]">{history.length}</strong></span>
            </div>
          </div>

          <Link
            href="/dashboard"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--link-forest)] transition hover:bg-[var(--bg-warm)]"
          >
            <LayoutDashboard className="h-3.5 w-3.5" />
            <span>{t('nav.dashboard')}</span>
          </Link>
        </div>

        {/* What can I cook today? Smart Daily Assistant */}
        <section
          aria-labelledby="what-to-cook-heading"
          className="uf-panel"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="uf-section-kicker">{t('assistant.title')}</p>
              <h1
                id="what-to-cook-heading"
                className="font-editorial mt-1 text-3xl text-[var(--text-charcoal)] sm:text-4xl"
              >
                {t('cook.quickPromptsLabel')}
              </h1>
              <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                {t('cook.aiNote')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <KitchenAssistantDrawer onUseQuery={(q) => triggerQuickAction(q)} />
              <button
                type="button"
                disabled={loading}
                onClick={() => triggerQuickAction('Surprise me with a practical recipe using my pantry and preferences.')}
                className="uf-btn uf-btn-accent min-h-[44px]"
              >
                <Wand2 className="h-3.5 w-3.5" />
                <span>{t('cook.chip.surpriseMe')}</span>
              </button>
            </div>
          </div>

          {(todayItems.length > 0 || soonItems.length > 0 || expiringItems.length > 0) && (
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              {todayItems.map((item) => {
                const ing = INGREDIENT_BY_ID.get(item.ingredientId);
                const label = ing ? getLocalizedIngredientName(ing, uiLanguage) : item.ingredientId;
                return (
                  <span
                    key={`t-${item.ingredientId}`}
                    className="rounded-full border border-[var(--badge-danger-border)] bg-[var(--badge-danger-bg)] px-2.5 py-1 font-medium text-[var(--badge-danger-text)]"
                  >
                    {t('common.today')}: {label}
                  </span>
                );
              })}
              {soonItems.map((item) => {
                const ing = INGREDIENT_BY_ID.get(item.ingredientId);
                const label = ing ? getLocalizedIngredientName(ing, uiLanguage) : item.ingredientId;
                return (
                  <span
                    key={`s-${item.ingredientId}`}
                    className="rounded-full border border-[var(--badge-warn-border)] bg-[var(--badge-warn-bg)] px-2.5 py-1 font-medium text-[var(--badge-warn-text)]"
                  >
                    {t('common.soon')}: {label}
                  </span>
                );
              })}
              {expiringItems.map((item) => {
                const ing = INGREDIENT_BY_ID.get(item.ingredientId);
                const label = ing ? getLocalizedIngredientName(ing, uiLanguage) : item.ingredientId;
                return (
                  <span
                    key={`e-${item.ingredientId}`}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-2.5 py-1 text-[var(--text-muted)]"
                  >
                    <Calendar className="h-3 w-3" />
                    <span>
                      {label}: {item.expiryDate}
                    </span>
                  </span>
                );
              })}
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-4">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp.label}
                type="button"
                disabled={loading}
                onClick={() => triggerQuickAction(qp.prompt)}
                className="inline-flex min-h-[40px] items-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 py-2 text-xs font-medium text-[var(--text-charcoal)] transition hover:border-[var(--primary-forest)] hover:bg-[var(--sage-soft)] disabled:opacity-50"
              >
                {qp.label}
              </button>
            ))}
          </div>

          {errorBanner && (
            <div
              ref={topErrorAlertRef}
              tabIndex={-1}
              role="alert"
              className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--badge-danger-border)] bg-[var(--badge-danger-bg)] p-3.5 text-xs text-[var(--badge-danger-text)] focus:outline-none focus:ring-2 focus:ring-[var(--badge-danger-text)]"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorBanner}</span>
              </div>
              {pantry.length === 0 && (
                <button
                  type="button"
                  onClick={() => {
                    pantryInputRef.current?.focus();
                    pantryInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }}
                  className="rounded-lg border border-[var(--badge-danger-border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]"
                >
                  Go to pantry
                </button>
              )}
            </div>
          )}
        </section>

        {/* Spacious Two-Column Workspace */}
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          <div className="space-y-8 lg:col-span-7">
            <PantrySection
              pantry={pantry}
              onAddOrMerge={addOrMergePantryItem}
              onUpdateItem={updatePantryItem}
              onAdjustQuantity={adjustPantryQuantity}
              onRemoveItem={removePantryItem}
              onLoadSample={loadSamplePantry}
              inputRef={pantryInputRef}
            />

            {/* Free-text Request */}
            <section
              aria-labelledby="request-heading"
              className="uf-panel"
            >
              <div className="flex items-center justify-between gap-2">
                <label
                  id="request-heading"
                  htmlFor="free-text-request"
                  className="text-lg font-semibold text-[var(--text-charcoal)]"
                >
                  {t('cook.requestHeading')}
                </label>
                <span className="text-xs text-[var(--text-muted)]">
                  {freeTextRequest.length}/400
                </span>
              </div>

              <textarea
                id="free-text-request"
                rows={3}
                maxLength={400}
                value={freeTextRequest}
                onChange={(e) => setFreeTextRequest(e.target.value)}
                placeholder={t('cook.requestPlaceholder')}
                className="uf-textarea mt-3 w-full placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <p className="mt-2.5 text-xs leading-relaxed text-[var(--text-muted)]">
                {t('cook.aiNote')}
              </p>

              {errorBanner && (
                <div
                  ref={bottomErrorAlertRef}
                  role="alert"
                  className="mt-4 flex items-start gap-2 rounded-[10px] border border-[var(--badge-danger-border)] bg-[var(--badge-danger-bg)] p-3.5 text-xs text-[var(--badge-danger-text)]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{errorBanner}</span>
                </div>
              )}

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleGenerate()}
                  className="uf-btn uf-btn-accent min-h-[44px] w-full px-6 py-3 text-sm sm:w-auto"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span aria-live="polite">{t('cook.generatingBtn')}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      <span>{t('cook.generateBtn')}</span>
                    </>
                  )}
                </button>

                <span className="text-xs text-[var(--text-muted)]">
                  {t('common.servings', { count: 2 })}
                </span>
              </div>
            </section>
          </div>

          <div className="lg:col-span-5">
            <PreferencesSection
              preferences={preferences}
              onChange={setPreferences}
            />
          </div>
        </div>

        <ResultsSection
          result={result}
          requestedDish={requestedDish}
          laneALoading={laneALoading}
          laneBLoading={laneBLoading}
        />

        {/* Disclaimers */}
        <footer className="border-t border-[var(--border-subtle)] pt-6 text-xs leading-relaxed text-[var(--text-muted)]">
          <p className="font-semibold text-[var(--text-charcoal)]">
            Food safety, allergy &amp; AI processing notice
          </p>
          <p className="mt-1.5">
            UseFirst checks declared recipe ingredients against your pantry and preferences. It cannot guarantee protection from undeclared allergens or cross-contamination. Cooking times and equipment requirements are AI estimates. UseFirst does not assess ingredient freshness or guarantee food safety. &lsquo;Today&rsquo; is your priority label, not a safety judgement.
          </p>
          <p className="mt-1.5">
            Your recipe request and entered ingredient information are sent to an external AI service (Google Gemini, or Groq when the backup is used) to generate suggestions.
          </p>
          <p className="mt-1.5">
            When you press play on an attached Watch &amp; Cook video, it streams directly from YouTube and YouTube may collect usage data.
          </p>
          <div className="mt-3 flex flex-wrap gap-4 border-t border-[var(--border-subtle)] pt-3">
            <Link href="/privacy" className="font-medium text-[var(--link-forest)] hover:underline">
              {t('home.privacyPolicy')}
            </Link>
            <Link href="/terms" className="font-medium text-[var(--link-forest)] hover:underline">
              {t('home.termsOfUse')}
            </Link>
          </div>
        </footer>
      </main>

      {/* Sticky mobile Generate bar */}
      <div className="fixed inset-x-0 bottom-16 z-20 border-t border-[var(--border-subtle)] bg-[var(--bg-ivory)]/95 px-4 py-2 backdrop-blur md:hidden">
        <button
          type="button"
          disabled={loading}
          onClick={() => void handleGenerate()}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-turmeric)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-65"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>{t('cook.generatingBtn')}</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>{t('cook.generateBtn')}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
