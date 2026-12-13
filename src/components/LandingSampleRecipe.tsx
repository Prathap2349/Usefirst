'use client';

import { useState } from 'react';
import { CURATED_FALLBACK_RECIPES } from '@/lib/recipes/fallbacks';
import { useAppStore } from '@/components/AppStoreProvider';
import { getLocalizedIngredientName, INGREDIENT_BY_ID } from '@/lib/ingredients/dictionary';
import { TranslationKey } from '@/lib/i18n/types';

export function LandingSampleRecipe() {
  const { uiLanguage, t } = useAppStore();
  const [open, setOpen] = useState(false);
  const sample = CURATED_FALLBACK_RECIPES[0];

  return (
    <div className="rounded-2xl border border-black/10 bg-black/[0.02] p-5 dark:border-white/15 dark:bg-white/[0.03]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#C97A1E]">
            {sample.name}
          </p>
          <p className="mt-1 text-sm font-medium text-[#111512] dark:text-white">
            {t('common.minutes', { count: sample.cookingMinutes })} · {t('common.servings', { count: sample.servings })}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex min-h-[44px] items-center rounded-full border border-black/15 px-4 py-2 text-xs font-semibold text-[#111512] transition hover:bg-black/5 dark:border-white/25 dark:text-white dark:hover:bg-white/10"
        >
          {open ? t('common.close') : t('common.details')}
        </button>
      </div>

      {open && (
        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-black/10 pt-4 text-xs sm:grid-cols-2 dark:border-white/10">
          <div>
            <p className="font-semibold text-[#111512] dark:text-white">
              {t('results.ingredientsNeeded', { count: sample.ingredients.length })}
            </p>
            <ul className="mt-2 space-y-1 text-[#4A524C] dark:text-white/80">
              {sample.ingredients.map((ing, idx) => {
                const info = INGREDIENT_BY_ID.get(ing.ingredientName);
                const name = info
                  ? getLocalizedIngredientName(info, uiLanguage)
                  : ing.ingredientName.replace(/_/g, ' ');
                return (
                  <li key={idx}>
                    {name}: {ing.quantity} {t(`unit.${ing.unit}` as TranslationKey)}
                  </li>
                );
              })}
            </ul>
          </div>
          <div>
            <p className="font-semibold text-[#111512] dark:text-white">
              {t('results.stepsCount', { count: sample.steps.length })}
            </p>
            <ol className="mt-2 list-decimal space-y-1 pl-4 text-[#4A524C] dark:text-white/80">
              {sample.steps.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}
