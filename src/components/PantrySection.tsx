'use client';

import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Camera,
  Check,
  Edit3,
  Minus,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useAppStore } from '@/components/AppStoreProvider';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { PantryScannerModal } from '@/components/PantryScannerModal';
import { VoicePantryButton } from '@/components/VoicePantryModal';
import {
  formatExpiryCountdown,
  getDaysUntilExpiry,
  getExpiringSoonItems,
} from '@/lib/pantry/expiry';
import {
  formatUnknownIngredientName,
  getLocalizedIngredientName,
  INGREDIENT_BY_ID,
  searchIngredients,
} from '@/lib/ingredients/dictionary';
import {
  CanonicalIngredient,
  IngredientCategory,
  PantryItem,
  Priority,
} from '@/lib/types';
import { TranslationKey } from '@/lib/i18n/types';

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

const CATEGORIES: IngredientCategory[] = [
  'vegetable',
  'leafy_herb',
  'grain_lentil',
  'dairy_protein',
  'spice_condiment',
  'nut_seed',
  'oil_liquid',
];

export function PantrySection({
  pantry,
  onAddOrMerge,
  onUpdateItem,
  onAdjustQuantity,
  onRemoveItem,
  onLoadSample,
  inputRef,
}: PantrySectionProps) {
  const { uiLanguage, t } = useAppStore();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<CanonicalIngredient | null>(null);
  const [quantityStr, setQuantityStr] = useState('1');
  const [priority, setPriority] = useState<Priority>('Normal');
  const [expiryDate, setExpiryDate] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [filterTab, setFilterTab] = useState<
    'all' | 'Today' | 'Soon' | 'Normal' | 'low' | 'expiring' | 'expired'
  >('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | IngredientCategory>('all');
  const [pantrySearch, setPantrySearch] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [sortBy, setSortBy] = useState<'priority' | 'name' | 'recent' | 'quantity'>('priority');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editQtyStr, setEditQtyStr] = useState('');
  const [editPriority, setEditPriority] = useState<Priority>('Normal');
  const [editExpiry, setEditExpiry] = useState('');
  const [editIsLow, setEditIsLow] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [lastRemovedItem, setLastRemovedItem] = useState<PantryItem | null>(null);

  const searchResult = useMemo(() => searchIngredients(query), [query]);
  const expiringSoon = useMemo(() => getExpiringSoonItems(pantry, 3), [pantry]);
  const expiredItems = useMemo(
    () => expiringSoon.filter((e) => e.daysLeft < 0),
    [expiringSoon]
  );

  const isItemLow = (item: PantryItem) => {
    if (item.isLow) return true;
    if (item.unit === 'piece') return item.quantity <= 1;
    if (item.unit === 'g') return item.quantity <= 50;
    return item.quantity <= 20;
  };

  const sortedPantry = useMemo(() => {
    const qLower = pantrySearch.trim().toLowerCase();
    const filtered = pantry.filter((item) => {
      const info = INGREDIENT_BY_ID.get(item.ingredientId);
      if (categoryFilter !== 'all' && info?.category !== categoryFilter) {
        return false;
      }
      if (qLower) {
        const localName = info ? getLocalizedIngredientName(info, uiLanguage) : '';
        const hay = `${info?.name ?? ''} ${info?.nameTa ?? ''} ${localName} ${item.ingredientId}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      if (filterTab === 'all') return true;
      if (filterTab === 'Today' || filterTab === 'Soon' || filterTab === 'Normal') {
        return item.priority === filterTab;
      }
      if (filterTab === 'low') return isItemLow(item);
      if (filterTab === 'expiring') {
        const days = getDaysUntilExpiry(item.expiryDate);
        return days !== null && days >= 0 && days <= 3;
      }
      if (filterTab === 'expired') {
        const days = getDaysUntilExpiry(item.expiryDate);
        return days !== null && days < 0;
      }
      return true;
    });

    const copy = [...filtered];
    if (sortBy === 'priority') {
      copy.sort((a, b) => PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority]);
    } else if (sortBy === 'name') {
      copy.sort((a, b) => {
        const infoA = INGREDIENT_BY_ID.get(a.ingredientId);
        const infoB = INGREDIENT_BY_ID.get(b.ingredientId);
        const na = infoA
          ? getLocalizedIngredientName(infoA, uiLanguage)
          : formatUnknownIngredientName(a.ingredientId);
        const nb = infoB
          ? getLocalizedIngredientName(infoB, uiLanguage)
          : formatUnknownIngredientName(b.ingredientId);
        return na.localeCompare(nb);
      });
    } else if (sortBy === 'recent') {
      copy.sort((a, b) => (b.addedAt ?? '').localeCompare(a.addedAt ?? ''));
    } else {
      copy.sort((a, b) => b.quantity - a.quantity);
    }
    return copy;
  }, [categoryFilter, filterTab, pantry, pantrySearch, sortBy, uiLanguage]);

  const handleSelectIngredient = (ing: CanonicalIngredient) => {
    setSelected(ing);
    const localName = getLocalizedIngredientName(ing, uiLanguage);
    setQuery(localName !== ing.name ? `${localName} (${ing.name})` : ing.name);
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
          t('pantry.pickFromSuggestions', { reason: searchResult.ambiguous.reason })
        );
      } else if (query.trim().length > 0 && searchResult.matches.length === 0) {
        setFormError(
          t('pantry.unsupportedIngredient', { query: query.trim() })
        );
      } else {
        setFormError(t('pantry.selectFromDropdown'));
      }
      setDropdownOpen(true);
      return;
    }

    const qty = Number(quantityStr);
    if (!Number.isFinite(qty) || qty <= 0) {
      setFormError(t('pantry.positiveQtyError'));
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

  const pendingDeleteInfo = pendingDeleteId
    ? INGREDIENT_BY_ID.get(pendingDeleteId)
    : undefined;
  const pendingDeleteName = pendingDeleteInfo
    ? getLocalizedIngredientName(pendingDeleteInfo, uiLanguage)
    : pendingDeleteId
      ? formatUnknownIngredientName(pendingDeleteId)
      : '';

  const lastRemovedInfo = lastRemovedItem
    ? INGREDIENT_BY_ID.get(lastRemovedItem.ingredientId)
    : undefined;
  const lastRemovedName = lastRemovedInfo
    ? getLocalizedIngredientName(lastRemovedInfo, uiLanguage)
    : lastRemovedItem
      ? formatUnknownIngredientName(lastRemovedItem.ingredientId)
      : '';

  return (
    <section
      id="pantry-section"
      aria-labelledby="pantry-heading"
      className="uf-panel"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="pantry-heading"
            className="text-lg font-semibold text-[var(--text-charcoal)]"
          >
            {t('pantry.heading')}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            {t('pantry.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {pantry.length > 1 && (
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value as 'priority' | 'name' | 'recent' | 'quantity'
                )
              }
              aria-label={t('pantry.sortLabel')}
              className="uf-select h-[44px] min-h-[44px] text-xs"
            >
              <option value="priority">{t('pantry.sortPriority')}</option>
              <option value="name">{t('pantry.sortName')}</option>
              <option value="recent">{t('pantry.sortRecent')}</option>
              <option value="quantity">{t('pantry.sortQuantity')}</option>
            </select>
          )}
          <VoicePantryButton
            onConfirmItems={(items) => {
              for (const item of items) {
                onAddOrMerge(item);
              }
            }}
          />
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-charcoal)] transition hover:bg-[var(--bg-warm)]"
          >
            <Camera className="h-3.5 w-3.5 text-[var(--link-forest)]" aria-hidden="true" />
            <span>{t('pantry.scanPhoto')}</span>
          </button>
          <button
            type="button"
            onClick={onLoadSample}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--link-forest)] transition hover:bg-[var(--bg-warm)]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-turmeric)]" aria-hidden="true" />
            <span>{t('pantry.loadSample')}</span>
          </button>
        </div>
      </div>

      {/* Add Ingredient Form */}
      <form onSubmit={handleAdd} className="uf-panel-muted mt-5 space-y-4">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
          <div className="relative sm:col-span-8">
            <label
              htmlFor="ingredient-search"
              className="mb-1.5 block text-xs font-medium text-[var(--text-charcoal)]"
            >
              {t('pantry.searchLabel')}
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
                placeholder={t('pantry.searchPlaceholder')}
                autoComplete="off"
                className="uf-input w-full pr-8 pl-9 placeholder:text-[var(--text-muted)] focus:outline-none"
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
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-charcoal)]"
                  aria-label={t('pantry.clearSearch')}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {dropdownOpen && query.trim().length > 0 && !selected && (
              <div className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] shadow-lg">
                {searchResult.ambiguous && (
                  <div className="border-b border-[var(--badge-warn-border)] bg-[var(--badge-warn-bg)] px-3 py-2 text-xs text-[var(--badge-warn-text)]">
                    <p className="font-medium">{t('pantry.ambiguousAlias')}</p>
                    <p>{searchResult.ambiguous.reason} {t('pantry.selectOneBelow')}</p>
                  </div>
                )}

                {searchResult.matches.length > 0 ? (
                  <ul role="listbox" aria-label={t('pantry.searchLabel')}>
                    {searchResult.matches.map((ing) => {
                      const localName = getLocalizedIngredientName(ing, uiLanguage);
                      return (
                        <li key={ing.id}>
                          <button
                            type="button"
                            onClick={() => handleSelectIngredient(ing)}
                            className="flex min-h-[44px] w-full items-center justify-between px-3 py-2 text-left text-sm transition hover:bg-[var(--bg-warm)]"
                          >
                            <div>
                              <span className="font-medium text-[var(--text-charcoal)]">
                                {localName}
                              </span>{' '}
                              {localName !== ing.name && (
                                <span className="text-xs text-[var(--text-muted)]">
                                  {ing.name}
                                </span>
                              )}
                            </div>
                            <span className="rounded bg-[var(--badge-passed-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--badge-passed-text)]">
                              {t(`unit.${ing.defaultUnit}` as TranslationKey)}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="px-3 py-3 text-xs text-[var(--badge-danger-text)]">
                    {t('pantry.unsupportedIngredient', { query: query.trim() })}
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
              {t('pantry.quantity')}
            </label>
            <div className="flex h-[44px] items-center overflow-hidden rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] focus-within:border-[var(--primary-forest)]">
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
                className="w-full bg-transparent px-3 py-2 text-sm text-[var(--text-charcoal)] focus:outline-none"
              />
              <span className="flex h-full items-center border-l border-[var(--border-subtle)] bg-[var(--bg-warm)] px-3 text-xs font-medium text-[var(--text-muted)]">
                {selected
                  ? t(`unit.${selected.defaultUnit}` as TranslationKey)
                  : t('unit.unit')}
              </span>
            </div>
          </div>
        </div>

        {/* Row 2: Priority Segmented Control, Optional Expiry, Add Button */}
        <div className="grid grid-cols-1 items-end gap-3.5 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <span className="mb-1.5 block text-xs font-medium text-[var(--text-charcoal)]">
              {t('pantry.priority')}
            </span>
            <div
              role="group"
              aria-label={t('pantry.priority')}
              className="grid h-[44px] grid-cols-3 gap-1 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] p-1"
            >
              {(['Normal', 'Soon', 'Today'] as Priority[]).map((p) => {
                const active = priority === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    aria-pressed={active}
                    className={`rounded-[7px] text-xs font-medium transition ${
                      active
                        ? p === 'Today'
                          ? 'bg-[var(--badge-danger-bg)] font-semibold text-[var(--badge-danger-text)]'
                          : p === 'Soon'
                            ? 'bg-[var(--badge-warn-bg)] font-semibold text-[var(--badge-warn-text)]'
                            : 'bg-[var(--sage-soft)] font-semibold text-[var(--link-forest)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-charcoal)]'
                    }`}
                  >
                    {t(`common.${p.toLowerCase()}` as TranslationKey)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sm:col-span-4">
            <label
              htmlFor="ingredient-expiry"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[var(--text-charcoal)]"
            >
              <Calendar className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              <span>{t('pantry.expiryOptional')}</span>
            </label>
            <input
              id="ingredient-expiry"
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="uf-input w-full focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <button
              type="submit"
              className="uf-btn uf-btn-primary min-h-[44px] w-full text-sm"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{t('common.add')}</span>
            </button>
          </div>
        </div>

        <p className="text-[11px] text-[var(--text-muted)]">
          {t('pantry.expiryNote')}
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

      {/* Smart Pantry Filter Tabs + Category & Search */}
      {pantry.length > 0 && (
        <div className="mt-5 space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { key: 'all', label: t('pantry.filterAll', { count: pantry.length }) },
                { key: 'Today', label: t('common.today') },
                { key: 'Soon', label: t('common.soon') },
                { key: 'Normal', label: t('common.normal') },
                { key: 'low', label: t('pantry.filterLow') },
                {
                  key: 'expiring',
                  label:
                    expiringSoon.length - expiredItems.length > 0
                      ? t('pantry.filterExpiringCount', {
                          count: expiringSoon.length - expiredItems.length,
                        })
                      : t('pantry.filterExpiring'),
                },
                ...(expiredItems.length > 0
                  ? [
                      {
                        key: 'expired' as const,
                        label: t('pantry.filterPastDate', { count: expiredItems.length }),
                      },
                    ]
                  : []),
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterTab(tab.key)}
                className={`min-h-[36px] rounded-full border px-3 py-1 text-xs font-medium transition ${
                  filterTab === tab.key
                    ? 'border-[var(--primary-forest)] bg-[var(--primary-forest)] text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-ivory)] text-[var(--text-muted)] hover:text-[var(--text-charcoal)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={pantrySearch}
                onChange={(e) => setPantrySearch(e.target.value)}
                placeholder={t('pantry.filterPlaceholder')}
                aria-label={t('pantry.filterPlaceholder')}
                className="min-h-[40px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-ivory)] py-1.5 pr-3 pl-8 text-xs text-[var(--text-charcoal)] placeholder:text-[var(--text-muted)]"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'all' | IngredientCategory)
              }
              aria-label={t('pantry.filterByCategory')}
              className="min-h-[40px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-2.5 py-1.5 text-xs text-[var(--text-charcoal)]"
            >
              <option value="all">{t('cat.all')}</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {t(`cat.${cat}` as TranslationKey)}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Expiry Rescue Alert (<=3 days) */}
      {expiringSoon.length > 0 && (
        <div
          role="status"
          className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--badge-warn-border)] bg-[var(--badge-warn-bg)] px-3.5 py-2.5 text-xs text-[var(--badge-warn-text)]"
        >
          <span>
            <strong>{t('pantry.expiringSoonLabel')}</strong>{' '}
            {expiringSoon
              .slice(0, 3)
              .map(({ item, daysLeft }) => {
                const info = INGREDIENT_BY_ID.get(item.ingredientId);
                const name = info
                  ? getLocalizedIngredientName(info, uiLanguage)
                  : item.ingredientId;
                return `${name} (${formatExpiryCountdown(daysLeft)})`;
              })
              .join(', ')}
            {expiringSoon.length > 3
              ? ` ${t('pantry.moreCount', { count: expiringSoon.length - 3 })}`
              : ''}
          </span>
          <button
            type="button"
            onClick={() => setFilterTab('expiring')}
            className="font-semibold underline"
          >
            {t('pantry.viewExpiring')}
          </button>
        </div>
      )}

      {/* Pantry List */}
      <div className="mt-4">
        {sortedPantry.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-4 py-8 text-center">
            <p className="text-sm font-medium text-[var(--text-charcoal)]">
              {t('pantry.emptyTitle')}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {t('pantry.emptyBody')}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)] border-t border-b border-[var(--border-subtle)]">
            {sortedPantry.map((item) => {
              const info = INGREDIENT_BY_ID.get(item.ingredientId);
              const displayName = info
                ? getLocalizedIngredientName(info, uiLanguage)
                : formatUnknownIngredientName(item.ingredientId);
              const isEditing = editingId === item.ingredientId;

              return (
                <li
                  key={item.ingredientId}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-[160px]">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[var(--text-charcoal)]">
                        {displayName}
                      </span>
                      {info && displayName !== info.name && (
                        <span className="text-xs text-[var(--text-muted)]">
                          {info.name}
                        </span>
                      )}
                    </div>
                    {item.expiryDate && !isEditing && (() => {
                      const days = getDaysUntilExpiry(item.expiryDate);
                      const isPast = days !== null && days < 0;
                      return (
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px]">
                          <span
                            className={
                              isPast
                                ? 'font-medium text-[var(--badge-danger-text)]'
                                : 'text-[var(--text-muted)]'
                            }
                          >
                            {t('pantry.expiryLabel', { date: item.expiryDate })}
                            {days !== null ? ` (${formatExpiryCountdown(days)})` : ''}
                          </span>
                          {isPast && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateItem(
                                  item.ingredientId,
                                  item.quantity,
                                  item.priority,
                                  undefined,
                                  item.isLow
                                )
                              }
                              className="rounded border border-[var(--border-subtle)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--primary-forest)] hover:bg-[var(--sage-soft)]"
                            >
                              {t('pantry.stillUsable')}
                            </button>
                          )}
                        </div>
                      );
                    })()}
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
                          aria-label={`${t('pantry.quantity')} ${displayName}`}
                        />
                        <span className="border-l border-[var(--border-subtle)] bg-[var(--bg-warm)] px-2 py-1 text-[11px] text-[var(--text-muted)]">
                          {t(`unit.${item.unit}` as TranslationKey)}
                        </span>
                      </div>

                      <select
                        value={editPriority}
                        onChange={(e) => setEditPriority(e.target.value as Priority)}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--text-charcoal)]"
                        aria-label={`${t('pantry.priority')} ${displayName}`}
                      >
                        <option value="Normal">{t('common.normal')}</option>
                        <option value="Soon">{t('common.soon')}</option>
                        <option value="Today">{t('common.today')}</option>
                      </select>

                      <input
                        type="date"
                        value={editExpiry}
                        onChange={(e) => setEditExpiry(e.target.value)}
                        aria-label={`${t('pantry.expiryOptional')} ${displayName}`}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--text-charcoal)]"
                      />

                      <button
                        type="button"
                        onClick={() => saveEdit(item.ingredientId)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[var(--primary-forest)] px-2.5 py-1 text-xs font-medium text-white hover:bg-[var(--primary-forest-dark)]"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>{t('common.save')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="min-h-[36px] rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--text-muted)]"
                      >
                        {t('common.cancel')}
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
                            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center p-1.5 text-[var(--text-muted)] hover:text-[var(--text-charcoal)]"
                            aria-label={`- ${displayName}`}
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="px-2 text-xs font-semibold text-[var(--text-charcoal)]">
                            {item.quantity} {t(`unit.${item.unit}` as TranslationKey)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onAdjustQuantity(
                                item.ingredientId,
                                item.unit === 'piece' ? 1 : 25
                              )
                            }
                            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center p-1.5 text-[var(--text-muted)] hover:text-[var(--text-charcoal)]"
                            aria-label={`+ ${displayName}`}
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                      {!onAdjustQuantity && (
                        <span className="text-sm font-medium text-[var(--text-charcoal)]">
                          {item.quantity} {t(`unit.${item.unit}` as TranslationKey)}
                        </span>
                      )}
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${PRIORITY_STYLES[item.priority]}`}
                      >
                        {t(`common.${item.priority.toLowerCase()}` as TranslationKey)}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-warm)] hover:text-[var(--text-charcoal)]"
                          aria-label={`${t('common.edit')} ${displayName}`}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(item.ingredientId)}
                          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--badge-danger-bg)] hover:text-[var(--badge-danger-text)]"
                          aria-label={`${t('common.remove')} ${displayName}`}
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

      <PantryScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onConfirmItems={(items) => {
          for (const item of items) {
            onAddOrMerge(item);
          }
        }}
      />

      {lastRemovedItem && (
        <div
          role="status"
          className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] px-3.5 py-2.5 text-xs"
        >
          <span className="text-[var(--text-charcoal)]">
            {t('pantry.removedToast', { name: lastRemovedName })}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onAddOrMerge(lastRemovedItem);
                setLastRemovedItem(null);
              }}
              className="font-semibold text-[var(--link-forest)] underline-offset-4 hover:underline"
            >
              {t('common.undo')}
            </button>
            <button
              type="button"
              onClick={() => setLastRemovedItem(null)}
              className="p-1 text-[var(--text-muted)] hover:text-[var(--text-charcoal)]"
              aria-label={t('common.dismiss')}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDeleteId)}
        title={t('pantry.removeConfirmTitle')}
        description={t('pantry.removeConfirmDesc', { name: pendingDeleteName })}
        confirmLabel={t('common.remove')}
        destructive
        onConfirm={() => {
          if (pendingDeleteId) {
            const existing = pantry.find((p) => p.ingredientId === pendingDeleteId);
            if (existing) setLastRemovedItem(existing);
            onRemoveItem(pendingDeleteId);
          }
          setPendingDeleteId(null);
        }}
        onCancel={() => setPendingDeleteId(null)}
      />
    </section>
  );
}
