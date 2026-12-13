'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ListChecks,
  Play,
  Video,
  Volume2,
  X,
} from 'lucide-react';
import { useAppStore } from '@/components/AppStoreProvider';
import { StepTimersPanel } from '@/components/StepTimersPanel';
import { resolveIngredientAlias } from '@/lib/ingredients/dictionary';
import { RecipeCandidate } from '@/lib/types';
import {
  buildEmbedUrl,
  buildThumbnailUrl,
  buildWatchUrl,
} from '@/lib/youtube/parseVideoUrl';

interface CookingModeModalProps {
  open: boolean;
  recipe: RecipeCandidate | null;
  videoId?: string;
  onClose: () => void;
}

export function CookingModeModal({
  open,
  recipe,
  videoId,
  onClose,
}: CookingModeModalProps) {
  const {
    pantry,
    deductCookedIngredients,
    canUndoDeduction,
    undoLastDeduction,
    showToast,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<'steps' | 'video'>('steps');
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [showAddVideoHint, setShowAddVideoHint] = useState(false);

  const [stepIdx, setStepIdx] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [showIngredients, setShowIngredients] = useState(false);
  const [finished, setFinished] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const speechSupported = useSyncExternalStore(
    () => () => {},
    () => typeof window !== 'undefined' && 'speechSynthesis' in window,
    () => false
  );

  // Cooked pantry deduction state
  const [deductionQuantities, setDeductionQuantities] = useState<
    Record<string, number>
  >({});
  const [deductionError, setDeductionError] = useState<string | null>(null);
  const [pantryUpdated, setPantryUpdated] = useState(false);
  const [cookingNote, setCookingNote] = useState('');

  const pantryMatches = useMemo(() => {
    if (!recipe) return [];
    const pantryById = new Map(pantry.map((p) => [p.ingredientId, p]));
    const rows: {
      ingredientId: string;
      name: string;
      usedQty: number;
      availableQty: number;
      unit: string;
    }[] = [];

    for (const ing of recipe.ingredients) {
      const res = resolveIngredientAlias(ing.ingredientName);
      if (res.status === 'matched') {
        const pItem = pantryById.get(res.ingredient.id);
        if (pItem) {
          rows.push({
            ingredientId: pItem.ingredientId,
            name: res.ingredient.name,
            usedQty: Math.min(ing.quantity, pItem.quantity),
            availableQty: pItem.quantity,
            unit: pItem.unit,
          });
        }
      }
    }
    return rows;
  }, [pantry, recipe]);

  // Keep screen awake while cooking mode is open (where supported)
  useEffect(() => {
    if (!open || typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
      return;
    }
    let sentinel: { release: () => Promise<void> } | null = null;
    const nav = navigator as unknown as {
      wakeLock: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    nav.wakeLock
      .request('screen')
      .then((s) => {
        sentinel = s;
      })
      .catch(() => {
        // Ignore wakeLock permission errors
      });
    return () => {
      if (sentinel) void sentinel.release();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [open, onClose]);

  if (!open || !recipe) return null;

  const totalSteps = recipe.steps.length;
  const currentStepText = recipe.steps[stepIdx] ?? '';
  const isDone = completedSteps.includes(stepIdx);

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  };

  const readStepAloud = () => {
    if (!speechSupported || !currentStepText) {
      return;
    }
    if (speaking) {
      stopSpeaking();
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(
      `Step ${stepIdx + 1}. ${currentStepText}`
    );
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const handleExit = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setActiveTab('steps');
    setVideoPlaying(false);
    setShowAddVideoHint(false);
    setStepIdx(0);
    setCompletedSteps([]);
    setFinished(false);
    setPantryUpdated(false);
    setDeductionError(null);
    onClose();
  };

  const goToStep = (nextIdx: number) => {
    stopSpeaking();
    setStepIdx(nextIdx);
  };

  const toggleStepComplete = (idx: number) => {
    setCompletedSteps((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const openFinishScreen = () => {
    const initMap: Record<string, number> = {};
    for (const row of pantryMatches) {
      initMap[row.ingredientId] = row.usedQty;
    }
    setDeductionQuantities(initMap);
    setDeductionError(null);
    setFinished(true);
  };

  const handleConfirmPantryDeduction = () => {
    setDeductionError(null);
    const deductions = pantryMatches.map((row) => ({
      ingredientId: row.ingredientId,
      quantity: deductionQuantities[row.ingredientId] ?? row.usedQty,
    }));
    const res = deductCookedIngredients(
      recipe.name,
      deductions,
      cookingNote.trim() || undefined
    );
    if (!res.ok) {
      setDeductionError(res.error ?? 'Unable to update pantry.');
      return;
    }
    setPantryUpdated(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[var(--bg-ivory)] text-[var(--text-charcoal)]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cooking-mode-title"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-3.5 sm:px-8">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--primary-forest)]">
            Cooking Mode • {recipe.servings} servings • {recipe.cookingMinutes}m (AI-est.)
          </span>
          <h2
            id="cooking-mode-title"
            className="font-editorial text-xl text-[var(--text-charcoal)] sm:text-2xl"
          >
            {recipe.name}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!finished && videoId && (
            <div
              role="tablist"
              aria-label="Cooking mode view"
              className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] p-0.5 text-xs"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'steps'}
                onClick={() => {
                  setActiveTab('steps');
                  setVideoPlaying(false);
                }}
                className={`rounded-lg px-3 py-1.5 font-medium transition ${
                  activeTab === 'steps'
                    ? 'bg-[var(--primary-forest)] text-white'
                    : 'text-[var(--text-charcoal)]'
                }`}
              >
                Steps
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'video'}
                onClick={() => setActiveTab('video')}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-medium transition ${
                  activeTab === 'video'
                    ? 'bg-[var(--primary-forest)] text-white'
                    : 'text-[var(--text-charcoal)]'
                }`}
              >
                <Video className="h-3.5 w-3.5" />
                <span>Video</span>
              </button>
            </div>
          )}

          {!finished && !videoId && (
            <button
              type="button"
              onClick={() => setShowAddVideoHint((v) => !v)}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-charcoal)]"
            >
              <Video className="h-3.5 w-3.5" />
              <span>Add a video</span>
            </button>
          )}

          {!finished && (
            <button
              type="button"
              onClick={() => setShowIngredients((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2 text-xs font-medium hover:bg-[var(--bg-warm)]"
            >
              <ListChecks className="h-4 w-4 text-[var(--primary-forest)]" aria-hidden="true" />
              <span>{showIngredients ? 'Hide ingredients' : 'Ingredients'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExit}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-forest)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--primary-forest-dark)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span>Exit</span>
          </button>
        </div>
      </div>

      {/* Main Body */}
      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-between overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">
        {finished ? (
          <div className="my-auto rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 shadow-sm sm:p-10">
            <div className="flex items-center gap-3 text-[var(--badge-passed-text)]">
              <CheckCircle2 className="h-7 w-7" />
              <h3 className="font-editorial text-2xl text-[var(--text-charcoal)] sm:text-3xl">
                Recipe completed!
              </h3>
            </div>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Would you like to update your pantry by deducting the ingredients you used?
            </p>

            {pantryUpdated ? (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--badge-passed-bg)] p-4 text-sm text-[var(--badge-passed-text)]">
                <span>Pantry updated and cooking activity saved.</span>
                {canUndoDeduction && (
                  <button
                    type="button"
                    onClick={() => {
                      undoLastDeduction();
                      setPantryUpdated(false);
                    }}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]"
                  >
                    Undo deduction
                  </button>
                )}
              </div>
            ) : pantryMatches.length === 0 ? (
              <p className="mt-6 text-xs text-[var(--text-muted)]">
                None of this recipe&apos;s ingredients are currently tracked in your pantry.
              </p>
            ) : (
              <div className="mt-6 space-y-4">
                <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)]">
                  {pantryMatches.map((row) => (
                    <div
                      key={row.ingredientId}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-[var(--text-charcoal)]">
                          {row.name}
                        </span>
                        <span className="ml-2 text-[var(--text-muted)]">
                          (In pantry: {row.availableQty} {row.unit})
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor={`deduct-${row.ingredientId}`}
                          className="text-[var(--text-muted)]"
                        >
                          Used:
                        </label>
                        <input
                          id={`deduct-${row.ingredientId}`}
                          type="number"
                          step="any"
                          min="0"
                          max={row.availableQty}
                          value={deductionQuantities[row.ingredientId] ?? row.usedQty}
                          onChange={(e) =>
                            setDeductionQuantities((prev) => ({
                              ...prev,
                              [row.ingredientId]: Number(e.target.value),
                            }))
                          }
                          className="w-20 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--text-charcoal)]"
                        />
                        <span className="text-[var(--text-muted)]">{row.unit}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <label
                    htmlFor="cooking-note"
                    className="mb-1 block text-xs font-medium text-[var(--text-muted)]"
                  >
                    Optional personal cooking note
                  </label>
                  <input
                    id="cooking-note"
                    type="text"
                    maxLength={120}
                    value={cookingNote}
                    onChange={(e) => setCookingNote(e.target.value)}
                    placeholder="e.g. Turned out great with extra curry leaves"
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2 text-xs text-[var(--text-charcoal)]"
                  />
                </div>

                {deductionError && (
                  <p className="text-xs text-[var(--badge-danger-text)]">
                    {deductionError}
                  </p>
                )}

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={handleConfirmPantryDeduction}
                    className="rounded-xl bg-[var(--primary-forest)] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[var(--primary-forest-dark)]"
                  >
                    Confirm &amp; update pantry
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      showToast('Skipped pantry update.');
                      handleExit();
                    }}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-4 py-2.5 text-xs font-medium"
                  >
                    Skip pantry update
                  </button>
                </div>
              </div>
            )}

            <div className="mt-6 flex flex-wrap gap-3 border-t border-[var(--border-subtle)] pt-5">
              <Link
                href="/dashboard"
                onClick={handleExit}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-4 py-2 text-xs font-medium text-[var(--text-charcoal)]"
              >
                Return to Dashboard
              </Link>
              <button
                type="button"
                onClick={handleExit}
                className="rounded-xl bg-[var(--primary-forest)] px-4 py-2 text-xs font-medium text-white"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <>
            {showIngredients && (
              <div className="mb-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  Ingredient Reference
                </h3>
                <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {recipe.ingredients.map((ing, i) => (
                    <li
                      key={i}
                      className="flex items-center justify-between rounded-xl bg-[var(--bg-ivory)] px-3 py-2 text-sm"
                    >
                      <span className="font-medium capitalize">
                        {ing.ingredientName.replace(/_/g, ' ')}
                      </span>
                      <span className="text-[var(--text-muted)]">
                        {ing.quantity} {ing.unit}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {showAddVideoHint && !videoId && (
              <div className="mb-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-2.5 text-xs text-[var(--text-muted)]">
                You can attach a YouTube video from the recipe details modal or your Saved recipes page.
              </div>
            )}

            {activeTab === 'video' && videoId ? (
              <div className="my-auto space-y-4 rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 sm:p-6">
                <div className="relative aspect-video min-h-[200px] w-full overflow-hidden rounded-2xl bg-black">
                  {videoPlaying ? (
                    <iframe
                      src={buildEmbedUrl(videoId)}
                      title={`${recipe.name} video`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      referrerPolicy="strict-origin-when-cross-origin"
                      loading="lazy"
                      className="h-full w-full border-0"
                    />
                  ) : (
                    <div className="relative flex h-full w-full items-center justify-center">
                      <Image
                        src={buildThumbnailUrl(videoId)}
                        alt={`${recipe.name} video thumbnail`}
                        fill
                        sizes="(max-width: 768px) 100vw, 640px"
                        className="object-cover opacity-85"
                      />
                      <button
                        type="button"
                        onClick={() => setVideoPlaying(true)}
                        className="absolute inline-flex items-center gap-2 rounded-full bg-[var(--primary-forest)] px-5 py-3 text-sm font-semibold text-white shadow-lg"
                        aria-label="Play attached YouTube video"
                      >
                        <Play className="h-4 w-4 fill-current" />
                        <span>Play video</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                  <span>
                    Videos play from YouTube. YouTube may collect data when you press play.
                  </span>
                  <a
                    href={buildWatchUrl(videoId)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[var(--primary-forest)] underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Open on YouTube</span>
                  </a>
                </div>
              </div>
            ) : (
            <>
            {/* Step Card */}
            <div className="my-auto space-y-5">
              <StepTimersPanel currentStepLabel={`Step ${stepIdx + 1}`} />

              <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 shadow-sm sm:p-10">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  <span>
                    Step {stepIdx + 1} of {totalSteps}
                  </span>
                  <div className="flex items-center gap-3">
                    {speechSupported && (
                      <button
                        type="button"
                        onClick={readStepAloud}
                        aria-label={speaking ? 'Stop reading step aloud' : 'Read current step aloud'}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-2.5 py-1 text-[11px] font-medium normal-case text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]"
                      >
                        <Volume2 className="h-3.5 w-3.5 text-[var(--primary-forest)]" aria-hidden="true" />
                        <span>{speaking ? 'Stop' : 'Read step'}</span>
                      </button>
                    )}
                    <span>
                      {completedSteps.length}/{totalSteps} completed
                    </span>
                  </div>
                </div>

                <p className="mt-6 text-xl leading-relaxed font-medium text-[var(--text-charcoal)] sm:text-2xl">
                  {currentStepText}
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => toggleStepComplete(stepIdx)}
                    className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition ${
                      isDone
                        ? 'border-[var(--primary-forest)] bg-[var(--badge-passed-bg)] text-[var(--badge-passed-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-ivory)] text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]'
                    }`}
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>{isDone ? 'Step completed' : 'Mark step complete'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Step Navigation */}
            <div className="mt-6 flex items-center justify-between gap-4">
              <button
                type="button"
                disabled={stepIdx === 0}
                onClick={() => goToStep(Math.max(0, stepIdx - 1))}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] px-5 py-3 text-sm font-medium text-[var(--text-charcoal)] transition hover:bg-[var(--bg-warm)] disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Previous</span>
              </button>

              <div className="flex gap-1.5">
                {recipe.steps.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => goToStep(i)}
                    aria-label={`Go to step ${i + 1}`}
                    className={`h-2.5 rounded-full transition-all ${
                      i === stepIdx
                        ? 'w-8 bg-[var(--primary-forest)]'
                        : completedSteps.includes(i)
                          ? 'w-2.5 bg-[var(--accent-turmeric)]'
                          : 'w-2.5 bg-[var(--border-subtle)]'
                    }`}
                  />
                ))}
              </div>

              {stepIdx === totalSteps - 1 ? (
                <button
                  type="button"
                  onClick={openFinishScreen}
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-turmeric)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-95"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Finish cooking</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => goToStep(Math.min(totalSteps - 1, stepIdx + 1))}
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary-forest)] px-5 py-3 text-sm font-medium text-white transition hover:bg-[var(--primary-forest-dark)]"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
            </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
