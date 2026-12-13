'use client';

import { useEffect, useState } from 'react';
import { Loader2, MessageSquare, Send, Sparkles, X } from 'lucide-react';
import { useAppStore } from '@/components/AppStoreProvider';

interface KitchenAssistantDrawerProps {
  onUseQuery?: (query: string) => void;
}

const SAMPLE_QUESTIONS = [
  'What can I cook today?',
  'Which ingredients should I use first?',
  'Suggest a dinner under 20 minutes.',
];

export function KitchenAssistantDrawer({
  onUseQuery,
}: KitchenAssistantDrawerProps) {
  const { pantry, preferences, mealPlan, uiLanguage, t } = useAppStore();
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [reply, setReply] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const askAssistant = async (qText?: string) => {
    const q = (qText ?? question).trim();
    if (q.length < 2 || loading) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          pantry,
          preferences,
          uiLanguage,
          plannedMeals: mealPlan.map((m) => `${m.day} ${m.slot}: ${m.recipeName}`),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        reply?: string;
        suggestedQueries?: string[];
        error?: string;
      };
      if (!res.ok || !data.reply) {
        setError(data.error ?? t('assistant.title'));
        return;
      }
      setReply(data.reply);
      setSuggestions(data.suggestedQueries ?? []);
      if (!qText) setQuestion('');
    } catch {
      setError(t('assistant.title'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('assistant.openBtn')}
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold text-[var(--link-forest)] transition hover:bg-[var(--bg-warm)]"
      >
        <MessageSquare className="h-4 w-4" aria-hidden="true" />
        <span>{t('assistant.title')}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="assistant-drawer-title"
        >
          <div className="flex h-full w-full max-w-md flex-col border-l border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[var(--accent-turmeric)]" aria-hidden="true" />
                <h2
                  id="assistant-drawer-title"
                  className="text-base font-semibold text-[var(--text-charcoal)]"
                >
                  {t('assistant.title')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t('common.close')}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-warm)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex-1 space-y-4 overflow-y-auto">
              <p className="text-xs text-[var(--text-muted)]">
                Grounded in your {pantry.length} pantry item(s) and {preferences.diet.replace('_', '-')} preferences.
              </p>

              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_QUESTIONS.map((sq) => (
                  <button
                    key={sq}
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setQuestion(sq);
                      void askAssistant(sq);
                    }}
                    className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-1.5 text-xs text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]"
                  >
                    {sq}
                  </button>
                ))}
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-[var(--badge-danger-border)] bg-[var(--badge-danger-bg)] p-3 text-xs text-[var(--badge-danger-text)]"
                >
                  {error}
                </div>
              )}

              {reply && (
                <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] p-4 text-xs leading-relaxed text-[var(--text-charcoal)]">
                  <p>{reply}</p>
                  {suggestions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 border-t border-[var(--border-subtle)] pt-3">
                      {suggestions.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            if (onUseQuery) {
                              onUseQuery(s);
                              setOpen(false);
                            }
                          }}
                          className="rounded-lg bg-[var(--primary-forest)] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[var(--primary-forest-dark)]"
                        >
                          Generate: {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void askAssistant();
              }}
              className="mt-4 flex gap-2 border-t border-[var(--border-subtle)] pt-3"
            >
              <input
                type="text"
                value={question}
                maxLength={300}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={t('assistant.placeholder')}
                aria-label={t('assistant.title')}
                className="min-h-[44px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2 text-xs text-[var(--text-charcoal)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || question.trim().length < 2}
                aria-label={t('assistant.send')}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-[var(--primary-forest)] px-3.5 text-white disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
