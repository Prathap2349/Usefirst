'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Play,
  Plus,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { AppNavbar } from '@/components/AppNavbar';
import { useAppStore } from '@/components/AppStoreProvider';
import { CookingModeModal } from '@/components/CookingModeModal';
import {
  getLocalizedIngredientName,
  resolveIngredientAlias,
} from '@/lib/ingredients/dictionary';
import { suggestWeeklyPlan } from '@/lib/recipes/plannerSuggestions';
import { DayOfWeek, MealSlotType, PlannedMeal, RecipeCandidate } from '@/lib/types';
import { TranslationKey } from '@/lib/i18n/types';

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

function getTodayDayOfWeek(): DayOfWeek {
  const idx = new Date().getDay();
  return DAYS[idx === 0 ? 6 : idx - 1];
}

export default function WeeklyPlannerPage() {
  const {
    uiLanguage,
    t,
    mealPlan,
    savedRecipes,
    history,
    pantry,
    addPlannedMeal,
    removePlannedMeal,
    movePlannedMeal,
    togglePlannedMealCompleted,
    addMissingToShoppingList,
    showToast,
  } = useAppStore();

  const todayDay = useMemo(() => getTodayDayOfWeek(), []);
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(todayDay);
  const [selectedSlot, setSelectedSlot] = useState<MealSlotType>('lunch');
  const [selectedSavedSig, setSelectedSavedSig] = useState('');
  const [customMealName, setCustomMealName] = useState('');
  const [draggedMealId, setDraggedMealId] = useState<string | null>(null);
  const [openMobileDays, setOpenMobileDays] = useState<Record<string, boolean>>(() => ({
    [todayDay]: true,
  }));
  const [cookingTarget, setCookingTarget] = useState<{
    recipe: RecipeCandidate;
    videoId?: string;
  } | null>(null);
  const [copyFromDay, setCopyFromDay] = useState<DayOfWeek | ''>('');

  const addSavedSelectRef = useRef<HTMLSelectElement | null>(null);

  const handleSelectCellToAdd = (day: DayOfWeek, slot: MealSlotType) => {
    setSelectedDay(day);
    setSelectedSlot(slot);
    addSavedSelectRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    addSavedSelectRef.current?.focus();
  };

  const handleAutoFillWeek = () => {
    const suggestions = suggestWeeklyPlan({
      savedRecipes,
      history,
      pantry,
      existingPlan: mealPlan,
    });
    if (suggestions.length === 0) {
      showToast(t('dash.noSavedYet'));
      return;
    }
    for (const s of suggestions) {
      addPlannedMeal({
        day: s.day,
        slot: s.slot,
        recipeName: s.recipeName,
        recipeSignature: s.recipeSignature,
        candidate: s.candidate,
      });
    }
    showToast(`${suggestions.length} ✓`);
  };

  const handleCopyDay = (targetDay: DayOfWeek, sourceDay: DayOfWeek) => {
    if (!sourceDay || sourceDay === targetDay) return;
    const sourceMeals = mealPlan.filter((m) => m.day === sourceDay);
    for (const m of sourceMeals) {
      addPlannedMeal({
        day: targetDay,
        slot: m.slot,
        recipeName: m.recipeName,
        recipeSignature: m.recipeSignature,
        candidate: m.candidate,
      });
    }
    showToast(`${sourceMeals.length} ✓`);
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
          name: getLocalizedIngredientName(res.ingredient, uiLanguage),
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
        const gap = p ? Math.max(1, item.required - p.quantity) : item.required;
        missing.push({
          ingredientId: item.ingredientId,
          name: item.name,
          quantity: Number(gap.toFixed(2)),
          unit: item.unit,
        });
      }
    }

    return { available, missing };
  }, [mealPlan, pantry, uiLanguage]);

  const handleDuplicateMeal = (meal: PlannedMeal) => {
    addPlannedMeal({
      day: meal.day,
      slot: meal.slot,
      recipeName: meal.recipeName,
      recipeSignature: meal.recipeSignature,
      candidate: meal.candidate,
    });
    showToast(`${meal.recipeName} ✓`);
  };

  const handleClearDay = (day: DayOfWeek) => {
    const dayMeals = mealPlan.filter((m) => m.day === day);
    if (dayMeals.length === 0) return;
    for (const m of dayMeals) {
      removePlannedMeal(m.id);
    }
    showToast(`${dayMeals.length} ✓`);
  };

  const completedCount = useMemo(
    () => mealPlan.filter((m) => m.completed).length,
    [mealPlan]
  );

  const renderMealItem = (meal: PlannedMeal) => (
    <li
      key={meal.id}
      draggable
      onDragStart={() => setDraggedMealId(meal.id)}
      onDragEnd={() => setDraggedMealId(null)}
      className="cursor-grab border-l-2 border-[var(--primary-forest)] py-1.5 pl-2.5 text-xs active:cursor-grabbing"
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={`font-medium leading-snug ${
            meal.completed
              ? 'line-through text-[var(--text-muted)]'
              : 'text-[var(--text-charcoal)]'
          }`}
        >
          {meal.recipeName}
        </span>
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={() => togglePlannedMealCompleted(meal.id)}
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg ${
              meal.completed
                ? 'text-[var(--link-forest)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-charcoal)]'
            }`}
            aria-label={`${t('common.confirm')} ${meal.recipeName}`}
          >
            <Check className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => handleDuplicateMeal(meal)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-charcoal)]"
            aria-label={`${t('common.copy')} ${meal.recipeName}`}
            title={t('common.copy')}
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => removePlannedMeal(meal.id)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--badge-danger-text)]"
            aria-label={`${t('common.remove')} ${meal.recipeName}`}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-1 flex flex-wrap items-center gap-2">
        <select
          value={meal.day}
          onChange={(e) =>
            movePlannedMeal(meal.id, e.target.value as DayOfWeek, meal.slot)
          }
          aria-label={`${t('planner.dayHeader')} - ${meal.recipeName}`}
          className="uf-select h-[36px] min-h-[36px] px-2 text-xs leading-[34px]"
        >
          {DAYS.map((d) => (
            <option key={d} value={d}>
              {t(`planner.day.${d}` as TranslationKey)}
            </option>
          ))}
        </select>

        {meal.candidate && (
          <button
            type="button"
            onClick={() => {
              const savedVideo = meal.recipeSignature
                ? savedRecipes.find((r) => r.signature === meal.recipeSignature)
                    ?.video?.videoId
                : undefined;
              setCookingTarget({
                recipe: meal.candidate!,
                videoId: savedVideo,
              });
            }}
            aria-label={`${t('common.cook')} ${meal.recipeName}`}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-lg bg-[var(--accent-turmeric)] px-3 text-xs font-semibold text-white hover:opacity-95"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('common.cook')}</span>
          </button>
        )}
      </div>
    </li>
  );

  return (
    <div className="min-h-screen bg-[var(--bg-ivory)] pb-24 text-[var(--text-charcoal)] md:pb-10">
      <AppNavbar />

      <main id="main" className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
          <div>
            <h1 className="font-editorial text-3xl text-[var(--text-charcoal)] sm:text-4xl">
              {t('planner.title')}
            </h1>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {t('planner.subtitle')}
              {mealPlan.length > 0 && (
                <span className="ml-2 font-medium text-[var(--link-forest)]">
                  · {t('planner.completedCount', { done: completedCount, total: mealPlan.length })}
                </span>
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleAutoFillWeek}
              className="inline-flex min-h-[44px] items-center rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold text-[var(--link-forest)] hover:bg-[var(--bg-warm)]"
            >
              {t('planner.autoFill')}
            </button>
            <Link
              href="/app"
              className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--primary-forest)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--primary-forest-dark)]"
            >
              {t('planner.generateNew')}
            </Link>
          </div>
        </div>

        {/* Add Meal Form */}
        <form
          onSubmit={handleAddMeal}
          className="uf-panel-muted grid grid-cols-1 gap-3 sm:grid-cols-12"
        >
          <select
            value={selectedDay}
            onChange={(e) => setSelectedDay(e.target.value as DayOfWeek)}
            aria-label={t('planner.dayHeader')}
            className="uf-select text-xs sm:col-span-2"
          >
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {t(`planner.day.${d}` as TranslationKey)}
              </option>
            ))}
          </select>

          <select
            value={selectedSlot}
            onChange={(e) => setSelectedSlot(e.target.value as MealSlotType)}
            aria-label={t('results.planMeal')}
            className="uf-select text-xs sm:col-span-2"
          >
            {SLOTS.map((s) => (
              <option key={s} value={s}>
                {t(`planner.slot.${s}` as TranslationKey)}
              </option>
            ))}
          </select>

          <select
            ref={addSavedSelectRef}
            value={selectedSavedSig}
            onChange={(e) => setSelectedSavedSig(e.target.value)}
            aria-label={t('planner.pickSaved')}
            className="uf-select text-xs sm:col-span-4"
          >
            <option value="">{t('planner.pickSaved')}</option>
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
            placeholder={t('planner.typeMealName')}
            disabled={Boolean(selectedSavedSig)}
            className="uf-input text-xs disabled:opacity-50 sm:col-span-3"
          />

          <button
            type="submit"
            aria-label={t('planner.addMeal')}
            className="uf-btn uf-btn-primary text-xs sm:col-span-1"
          >
            <Plus className="h-4 w-4" />
            <span className="sm:hidden">{t('planner.addMeal')}</span>
          </button>
        </form>

        {/* Pantry Connection Summary */}
        {(pantryGap.available.length > 0 || pantryGap.missing.length > 0) && (
          <section className="uf-panel-muted">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-[var(--text-charcoal)]">
                {t('planner.pantryCheck')}
              </h2>
              {pantryGap.missing.length > 0 && (
                <button
                  type="button"
                  onClick={() => addMissingToShoppingList(pantryGap.missing)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent-turmeric)] px-4 py-2 text-xs font-semibold text-white"
                >
                  <ShoppingCart className="h-3.5 w-3.5" />
                  <span>{t('results.addMissingShopping', { count: pantryGap.missing.length })}</span>
                </button>
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-6 text-xs">
              <div>
                <span className="font-semibold text-[var(--link-forest)]">
                  {t('planner.readyInPantry')}{' '}
                </span>
                <span className="text-[var(--text-muted)]">
                  {pantryGap.available.length > 0
                    ? pantryGap.available.join(', ')
                    : t('planner.noneYet')}
                </span>
              </div>
              <div>
                <span className="font-semibold text-[var(--badge-warn-text)]">
                  {t('planner.needToBuy')}{' '}
                </span>
                <span className="text-[var(--text-muted)]">
                  {pantryGap.missing.length > 0
                    ? pantryGap.missing
                        .map((m) => `${m.name} (${m.quantity} ${t(`unit.${m.unit}` as TranslationKey)})`)
                        .join(', ')
                    : t('planner.nothingMissing')}
                </span>
              </div>
            </div>
          </section>
        )}

        {/* Desktop Table */}
        <div className="uf-panel hidden overflow-x-auto md:block">
          <table className="w-full border-separate border-spacing-0 text-left">
            <thead>
              <tr className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
                <th scope="col" className="w-40 border-b border-[var(--border-subtle)] py-3 pr-4 font-semibold">
                  {t('planner.dayHeader')}
                </th>
                {SLOTS.map((slot) => (
                  <th key={slot} scope="col" className="border-b border-[var(--border-subtle)] py-3 px-3 font-semibold">
                    {t(`planner.slot.${slot}` as TranslationKey)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {DAYS.map((day) => {
                const isToday = day === todayDay;
                const hasOtherDayMeals = mealPlan.some((m) => m.day !== day);
                const dayLabel = t(`planner.day.${day}` as TranslationKey);
                return (
                  <tr key={day}>
                    <th
                      scope="row"
                      className={`align-top text-sm font-semibold text-[var(--text-charcoal)] ${
                        isToday
                          ? 'rounded-l-[12px] border-y border-l border-[var(--border-subtle)] bg-[var(--surface)] py-5 pl-5 pr-4'
                          : 'border-b border-[var(--border-subtle)] py-4 pr-4'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span>{dayLabel}</span>
                        {isToday && (
                          <span className="rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide bg-[var(--badge-passed-bg)] text-[var(--link-forest)]">
                            {t('common.today')}
                          </span>
                        )}
                      </div>
                      {mealPlan.some((m) => m.day === day) && (
                        <button
                          type="button"
                          onClick={() => handleClearDay(day)}
                          className="mt-1 inline-flex min-h-[32px] items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] transition hover:text-[var(--badge-danger-text)]"
                          aria-label={`${t('planner.clearDay')} ${dayLabel}`}
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                          <span>{t('planner.clearDay')}</span>
                        </button>
                      )}
                      {hasOtherDayMeals && (
                        <div className="mt-2 flex items-center gap-1">
                          <Copy
                            className="h-3 w-3 shrink-0 text-[var(--text-muted)]"
                            aria-hidden="true"
                          />
                          <select
                            value={copyFromDay}
                            onChange={(e) => {
                              const src = e.target.value as DayOfWeek;
                              if (src) handleCopyDay(day, src);
                            }}
                            aria-label={`${t('planner.copyFrom')} ${dayLabel}`}
                            className="h-[44px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-2 py-2 text-xs font-normal text-[var(--text-muted)]"
                          >
                            <option value="">{t('planner.copyFrom')}</option>
                            {DAYS.filter(
                              (d) =>
                                d !== day && mealPlan.some((m) => m.day === d)
                            ).map((d) => (
                              <option key={d} value={d}>
                                {t(`planner.day.${d}` as TranslationKey)}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </th>

                    {SLOTS.map((slot, slotIdx) => {
                      const slotMeals = mealPlan.filter(
                        (m) => m.day === day && m.slot === slot
                      );
                      const isLastSlot = slotIdx === SLOTS.length - 1;
                      return (
                        <td
                          key={slot}
                          onDragOver={(e) => {
                            if (draggedMealId) e.preventDefault();
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            if (!draggedMealId) return;
                            const dragged = mealPlan.find(
                              (m) => m.id === draggedMealId
                            );
                            if (dragged) {
                              movePlannedMeal(dragged.id, day, slot);
                            }
                            setDraggedMealId(null);
                          }}
                          className={`min-w-[160px] align-top ${
                            isToday
                              ? `border-y border-[var(--border-subtle)] bg-[var(--surface)] py-5 px-3 ${
                                  isLastSlot
                                    ? 'rounded-r-[12px] border-r pr-5'
                                    : ''
                                }`
                              : 'border-b border-[var(--border-subtle)] px-3 py-3'
                          }`}
                        >
                          {slotMeals.length > 0 && (
                            <ul className="space-y-2">
                              {slotMeals.map(renderMealItem)}
                            </ul>
                          )}
                          <button
                            type="button"
                            onClick={() => handleSelectCellToAdd(day, slot)}
                            className="mt-1 inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2 text-xs font-medium text-[var(--text-muted)] transition hover:text-[var(--link-forest)]"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{t('common.add')}</span>
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile: Stacked Days */}
        <div className="border-t border-b border-[var(--border-subtle)] py-1 md:hidden">
          {DAYS.map((day) => {
            const isToday = day === todayDay;
            const isOpen = Boolean(openMobileDays[day]);
            const dayMeals = mealPlan.filter((m) => m.day === day);
            const dayLabel = t(`planner.day.${day}` as TranslationKey);
            return (
              <section
                key={day}
                className={
                  isToday
                    ? 'uf-card my-2'
                    : 'border-b border-[var(--border-subtle)] last:border-b-0'
                }
              >
                <button
                  type="button"
                  onClick={() =>
                    setOpenMobileDays((prev) => ({ ...prev, [day]: !isOpen }))
                  }
                  aria-expanded={isOpen}
                  className="flex min-h-[48px] w-full items-center justify-between px-2 py-3 text-left"
                >
                  <span className="flex items-center gap-2 text-sm font-semibold text-[var(--text-charcoal)]">
                    {isOpen ? (
                      <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
                    )}
                    <span>{dayLabel}</span>
                    {isToday && (
                      <span className="rounded bg-[var(--badge-passed-bg)] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--link-forest)]">
                        {t('common.today')}
                      </span>
                    )}
                  </span>
                  {dayMeals.length > 0 && (
                    <span className="text-xs text-[var(--text-muted)]">
                      {dayMeals.length}
                    </span>
                  )}
                </button>

                {isOpen && (
                  <div className="space-y-4 px-2 pb-4">
                    {SLOTS.map((slot) => {
                      const slotMeals = dayMeals.filter((m) => m.slot === slot);
                      return (
                        <div
                          key={slot}
                          className="border-t border-[var(--border-subtle)] pt-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                              {t(`planner.slot.${slot}` as TranslationKey)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleSelectCellToAdd(day, slot)}
                              className="inline-flex min-h-[44px] items-center gap-1 px-2 text-xs font-medium text-[var(--link-forest)]"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>{t('common.add')}</span>
                            </button>
                          </div>
                          {slotMeals.length > 0 && (
                            <ul className="space-y-2">
                              {slotMeals.map(renderMealItem)}
                            </ul>
                          )}
                        </div>
                      );
                    })}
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
