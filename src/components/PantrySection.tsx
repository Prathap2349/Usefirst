'use client';

import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  Edit3,
  Minus,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import {
  formatExpiryCountdown,
  getDaysUntilExpiry,
  getExpiringSoonItems,
} from '@/lib/pantry/expiry';
import {
  INGREDIENT_BY_ID,
  searchIngredients,
} from '@/lib/ingredients/dictionary';
import { CanonicalIngredient, PantryItem, Priority } from '@/lib/types';

interface PantrySectionProps {
  pantry: PantryItem[];
  onAddOrMerge: (item: PantryItem) => void;
  onUpdateItem: (
    ingredientId: string,
    quantity: number,
    priority: Priority,
    expiryDate?: string,
    isLow?: boolean
  ) => void;
  onAdjustQuantity?: (ingredientId: string, delta: number) => void;
  onRemoveItem: (ingredientId: string) => void;
  onLoadSample: () => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
}

const PRIORITY_STYLES: Record<Priority, string> = {
  Today:
    'bg-[var(--badge-danger-bg)] text-[var(--badge-danger-text)] border-[var(--badge-danger-border)]',
  Soon: 'bg-[var(--badge-warn-bg)] text-[var(--badge-warn-text)] border-[var(--badge-warn-border)]',
  Normal:
    'bg-[var(--badge-passed-bg)] text-[var(--badge-passed-text)] border-[var(--border-subtle)]',
};

const PRIORITY_RANK: Record<Priority, number> = {
  Today: 3,
  Soon: 2,
  Normal: 1,
};

