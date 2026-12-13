'use client';

import { useState } from 'react';
import Image from 'next/image';
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  CalendarPlus,
  CheckCircle2,
  ChefHat,
  Clock,
  Copy,
  Flame,
  Heart,
  Info,
  MessageCircle,
  Play,
  Share2,
  ShieldAlert,
  ShieldX,
  ShoppingCart,
  Sparkles,
  Star,
  Users,
  UtensilsCrossed,
  Video,
  X,
} from 'lucide-react';
import { useAppStore } from '@/components/AppStoreProvider';
import { CookingModeModal } from '@/components/CookingModeModal';
import { WatchAndCook } from '@/components/WatchAndCook';
import {
  getDefaultPurchaseQuantity,
  getLocalizedIngredientName,
  INGREDIENT_BY_ID,
} from '@/lib/ingredients/dictionary';
import { getIngredientSubstitutions } from '@/lib/ingredients/substitutions';
import { normalizeRecipeName } from '@/lib/recipes/ranking';
import { getRecipeVisual } from '@/lib/recipes/visuals';
import {
  applyRecipeTweak,
  RecipeTweakType,
} from '@/lib/recipes/tweakRecipe';
import {
  scaleIngredientQuantity,
  scaleRecipeForDisplay,
  SERVING_MULTIPLIER_OPTIONS,
} from '@/lib/recipes/scaleRecipe';
import {
  DayOfWeek,
  GenerateRecipesResponse,
  MealSlotType,
  RecipeCandidate,
  RequestedDishResult,
  ValidatedRecipeEntry,
} from '@/lib/types';
import { TranslationKey } from '@/lib/i18n/types';

interface ResultsSectionProps {
  result: GenerateRecipesResponse | null;
  requestedDish?: RequestedDishResult | null;
  laneALoading?: boolean;
  laneBLoading?: boolean;
}

