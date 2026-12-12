'use client';

import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  Bookmark,
  CalendarDays,
  ChefHat,
  Clock,
  Plus,
  ShoppingCart,
  Sparkles,
} from 'lucide-react';
import { AppNavbar } from '@/components/AppNavbar';
import { useAppStore } from '@/components/AppStoreProvider';
import { KitchenAssistantDrawer } from '@/components/KitchenAssistantDrawer';
import { INGREDIENT_BY_ID } from '@/lib/ingredients/dictionary';
import {
  formatExpiryCountdown,
  getExpiringSoonItems,
} from '@/lib/pantry/expiry';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning!';
  if (hour < 17) return 'Good afternoon!';
  return 'Good evening!';
}

export default function DashboardPage() {
  const {
    hydrated,
    isOnline,
    pantry,
    savedRecipes,
    history,
    mealPlan,
    shoppingList,
    activityLog,
  } = useAppStore();

  const greeting = hydrated ? getGreeting() : 'Welcome to your kitchen!';
  const todayItems = pantry.filter((i) => i.priority === 'Today');
  const soonItems = pantry.filter((i) => i.priority === 'Soon');
  const normalItems = pantry.filter((i) => i.priority === 'Normal');
  const expiringSoon = getExpiringSoonItems(pantry, 3);
  const unpurchasedCount = shoppingList.filter((s) => !s.purchased).length;

  const isBrandNew =
    hydrated &&
    pantry.length === 0 &&
    savedRecipes.length === 0 &&
    history.length === 0 &&
    mealPlan.length === 0 &&
    shoppingList.length === 0;

  return (
    <div className="min-h-screen bg-[var(--bg-ivory)] pb-24 text-[var(--text-charcoal)] md:pb-10">
      <AppNavbar />

      <main id="main" className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        {!isOnline && (
          <div
            role="status"
            className="rounded-2xl border border-[var(--badge-warn-border)] bg-[var(--badge-warn-bg)] px-4 py-3 text-xs font-medium text-[var(--badge-warn-text)]"
          >
            You&apos;re offline — changes are saved on this device.
          </div>
        )}
        {/* Dashboard Header */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 shadow-xs sm:p-8">
          <div>
            <h1 className="font-editorial text-3xl text-[var(--text-charcoal)] sm:text-4xl">
              {greeting}
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Let&apos;s make something with what you already have.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/app"
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary-forest)] px-5 py-3 text-xs font-semibold text-white transition hover:bg-[var(--primary-forest-dark)]"
            >
              <Sparkles className="h-4 w-4" />
              <span>Find Something to Cook</span>
            </Link>
            <Link
              href="/app#pantry-section"
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-4 py-3 text-xs font-medium text-[var(--text-charcoal)] transition hover:bg-[var(--bg-warm)]"
            >
              <Plus className="h-4 w-4" />
              <span>Add ingredients</span>
            </Link>
          </div>
        </section>

        {isBrandNew ? (
          <section className="rounded-3xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface)] p-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--badge-passed-bg)] text-[var(--badge-passed-text)]">
              <ChefHat className="h-6 w-6" />
            </div>
            <h2 className="font-editorial mt-4 text-2xl text-[var(--text-charcoal)]">
              Welcome to your UseFirst kitchen
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[var(--text-muted)]">
              Your pantry, meal plan, and history are empty. Add a few ingredients to get started—no account required.
            </p>
            <Link
              href="/app"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[var(--primary-forest)] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[var(--primary-forest-dark)]"
            >
              <span>Find Something to Cook</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </section>
        ) : (
          <>
            {/* Real Overview Counts */}
            <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4">
                <span className="text-xs text-[var(--text-muted)]">Pantry items</span>
                <p className="mt-1 text-2xl font-bold">{pantry.length}</p>
              </div>
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4">
                <span className="text-xs text-[var(--badge-danger-text)]">Marked Today</span>
                <p className="mt-1 text-2xl font-bold">{todayItems.length}</p>
              </div>
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4">
                <span className="text-xs text-[var(--badge-warn-text)]">Marked Soon</span>
                <p className="mt-1 text-2xl font-bold">{soonItems.length}</p>
              </div>
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4">
                <span className="text-xs text-[var(--text-muted)]">Planned meals</span>
                <p className="mt-1 text-2xl font-bold">{mealPlan.length}</p>
              </div>
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4">
                <span className="text-xs text-[var(--text-muted)]">Shopping items</span>
                <p className="mt-1 text-2xl font-bold">{unpurchasedCount}</p>
              </div>
            </section>

            {/* Expiring Soon Rescue Banner */}
            {expiringSoon.length > 0 && (
              <section
                aria-label="Ingredients expiring soon"
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--badge-warn-border)] bg-[var(--badge-warn-bg)] px-5 py-4 text-xs text-[var(--badge-warn-text)]"
              >
                <div>
                  <p className="font-semibold">
                    Expiring soon ({expiringSoon.length} item{expiringSoon.length === 1 ? '' : 's'} within 3 days)
                  </p>
                  <p className="mt-1">
                    {expiringSoon
                      .slice(0, 4)
                      .map(
                        ({ item, daysLeft }) =>
                          `${INGREDIENT_BY_ID.get(item.ingredientId)?.name ?? item.ingredientId} (${formatExpiryCountdown(daysLeft)})`
                      )
                      .join(' • ')}
                  </p>
                </div>
                <Link
                  href="/app"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--accent-turmeric)] px-4 py-2 font-semibold text-white hover:opacity-95"
                >
                  <span>Cook with these</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </section>
            )}

            {/* Quick Links Row */}
            <div className="flex flex-wrap gap-2.5 text-xs">
              <Link
                href="/planner"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] px-3.5 py-2 font-medium hover:bg-[var(--bg-warm)]"
              >
                <CalendarDays className="h-3.5 w-3.5 text-[var(--primary-forest)]" />
                <span>View meal planner</span>
              </Link>
              <Link
                href="/shopping"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] px-3.5 py-2 font-medium hover:bg-[var(--bg-warm)]"
              >
                <ShoppingCart className="h-3.5 w-3.5 text-[var(--accent-turmeric)]" />
                <span>View shopping list ({unpurchasedCount})</span>
              </Link>
              <Link
                href="/saved"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] px-3.5 py-2 font-medium hover:bg-[var(--bg-warm)]"
              >
                <Bookmark className="h-3.5 w-3.5 text-[var(--primary-forest)]" />
                <span>Saved recipes ({savedRecipes.length})</span>
              </Link>
              <KitchenAssistantDrawer />
            </div>

            {/* Main Grid */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Pantry Overview */}
              <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 lg:col-span-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-[var(--text-charcoal)]">
                    Today&apos;s Kitchen &amp; Pantry
                  </h2>
                  <Link
                    href="/app#pantry-section"
                    className="text-xs font-medium text-[var(--primary-forest)] hover:underline"
                  >
                    Open pantry &rarr;
                  </Link>
                </div>

                {pantry.length === 0 ? (
                  <p className="mt-4 text-xs text-[var(--text-muted)]">
                    No ingredients currently in your pantry.
                  </p>
                ) : (
                  <div className="mt-4 space-y-4 text-xs">
                    {[
                      {
                        label: 'Today — Needs attention first',
                        items: todayItems,
                        style: 'bg-[var(--badge-danger-bg)] text-[var(--badge-danger-text)]',
                      },
                      {
                        label: 'Soon — Use when possible',
                        items: soonItems,
                        style: 'bg-[var(--badge-warn-bg)] text-[var(--badge-warn-text)]',
                      },
                      {
                        label: 'Normal — Regular pantry',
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
                              {group.items.map((item) => {
                                const info = INGREDIENT_BY_ID.get(item.ingredientId);
                                return (
                                  <span
                                    key={item.ingredientId}
                                    className={`rounded-full px-2.5 py-1 font-medium ${group.style}`}
                                  >
                                    {info?.name ?? item.ingredientId} ({item.quantity} {item.unit})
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

              {/* Cooking Activity */}
              <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 lg:col-span-6">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-[var(--primary-forest)]" />
                  <h2 className="text-base font-semibold text-[var(--text-charcoal)]">
                    Recent Kitchen Activity
                  </h2>
                </div>

                {activityLog.length === 0 ? (
                  <p className="mt-4 text-xs text-[var(--text-muted)]">
                    No recorded activity yet.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-[var(--border-subtle)] text-xs">
                    {activityLog.slice(0, 6).map((act) => (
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

              {/* Recently Generated */}
              <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 lg:col-span-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-[var(--accent-turmeric)]" />
                    <h2 className="text-base font-semibold text-[var(--text-charcoal)]">
                      Recently Generated
                    </h2>
                  </div>
                  <Link
                    href="/history"
                    className="text-xs font-medium text-[var(--primary-forest)] hover:underline"
                  >
                    View all &rarr;
                  </Link>
                </div>

                {history.length === 0 ? (
                  <p className="mt-4 text-xs text-[var(--text-muted)]">
                    No recipes generated yet.
                  </p>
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
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            h.status === 'accepted'
                              ? 'bg-[var(--badge-passed-bg)] text-[var(--badge-passed-text)]'
                              : 'bg-[var(--badge-danger-bg)] text-[var(--badge-danger-text)]'
                          }`}
                        >
                          {h.status === 'accepted' && h.score !== undefined
                            ? `Passed (${h.score}/100)`
                            : 'Rejected'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Planned Meals Preview */}
              <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 lg:col-span-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-[var(--primary-forest)]" />
                    <h2 className="text-base font-semibold text-[var(--text-charcoal)]">
                      Planned Meals
                    </h2>
                  </div>
                  <Link
                    href="/planner"
                    className="text-xs font-medium text-[var(--primary-forest)] hover:underline"
                  >
                    Open planner &rarr;
                  </Link>
                </div>

                {mealPlan.length === 0 ? (
                  <p className="mt-4 text-xs text-[var(--text-muted)]">
                    No meals planned yet. Add recipes to your weekly plan.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-[var(--border-subtle)] text-xs">
                    {mealPlan.slice(0, 5).map((m) => (
                      <li
                        key={m.id}
                        className="flex items-center justify-between py-2.5"
                      >
                        <span className="font-medium text-[var(--text-charcoal)]">
                          {m.recipeName}
                        </span>
                        <span className="capitalize text-[var(--text-muted)]">
                          {m.day} • {m.slot}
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
