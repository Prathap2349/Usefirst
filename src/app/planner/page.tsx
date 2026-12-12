'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CalendarDays,
  Check,
  Copy,
  Play,
  Plus,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { AppNavbar } from '@/components/AppNavbar';
import { useAppStore } from '@/components/AppStoreProvider';
import { CookingModeModal } from '@/components/CookingModeModal';
import { resolveIngredientAlias } from '@/lib/ingredients/dictionary';
import { DayOfWeek, MealSlotType, RecipeCandidate } from '@/lib/types';

const DAYS: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

const SLOTS: MealSlotType[] = ['breakfast', 'lunch', 'dinner', 'snacks'];

export default function WeeklyPlannerPage() {
  const {
    mealPlan,
    savedRecipes,
    pantry,
    addPlannedMeal,
    removePlannedMeal,
    movePlannedMeal,
    togglePlannedMealCompleted,
    addMissingToShoppingList,
    showToast,
  } = useAppStore();

  const [selectedDay, setSelectedDay] = useState<DayOfWeek>('Monday');
  const [selectedSlot, setSelectedSlot] = useState<MealSlotType>('lunch');
  const [selectedSavedSig, setSelectedSavedSig] = useState('');
  const [customMealName, setCustomMealName] = useState('');
  const [cookingTarget, setCookingTarget] = useState<{
    recipe: RecipeCandidate;
    videoId?: string;
  } | null>(null);
  const [copyFromDay, setCopyFromDay] = useState<DayOfWeek | ''>('');

  const handleCopyDay = (targetDay: DayOfWeek) => {
    if (!copyFromDay || copyFromDay === targetDay) return;
    const sourceMeals = mealPlan.filter((m) => m.day === copyFromDay);
    for (const m of sourceMeals) {
      addPlannedMeal({
        day: targetDay,
        slot: m.slot,
        recipeName: m.recipeName,
        recipeSignature: m.recipeSignature,
        candidate: m.candidate,
      });
    }
    showToast(`Copied ${sourceMeals.length} meal(s) from ${copyFromDay} to ${targetDay}.`);
    setCopyFromDay('');
  };

  const handleAddMeal = (e: React.FormEvent) => {
    e.preventDefault();
    const saved = savedRecipes.find((r) => r.signature === selectedSavedSig);
    if (saved) {
      addPlannedMeal({
        day: selectedDay,
        slot: selectedSlot,
        recipeName: saved.candidate.name,
        recipeSignature: saved.signature,
        candidate: saved.candidate,
      });
      setSelectedSavedSig('');
      return;
    }
    if (customMealName.trim()) {
      addPlannedMeal({
        day: selectedDay,
        slot: selectedSlot,
        recipeName: customMealName.trim(),
      });
      setCustomMealName('');
    }
  };

  // Compute available vs missing ingredients across planned meals
  const pantryGap = useMemo(() => {
    const pantryMap = new Map(pantry.map((p) => [p.ingredientId, p]));
    const needed = new Map<
      string,
      { ingredientId: string; name: string; required: number; unit: string }
    >();

    for (const meal of mealPlan) {
      if (meal.completed || !meal.candidate) continue;
      for (const ing of meal.candidate.ingredients) {
        const res = resolveIngredientAlias(ing.ingredientName);
        if (res.status !== 'matched') continue;
        const id = res.ingredient.id;
        const prev = needed.get(id);
        needed.set(id, {
          ingredientId: id,
          name: res.ingredient.name,
          required: Number(((prev?.required ?? 0) + ing.quantity).toFixed(3)),
          unit: res.ingredient.defaultUnit,
        });
      }
    }

    const available: string[] = [];
    const missing: {
      ingredientId: string;
      name: string;
      quantity: number;
      unit: string;
    }[] = [];

    for (const item of needed.values()) {
      const p = pantryMap.get(item.ingredientId);
      if (p && p.quantity >= item.required) {
        available.push(item.name);
      } else {
        const short = p
          ? Number((item.required - p.quantity).toFixed(3))
          : item.required;
        missing.push({
          ingredientId: item.ingredientId,
          name: item.name,
          quantity: short,
          unit: item.unit,
        });
      }
    }

    return { available, missing };
  }, [mealPlan, pantry]);

  return (
    <div className="min-h-screen bg-[var(--bg-ivory)] pb-24 text-[var(--text-charcoal)] md:pb-8">
      <AppNavbar />

      <main id="main" className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-editorial text-3xl text-[var(--text-charcoal)]">
              Weekly Meal Planner
            </h1>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Plan Monday–Sunday meals using saved recipes and check what your pantry needs.
            </p>
          </div>
          <Link
            href="/app"
            className="rounded-xl bg-[var(--primary-forest)] px-4 py-2 text-xs font-semibold text-white"
          >
            Generate new recipe
          </Link>
        </div>

        {/* Add Meal Form */}
        <form
          onSubmit={handleAddMeal}
          className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-xs sm:grid-cols-12"
        >
          <select
            value={selectedDay}
            onChange={(e) => setSelectedDay(e.target.value as DayOfWeek)}
            aria-label="Day of week"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2.5 text-xs sm:col-span-2"
          >
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            value={selectedSlot}
            onChange={(e) => setSelectedSlot(e.target.value as MealSlotType)}
            aria-label="Meal slot"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2.5 text-xs capitalize sm:col-span-2"
          >
            {SLOTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={selectedSavedSig}
            onChange={(e) => setSelectedSavedSig(e.target.value)}
            aria-label="Choose saved recipe"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2.5 text-xs sm:col-span-4"
          >
            <option value="">-- Pick a saved recipe --</option>
            {savedRecipes.map((r) => (
              <option key={r.id} value={r.signature}>
                {r.candidate.name}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={customMealName}
            onChange={(e) => setCustomMealName(e.target.value)}
            placeholder="Or type a meal name..."
            disabled={Boolean(selectedSavedSig)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2.5 text-xs disabled:opacity-50 sm:col-span-3"
          />

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-[var(--primary-forest)] px-3 py-2.5 text-xs font-semibold text-white sm:col-span-1"
          >
            <Plus className="h-4 w-4" />
            <span className="sm:hidden">Add meal</span>
          </button>
        </form>

        {/* Pantry Connection Summary */}
        {(pantryGap.available.length > 0 || pantryGap.missing.length > 0) && (
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-[var(--text-charcoal)]">
                Pantry Check for Planned Meals
              </h2>
              {pantryGap.missing.length > 0 && (
                <button
                  type="button"
                  onClick={() => addMissingToShoppingList(pantryGap.missing)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-turmeric)] px-3.5 py-2 text-xs font-semibold text-white"
                >
                  <ShoppingCart className="h-3.5 w-3.5" />
                  <span>Add {pantryGap.missing.length} missing to Shopping List</span>
                </button>
              )}
            </div>
            <div className="mt-3 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
              <div>
                <span className="font-semibold text-[var(--badge-passed-text)]">
                  Available in pantry ({pantryGap.available.length}):
                </span>
                <p className="mt-1 text-[var(--text-muted)]">
                  {pantryGap.available.join(', ') || 'None'}
                </p>
              </div>
              <div>
                <span className="font-semibold text-[var(--badge-warn-text)]">
                  Missing or short ({pantryGap.missing.length}):
                </span>
                <p className="mt-1 text-[var(--text-muted)]">
                  {pantryGap.missing
                    .map((m) => `${m.name} (${m.quantity} ${m.unit})`)
                    .join(', ') || 'Nothing missing!'}
                </p>
              </div>
            </div>
          </section>
        )}

        {/* Weekly Grid */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {DAYS.map((day) => {
            const dayMeals = mealPlan.filter((m) => m.day === day);
            return (
              <section
                key={day}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 shadow-xs"
              >
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5">
                  <h2 className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-charcoal)]">
                    <CalendarDays className="h-4 w-4 text-[var(--primary-forest)]" />
                    <span>{day}</span>
                  </h2>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {dayMeals.length} planned
                  </span>
                </div>

                {dayMeals.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                    No meals planned
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2.5">
                    {dayMeals.map((meal) => (
                      <li
                        key={meal.id}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold uppercase tracking-wide text-[var(--accent-turmeric)]">
                            {meal.slot}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => togglePlannedMealCompleted(meal.id)}
                              className={`rounded p-1 ${
                                meal.completed
                                  ? 'bg-[var(--badge-passed-bg)] text-[var(--badge-passed-text)]'
                                  : 'text-[var(--text-muted)]'
                              }`}
                              aria-label="Mark meal completed"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removePlannedMeal(meal.id)}
                              className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--badge-danger-text)]"
                              aria-label="Remove meal"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <p
                          className={`mt-1 font-medium ${
                            meal.completed
                              ? 'line-through text-[var(--text-muted)]'
                              : 'text-[var(--text-charcoal)]'
                          }`}
                        >
                          {meal.recipeName}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] text-[var(--text-muted)]">
                              Move:
                            </span>
                            <select
                              value={meal.day}
                              onChange={(e) =>
                                movePlannedMeal(
                                  meal.id,
                                  e.target.value as DayOfWeek,
                                  meal.slot
                                )
                              }
                              aria-label={`Move ${meal.recipeName} to another day`}
                              className="rounded border border-[var(--border-subtle)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px]"
                            >
                              {DAYS.map((d) => (
                                <option key={d} value={d}>
                                  {d.slice(0, 3)}
                                </option>
                              ))}
                            </select>
                          </div>

                          {meal.candidate && (
                            <button
                              type="button"
                              onClick={() => {
                                const savedVideo = meal.recipeSignature
                                  ? savedRecipes.find(
                                      (r) => r.signature === meal.recipeSignature
                                    )?.video?.videoId
                                  : undefined;
                                setCookingTarget({
                                  recipe: meal.candidate!,
                                  videoId: savedVideo,
                                });
                              }}
                              aria-label={`Cook ${meal.recipeName}`}
                              className="inline-flex min-h-[28px] items-center gap-1 rounded-lg bg-[var(--primary-forest)] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[var(--primary-forest-dark)]"
                            >
                              <Play className="h-3 w-3" aria-hidden="true" />
                              <span>Cook</span>
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                {mealPlan.some((m) => m.day !== day) && (
                  <div className="mt-3 flex items-center justify-end gap-1.5 border-t border-[var(--border-subtle)] pt-2">
                    <Copy className="h-3 w-3 text-[var(--text-muted)]" aria-hidden="true" />
                    <select
                      value={copyFromDay}
                      onChange={(e) => {
                        const src = e.target.value as DayOfWeek;
                        setCopyFromDay(src);
                        if (src) handleCopyDay(day);
                      }}
                      aria-label={`Copy meals from another day into ${day}`}
                      className="rounded border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]"
                    >
                      <option value="">Copy from day…</option>
                      {DAYS.filter(
                        (d) => d !== day && mealPlan.some((m) => m.day === d)
                      ).map((d) => (
                        <option key={d} value={d}>
                          Copy {d.slice(0, 3)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </main>

      <CookingModeModal
        open={Boolean(cookingTarget)}
        recipe={cookingTarget?.recipe ?? null}
        videoId={cookingTarget?.videoId}
        onClose={() => setCookingTarget(null)}
      />
    </div>
  );
}
