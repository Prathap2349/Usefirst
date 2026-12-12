'use client';

import { useEffect, useRef } from 'react';
import { ShieldCheck, Sparkles, X } from 'lucide-react';

interface HowItWorksModalProps {
  open: boolean;
  onClose: () => void;
}

export function HowItWorksModal({ open, onClose }: HowItWorksModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      prevFocus?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-it-works-title"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#e5ddd0] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#e5ddd0] pb-4">
          <div>
            <h2
              id="how-it-works-title"
              className="text-lg font-semibold text-[#1f2421]"
            >
              How UseFirst works
            </h2>
            <p className="mt-1 text-xs text-[#5b635e]">
              AI suggests recipes, but our deterministic backend engine decides whether they pass.
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#5b635e] hover:bg-[#f4eee4] hover:text-[#1f2421]"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm text-[#1f2421]">
          <div className="rounded-xl border border-[#e5ddd0] bg-[#fbf8f3] p-4">
            <div className="flex items-center gap-2 font-medium text-[#1e4d3b]">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>1. AI generates structured recipe candidates</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#5b635e]">
              Your pantry, priorities, diet, allergies, cooking time, burner count, and optional request are sent to the configured AI service (Google Gemini, or Groq when the backup is used) on the server. Free-text requests are treated as untrusted input and cannot override your restrictions.
            </p>
          </div>

          <div className="rounded-xl border border-[#e5ddd0] bg-[#fbf8f3] p-4">
            <div className="flex items-center gap-2 font-medium text-[#1e4d3b]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>2. Deterministic backend engine checks every rule</span>
            </div>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#5b635e]">
              <li>Normalizes English and Tamil aliases against our canonical ingredient dictionary.</li>
              <li>Rejects unknown ingredients, unit mismatches, and non-2-serving recipes.</li>
              <li>Enforces diet, allergy tags (including step text), and excluded ingredients.</li>
              <li>Requires every ingredient marked <strong>Today</strong> to be used.</li>
              <li>Allows at most 2 missing or insufficient ingredients.</li>
              <li>Retries failed slots if needed, then checks curated fallbacks through the exact same validator.</li>
            </ul>
          </div>

          <div className="rounded-xl border border-[#e5ddd0] bg-[#e7efe9]/50 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#1e4d3b]">
              Ingredient Rescue Score (0–100)
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#5b635e]">
              Calculated in backend code only after all checks pass: <strong>50 pts</strong> for Soon-priority coverage, <strong>30 pts</strong> for weighted pantry coverage (Today = 3, Soon = 2, Normal = 1), and <strong>20 pts</strong> for missing-ingredient penalty (0 missing = 20, 1 = 10, 2 = 0).
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#1e4d3b] px-4 py-2 text-sm font-medium text-white hover:bg-[#163a2c]"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