const DAYS: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export function ResultsSection({
  result,
  requestedDish,
  laneALoading = false,
  laneBLoading = false,
}: ResultsSectionProps) {
  const {
    uiLanguage,
    t,
    pantry,
    preferences,
    saveRecipe,
    saveOriginalDish,
    removeSavedRecipe,
    toggleFavouriteRecipe,
    isRecipeSaved,
    savedRecipes,
    purchasedMissing,
    togglePurchasedMissing,
    addMissingToShoppingList,
    addPlannedMeal,
    showToast,
  } = useAppStore();

  const [selectedRecipe, setSelectedRecipe] =
    useState<ValidatedRecipeEntry | null>(null);
  const [targetServings, setTargetServings] = useState<number>(
    preferences.defaultServings ?? 2
  );
  const [cookingTarget, setCookingTarget] = useState<{
    recipe: RecipeCandidate;
    signature: string;
  } | null>(null);
  const [planDay, setPlanDay] = useState<DayOfWeek>('Monday');
  const [planSlot, setPlanSlot] = useState<MealSlotType>('lunch');
  const [recipeTab, setRecipeTab] = useState<'all' | 'cook_now' | 'buy_one'>('all');

  const localizeById = (ingredientId: string, fallbackName: string) => {
    const info = INGREDIENT_BY_ID.get(ingredientId);
    return info ? getLocalizedIngredientName(info, uiLanguage) : fallbackName;
  };

  const buildPickReason = (entry: ValidatedRecipeEntry): string => {
    const todayUsed = entry.validation.usedIngredients
      .filter((u) => u.priority === 'Today')
      .map((u) => localizeById(u.ingredientId, u.name));
    const soonUsed = entry.validation.usedIngredients
      .filter((u) => u.priority === 'Soon')
      .map((u) => localizeById(u.ingredientId, u.name));
    const pantryUsed = entry.validation.usedIngredients
      .filter((u) => !u.isStapleAssumed)
      .map((u) => localizeById(u.ingredientId, u.name));

    const highlight =
      todayUsed[0] ?? soonUsed[0] ?? pantryUsed[0] ?? '';
    const missingCount = entry.validation.missingIngredients.length;
    if (missingCount === 0) {
      return highlight ? `${highlight} · ${t('results.noneReady')}` : t('results.noneReady');
    }
    if (missingCount === 1) {
      const m = entry.validation.missingIngredients[0];
      const mName = localizeById(m.ingredientId, m.name);
      return `${t('results.tabBuyOne', { count: 1 })} (${mName})`;
    }
    return `${t('results.missingLabel')} ${missingCount}`;
  };

  const buildWhatsAppRecipeUrl = (c: RecipeCandidate): string => {
    const lines = [
      `*${c.name}* (${c.servings} ${t('common.servings', { count: c.servings })}, ~${c.cookingMinutes}m)`,
      '',
      ...c.ingredients.map(
        (i) => `- ${i.ingredientName.replace(/_/g, ' ')}: ${i.quantity} ${i.unit}`
      ),
      '',
      ...c.steps.map((s, idx) => `${idx + 1}. ${s}`),
    ];
    return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  if (!result && !requestedDish && !laneALoading && !laneBLoading) {
    return null;
  }

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} ✓`);
    } catch {
      showToast('Clipboard copy failed.');
    }
  };

  const shareCandidate = async (c: RecipeCandidate) => {
    const summary = `${c.name} (${t('common.servings', { count: c.servings })}, ~${c.cookingMinutes}m)\n\n${c.ingredients
      .map((i) => `- ${i.ingredientName}: ${i.quantity} ${i.unit}`)
      .join('\n')}\n\n${c.steps
      .map((s, idx) => `${idx + 1}. ${s}`)
      .join('\n')}`;

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: c.name, text: summary });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    await copyText(summary, c.name);
  };

  const renderVisual = (name: string) => {
    const visual = getRecipeVisual(name);
    if (visual.src) {
      return (
        <div className="relative h-44 w-full overflow-hidden">
          <Image
            src={visual.src}
            alt={`${name} — ${visual.caption}`}
            fill
            sizes="(max-width: 1024px) 100vw, 33vw"
            className="object-cover"
          />
        </div>
      );
    }
    return (
      <div className="flex h-44 w-full flex-col items-center justify-center bg-gradient-to-br from-[var(--sage-soft)] via-[var(--bg-warm)] to-[var(--surface-elevated)] px-5 text-center">
        <UtensilsCrossed
          className="h-8 w-8 text-[var(--primary-forest)] opacity-80"
          aria-hidden="true"
        />
        <span className="mt-2 line-clamp-2 text-sm font-semibold text-[var(--text-charcoal)]">
          {name}
        </span>
        <span className="mt-0.5 text-[11px] text-[var(--text-muted)]">
          {visual.caption}
        </span>
      </div>
    );
  };

  const laneAMissingItems =
    requestedDish?.ingredientStatus.filter(
      (i) => i.status === 'missing' || i.status === 'short' || i.status === 'other'
    ) ?? [];

  return (
    <section aria-labelledby="results-heading" className="space-y-8">
      {/* LANE A: Your dish (original authentic recipe) */}
      {laneALoading && (
        <div
          aria-busy="true"
          className="animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6"
        >
          <div className="h-4 w-40 rounded bg-[var(--bg-warm)]" />
          <div className="mt-3 h-6 w-64 rounded bg-[var(--bg-warm)]" />
          <div className="mt-4 h-24 rounded-xl bg-[var(--bg-warm)]" />
        </div>
      )}

      {!laneALoading && requestedDish && (
        <div className="space-y-4">
          {requestedDish.status === 'blocked' && (
            <div
              role="status"
              className="rounded-2xl border border-[var(--badge-danger-border)] bg-[var(--badge-danger-bg)] p-5"
            >
              <div className="flex items-start gap-3">
                <ShieldAlert
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--badge-danger-text)]"
                  aria-hidden="true"
                />
                <div>
                  <h2 className="text-base font-semibold text-[var(--text-charcoal)]">
                    {t('results.dishBlocked', {
                      name: requestedDish.dishName ? `: ${requestedDish.dishName}` : '',
                    })}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--badge-danger-text)]">
                    {requestedDish.blockReason}
                  </p>
                </div>
              </div>
            </div>
          )}

          {requestedDish.status === 'ok' && requestedDish.recipe && (() => {
            const orig = requestedDish.recipe;
            const origSig = `original::${normalizeRecipeName(orig.name)}`;
            const savedOrig = isRecipeSaved(origSig);

            return (
              <article className="overflow-hidden rounded-2xl border-2 border-[var(--accent-turmeric)]/50 bg-[var(--surface)] shadow-sm">
                <div className="grid grid-cols-1 md:grid-cols-12">
                  <div className="md:col-span-4">{renderVisual(orig.name)}</div>
                  <div className="p-5 sm:p-6 md:col-span-8">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--badge-warn-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--badge-warn-text)]">
                          <Sparkles className="h-3 w-3" aria-hidden="true" />
                          <span>{t('results.originalBadge')}</span>
                        </span>
                        <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-2.5 py-0.5 text-[11px] text-[var(--text-muted)]">
                          {t('results.notCheckedPantry')}
                        </span>
                        {requestedDish.provider === 'groq' && (
                          <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-2.5 py-0.5 text-[11px] text-[var(--text-muted)]">
                            {t('results.backupAi')}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          savedOrig
                            ? removeSavedRecipe(origSig)
                            : saveOriginalDish(orig)
                        }
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-ivory)] p-2 text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]"
                        aria-label={savedOrig ? t('results.removeSaved') : t('results.saveRecipe')}
                      >
                        {savedOrig ? (
                          <BookmarkCheck className="h-4 w-4 text-[var(--primary-forest)]" />
                        ) : (
                          <Bookmark className="h-4 w-4" />
                        )}
                      </button>
                    </div>

                    <h2 className="font-editorial mt-3 text-2xl text-[var(--text-charcoal)]">
                      {t('results.yourDish', { name: orig.name })}
                    </h2>
                    {orig.nameTa && (
                      <p className="text-xs text-[var(--text-muted)]">
                        {orig.nameTa}
                      </p>
                    )}
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                      {orig.description}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-2.5 py-1">
                        <Clock className="h-3.5 w-3.5 text-[var(--primary-forest)]" />
                        <span>{t('common.minutesShort', { count: orig.cookingMinutes })}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-2.5 py-1">
                        <Users className="h-3.5 w-3.5 text-[var(--primary-forest)]" />
                        <span>{t('common.servings', { count: orig.servings })}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-2.5 py-1">
                        <Flame className="h-3.5 w-3.5 text-[var(--accent-turmeric)]" />
                        <span>{t('prefs.burnerCount', { count: orig.maxConcurrentBurners })}</span>
                      </span>
                    </div>

                    {requestedDish.warnings.length > 0 && (
                      <div className="mt-3 rounded-xl border border-[var(--badge-warn-border)] bg-[var(--badge-warn-bg)] px-3 py-2 text-xs text-[var(--badge-warn-text)]">
                        {requestedDish.warnings.join(' ')}
                      </div>
                    )}

                    {/* Have / Short / Missing breakdown */}
                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] p-3 text-xs">
                        <p className="font-semibold text-[var(--text-charcoal)]">
                          {t('results.ingredientsNeeded', { count: requestedDish.ingredientStatus.length })}
                        </p>
                        <ul className="mt-1.5 space-y-1">
                          {requestedDish.ingredientStatus.map((ing, i) => (
                            <li key={i} className="flex justify-between gap-2">
                              <span className="text-[var(--text-charcoal)]">
                                {ing.canonicalId
                                  ? localizeById(ing.canonicalId, ing.ingredientName)
                                  : ing.ingredientName}
                                {ing.status === 'other' && (
                                  <span className="ml-1 text-[10px] text-[var(--text-muted)]">
                                    {t('results.otherItem')}
                                  </span>
                                )}
                              </span>
                              <span
                                className={
                                  ing.status === 'have'
                                    ? 'font-medium text-[var(--badge-passed-text)]'
                                    : ing.status === 'short'
                                      ? 'font-medium text-[var(--badge-warn-text)]'
                                      : 'text-[var(--badge-danger-text)]'
                                }
                              >
                                {ing.quantity} {ing.unit} •{' '}
                                {ing.status === 'have'
                                  ? t('results.statusHave')
                                  : ing.status === 'short'
                                    ? t('results.statusShort', { amount: ing.shortfall ?? 0 })
                                    : t('results.statusMissing')}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] p-3 text-xs">
                        <p className="font-semibold text-[var(--text-charcoal)]">
                          {t('results.stepsCount', { count: orig.steps.length })}
                        </p>
                        <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-[var(--text-muted)]">
                          {orig.steps.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ol>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setCookingTarget({ recipe: orig, signature: origSig })
                        }
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--primary-forest)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--primary-forest-dark)]"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>{t('results.cookThisDish')}</span>
                      </button>

                      {laneAMissingItems.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            addMissingToShoppingList(
                              laneAMissingItems.map((m) => ({
                                ingredientId: m.canonicalId,
                                name: m.ingredientName,
                                quantity:
                                  m.status === 'short' && m.shortfall
                                    ? m.shortfall
                                    : m.quantity,
                                unit: m.unit,
                              }))
                            )
                          }
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent-turmeric)] px-3.5 py-2 text-xs font-semibold text-white"
                        >
                          <ShoppingCart className="h-3.5 w-3.5" />
                          <span>
                            {t('results.addMissingShopping', { count: laneAMissingItems.length })}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => void shareCandidate(orig)}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2 text-xs font-medium text-[var(--text-charcoal)]"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        <span>{t('common.share')}</span>
                      </button>
                    </div>

                    <div className="mt-4">
                      <WatchAndCook
                        recipeName={orig.name}
                        nameTa={orig.nameTa}
                        signature={origSig}
                        autoSavePayload={{ kind: 'original', recipe: orig }}
                        collapsible
                        defaultOpen={false}
                      />
                    </div>
                  </div>
                </div>
              </article>
            );
          })()}
        </div>
      )}

      {/* Request Intent Analysis Banner */}
      {result?.requestAnalysis &&
        result.requestAnalysis.kind === 'specific' &&
        (!result.requestAnalysis.feasible ||
          result.requestAnalysis.missing.length > 0) && (
          <div
            role="status"
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-5 shadow-xs"
          >
            <div className="flex items-start gap-3">
              <Info
                className="mt-0.5 h-5 w-5 shrink-0 text-[var(--primary-forest)]"
                aria-hidden="true"
              />
              <div className="flex-1 space-y-2.5">
                <h2 className="text-sm font-semibold text-[var(--text-charcoal)]">
                  {t('results.aboutRequest')}
                </h2>
                {result.requestAnalysis.message && (
                  <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                    {result.requestAnalysis.message}
                  </p>
                )}
                {result.requestAnalysis.conflicts.length > 0 && (
                  <p className="text-xs font-medium text-[var(--badge-danger-text)]">
                    {t('results.rulesRespected')}
                  </p>
                )}
                {result.requestAnalysis.missing.length > 0 && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        addMissingToShoppingList(
                          result.requestAnalysis!.missing.map((m) => ({
                            ingredientId: m.ingredientId,
                            name: m.name,
                            quantity: getDefaultPurchaseQuantity(m.ingredientId),
                            unit: m.unit,
                          }))
                        )
                      }
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--primary-forest)] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[var(--primary-forest-dark)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-forest)]"
                    >
                      <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t('results.addMissingBtn')}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

      {/* LANE B Loading Skeleton */}
      {laneBLoading && (
        <div aria-busy="true" className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="animate-pulse overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)]"
            >
              <div className="h-44 bg-[var(--bg-warm)]" />
              <div className="space-y-3 p-5">
                <div className="h-4 w-32 rounded bg-[var(--bg-warm)]" />
                <div className="h-5 w-48 rounded bg-[var(--bg-warm)]" />
                <div className="h-16 rounded-xl bg-[var(--bg-warm)]" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* LANE B: Cook with what you have */}
      {!laneBLoading && result && (
        <>
          {result.usedFallback && (
            <div className="flex items-start gap-3 rounded-2xl border border-[var(--badge-warn-border)] bg-[var(--badge-warn-bg)] p-4 text-sm text-[var(--badge-warn-text)]">
              <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-turmeric)]" aria-hidden="true" />
              <div>
                <p className="font-medium">
                  {t('results.fallbackTitle')}
                </p>
                <p className="mt-0.5 text-xs">
                  {result.errorMessage || t('results.fallbackDesc')}
                </p>
              </div>
            </div>
          )}

          {result.accepted.length > 0 && (() => {
            const cookNowCount = result.accepted.filter(
              (e) => e.validation.missingIngredients.length === 0
            ).length;
            const buyOneCount = result.accepted.filter(
              (e) => e.validation.missingIngredients.length === 1
            ).length;
            const visibleEntries = result.accepted.filter((e) => {
              if (recipeTab === 'cook_now') {
                return e.validation.missingIngredients.length === 0;
              }
              if (recipeTab === 'buy_one') {
                return e.validation.missingIngredients.length === 1;
              }
              return true;
            });

            return (
            <div>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2
                    id="results-heading"
                    className="font-editorial text-2xl text-[var(--text-charcoal)]"
                  >
                    {t('results.cookWithWhatYouHave', { count: result.accepted.length })}
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    {t('results.rescueSubtitle')}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {result.provider === 'groq' && (
                    <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-1 text-xs text-[var(--text-muted)]">
                      {t('results.backupAi')}
                    </span>
                  )}
                  {result.callsMade > 0 && (
                    <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-1 text-xs text-[var(--text-muted)]">
                      {t('results.aiCallsUsed', { count: result.callsMade })}
                    </span>
                  )}
                </div>
              </div>

              {/* Cook now / Buy 1 item filter tabs */}
              <div className="mb-4 flex flex-wrap gap-2">
                {(
                  [
                    { key: 'all', label: t('results.tabAll', { count: result.accepted.length }) },
                    { key: 'cook_now', label: t('results.tabCookNow', { count: cookNowCount }) },
                    { key: 'buy_one', label: t('results.tabBuyOne', { count: buyOneCount }) },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setRecipeTab(tab.key)}
                    aria-pressed={recipeTab === tab.key}
                    className={`min-h-[38px] rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                      recipeTab === tab.key
                        ? 'border-[var(--primary-forest)] bg-[var(--primary-forest)] text-white'
                        : 'border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {visibleEntries.length === 0 ? (
                <div className="border-t border-b border-[var(--border-subtle)] py-6 text-center text-xs text-[var(--text-muted)]">
                  {t('results.noTabMatch')}
                </div>
              ) : (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {visibleEntries.map((entry, idx) => {
                  const { candidate, validation, source } = entry;
                  const { score, normalizedSignature } = validation;
                  const saved = isRecipeSaved(normalizedSignature);
                  const savedRecord = savedRecipes.find(
                    (r) => r.signature === normalizedSignature
                  );
                  const pickReason = buildPickReason(entry);
                  const usesUrgentIngredient = validation.usedIngredients.some(
                    (u) => u.priority === 'Today' || u.priority === 'Soon'
                  );
                  const usedNames = validation.usedIngredients
                    .filter((u) => !u.isStapleAssumed)
                    .map((u) => localizeById(u.ingredientId, u.name));
                  const missingNames = validation.missingIngredients.map(
                    (m) => localizeById(m.ingredientId, m.name)
                  );

                  return (
                    <article
                      key={`${normalizedSignature}-${idx}`}
                      className="uf-card flex h-full flex-col justify-between gap-4 transition hover:border-[var(--primary-forest)]/50"
                    >
                      <div className="flex flex-col gap-3">
                        <div className="relative overflow-hidden rounded-lg bg-[var(--bg-warm)]">
                          {renderVisual(candidate.name)}
                          <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                saved
                                  ? removeSavedRecipe(normalizedSignature)
                                  : saveRecipe(entry)
                              }
                              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full bg-[var(--surface)]/90 p-2 text-[var(--text-charcoal)] backdrop-blur transition hover:scale-105"
                              aria-label={
                                saved ? t('results.removeSaved') : t('results.saveRecipe')
                              }
                              title={saved ? t('results.removeSaved') : t('results.saveRecipe')}
                            >
                              {saved ? (
                                <BookmarkCheck className="h-4 w-4 text-[var(--primary-forest)]" />
                              ) : (
                                <Bookmark className="h-4 w-4" />
                              )}
                            </button>
                            {saved && savedRecord && (
                              <button
                                type="button"
                                onClick={() =>
                                  toggleFavouriteRecipe(normalizedSignature)
                                }
                                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full bg-[var(--surface)]/90 p-2 text-[var(--text-charcoal)] backdrop-blur transition hover:scale-105"
                                aria-label={t('results.toggleFavourite')}
                              >
                                <Heart
                                  className={`h-4 w-4 ${
                                    savedRecord.isFavourite
                                      ? 'fill-[#c66c56] text-[#c66c56]'
                                      : ''
                                  }`}
                                />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="inline-flex items-center gap-1 font-medium text-[var(--badge-passed-text)]">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{t('results.passedChecks')}</span>
                          </span>
                          {result.requestAnalysis?.kind === 'specific' && (
                            <span
                              className={
                                entry.isClosestToRequest
                                  ? 'font-medium text-[var(--link-forest)]'
                                  : 'text-[var(--text-muted)]'
                              }
                            >
                              · {entry.isClosestToRequest ? t('results.closestToRequest') : t('results.alternative')}
                            </span>
                          )}
                          {source === 'fallback' && (
                            <span className="text-[var(--text-muted)]">
                              · {t('results.curatedFallback')}
                            </span>
                          )}
                        </div>

                        <div>
                          <h3 className="text-lg font-semibold leading-snug text-[var(--text-charcoal)]">
                            {candidate.name}
                          </h3>
                          {candidate.nameTa && (
                            <p className="text-xs font-medium text-[var(--text-muted)]">
                              {candidate.nameTa}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
                          <span className="inline-flex items-center gap-1 text-[var(--text-charcoal)]">
                            <Clock className="h-3.5 w-3.5 text-[var(--link-forest)]" aria-hidden="true" />
                            <span>{t('common.minutesShort', { count: candidate.cookingMinutes })}</span>
                          </span>
                          <span className="font-semibold text-[var(--badge-passed-text)]">
                            {t('results.scoreLabel', { score: score.total })}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{t('common.servings', { count: preferences.defaultServings ?? candidate.servings })}</span>
                          </span>
                          {typeof savedRecord?.rating === 'number' && (
                            <span className="inline-flex items-center gap-1 font-semibold text-[var(--text-charcoal)]">
                              <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                              <span>{savedRecord.rating}/5</span>
                            </span>
                          )}
                        </div>

                        <p
                          className={`text-xs font-medium ${
                            usesUrgentIngredient
                              ? 'text-[var(--accent-turmeric)]'
                              : 'text-[var(--link-forest)]'
                          }`}
                        >
                          {pickReason}
                        </p>

                        <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3 text-xs">
                          <p className="text-[var(--text-charcoal)]">
                            <span className="font-medium text-[var(--text-muted)]">{t('results.usedLabel')} </span>
                            {usedNames.length > 0 ? usedNames.join(', ') : t('results.basicStaples')}
                          </p>
                          <p className="text-[var(--text-charcoal)]">
                            <span className="font-medium text-[var(--text-muted)]">{t('results.missingLabel')} </span>
                            {missingNames.length > 0 ? missingNames.join(', ') : t('results.noneReady')}
                          </p>
                        </div>
                      </div>

                      <div className="mt-auto flex items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
                        <button
                          type="button"
                          onClick={() =>
                            setCookingTarget({
                              recipe: candidate,
                              signature: normalizedSignature,
                            })
                          }
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--primary-forest)] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[var(--primary-forest-dark)]"
                          title={t('results.openCookingMode')}
                        >
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t('common.cook')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTargetServings(preferences.defaultServings ?? 2);
                            setSelectedRecipe(entry);
                          }}
                          className="inline-flex min-h-[44px] items-center justify-center gap-1 px-2.5 py-2 text-xs font-medium text-[var(--link-forest)] underline-offset-4 transition hover:underline"
                        >
                          <ChefHat className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t('common.details')}</span>
                        </button>
                        <a
                          href={buildWhatsAppRecipeUrl(candidate)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[#1E7E45] transition hover:opacity-80"
                          aria-label={`${t('results.shareWhatsApp')} - ${candidate.name}`}
                          title={t('results.shareWhatsApp')}
                        >
                          <MessageCircle className="h-4 w-4" />
                        </a>
                        <button
                          type="button"
                          onClick={() => void shareCandidate(candidate)}
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[var(--text-muted)] transition hover:text-[var(--text-charcoal)]"
                          aria-label={`${t('common.share')} ${candidate.name}`}
                          title={t('common.share')}
                        >
                          <Share2 className="h-4 w-4" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
              )}
            </div>
            );
          })()}

          {result.status === 'no_valid_recipes' && (
            <div className="rounded-2xl border border-[var(--badge-danger-border)] bg-[var(--badge-danger-bg)] p-6">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-[var(--badge-danger-text)]" aria-hidden="true" />
                <div>
                  <h2 className="text-lg font-semibold text-[var(--text-charcoal)]">
                    {t('results.noValidTitle')}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--text-muted)]">
                    {t('results.noValidSubtitle')}
                  </p>
                  {result.blockingSummary &&
                    result.blockingSummary.length > 0 && (
                      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-[var(--badge-danger-text)]">
                        {result.blockingSummary.map((line, i) => (
                          <li key={i}>{line}</li>
                        ))}
                      </ul>
                    )}
                </div>
              </div>
            </div>
          )}

          {result.rejected.length > 0 && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-xs sm:p-6">
              <div className="flex items-center gap-2">
                <ShieldX className="h-5 w-5 text-[var(--badge-danger-text)]" aria-hidden="true" />
                <h3 className="text-base font-semibold text-[var(--text-charcoal)]">
                  {t('results.rejectedTitle', { count: result.rejected.length })}
                </h3>
              </div>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {t('results.rejectedSubtitle')}
              </p>

              <div className="mt-4 space-y-3">
                {result.rejected.map((rej, idx) => (
                  <div
                    key={`${rej.candidate.name ?? 'rejected'}-${idx}`}
                    className="rounded-xl border border-[var(--badge-danger-border)] bg-[var(--badge-danger-bg)]/60 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-sm font-semibold text-[var(--text-charcoal)]">
                        {rej.candidate.name || 'Unnamed candidate'}
                      </div>
                      <span className="text-[11px] font-medium text-[var(--text-muted)]">
                        {rej.attempt > 0 ? `#${rej.attempt}` : 'Pre-check'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-[var(--badge-danger-text)]">
                      {t('results.didNotPass')}
                    </p>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {rej.validation.reasonCodes.map((code) => (
                        <span
                          key={code}
                          className="rounded-md border border-[var(--badge-danger-border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--badge-danger-text)]"
                        >
                          {code}
                        </span>
                      ))}
                    </div>

                    <ul className="mt-2.5 list-disc space-y-1 pl-5 text-xs text-[var(--text-muted)]">
                      {rej.validation.humanReadableExplanation.map((msg, i) => (
                        <li key={i}>{msg}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* Recipe Detail Modal */}
      {selectedRecipe && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="recipe-detail-title"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--badge-passed-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--badge-passed-text)]">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    <span>{t('results.passedChecks')}</span>
                  </span>
                  {selectedRecipe.source === 'fallback' && (
                    <span className="rounded-full bg-[var(--badge-warn-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--badge-warn-text)]">
                      {t('results.curatedFallback')}
                    </span>
                  )}
                </div>
                <h2
                  id="recipe-detail-title"
                  className="font-editorial mt-2 text-2xl text-[var(--text-charcoal)]"
                >
                  {selectedRecipe.candidate.name}
                </h2>
                {selectedRecipe.candidate.nameTa && (
                  <p className="text-xs font-medium text-[var(--text-muted)]">
                    {selectedRecipe.candidate.nameTa}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedRecipe(null)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-warm)] hover:text-[var(--text-charcoal)]"
                aria-label={t('common.close')}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-5 text-sm">
              <p className="text-[var(--text-muted)]">
                {selectedRecipe.candidate.description}
              </p>

              {/* One-tap recipe tweaks */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] font-medium text-[var(--text-muted)]">
                  {t('results.quickTweaks')}
                </span>
                {(
                  [
                    { key: 'less_spicy', label: t('results.tweakLessSpicy') },
                    { key: 'no_onion_garlic', label: t('results.tweakNoOnionGarlic') },
                    { key: 'kid_friendly', label: t('results.tweakKidFriendly') },
                    { key: 'use_leftover_rice', label: t('results.tweakLeftoverRice') },
                  ] as { key: RecipeTweakType; label: string }[]
                ).map((tw) => (
                  <button
                    key={tw.key}
                    type="button"
                    onClick={() => {
                      const tweaked = applyRecipeTweak(
                        selectedRecipe.candidate,
                        tw.key,
                        pantry,
                        preferences
                      );
                      if (tweaked.validation.passed) {
                        setSelectedRecipe({
                          ...selectedRecipe,
                          candidate: tweaked.candidate,
                          validation: tweaked.validation,
                        });
                        showToast(`${tw.label} ✓`);
                      } else {
                        showToast(
                          tweaked.validation.humanReadableExplanation[0] ??
                            `${tw.label} — ${t('results.didNotPass')}`
                        );
                      }
                    }}
                    className="min-h-[36px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-charcoal)] hover:border-[var(--primary-forest)] hover:bg-[var(--sage-soft)]"
                  >
                    {tw.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const c = selectedRecipe.candidate;
                    const sig = selectedRecipe.validation.normalizedSignature;
                    setSelectedRecipe(null);
                    setCookingTarget({ recipe: c, signature: sig });
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--primary-forest)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--primary-forest-dark)]"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>{t('results.openCookingMode')}</span>
                </button>
                <a
                  href="#modal-watch-and-cook"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2 text-xs font-medium text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]"
                >
                  <Video className="h-3.5 w-3.5 text-[var(--primary-forest)]" />
                  <span>{t('results.watchAndCookVideo')}</span>
                </a>
                <a
                  href={buildWhatsAppRecipeUrl(selectedRecipe.candidate)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2 text-xs font-medium text-[#1E7E45] hover:bg-[var(--bg-warm)]"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>{t('results.shareWhatsApp')}</span>
                </a>
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      selectedRecipe.candidate.ingredients
                        .map((i) => `${i.ingredientName}: ${i.quantity} ${i.unit}`)
                        .join('\n'),
                      t('results.copyIngredients')
                    )
                  }
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2 text-xs font-medium text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>{t('results.copyIngredients')}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      selectedRecipe.candidate.steps
                        .map((s, i) => `${i + 1}. ${s}`)
                        .join('\n'),
                      t('results.copySteps')
                    )
                  }
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2 text-xs font-medium text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>{t('results.copySteps')}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-1.5">
                    <strong>{t('common.minutes', { count: selectedRecipe.candidate.cookingMinutes })}</strong>
                  </span>
                  <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-1.5">
                    <strong>{t('prefs.burnerCount', { count: selectedRecipe.candidate.maxConcurrentBurners })}</strong>
                  </span>
                  <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-1.5">
                    <strong>{selectedRecipe.candidate.requiredEquipment.join(', ')}</strong>
                  </span>
                </div>

                <div className="flex items-center gap-1.5" aria-label={t('common.servings', { count: targetServings })}>
                  {SERVING_MULTIPLIER_OPTIONS.map((srv) => (
                    <button
                      key={srv}
                      type="button"
                      onClick={() => setTargetServings(srv)}
                      className={`min-h-[36px] min-w-[36px] rounded-lg border px-2.5 py-1 font-semibold transition ${
                        targetServings === srv
                          ? 'border-[var(--primary-forest)] bg-[var(--primary-forest)] text-white'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-ivory)] text-[var(--text-charcoal)]'
                      }`}
                    >
                      {srv}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    {t('results.pantryIngredients', { count: targetServings })}
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      const scaled = scaleRecipeForDisplay(
                        selectedRecipe.candidate,
                        targetServings
                      );
                      setCookingTarget({
                        recipe: scaled,
                        signature: selectedRecipe.validation.normalizedSignature,
                      });
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-[var(--primary-forest)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--primary-forest-dark)]"
                  >
                    <Play className="h-3 w-3" aria-hidden="true" />
                    <span>{t('common.cook')} ({t('common.servings', { count: targetServings })})</span>
                  </button>
                </div>
                <ul className="mt-2 divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)]">
                  {selectedRecipe.validation.usedIngredients.map((ing) => (
                    <li
                      key={ing.ingredientId}
                      className="flex items-center justify-between px-3.5 py-2 text-xs"
                    >
                      <span className="font-medium text-[var(--text-charcoal)]">
                        {localizeById(ing.ingredientId, ing.name)}
                        {ing.isStapleAssumed && (
                          <span className="ml-1.5 text-[var(--text-muted)]">
                            {t('results.assumedStaple')}
                          </span>
                        )}
                      </span>
                      <span className="text-[var(--text-charcoal)]">
                        {scaleIngredientQuantity(ing.required, targetServings, 2)}{' '}
                        {t(`unit.${ing.unit}` as TranslationKey)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {selectedRecipe.validation.missingIngredients.length > 0 && (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--badge-warn-text)]">
                      {t('results.missingChecklist')}
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        addMissingToShoppingList(
                          selectedRecipe.validation.missingIngredients.map((m) => ({
                            ingredientId: m.ingredientId,
                            name: m.name,
                            quantity: m.required,
                            unit: m.unit,
                          }))
                        )
                      }
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-[var(--accent-turmeric)] px-2.5 py-1 text-[11px] font-semibold text-white"
                    >
                      <ShoppingCart className="h-3 w-3" />
                      <span>{t('results.addAllShopping')}</span>
                    </button>
                  </div>
                  <ul className="mt-2 divide-y divide-[var(--badge-warn-border)] rounded-xl border border-[var(--badge-warn-border)] bg-[var(--badge-warn-bg)]">
                    {selectedRecipe.validation.missingIngredients.map((m) => {
                      const checkKey = `${selectedRecipe.validation.normalizedSignature}:${m.ingredientId}`;
                      const checked = purchasedMissing.includes(checkKey);
                      const subs = getIngredientSubstitutions(
                        m.ingredientId,
                        m.required,
                        pantry,
                        preferences
                      );
                      return (
                        <li key={m.ingredientId} className="px-3.5 py-2.5">
                          <label className="flex cursor-pointer items-center justify-between text-xs text-[var(--badge-warn-text)]">
                            <span className="flex items-center gap-2.5">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => togglePurchasedMissing(checkKey)}
                                className="h-4 w-4 rounded accent-[var(--primary-forest)]"
                              />
                              <span className={checked ? 'line-through opacity-70' : 'font-medium'}>
                                {localizeById(m.ingredientId, m.name)}
                              </span>
                            </span>
                            <span>
                              {m.required} {t(`unit.${m.unit}` as TranslationKey)}
                            </span>
                          </label>
                          {subs.length > 0 && (
                            <div className="mt-1.5 pl-6 text-[11px] text-[var(--text-charcoal)]">
                              <span className="font-semibold text-[var(--primary-forest)]">
                                {t('results.safeSubstitute')}{' '}
                              </span>
                              {subs.slice(0, 2).map((s, idx) => (
                                <span key={s.substituteId}>
                                  {idx > 0 ? ' • ' : ''}
                                  <strong>{localizeById(s.substituteId, s.name)}</strong> ({s.suggestedQuantity} {s.unit}) — {s.note}
                                </span>
                              ))}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--badge-passed-bg)]/60 p-4 text-xs">
                <p className="font-semibold text-[var(--badge-passed-text)]">
                  {t('results.whyPassed', { score: selectedRecipe.validation.score.total })}
                </p>
                <p className="text-[var(--text-charcoal)]">
                  <strong>{t('results.todayItemsUsed')}</strong>{' '}
                  {selectedRecipe.validation.usedIngredients
                    .filter((u) => u.priority === 'Today')
                    .map((u) => localizeById(u.ingredientId, u.name))
                    .join(', ') || t('results.noneInPantry')}
                </p>
                <p className="text-[var(--text-charcoal)]">
                  <strong>{t('results.soonItemsUsed')}</strong>{' '}
                  {selectedRecipe.validation.usedIngredients
                    .filter((u) => u.priority === 'Soon')
                    .map((u) => localizeById(u.ingredientId, u.name))
                    .join(', ') || t('results.noneInPantry')}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] p-3 text-xs">
                <CalendarPlus className="h-4 w-4 text-[var(--primary-forest)]" />
                <span className="font-medium">{t('results.planMeal')}</span>
                <select
                  value={planDay}
                  onChange={(e) => setPlanDay(e.target.value as DayOfWeek)}
                  aria-label={t('planner.dayHeader')}
                  className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-2 py-1"
                >
                  {DAYS.map((d) => (
                    <option key={d} value={d}>
                      {t(`planner.day.${d}` as TranslationKey)}
                    </option>
                  ))}
                </select>
                <select
                  value={planSlot}
                  onChange={(e) => setPlanSlot(e.target.value as MealSlotType)}
                  aria-label={t('results.planMeal')}
                  className="min-h-[38px] rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-2 py-1"
                >
                  <option value="breakfast">{t('planner.slot.breakfast')}</option>
                  <option value="lunch">{t('planner.slot.lunch')}</option>
                  <option value="dinner">{t('planner.slot.dinner')}</option>
                  <option value="snacks">{t('planner.slot.snacks')}</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    addPlannedMeal({
                      day: planDay,
                      slot: planSlot,
                      recipeName: selectedRecipe.candidate.name,
                      recipeSignature:
                        selectedRecipe.validation.normalizedSignature,
                      candidate: selectedRecipe.candidate,
                    })
                  }
                  className="min-h-[38px] rounded-lg bg-[var(--primary-forest)] px-3 py-1 font-medium text-white"
                >
                  {t('results.addToPlanner')}
                </button>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  {t('results.cookingSteps')}
                </h3>
                <ol className="mt-2 space-y-2.5">
                  {selectedRecipe.candidate.steps.map((step, i) => (
                    <li
                      key={i}
                      className="flex gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] p-3 text-xs leading-relaxed text-[var(--text-charcoal)]"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--primary-forest)] text-[11px] font-semibold text-white">
                        {i + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div id="modal-watch-and-cook">
                <WatchAndCook
                  recipeName={selectedRecipe.candidate.name}
                  nameTa={selectedRecipe.candidate.nameTa}
                  signature={selectedRecipe.validation.normalizedSignature}
                  autoSavePayload={{ kind: 'validated', entry: selectedRecipe }}
                  collapsible
                  defaultOpen
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedRecipe(null)}
                className="min-h-[44px] rounded-xl bg-[var(--primary-forest)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--primary-forest-dark)]"
              >
                {t('common.close')}
              </button>
            </div>
          </div>
        </div>
      )}

      <CookingModeModal
        open={Boolean(cookingTarget)}
        recipe={cookingTarget?.recipe ?? null}
        videoId={
          cookingTarget
            ? savedRecipes.find((r) => r.signature === cookingTarget.signature)
                ?.video?.videoId
            : undefined
        }
        onClose={() => setCookingTarget(null)}
      />
    </section>
  );
}