export function PantrySection({
  pantry,
  onAddOrMerge,
  onUpdateItem,
  onAdjustQuantity,
  onRemoveItem,
  onLoadSample,
  inputRef,
}: PantrySectionProps) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<CanonicalIngredient | null>(null);
  const [quantityStr, setQuantityStr] = useState('1');
  const [priority, setPriority] = useState<Priority>('Normal');
  const [expiryDate, setExpiryDate] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [filterTab, setFilterTab] = useState<
    'all' | 'Today' | 'Soon' | 'Normal' | 'low' | 'expiring'
  >('all');
  const [sortBy, setSortBy] = useState<'priority' | 'name' | 'recent' | 'quantity'>('priority');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editQtyStr, setEditQtyStr] = useState('');
  const [editPriority, setEditPriority] = useState<Priority>('Normal');
  const [editExpiry, setEditExpiry] = useState('');
  const [editIsLow, setEditIsLow] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const searchResult = useMemo(() => searchIngredients(query), [query]);
  const expiringSoon = useMemo(() => getExpiringSoonItems(pantry, 3), [pantry]);

  const isItemLow = (item: PantryItem) => {
    if (item.isLow) return true;
    if (item.unit === 'piece') return item.quantity <= 1;
    if (item.unit === 'g') return item.quantity <= 50;
    return item.quantity <= 20;
  };

  const sortedPantry = useMemo(() => {
    const filtered = pantry.filter((item) => {
      if (filterTab === 'all') return true;
      if (filterTab === 'Today' || filterTab === 'Soon' || filterTab === 'Normal') {
        return item.priority === filterTab;
      }
      if (filterTab === 'low') return isItemLow(item);
      if (filterTab === 'expiring') {
        const days = getDaysUntilExpiry(item.expiryDate);
        return days !== null && days <= 3;
      }
      return true;
    });

    const copy = [...filtered];
    if (sortBy === 'priority') {
      copy.sort((a, b) => PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority]);
    } else if (sortBy === 'name') {
      copy.sort((a, b) => {
        const na = INGREDIENT_BY_ID.get(a.ingredientId)?.name ?? a.ingredientId;
        const nb = INGREDIENT_BY_ID.get(b.ingredientId)?.name ?? b.ingredientId;
        return na.localeCompare(nb);
      });
    } else if (sortBy === 'recent') {
      copy.sort((a, b) => (b.addedAt ?? '').localeCompare(a.addedAt ?? ''));
    } else {
      copy.sort((a, b) => b.quantity - a.quantity);
    }
    return copy;
  }, [filterTab, pantry, sortBy]);

  const handleSelectIngredient = (ing: CanonicalIngredient) => {
    setSelected(ing);
    setQuery(`${ing.name} (${ing.nameTa})`);
    setDropdownOpen(false);
    setFormError(null);
    if (ing.defaultUnit === 'g') {
      setQuantityStr('100');
    } else if (ing.defaultUnit === 'ml') {
      setQuantityStr('30');
    } else {
      setQuantityStr('2');
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!selected) {
      if (searchResult.ambiguous) {
        setFormError(
          `${searchResult.ambiguous.reason} Please pick one from the suggestions.`
        );
      } else if (query.trim().length > 0 && searchResult.matches.length === 0) {
        setFormError(
          `"${query.trim()}" is not currently supported in our ingredient dictionary.`
        );
      } else {
        setFormError('Please select a supported ingredient from the dropdown.');
      }
      setDropdownOpen(true);
      return;
    }

    const qty = Number(quantityStr);
    if (!Number.isFinite(qty) || qty <= 0) {
      setFormError('Please enter a positive quantity greater than 0.');
      return;
    }

    onAddOrMerge({
      ingredientId: selected.id,
      quantity: Number(qty.toFixed(3)),
      unit: selected.defaultUnit,
      priority,
      expiryDate: expiryDate || undefined,
    });

    setSelected(null);
    setQuery('');
    setQuantityStr('1');
    setPriority('Normal');
    setExpiryDate('');
    setDropdownOpen(false);
  };

  const startEdit = (item: PantryItem) => {
    setEditingId(item.ingredientId);
    setEditQtyStr(String(item.quantity));
    setEditPriority(item.priority);
    setEditExpiry(item.expiryDate ?? '');
    setEditIsLow(Boolean(item.isLow));
  };

  const saveEdit = (ingredientId: string) => {
    const qty = Number(editQtyStr);
    if (!Number.isFinite(qty) || qty <= 0) return;
    onUpdateItem(
      ingredientId,
      Number(qty.toFixed(3)),
      editPriority,
      editExpiry || undefined,
      editIsLow
    );
    setEditingId(null);
  };

  return (
    <section
      id="pantry-section"
      aria-labelledby="pantry-heading"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 shadow-xs sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="pantry-heading"
            className="text-lg font-semibold text-[var(--text-charcoal)]"
          >
            1. Your kitchen pantry
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Search in English or Tamil. Duplicate entries are merged automatically.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {pantry.length > 1 && (
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value as 'priority' | 'name' | 'recent' | 'quantity'
                )
              }
              aria-label="Sort pantry"
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-2.5 py-1.5 text-xs text-[var(--text-charcoal)]"
            >
              <option value="priority">Sort: Priority</option>
              <option value="name">Sort: Name</option>
              <option value="recent">Sort: Recently added</option>
              <option value="quantity">Sort: Quantity</option>
            </select>
          )}
          <button
            type="button"
            onClick={onLoadSample}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-1.5 text-xs font-medium text-[var(--primary-forest)] transition hover:bg-[var(--bg-warm)]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-turmeric)]" aria-hidden="true" />
            <span>Load sample pantry</span>
          </button>
        </div>
      </div>

      {/* Add Ingredient Form */}
      <form onSubmit={handleAdd} className="mt-5 space-y-4">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
          <div className="relative sm:col-span-8">
            <label
              htmlFor="ingredient-search"
              className="mb-1.5 block text-xs font-medium text-[var(--text-charcoal)]"
            >
              Ingredient (English or Tamil)
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                id="ingredient-search"
                type="text"
                value={query}
                onFocus={() => setDropdownOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelected(null);
                  setDropdownOpen(true);
                  setFormError(null);
                }}
                placeholder="e.g. Tomato, தக்காளி, Spinach..."
                autoComplete="off"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] py-2.5 pr-8 pl-9 text-sm text-[var(--text-charcoal)] placeholder:text-[var(--text-muted)] focus:border-[var(--primary-forest)] focus:bg-[var(--surface)] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSelected(null);
                    setFormError(null);
                    setDropdownOpen(false);
                  }}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text-charcoal)]"
                  aria-label="Clear ingredient search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {dropdownOpen && query.trim().length > 0 && !selected && (
              <div className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] shadow-lg">
                {searchResult.ambiguous && (
                  <div className="border-b border-[var(--badge-warn-border)] bg-[var(--badge-warn-bg)] px-3 py-2 text-xs text-[var(--badge-warn-text)]">
                    <p className="font-medium">Ambiguous alias</p>
                    <p>{searchResult.ambiguous.reason} Select one below:</p>
                  </div>
                )}

                {searchResult.matches.length > 0 ? (
                  <ul role="listbox" aria-label="Matching ingredients">
                    {searchResult.matches.map((ing) => (
                      <li key={ing.id}>
                        <button
                          type="button"
                          onClick={() => handleSelectIngredient(ing)}
                          className="flex w-full items-center justify-between px-3 py-2 text-left text-sm transition hover:bg-[var(--bg-warm)]"
                        >
                          <div>
                            <span className="font-medium text-[var(--text-charcoal)]">
                              {ing.name}
                            </span>{' '}
                            <span className="text-xs text-[var(--text-muted)]">
                              {ing.nameTa}
                            </span>
                          </div>
                          <span className="rounded bg-[var(--badge-passed-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--badge-passed-text)]">
                            {ing.defaultUnit}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="px-3 py-3 text-xs text-[var(--badge-danger-text)]">
                    &ldquo;{query.trim()}&rdquo; is not currently supported in our canonical ingredient dictionary.
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="sm:col-span-4">
            <label
              htmlFor="ingredient-quantity"
              className="mb-1.5 block text-xs font-medium text-[var(--text-charcoal)]"
            >
              Quantity
            </label>
            <div className="flex items-center overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] focus-within:border-[var(--primary-forest)] focus-within:bg-[var(--surface)]">
              <input
                id="ingredient-quantity"
                type="number"
                step="any"
                min="0.01"
                value={quantityStr}
                onChange={(e) => {
                  setQuantityStr(e.target.value);
                  setFormError(null);
                }}
                className="w-full bg-transparent px-3 py-2.5 text-sm text-[var(--text-charcoal)] focus:outline-none"
              />
              <span className="border-l border-[var(--border-subtle)] bg-[var(--bg-warm)] px-3 py-2.5 text-xs font-medium text-[var(--text-muted)]">
                {selected ? selected.defaultUnit : 'unit'}
              </span>
            </div>
          </div>
        </div>

        {/* Row 2: Priority, Optional Expiry, Add Button */}
        <div className="grid grid-cols-1 items-end gap-3.5 sm:grid-cols-12">
          <div className="sm:col-span-4">
            <label
              htmlFor="ingredient-priority"
              className="mb-1.5 block text-xs font-medium text-[var(--text-charcoal)]"
            >
              Priority
            </label>
            <select
              id="ingredient-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as Priority)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2.5 text-sm text-[var(--text-charcoal)] focus:border-[var(--primary-forest)] focus:bg-[var(--surface)] focus:outline-none"
            >
              <option value="Normal">Normal</option>
              <option value="Soon">Soon</option>
              <option value="Today">Today</option>
            </select>
          </div>

          <div className="sm:col-span-5">
            <label
              htmlFor="ingredient-expiry"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[var(--text-charcoal)]"
            >
              <Calendar className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              <span>Expiry date (optional)</span>
            </label>
            <input
              id="ingredient-expiry"
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2.5 text-sm text-[var(--text-charcoal)] focus:border-[var(--primary-forest)] focus:bg-[var(--surface)] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--primary-forest)] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[var(--primary-forest-dark)]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add</span>
            </button>
          </div>
        </div>

        <p className="text-[11px] text-[var(--text-muted)]">
          Expiry date is optional and kept separate from Today / Soon / Normal priority labels.
        </p>

        {formError && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-[var(--badge-danger-border)] bg-[var(--badge-danger-bg)] px-3 py-2 text-xs text-[var(--badge-danger-text)]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        )}
      </form>

      {/* Smart Pantry Filter Tabs */}
      {pantry.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-1.5">
          {(
            [
              { key: 'all', label: `All (${pantry.length})` },
              { key: 'Today', label: 'Today' },
              { key: 'Soon', label: 'Soon' },
              { key: 'Normal', label: 'Normal' },
              { key: 'low', label: 'Low Quantity' },
              {
                key: 'expiring',
                label:
                  expiringSoon.length > 0
                    ? `Expiring Soon (${expiringSoon.length})`
                    : 'Expiring Soon',
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterTab(tab.key)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                filterTab === tab.key
                  ? 'border-[var(--primary-forest)] bg-[var(--primary-forest)] text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-ivory)] text-[var(--text-muted)] hover:text-[var(--text-charcoal)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {/* Expiry Rescue Alert (<=3 days) */}
      {expiringSoon.length > 0 && (
        <div
          role="status"
          className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--badge-warn-border)] bg-[var(--badge-warn-bg)] px-3.5 py-2.5 text-xs text-[var(--badge-warn-text)]"
        >
          <span>
            <strong>Expiring soon:</strong>{' '}
            {expiringSoon
              .slice(0, 3)
              .map(
                ({ item, daysLeft }) =>
                  `${INGREDIENT_BY_ID.get(item.ingredientId)?.name ?? item.ingredientId} (${formatExpiryCountdown(daysLeft)})`
              )
              .join(', ')}
            {expiringSoon.length > 3 ? ` +${expiringSoon.length - 3} more` : ''}
          </span>
          <button
            type="button"
            onClick={() => setFilterTab('expiring')}
            className="font-semibold underline"
          >
            View expiring
          </button>
        </div>
      )}

      {/* Pantry List */}
      <div className="mt-4">
        {sortedPantry.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-4 py-8 text-center">
            <p className="text-sm font-medium text-[var(--text-charcoal)]">
              Your pantry is empty
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Add 3 ingredients (like Tomato, Onion, Spinach, Potato, or Rice), then press Generate — or click &ldquo;Load sample pantry&rdquo; above.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)]/50">
            {sortedPantry.map((item) => {
              const info = INGREDIENT_BY_ID.get(item.ingredientId);
              const isEditing = editingId === item.ingredientId;

              return (
                <li
                  key={item.ingredientId}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-[160px]">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[var(--text-charcoal)]">
                        {info?.name ?? item.ingredientId}
                      </span>
                      {info?.nameTa && (
                        <span className="text-xs text-[var(--text-muted)]">
                          {info.nameTa}
                        </span>
                      )}
                    </div>
                    {item.expiryDate && !isEditing && (
                      <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                        Expiry: {item.expiryDate}
                      </p>
                    )}
                  </div>

                  {isEditing ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)]">
                        <input
                          type="number"
                          step="any"
                          min="0.01"
                          value={editQtyStr}
                          onChange={(e) => setEditQtyStr(e.target.value)}
                          className="w-20 bg-transparent px-2.5 py-1 text-xs text-[var(--text-charcoal)] focus:outline-none"
                          aria-label={`Edit quantity for ${info?.name ?? item.ingredientId}`}
                        />
                        <span className="border-l border-[var(--border-subtle)] bg-[var(--bg-warm)] px-2 py-1 text-[11px] text-[var(--text-muted)]">
                          {item.unit}
                        </span>
                      </div>

                      <select
                        value={editPriority}
                        onChange={(e) => setEditPriority(e.target.value as Priority)}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--text-charcoal)]"
                        aria-label={`Edit priority for ${info?.name ?? item.ingredientId}`}
                      >
                        <option value="Normal">Normal</option>
                        <option value="Soon">Soon</option>
                        <option value="Today">Today</option>
                      </select>

                      <input
                        type="date"
                        value={editExpiry}
                        onChange={(e) => setEditExpiry(e.target.value)}
                        aria-label={`Edit expiry date for ${info?.name ?? item.ingredientId}`}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--text-charcoal)]"
                      />

                      <button
                        type="button"
                        onClick={() => saveEdit(item.ingredientId)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[var(--primary-forest)] px-2.5 py-1 text-xs font-medium text-white hover:bg-[var(--primary-forest-dark)]"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--text-muted)]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2.5">
                      {onAdjustQuantity && (
                        <div className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)]">
                          <button
                            type="button"
                            onClick={() =>
                              onAdjustQuantity(
                                item.ingredientId,
                                item.unit === 'piece' ? -1 : -25
                              )
                            }
                            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-charcoal)]"
                            aria-label={`Decrease ${info?.name ?? item.ingredientId}`}
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="px-2 text-xs font-semibold text-[var(--text-charcoal)]">
                            {item.quantity} {item.unit}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onAdjustQuantity(
                                item.ingredientId,
                                item.unit === 'piece' ? 1 : 25
                              )
                            }
                            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-charcoal)]"
                            aria-label={`Increase ${info?.name ?? item.ingredientId}`}
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                      {!onAdjustQuantity && (
                        <span className="text-sm font-medium text-[var(--text-charcoal)]">
                          {item.quantity} {item.unit}
                        </span>
                      )}
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${PRIORITY_STYLES[item.priority]}`}
                      >
                        {item.priority}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          className="rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-warm)] hover:text-[var(--text-charcoal)]"
                          aria-label={`Edit ${info?.name ?? item.ingredientId}`}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(item.ingredientId)}
                          className="rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--badge-danger-bg)] hover:text-[var(--badge-danger-text)]"
                          aria-label={`Remove ${info?.name ?? item.ingredientId}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDeleteId)}
        title="Remove ingredient from pantry?"
        description={`Remove ${
          pendingDeleteId
            ? INGREDIENT_BY_ID.get(pendingDeleteId)?.name ?? pendingDeleteId
            : ''
        } from your pantry?`}
        confirmLabel="Remove"
        destructive
        onConfirm={() => {
          if (pendingDeleteId) onRemoveItem(pendingDeleteId);
          setPendingDeleteId(null);
        }}
        onCancel={() => setPendingDeleteId(null)}
      />
    </section>
  );
}
