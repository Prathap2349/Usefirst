'use client';

import { useState } from 'react';
import { CURATED_FALLBACK_RECIPES } from '@/lib/recipes/fallbacks';

export function LandingSampleRecipe() {
  const [open, setOpen] = useState(false);
  const sample = CURATED_FALLBACK_RECIPES[0];

  return (
    <div className="rounded-2xl border border-black/10 bg-black/[0.02] p-5 dark:border-white/15 dark:bg-white/[0.03]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#C97A1E]">
            Instant sample recipe
          </p>
          <p className="mt-1 text-sm font-medium text-[#111512] dark:text-white">
            Try {sample.name} ({sample.cookingMinutes} min, {sample.servings} servings) — no sign-up or API call needed.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex min-h-[40px] items-center rounded-full border border-black/15 px-4 py-2 text-xs font-semibold text-[#111512] transition hover:bg-black/5 dark:border-white/25 dark:text-white dark:hover:bg-white/10"
        >
          {open ? 'Hide sample recipe' : 'View sample recipe'}
        </button>
      </div>

      {open && (
        <div className="mt-4 grid grid-cols-1 gap-4 border-t border-black/10 pt-4 text-xs sm:grid-cols-2 dark:border-white/10">
          <div>
            <p className="font-semibold text-[#111512] dark:text-white">
              Ingredients ({sample.servings} servings)
            </p>
            <ul className="mt-2 space-y-1 text-[#4A524C] dark:text-white/80">
              {sample.ingredients.map((ing, idx) => (
                <li key={idx} className="capitalize">
                  {ing.ingredientName.replace(/_/g, ' ')}: {ing.quantity} {ing.unit}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-semibold text-[#111512] dark:text-white">Steps</p>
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
