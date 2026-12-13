'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  Bookmark,
  CalendarDays,
  ChefHat,
  Clock,
  Heart,
  Plus,
  Search,
  ShoppingCart,
} from 'lucide-react';
import { AppNavbar } from '@/components/AppNavbar';
import { useAppStore } from '@/components/AppStoreProvider';
import { KitchenAssistantDrawer } from '@/components/KitchenAssistantDrawer';
import {
  getLocalizedIngredientName,
  INGREDIENT_BY_ID,
} from '@/lib/ingredients/dictionary';
import {
  formatExpiryCountdown,
  getDaysUntilExpiry,
  getExpiringSoonItems,
} from '@/lib/pantry/expiry';
import { TranslationKey } from '@/lib/i18n/types';

function getGreetingKey(): TranslationKey {
  const hour = new Date().getHours();
  if (hour < 12) return 'dash.goodMorning';
  if (hour < 17) return 'dash.goodAfternoon';
  return 'dash.goodEvening';
}

export default function DashboardPage() {
  const router = useRouter();
  const {
    uiLanguage,
    t,
    hydrated,
    isOnline,
    pantry,
    savedRecipes,
    history,
    mealPlan,
    shoppingList,
    activityLog,
  } = useAppStore();

  const [cookQuery, setCookQuery] = useState('');

  const quickPrompts = [
    { label: t('cook.chip.quickBreakfast'), query: 'Quick Breakfast' },
    { label: t('cook.chip.lunchIdeas'), query: 'Lunch Ideas' },
    { label: t('cook.chip.dinnerIdeas'), query: 'Dinner Ideas' },
    { label: t('cook.chip.snacks'), query: 'Snacks' },
    { label: t('dash.under20'), query: 'Suggest a quick Indian dish under 20 minutes' },
    { label: t('dash.useTodayItems'), query: 'Use My Today Ingredients' },
  ];

  const greeting = hydrated ? t(getGreetingKey()) : t('dash.welcomeKitchen');
  const todayItems = pantry.filter((i) => i.priority === 'Today');
  const soonItems = pantry.filter((i) => i.priority === 'Soon');
  const normalItems = pantry.filter((i) => i.priority === 'Normal');
  const expiringSoon = getExpiringSoonItems(pantry, 3);
  const pastDateItems = expiringSoon.filter((e) => e.daysLeft < 0);
  const upcomingExpiryItems = expiringSoon.filter((e) => e.daysLeft >= 0);
  const unpurchasedCount = shoppingList.filter((s) => !s.purchased).length;

  const favouriteOrRecentSaved = useMemo(() => {
    const favs = savedRecipes.filter((r) => r.isFavourite);
    const others = savedRecipes.filter((r) => !r.isFavourite);
    return [...favs, ...others].slice(0, 4);
  }, [savedRecipes]);

  const urgentSuggestionPrompt = useMemo(() => {
    const urgent = [...todayItems, ...soonItems].slice(0, 3);
    if (urgent.length === 0) return null;
    const names = urgent
      .map((item) => {
        const info = INGREDIENT_BY_ID.get(item.ingredientId);
        return info ? getLocalizedIngredientName(info, uiLanguage) : item.ingredientId;
      })
      .join(', ');
    const englishNames = urgent
      .map((item) => INGREDIENT_BY_ID.get(item.ingredientId)?.name ?? item.ingredientId)
      .join(', ');
    return {
      names,
      query: `Cook a practical Indian dish using ${englishNames}`,
    };
  }, [soonItems, todayItems, uiLanguage]);

  const isBrandNew =
    hydrated &&
    pantry.length === 0 &&
    savedRecipes.length === 0 &&
    history.length === 0 &&
    mealPlan.length === 0 &&
    shoppingList.length === 0;

  const handleCookSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = cookQuery.trim();
    if (trimmed) {
      router.push(`/app?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push('/app');
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-ivory)] pb-24 text-[var(--text-charcoal)] md:pb-12">
      <AppNavbar />

      <main id="main" className="mx-auto max-w-7xl space-y-10 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {!isOnline && (
          <div
            role="status"
            className="rounded-xl border border-[var(--badge-warn-border)] bg-[var(--badge-warn-bg)] px-4 py-3 text-xs font-medium text-[var(--badge-warn-text)]"
          >
            {t('common.offlineBanner')}
          </div>
        )}

        {/* Personalized Welcome + Search */}
        <section className="border-b border-[var(--border-subtle)] pb-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-editorial text-3xl text-[var(--text-charcoal)] sm:text-4xl">
                {greeting}
              </h1>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                {t('dash.subtitle')}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/app#pantry-section"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3.5 py-2 text-xs font-medium text-[var(--text-charcoal)] transition hover:bg-[var(--bg-warm)]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('dash.addIngredients')}</span>
              </Link>
              <KitchenAssistantDrawer
                onUseQuery={(q) => router.push(`/app?q=${encodeURIComponent(q)}`)}
              />
            </div>
          </div>

          <form onSubmit={handleCookSearch} className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <label htmlFor="dashboard-cook-search" className="sr-only">
              {t('dash.findRecipes')}
            </label>
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                id="dashboard-cook-search"
                type="text"
                value={cookQuery}
                onChange={(e) => setCookQuery(e.target.value)}
                placeholder={t('dash.searchPlaceholder')}
                className="min-h-[44px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] pl-10 pr-4 text-sm text-[var(--text-charcoal)] placeholder:text-[var(--text-muted)]"
              />
            </div>
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--primary-forest)] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--primary-forest-dark)]"
            >
              <ChefHat className="h-4 w-4" aria-hidden="true" />
              <span>{t('dash.findRecipes')}</span>
            </button>
          </form>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              {t('dash.quickIdeas')}
            </span>
            {quickPrompts.map((item) => (
              <Link
                key={item.label}
                href={`/app?q=${encodeURIComponent(item.query)}`}
                className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2 text-xs font-medium text-[var(--text-charcoal)] transition hover:border-[var(--primary-forest)] hover:bg-[var(--sage-soft)]"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </section>

        {isBrandNew ? (
          <section className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface)] p-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--badge-passed-bg)] text-[var(--badge-passed-text)]">
              <ChefHat className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="font-editorial mt-4 text-2xl text-[var(--text-charcoal)]">
              {t('dash.emptyTitle')}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[var(--text-muted)]">
              {t('dash.emptyBody')}
            </p>
            <Link
              href="/app"
              className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--primary-forest)] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[var(--primary-forest-dark)]"
            >
              <span>{t('dash.openWorkspace')}</span>
            </Link>
          </section>
        ) : (
          <>
            {urgentSuggestionPrompt && (
              <section className="uf-card flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-turmeric)]">
                    {t('dash.useFirstLabel')}
                  </p>
                  <p className="font-editorial mt-1 text-xl text-[var(--text-charcoal)] sm:text-2xl">
                    {t('dash.cookWithToday', { names: urgentSuggestionPrompt.names })}
                  </p>
                </div>
                <Link
                  href={`/app?q=${encodeURIComponent(urgentSuggestionPrompt.query)}`}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[var(--accent-turmeric)] px-5 py-2.5 text-xs font-semibold text-white transition hover:opacity-95"
                >
                  <span>{t('dash.suggestRecipes')}</span>
                </Link>
              </section>
            )}

            <section className="stat-strip">
              <Link href="/app#pantry-section" className="group">
                <span className="text-xs text-[var(--text-muted)] group-hover:underline">
                  {t('dash.pantryItems')}
                </span>
                <p className="mt-0.5 text-2xl font-bold">{pantry.length}</p>
              </Link>
              <Link href="/app?q=Use+My+Today+Ingredients" className="group">
                <span className="text-xs text-[var(--badge-danger-text)] group-hover:underline">
                  {t('dash.markedToday')}
                </span>
                <p className="mt-0.5 text-2xl font-bold">{todayItems.length}</p>
              </Link>
              <div>
                <span className="text-xs text-[var(--badge-warn-text)]">
                  {t('dash.markedSoon')}
                </span>
                <p className="mt-0.5 text-2xl font-bold">{soonItems.length}</p>
              </div>
              <Link href="/planner" className="group">
                <span className="text-xs text-[var(--text-muted)] group-hover:underline">
                  {t('dash.plannedMeals')}
                </span>
                <p className="mt-0.5 text-2xl font-bold">{mealPlan.length}</p>
              </Link>
              <Link href="/shopping" className="group">
                <span className="text-xs text-[var(--text-muted)] group-hover:underline">
                  {t('dash.shoppingItems')}
                </span>
                <p className="mt-0.5 text-2xl font-bold">{unpurchasedCount}</p>
              </Link>
            </section>

            {pastDateItems.length > 0 && (
              <section
                aria-label={t('dash.pastDateTitle', { count: pastDateItems.length })}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--badge-danger-border)] bg-[var(--badge-danger-bg)] px-5 py-4 text-xs text-[var(--badge-danger-text)]"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">
                      {t('dash.pastDateTitle', { count: pastDateItems.length })}
                    </p>
                    <p className="mt-0.5">
                      {pastDateItems
                        .slice(0, 4)
                        .map(({ item, daysLeft }) => {
                          const info = INGREDIENT_BY_ID.get(item.ingredientId);
                          const name = info
                            ? getLocalizedIngredientName(info, uiLanguage)
                            : item.ingredientId;
                          return `${name} (${formatExpiryCountdown(daysLeft)})`;
                        })
                        .join(' • ')}
                      . {t('dash.checkFreshness')}
                    </p>
                  </div>
                </div>
                <Link
                  href="/app#pantry-section"
                  className="inline-flex min-h-[38px] items-center rounded-lg border border-[var(--badge-danger-border)] bg-[var(--surface)] px-3.5 py-2 font-semibold text-[var(--badge-danger-text)] hover:opacity-90"
                >
                  {t('dash.reviewPantry')}
                </Link>
              </section>
            )}

            {upcomingExpiryItems.length > 0 && (
              <section
                aria-label={t('dash.expiringWithin3', { count: upcomingExpiryItems.length })}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--badge-warn-border)] bg-[var(--badge-warn-bg)] px-5 py-4 text-xs text-[var(--badge-warn-text)]"
              >
                <div>
                  <p className="font-semibold">
                    {t('dash.expiringWithin3', { count: upcomingExpiryItems.length })}
                  </p>
                  <p className="mt-1">
                    {upcomingExpiryItems
                      .slice(0, 4)
                      .map(({ item, daysLeft }) => {
                        const info = INGREDIENT_BY_ID.get(item.ingredientId);
                        const name = info
                          ? getLocalizedIngredientName(info, uiLanguage)
                          : item.ingredientId;
                        return `${name} (${formatExpiryCountdown(daysLeft)})`;
                      })
                      .join(' • ')}
                  </p>
                </div>
                <Link
                  href="/app?q=Use+My+Today+Ingredients"
                  className="inline-flex min-h-[38px] items-center rounded-lg bg-[var(--accent-turmeric)] px-4 py-2 font-semibold text-white hover:opacity-95"
                >
                  {t('dash.cookWithThese')}
                </Link>
              </section>
            )}

            {/* Saved & Favourite Recipes Preview */}
            <section className="pt-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bookmark className="h-4 w-4 text-[var(--primary-forest)]" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-[var(--text-charcoal)]">
                    {t('dash.savedAndFavourites')}
                  </h2>
                </div>
                <Link
                  href="/saved"
                  className="inline-flex min-h-[44px] items-center text-xs font-medium text-[var(--link-forest)] hover:underline"
                >
                  {t('dash.viewAll', { count: savedRecipes.length })}
                </Link>
              </div>

              {favouriteOrRecentSaved.length === 0 ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                  <span>{t('dash.noSavedYet')}</span>
                  <Link
                    href="/app"
                    className="inline-flex min-h-[44px] items-center font-medium text-[var(--link-forest)] hover:underline"
                  >
                    {t('dash.findARecipe')}
                  </Link>
                </div>
              ) : (
                <ul className="mt-3 divide-y divide-[var(--border-subtle)]">
                  {favouriteOrRecentSaved.map((rec) => (
                    <li key={rec.signature}>
                      <Link
                        href="/saved"
                        className="group flex min-h-[44px] items-center justify-between gap-3 py-3 transition hover:text-[var(--link-forest)]"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="truncate text-sm font-medium text-[var(--text-charcoal)] group-hover:text-[var(--link-forest)]">
                            {rec.candidate.name}
                          </span>
                          {rec.isFavourite && (
                            <Heart
                              className="h-3.5 w-3.5 shrink-0 fill-[var(--terracotta)] text-[var(--terracotta)]"
                              aria-label={t('saved.favourites')}
                            />
                          )}
                        </div>
                        <span className="shrink-0 text-xs text-[var(--text-muted)]">
                          {t('common.minutesShort', { count: rec.candidate.cookingMinutes })} • {t('common.servings', { count: rec.candidate.servings })}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Main Grid */}
            <div className="grid grid-cols-1 gap-x-16 gap-y-12 lg:grid-cols-12">
              <section className="dash-block lg:col-span-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-[var(--text-charcoal)]">
                    {t('dash.todaysPantry')}
                  </h2>
                  <Link
                    href="/app#pantry-section"
                    className="inline-flex min-h-[44px] items-center text-xs font-medium text-[var(--link-forest)] hover:underline"
                  >
                    {t('dash.managePantry')}
                  </Link>
                </div>

                {pantry.length === 0 ? (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <span>{t('dash.noPantryItems')}</span>
                    <Link
                      href="/app#pantry-section"
                      className="inline-flex min-h-[44px] items-center font-medium text-[var(--link-forest)] hover:underline"
                    >
                      {t('dash.addIngredients')}
                    </Link>
                  </div>
                ) : (
                  <div className="mt-4 space-y-4 text-xs">
                    {[
                      {
                        label: t('dash.todayGroup'),
                        items: todayItems,
                        style: 'bg-[var(--badge-danger-bg)] text-[var(--badge-danger-text)]',
                      },
                      {
                        label: t('dash.soonGroup'),
                        items: soonItems,
                        style: 'bg-[var(--badge-warn-bg)] text-[var(--badge-warn-text)]',
                      },
                      {
                        label: t('dash.normalGroup'),
                        items: normalItems,
                        style: 'bg-[var(--badge-passed-bg)] text-[var(--badge-passed-text)]',
                      },
                    ].map(
                      (group) =>
                        group.items.length > 0 && (
                          <div key={group.label}>
                            <p className="font-semibold text-[var(--text-muted)]">
                              {group.label}
                            </p>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {group.items.slice(0, 12).map((item) => {
                                const info = INGREDIENT_BY_ID.get(item.ingredientId);
                                const displayName = info
                                  ? getLocalizedIngredientName(info, uiLanguage)
                                  : item.ingredientId;
                                const days = getDaysUntilExpiry(item.expiryDate);
                                return (
                                  <span
                                    key={item.ingredientId}
                                    className={`rounded-lg px-2.5 py-1 font-medium ${group.style}`}
                                  >
                                    {displayName} ({item.quantity}{' '}
                                    {t(`unit.${item.unit}` as TranslationKey)}
                                    {days !== null && days <= 3 ? ` • ${formatExpiryCountdown(days)}` : ''})
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                        )
                    )}
                  </div>
                )}
              </section>

              <section className="dash-block lg:col-span-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-[var(--primary-forest)]" aria-hidden="true" />
                    <h2 className="text-base font-semibold text-[var(--text-charcoal)]">
                      {t('dash.weeklyOverview')}
                    </h2>
                  </div>
                  <Link
                    href="/planner"
                    className="inline-flex min-h-[44px] items-center text-xs font-medium text-[var(--link-forest)] hover:underline"
                  >
                    {t('dash.openPlanner')}
                  </Link>
                </div>

                {mealPlan.length === 0 ? (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <span>{t('dash.noMealsPlanned')}</span>
                    <Link
                      href="/planner"
                      className="inline-flex min-h-[44px] items-center font-medium text-[var(--link-forest)] hover:underline"
                    >
                      {t('dash.planThisWeek')}
                    </Link>
                  </div>
                ) : (
                  <ul className="mt-4 divide-y divide-[var(--border-subtle)] text-xs">
                    {mealPlan.slice(0, 6).map((m) => (
                      <li
                        key={m.id}
                        className="flex items-center justify-between py-2.5"
                      >
                        <span
                          className={`font-medium ${
                            m.completed
                              ? 'line-through text-[var(--text-muted)]'
                              : 'text-[var(--text-charcoal)]'
                          }`}
                        >
                          {m.recipeName}
                        </span>
                        <span className="text-[var(--text-muted)]">
                          {t(`planner.day.${m.day}` as TranslationKey)} •{' '}
                          {t(`planner.slot.${m.slot}` as TranslationKey)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="dash-block lg:col-span-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-[var(--accent-turmeric)]" aria-hidden="true" />
                    <h2 className="text-base font-semibold text-[var(--text-charcoal)]">
                      {t('dash.recentlyGenerated')}
                    </h2>
                  </div>
                  <Link
                    href="/history"
                    className="inline-flex min-h-[44px] items-center text-xs font-medium text-[var(--link-forest)] hover:underline"
                  >
                    {t('dash.viewHistory')}
                  </Link>
                </div>

                {history.length === 0 ? (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <span>{t('dash.noHistoryYet')}</span>
                    <Link
                      href="/app"
                      className="inline-flex min-h-[44px] items-center font-medium text-[var(--link-forest)] hover:underline"
                    >
                      {t('dash.generateRecipes')}
                    </Link>
                  </div>
                ) : (
                  <ul className="mt-4 divide-y divide-[var(--border-subtle)] text-xs">
                    {history.slice(0, 5).map((h) => (
                      <li
                        key={h.id}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <div>
                          <span className="font-medium text-[var(--text-charcoal)]">
                            {h.recipeName}
                          </span>
                          <span className="ml-2 text-[11px] text-[var(--text-muted)]">
                            {new Date(h.generatedAt).toLocaleDateString()}
                          </span>
                        </div>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                            h.status === 'accepted'
                              ? 'bg-[var(--badge-passed-bg)] text-[var(--badge-passed-text)]'
                              : 'bg-[var(--badge-danger-bg)] text-[var(--badge-danger-text)]'
                          }`}
                        >
                          {h.status === 'accepted' && h.score !== undefined
                            ? t('results.scoreLabel', { score: h.score })
                            : t('history.rejected')}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="dash-block lg:col-span-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Activity className="h-4 w-4 text-[var(--primary-forest)]" aria-hidden="true" />
                    <h2 className="text-base font-semibold text-[var(--text-charcoal)]">
                      {t('dash.activityAndShopping')}
                    </h2>
                  </div>
                  <Link
                    href="/shopping"
                    className="inline-flex min-h-[44px] items-center gap-1 text-xs font-medium text-[var(--link-forest)] hover:underline"
                  >
                    <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('dash.shoppingCount', { count: unpurchasedCount })}</span>
                  </Link>
                </div>

                {activityLog.length === 0 ? (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <span>{t('dash.noActivityYet')}</span>
                    <Link
                      href="/app#pantry-section"
                      className="inline-flex min-h-[44px] items-center font-medium text-[var(--link-forest)] hover:underline"
                    >
                      {t('dash.updatePantry')}
                    </Link>
                  </div>
                ) : (
                  <ul className="mt-4 divide-y divide-[var(--border-subtle)] text-xs">
                    {activityLog.slice(0, 5).map((act) => (
                      <li
                        key={act.id}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <span className="text-[var(--text-charcoal)]">
                          {act.label}
                        </span>
                        <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
                          {new Date(act.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
