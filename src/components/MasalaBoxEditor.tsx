'use client';

import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import {
  DEFAULT_MASALA_BOX_IDS,
  MASALA_BOX_OPTIONS,
} from '@/lib/storage/defaults';

interface MasalaBoxEditorProps {
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
  collapsible?: boolean;
}

export function MasalaBoxEditor({
  selectedIds,
  onChange,
  collapsible = false,
}: MasalaBoxEditorProps) {
  const [open, setOpen] = useState(!collapsible);

  const toggleSpice = (id: string) => {
    const exists = selectedIds.includes(id);
    const next = exists
      ? selectedIds.filter((item) => item !== id)
      : [...selectedIds, id];
    onChange(next);
  };

  const count = selectedIds.length;
  const summaryText = `${count} ${count === 1 ? 'spice' : 'spices'} selected`;

  return (
    <div className="border-t border-[var(--border-subtle)] pt-4">
      {collapsible ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex min-h-[44px] w-full items-center justify-between gap-2 text-left"
        >
          <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            {open ? (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            )}
            <span>My masala box</span>
          </span>
          <span className="text-xs font-medium text-[var(--link-forest)]">
            {summaryText}
          </span>
        </button>
      ) : (
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              My masala box ({summaryText})
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Ticked spices count as available in small per-recipe amounts (checked against allergies and exclusions).
            </p>
          </div>
          <button
            type="button"
            onClick={() => onChange([...DEFAULT_MASALA_BOX_IDS])}
            className="min-h-[44px] px-2 text-xs font-medium text-[var(--link-forest)] hover:underline"
          >
            Reset defaults
          </button>
        </div>
      )}

      {open && (
        <div className="mt-3 space-y-3">
          {collapsible && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[var(--text-muted)]">
                Ticked spices count as available in small per-recipe amounts.
              </p>
              <button
                type="button"
                onClick={() => onChange([...DEFAULT_MASALA_BOX_IDS])}
                className="min-h-[44px] px-2 text-xs font-medium text-[var(--link-forest)] hover:underline"
              >
                Reset defaults
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3">
            {MASALA_BOX_OPTIONS.map((opt) => {
              const active = selectedIds.includes(opt.id);
              return (
                <label
                  key={opt.id}
                  className="flex min-h-[44px] cursor-pointer items-center gap-2 text-xs text-[var(--text-charcoal)]"
                >
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={() => toggleSpice(opt.id)}
                    className="h-4 w-4 rounded border-[var(--border-subtle)] accent-[var(--primary-forest)]"
                  />
                  <span className={active ? 'font-medium' : 'text-[var(--text-muted)]'}>
                    {opt.label}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
