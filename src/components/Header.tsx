'use client';

import { CheckCircle2, HelpCircle, Sparkles, UtensilsCrossed } from 'lucide-react';

interface HeaderProps {
  aiAvailable: boolean | null;
  onOpenHowItWorks: () => void;
}

export function Header({ aiAvailable, onOpenHowItWorks }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#e5ddd0] bg-[#fbf8f3]/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1e4d3b] text-white shadow-xs">
            <UtensilsCrossed className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-semibold tracking-tight text-[#1f2421]">
                UseFirst
              </span>
              <span className="hidden rounded-full bg-[#e7efe9] px-2 py-0.5 text-[11px] font-medium text-[#1e4d3b] sm:inline-block">
                2-serving Indian kitchen engine
              </span>
            </div>
            <p className="text-xs text-[#5b635e]">
              AI suggests. Our engine checks. Cook more with what you have.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div
            className="flex items-center gap-1.5 rounded-full border border-[#e5ddd0] bg-white px-2.5 py-1 text-xs font-medium text-[#1f2421]"
            title="Server-side AI service availability"
          >
            {aiAvailable === null ? (
              <span className="h-2 w-2 rounded-full bg-[#9ca3af]" />
            ) : aiAvailable ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-[#1e4d3b]" aria-hidden="true" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 text-[#d97706]" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {aiAvailable === null
                ? 'Checking AI...'
                : aiAvailable
                  ? 'AI ready'
                  : 'Fallback mode (No AI key)'}
            </span>
            <span className="sm:hidden">
              {aiAvailable === null ? '...' : aiAvailable ? 'AI Ready' : 'Fallback'}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenHowItWorks}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e5ddd0] bg-white px-3 py-1.5 text-xs font-medium text-[#1f2421] transition hover:bg-[#f4eee4]"
          >
            <HelpCircle className="h-3.5 w-3.5 text-[#1e4d3b]" aria-hidden="true" />
            <span>How it works</span>
          </button>
        </div>
      </div>
    </header>
  );
}
