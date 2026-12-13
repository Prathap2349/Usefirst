'use client';

import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Clock,
  Flame,
  Info,
  ShieldAlert,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { MasalaBoxEditor } from '@/components/MasalaBoxEditor';
import { DEFAULT_MASALA_BOX_IDS } from '@/lib/storage/defaults';
import {
  ALLERGEN_LABELS,
  INGREDIENT_BY_ID,
  searchIngredients,
  SUPPORTED_EQUIPMENT,
} from '@/lib/ingredients/dictionary';
import {
  AllergenTag,
  CookingPreferences,
  CuisinePreference,
  DietPreference,
  MealCategory,
} from '@/lib/types';

interface PreferencesSectionProps {
  preferences: CookingPreferences;
  onChange: (next: CookingPreferences) => void;
}

const DIET_OPTIONS: {
  value: DietPreference;
  label: string;
  desc: string;
}[] = [
  {
    value: 'vegetarian',
    label: 'Vegetarian',
    desc: 'Excludes meat, fish, and eggs.',
  },
  {
    value: 'egg',
    label: 'Egg',
    desc: 'Allows eggs; excludes meat and fish.',
  },
  {
    value: 'non_vegetarian',
    label: 'Non-vegetarian',
    desc: 'Allows meat, fish, and eggs unless excluded.',
  },
];

const ALLERGEN_KEYS = Object.keys(ALLERGEN_LABELS) as AllergenTag[];

