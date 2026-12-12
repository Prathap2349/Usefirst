'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Bookmark,
  Eye,
  Heart,
  Play,
  Search,
  Trash2,
  UtensilsCrossed,
  Video,
  X,
} from 'lucide-react';
import { AppNavbar } from '@/components/AppNavbar';
import { useAppStore } from '@/components/AppStoreProvider';
import { CookingModeModal } from '@/components/CookingModeModal';
import { WatchAndCook } from '@/components/WatchAndCook';
import { getRecipeVisual } from '@/lib/recipes/visuals';
import { validateRecipeCandidate } from '@/lib/validator/engine';
import { RecipeCandidate, SavedRecipeRecord } from '@/lib/types';

export default function SavedRecipesPage() {
  const {
    isOnline,
    pantry,
    preferences,
    savedRecipes,
    removeSavedRecipe,
    toggleFavouriteRecipe,
  } = useAppStore();
  const [query, setQuery] = useState('');
  const [favOnly, setFavOnly] = useState(false);
  const [cookableOnly, setCookableOnly] = useState(false);
  const [inspecting, setInspecting] = useState<SavedRecipeRecord | null>(null);
  const [cookingTarget, setCookingTarget] = useState<{
    recipe: RecipeCandidate;
    videoId?: string;
  } | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return savedRecipes.filter((rec) => {
      if (favOnly && !rec.isFavourite) return false;
      if (
        cookableOnly &&
        !validateRecipeCandidate(rec.candidate, pantry, preferences).passed
      ) {
        return false;
      }
      if (!q) return true;
      return (
        rec.candidate.name.toLowerCase().includes(q) ||
        rec.candidate.description.toLowerCase().includes(q)
      );
    });
  }, [cookableOnly, favOnly, pantry, preferences, query, savedRecipes]);

  return (
    <div className="min-h-screen bg-[var(--bg-ivory)] pb-24 text-[var(--text-charcoal)] md:pb-8">
      <AppNavbar />

      <main id="main" className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {!isOnline && (
          <div
            role="status"
            className="rounded-2xl border border-[var(--badge-warn-border)] bg-[var(--badge-warn-bg)] px-4 py-3 text-xs font-medium text-[var(--badge-warn-text)]"
          >
            You&apos;re offline — changes are saved on this device.
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-editorial text-3xl text-[var(--text-charcoal)]">
              Saved &amp; Favourite Recipes
            </h1>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Recipes you saved for quick access and Watch &amp; Cook videos.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search saved recipes..."
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] py-2 pr-3 pl-8 text-xs text-[var(--text-charcoal)] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setFavOnly((f) => !f)}
              aria-pressed={favOnly}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                favOnly
                  ? 'border-[var(--terracotta)] bg-[var(--badge-danger-bg)] text-[var(--terracotta)]'
                  : 'border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--text-charcoal)]'
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${favOnly ? 'fill-current' : ''}`} />
              <span>Favourites</span>
            </button>

            <button
              type="button"
              onClick={() => setCookableOnly((c) => !c)}
              aria-pressed={cookableOnly}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                cookableOnly
                  ? 'border-[var(--primary-forest)] bg-[var(--badge-passed-bg)] text-[var(--badge-passed-text)]'
                  : 'border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--text-charcoal)]'
              }`}
            >
              <UtensilsCrossed className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cookable now</span>
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface)] p-10 text-center">
            <Bookmark className="mx-auto h-8 w-8 text-[var(--text-muted)]" />
            <p className="mt-3 text-sm font-medium text-[var(--text-charcoal)]">
              {savedRecipes.length === 0
                ? 'No saved recipes yet'
                : 'No saved recipes match your filter'}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Bookmark any recipe in the Cooking Workspace to keep it here.
            </p>
            <Link
              href="/app"
              className="mt-5 inline-block rounded-xl bg-[var(--primary-forest)] px-4 py-2 text-xs font-semibold text-white"
            >
              Go to Cook Workspace
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((rec) => {
              const visual = getRecipeVisual(rec.candidate.name);
              const isOriginal =
                rec.origin === 'original_dish' || !rec.validation;
              return (
                <article
                  key={rec.id}
                  className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] shadow-xs"
                >
                  <div>
                    {visual.src ? (
                      <div className="relative h-40 w-full overflow-hidden">
                        <Image
                          src={visual.src}
                          alt={rec.candidate.name}
                          fill
                          sizes="(max-width: 1024px) 100vw, 33vw"
                          className="object-cover"
                        />
                      </div>
                    ) : (
                      <div className="flex h-40 w-full flex-col items-center justify-center bg-gradient-to-br from-[var(--sage-soft)] to-[var(--bg-warm)] px-4 text-center">
                        <UtensilsCrossed className="h-7 w-7 text-[var(--primary-forest)]" />
                        <span className="mt-2 line-clamp-2 text-xs font-medium text-[var(--text-charcoal)]">
                          {rec.candidate.name}
                        </span>
                      </div>
                    )}
                    <div className="p-5">
                      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                        <span>{rec.candidate.cookingMinutes} min (AI-est.)</span>
                        {isOriginal ? (
                          <span className="font-medium text-[var(--accent-turmeric)]">
                            Original recipe
                          </span>
                        ) : (
                          <span className="font-semibold text-[var(--primary-forest)]">
                            Score: {rec.validation?.score.total}/100
                          </span>
                        )}
                      </div>
                      <h2 className="mt-2 text-base font-semibold text-[var(--text-charcoal)]">
                        {rec.candidate.name}
                      </h2>
                      <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                        {rec.candidate.description}
                      </p>
                      {rec.video && (
                        <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-[var(--badge-passed-bg)] px-2 py-0.5 text-[10px] font-medium text-[var(--badge-passed-text)]">
                          <Video className="h-3 w-3" />
                          <span>Video attached</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] px-5 py-3">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setCookingTarget({
                            recipe: rec.candidate,
                            videoId: rec.video?.videoId,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-forest)] px-3 py-2 text-xs font-medium text-white hover:bg-[var(--primary-forest-dark)]"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>Cook</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setInspecting(rec)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-2.5 py-2 text-xs font-medium text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Details</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => toggleFavouriteRecipe(rec.signature)}
                        className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--bg-warm)]"
                        aria-label="Toggle favourite"
                      >
                        <Heart
                          className={`h-4 w-4 ${
                            rec.isFavourite
                              ? 'fill-[#c66c56] text-[#c66c56]'
                              : ''
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSavedRecipe(rec.signature)}
                        className="rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--badge-danger-bg)] hover:text-[var(--badge-danger-text)]"
                        aria-label={`Remove ${rec.candidate.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Saved Recipe Detail + Watch & Cook Modal */}
      {inspecting && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
              <div>
                <h2 className="font-editorial text-2xl text-[var(--text-charcoal)]">
                  {inspecting.candidate.name}
                </h2>
                {inspecting.candidate.nameTa && (
                  <p className="text-xs text-[var(--text-muted)]">
                    {inspecting.candidate.nameTa}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setInspecting(null)}
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-warm)]"
                aria-label="Close recipe details"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-5 text-xs">
              <p className="text-sm text-[var(--text-muted)]">
                {inspecting.candidate.description}
              </p>

              <div>
                <h3 className="font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Ingredients
                </h3>
                <ul className="mt-2 divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)]">
                  {inspecting.candidate.ingredients.map((ing, i) => (
                    <li
                      key={i}
                      className="flex justify-between px-3 py-2 text-[var(--text-charcoal)]"
                    >
                      <span className="capitalize">
                        {ing.ingredientName.replace(/_/g, ' ')}
                      </span>
                      <span>
                        {ing.quantity} {ing.unit}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Steps
                </h3>
                <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[var(--text-charcoal)]">
                  {inspecting.candidate.steps.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ol>
              </div>

              <WatchAndCook
                recipeName={inspecting.candidate.name}
                nameTa={inspecting.candidate.nameTa}
                signature={inspecting.signature}
                autoSavePayload={
                  inspecting.validation
                    ? {
                        kind: 'validated',
                        entry: {
                          candidate: inspecting.candidate,
                          validation: inspecting.validation,
                          source: inspecting.source,
                        },
                      }
                    : { kind: 'original', recipe: inspecting.candidate }
                }
                defaultOpen
              />
            </div>
          </div>
        </div>
      )}

      <CookingModeModal
        open={Boolean(cookingTarget)}
        recipe={cookingTarget?.recipe ?? null}
        videoId={cookingTarget?.videoId}
        onClose={() => setCookingTarget(null)}
      />
    </div>
  );
}