export function PreferencesSection({
  preferences,
  onChange,
}: PreferencesSectionProps) {
  const [avoidQuery, setAvoidQuery] = useState('');
  const [equipmentOpen, setEquipmentOpen] = useState(false);
  const avoidMatches = useMemo(() => {
    if (!avoidQuery.trim()) return [];
    return searchIngredients(avoidQuery).matches.filter(
      (ing) => !preferences.excludedIngredientIds.includes(ing.id)
    );
  }, [avoidQuery, preferences.excludedIngredientIds]);

  const toggleAllergy = (tag: AllergenTag) => {
    const exists = preferences.allergies.includes(tag);
    onChange({
      ...preferences,
      allergies: exists
        ? preferences.allergies.filter((a) => a !== tag)
        : [...preferences.allergies, tag],
    });
  };

  const toggleEquipment = (eq: string) => {
    const current = preferences.availableEquipment ?? [
      'pan',
      'kadai',
      'pressure_cooker',
      'pot',
    ];
    const exists = current.includes(eq);
    onChange({
      ...preferences,
      availableEquipment: exists
        ? current.filter((x) => x !== eq)
        : [...current, eq],
    });
  };

  const addExcluded = (id: string) => {
    if (!preferences.excludedIngredientIds.includes(id)) {
      onChange({
        ...preferences,
        excludedIngredientIds: [...preferences.excludedIngredientIds, id],
      });
    }
    setAvoidQuery('');
  };

  const removeExcluded = (id: string) => {
    onChange({
      ...preferences,
      excludedIngredientIds: preferences.excludedIngredientIds.filter(
        (x) => x !== id
      ),
    });
  };

  const selectedEquipment = preferences.availableEquipment ?? [
    'pan',
    'kadai',
    'pressure_cooker',
    'pot',
  ];

  return (
    <section
      aria-labelledby="preferences-heading"
      className="uf-panel"
    >
      <h2
        id="preferences-heading"
        className="text-lg font-semibold text-[var(--text-charcoal)]"
      >
        2. Cooking preferences &amp; restrictions
      </h2>
      <p className="mt-1 text-xs text-[var(--text-muted)]">
        Enforced strictly by our backend engine. Free-text prompts cannot override these rules.
      </p>

      <div className="mt-6 space-y-6">
        {/* Diet */}
        <div>
          <span className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Diet preference
          </span>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {DIET_OPTIONS.map((opt) => {
              const active = preferences.diet === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChange({ ...preferences, diet: opt.value })}
                  className={`rounded-[10px] border p-3 text-left transition ${
                    active
                      ? 'border-[var(--primary-forest)] bg-[var(--sage-soft)] ring-1 ring-[var(--primary-forest)]'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:bg-[var(--bg-warm)]'
                  }`}
                >
                  <div className="text-sm font-medium text-[var(--text-charcoal)]">
                    {opt.label}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                    {opt.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Allergies */}
        <div>
          <div className="flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5 text-[var(--badge-danger-text)]" aria-hidden="true" />
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Allergies to exclude
            </span>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {ALLERGEN_KEYS.map((tag) => {
              const active = preferences.allergies.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleAllergy(tag)}
                  aria-pressed={active}
                  className={`min-h-[36px] rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'border-[var(--badge-danger-border)] bg-[var(--badge-danger-bg)] text-[var(--badge-danger-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]'
                  }`}
                >
                  {ALLERGEN_LABELS[tag]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Avoid Ingredients */}
        <div className="relative">
          <label
            htmlFor="avoid-ingredients-input"
            className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]"
          >
            Avoid specific ingredients (optional)
          </label>
          <input
            id="avoid-ingredients-input"
            type="text"
            value={avoidQuery}
            onChange={(e) => setAvoidQuery(e.target.value)}
            placeholder="Type an ingredient to exclude (e.g. Brinjal, Garlic)..."
            className="uf-input mt-2 w-full placeholder:text-[var(--text-muted)] focus:outline-none"
          />

          {avoidMatches.length > 0 && (
            <ul className="absolute z-20 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] shadow-lg">
              {avoidMatches.slice(0, 6).map((ing) => (
                <li key={ing.id}>
                  <button
                    type="button"
                    onClick={() => addExcluded(ing.id)}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-[var(--bg-warm)]"
                  >
                    <span className="font-medium text-[var(--text-charcoal)]">
                      {ing.name} ({ing.nameTa})
                    </span>
                    <span className="text-[var(--text-muted)]">Exclude</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {preferences.excludedIngredientIds.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {preferences.excludedIngredientIds.map((id) => {
                const info = INGREDIENT_BY_ID.get(id);
                return (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-warm)] px-2.5 py-1 text-xs font-medium text-[var(--text-charcoal)]"
                  >
                    <span>{info?.name ?? id}</span>
                    <button
                      type="button"
                      onClick={() => removeExcluded(id)}
                      className="rounded-full p-0.5 text-[var(--text-muted)] hover:text-[var(--badge-danger-text)]"
                      aria-label={`Remove excluded ingredient ${info?.name ?? id}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* Max time & Burners (stacked cleanly to prevent label collision) */}
        <div className="space-y-5">
          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="max-cooking-time"
                className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]"
              >
                <Clock className="h-3.5 w-3.5 text-[var(--primary-forest)]" aria-hidden="true" />
                <span>Max cooking time</span>
              </label>
              <span className="text-sm font-semibold text-[var(--primary-forest)]">
                {preferences.maxCookingMinutes} min
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[10, 20, 30, 45].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() =>
                    onChange({ ...preferences, maxCookingMinutes: m })
                  }
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                    preferences.maxCookingMinutes === m
                      ? 'border-[var(--primary-forest)] bg-[var(--badge-passed-bg)] text-[var(--badge-passed-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-ivory)] text-[var(--text-muted)]'
                  }`}
                >
                  {m} min
                </button>
              ))}
            </div>
            <input
              id="max-cooking-time"
              type="range"
              min={10}
              max={90}
              step={5}
              value={preferences.maxCookingMinutes}
              onChange={(e) =>
                onChange({
                  ...preferences,
                  maxCookingMinutes: Number(e.target.value),
                })
              }
              className="mt-2.5 w-full accent-[var(--primary-forest)]"
            />
            <div className="mt-1 flex justify-between text-[11px] text-[var(--text-muted)]">
              <span>10 min</span>
              <span>45 min</span>
              <span>90 min</span>
            </div>
          </div>

          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              <Flame className="h-3.5 w-3.5 text-[var(--accent-turmeric)]" aria-hidden="true" />
              <span>Available burners</span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {[1, 2, 3, 4].map((count) => {
                const active = preferences.availableBurners === count;
                return (
                  <button
                    key={count}
                    type="button"
                    onClick={() =>
                      onChange({ ...preferences, availableBurners: count })
                    }
                    className={`whitespace-nowrap rounded-xl border px-3 py-2.5 text-xs font-medium transition ${
                      active
                        ? 'border-[var(--primary-forest)] bg-[var(--primary-forest)] text-white'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-ivory)] text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]'
                    }`}
                  >
                    {count} {count === 1 ? 'burner' : 'burners'}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Family Meal Mode (Default Serving Scale) */}
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            <Users className="h-3.5 w-3.5 text-[var(--primary-forest)]" aria-hidden="true" />
            <span>Family meal size (display scale)</span>
          </div>
          <div className="mt-2.5 grid grid-cols-4 gap-2">
            {[1, 2, 4, 6].map((srv) => {
              const current = preferences.defaultServings ?? 2;
              const active = current === srv;
              return (
                <button
                  key={srv}
                  type="button"
                  onClick={() =>
                    onChange({ ...preferences, defaultServings: srv })
                  }
                  className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                    active
                      ? 'border-[var(--primary-forest)] bg-[var(--primary-forest)] text-white'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-ivory)] text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]'
                  }`}
                >
                  {srv} {srv === 1 ? 'serving' : 'servings'}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
            Recipes are checked at 2 servings and scaled to your family size in details and Cooking Mode.
          </p>
        </div>

        {/* Meal Category & Cuisine Style (optional) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="meal-category-select"
              className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]"
            >
              Meal category
            </label>
            <select
              id="meal-category-select"
              value={preferences.mealCategory ?? ''}
              onChange={(e) =>
                onChange({
                  ...preferences,
                  mealCategory: (e.target.value || undefined) as
                    | MealCategory
                    | undefined,
                })
              }
              className="mt-2 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2 text-xs text-[var(--text-charcoal)]"
            >
              <option value="">Any meal</option>
              <option value="breakfast">Breakfast</option>
              <option value="lunch">Lunch</option>
              <option value="dinner">Dinner</option>
              <option value="snacks">Snacks</option>
              <option value="desserts">Desserts</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="cuisine-style-select"
              className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]"
            >
              Cuisine preference
            </label>
            <select
              id="cuisine-style-select"
              value={preferences.cuisine ?? 'general_indian'}
              onChange={(e) =>
                onChange({
                  ...preferences,
                  cuisine: e.target.value as CuisinePreference,
                })
              }
              className="mt-2 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2 text-xs text-[var(--text-charcoal)]"
            >
              <option value="general_indian">General Indian</option>
              <option value="south_indian">South Indian</option>
              <option value="tamil_home">Tamil-style home cooking</option>
              <option value="north_indian">North Indian</option>
            </select>
          </div>
        </div>

        {/* Available Equipment (collapsible) */}
        <div className="border-t border-[var(--border-subtle)] pt-4">
          <button
            type="button"
            onClick={() => setEquipmentOpen((v) => !v)}
            aria-expanded={equipmentOpen}
            className="flex min-h-[44px] w-full items-center justify-between gap-2 text-left"
          >
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              {equipmentOpen ? (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              )}
              <Utensils className="h-3.5 w-3.5 text-[var(--link-forest)]" aria-hidden="true" />
              <span>Available equipment</span>
            </span>
            <span className="text-xs font-medium text-[var(--link-forest)]">
              {selectedEquipment.length} selected
            </span>
          </button>
          {equipmentOpen && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {SUPPORTED_EQUIPMENT.map((eq) => {
                const active = selectedEquipment.includes(eq);
                return (
                  <button
                    key={eq}
                    type="button"
                    onClick={() => toggleEquipment(eq)}
                    aria-pressed={active}
                    className={`min-h-[44px] rounded-lg border px-3 py-1.5 text-xs capitalize transition ${
                      active
                        ? 'border-[var(--primary-forest)] bg-[var(--badge-passed-bg)] text-[var(--badge-passed-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-ivory)] text-[var(--text-muted)]'
                    }`}
                  >
                    {eq.replace('_', ' ')}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Staples setting */}
        <div className="border-t border-[var(--border-subtle)] pt-5">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={preferences.assumeStaples}
              onChange={(e) =>
                onChange({ ...preferences, assumeStaples: e.target.checked })
              }
              className="mt-0.5 h-4 w-4 rounded border-[var(--border-subtle)] accent-[var(--primary-forest)]"
            />
            <div>
              <span className="text-sm font-medium text-[var(--text-charcoal)]">
                I have basic staples: salt, oil and water.
              </span>
              <p className="mt-1 flex items-start gap-1.5 text-xs text-[var(--text-muted)]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--primary-forest)]" aria-hidden="true" />
                <span>
                  When enabled, these are assumed within allowances (cooking oil up to 30 ml, salt up to 10 g, water up to 500 ml) rather than present in your entered pantry.
                </span>
              </p>
            </div>
          </label>
        </div>

        {/* My masala box (collapsible) */}
        <MasalaBoxEditor
          collapsible
          selectedIds={preferences.masalaBox ?? DEFAULT_MASALA_BOX_IDS}
          onChange={(nextIds) =>
            onChange({ ...preferences, masalaBox: nextIds })
          }
        />
      </div>
    </section>
  );
}
