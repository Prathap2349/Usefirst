'use client';

import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  ExternalLink,
  MessageCircle,
  Plus,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  Utensils,
} from 'lucide-react';
import { AppNavbar } from '@/components/AppNavbar';
import { useAppStore } from '@/components/AppStoreProvider';
import {
  getLocalizedIngredientName,
  INGREDIENT_BY_ID,
  resolveIngredientAlias,
} from '@/lib/ingredients/dictionary';
import {
  buildWhatsAppShareUrl,
  formatShoppingListText,
  getEnglishStoreQuery,
  getGroceryStoreById,
  GROCERY_STORES,
  GroceryStoreId,
} from '@/lib/shopping/stores';
import { ShoppingListItem, Unit } from '@/lib/types';
import { TranslationKey } from '@/lib/i18n/types';

const STORE_PREF_KEY = 'usefirst_preferred_grocery_store';

export default function ShoppingListPage() {
  const {
    uiLanguage,
    t,
    shoppingList,
    addShoppingItem,
    toggleShoppingItem,
    updateShoppingItem,
    removeShoppingItem,
    clearCompletedShopping,
    addOrMergePantryItem,
    showToast,
  } = useAppStore();

  const [name, setName] = useState('');
  const [qtyStr, setQtyStr] = useState('1');
  const [unit, setUnit] = useState<Unit>('piece');
  const [category, setCategory] = useState('vegetable');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editQty, setEditQty] = useState('1');

  const [pantryPromptItem, setPantryPromptItem] =
    useState<ShoppingListItem | null>(null);
  const [pantryQtyStr, setPantryQtyStr] = useState('1');

  const [storeId, setStoreId] = useState<GroceryStoreId>(() => {
    if (typeof window === 'undefined') return 'blinkit';
    try {
      const saved = window.localStorage.getItem(STORE_PREF_KEY);
      return getGroceryStoreById(saved).id;
    } catch {
      return 'blinkit';
    }
  });

  const selectedStore = useMemo(() => getGroceryStoreById(storeId), [storeId]);

  const handleStoreChange = (nextId: GroceryStoreId) => {
    setStoreId(nextId);
    try {
      window.localStorage.setItem(STORE_PREF_KEY, nextId);
    } catch {
      // Ignore storage errors
    }
  };

  const getDisplayName = (item: ShoppingListItem) => {
    if (item.ingredientId) {
      const info = INGREDIENT_BY_ID.get(item.ingredientId);
      if (info) return getLocalizedIngredientName(info, uiLanguage);
    }
    return item.name;
  };

  const uncheckedItems = useMemo(
    () => shoppingList.filter((item) => !item.purchased),
    [shoppingList]
  );
  const nextUncheckedItem = uncheckedItems[0] ?? null;
  const nextUncheckedQuery = nextUncheckedItem
    ? getEnglishStoreQuery(nextUncheckedItem)
    : '';
  const whatsappUrl = useMemo(
    () => buildWhatsAppShareUrl(shoppingList),
    [shoppingList]
  );

  const handleCopyList = async () => {
    const text = formatShoppingListText(shoppingList);
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${t('common.copy')} ✓`);
    } catch {
      showToast('Clipboard copy failed.');
    }
  };

  const grouped = useMemo(() => {
    const map = new Map<string, ShoppingListItem[]>();
    for (const item of shoppingList) {
      const cat = item.category || 'other';
      const arr = map.get(cat) ?? [];
      arr.push(item);
      map.set(cat, arr);
    }
    return Array.from(map.entries());
  }, [shoppingList]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    const qty = Number(qtyStr);
    if (!trimmed || !Number.isFinite(qty) || qty <= 0) return;

    const resolved = resolveIngredientAlias(trimmed);
    addShoppingItem({
      ingredientId:
        resolved.status === 'matched' ? resolved.ingredient.id : undefined,
      name: resolved.status === 'matched' ? resolved.ingredient.name : trimmed,
      quantity: qty,
      unit: resolved.status === 'matched' ? resolved.ingredient.defaultUnit : unit,
      category:
        resolved.status === 'matched' ? resolved.ingredient.category : category,
    });
    setName('');
    setQtyStr('1');
  };

  const openAddToPantry = (item: ShoppingListItem) => {
    setPantryPromptItem(item);
    setPantryQtyStr(String(item.quantity));
  };

  const confirmAddToPantry = () => {
    if (!pantryPromptItem) return;
    const qty = Number(pantryQtyStr);
    if (!Number.isFinite(qty) || qty <= 0) return;

    const resolved = pantryPromptItem.ingredientId
      ? { status: 'matched' as const, id: pantryPromptItem.ingredientId }
      : resolveIngredientAlias(pantryPromptItem.name);

    const targetId =
      'id' in resolved
        ? resolved.id
        : resolved.status === 'matched'
          ? resolved.ingredient.id
          : null;

    if (!targetId) {
      showToast(t('pantry.unsupportedIngredient', { query: pantryPromptItem.name }));
      setPantryPromptItem(null);
      return;
    }

    addOrMergePantryItem({
      ingredientId: targetId,
      quantity: qty,
      unit: (pantryPromptItem.unit as Unit) || 'piece',
      priority: 'Normal',
    });
    showToast(`${getDisplayName(pantryPromptItem)} ✓`);
    setPantryPromptItem(null);
  };

  const completedCount = shoppingList.filter((s) => s.purchased).length;
  const progressPct =
    shoppingList.length > 0
      ? Math.round((completedCount / shoppingList.length) * 100)
      : 0;

  const handleMarkAllPurchased = () => {
    for (const item of uncheckedItems) {
      toggleShoppingItem(item.id);
    }
    showToast(`${uncheckedItems.length} ✓`);
  };

  const handleBatchAddPurchasedToPantry = () => {
    const purchased = shoppingList.filter((s) => s.purchased);
    let addedCount = 0;
    for (const item of purchased) {
      const targetId =
        item.ingredientId ??
        (() => {
          const res = resolveIngredientAlias(item.name);
          return res.status === 'matched' ? res.ingredient.id : null;
        })();
      if (!targetId) continue;
      addOrMergePantryItem({
        ingredientId: targetId,
        quantity: item.quantity,
        unit: (item.unit as Unit) || 'piece',
        priority: 'Normal',
      });
      addedCount += 1;
    }
    if (addedCount > 0) {
      clearCompletedShopping();
      showToast(`${addedCount} ✓`);
    }
  };

  const formatCategory = (cat: string) => {
    const key = `cat.${cat}` as TranslationKey;
    const translated = t(key);
    return translated === key ? cat.replace(/_/g, ' ') : translated;
  };

  return (
    <div className="min-h-screen bg-[var(--bg-ivory)] pb-24 text-[var(--text-charcoal)] md:pb-8">
      <AppNavbar />

      <main id="main" className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-editorial text-3xl text-[var(--text-charcoal)] sm:text-4xl">
              {t('shopping.title')}
            </h1>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {t('shopping.subtitle', {
                remaining: uncheckedItems.length,
                purchased: completedCount,
              })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {uncheckedItems.length > 0 && (
              <button
                type="button"
                onClick={handleMarkAllPurchased}
                className="uf-btn uf-btn-secondary min-h-[44px] text-xs"
              >
                <Check className="h-3.5 w-3.5 text-[var(--link-forest)]" aria-hidden="true" />
                <span>{t('common.confirm')} ({uncheckedItems.length})</span>
              </button>
            )}
            {completedCount > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleBatchAddPurchasedToPantry}
                  aria-label={t('shopping.movePurchasedToPantry')}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] bg-[var(--badge-passed-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--badge-passed-text)] hover:opacity-90"
                >
                  <Utensils className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('shopping.movePurchasedToPantry')} ({completedCount})</span>
                </button>
                <button
                  type="button"
                  onClick={clearCompletedShopping}
                  className="uf-btn uf-btn-secondary min-h-[44px] text-xs"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('shopping.clearPurchased')} ({completedCount})</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Shopping Progress Indicator */}
        {shoppingList.length > 0 && (
          <div aria-label={t('shopping.title')} className="uf-panel-muted space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--text-charcoal)]">
                {completedCount} / {shoppingList.length}
              </span>
              <span className="font-semibold text-[var(--link-forest)]">
                {progressPct}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-warm)]">
              <div
                className="h-full rounded-full bg-[var(--primary-forest)] transition-all duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Order online toolbar */}
        <section aria-label="Order online" className="uf-panel-muted">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-charcoal)]">
                <ShoppingBag className="h-4 w-4 text-[var(--link-forest)]" aria-hidden="true" />
                <label htmlFor="grocery-store-select">Store:</label>
              </div>
              <select
                id="grocery-store-select"
                value={selectedStore.id}
                onChange={(e) => handleStoreChange(e.target.value as GroceryStoreId)}
                className="uf-select text-xs font-medium"
              >
                {GROCERY_STORES.map((store) => (
                  <option key={store.id} value={store.id}>
                    {store.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {nextUncheckedItem ? (
                <a
                  href={selectedStore.buildSearchUrl(nextUncheckedQuery)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="uf-btn uf-btn-primary min-h-[44px] text-xs"
                >
                  <span>{nextUncheckedQuery}</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : null}

              <button
                type="button"
                disabled={shoppingList.length === 0}
                onClick={() => void handleCopyList()}
                className="uf-btn uf-btn-secondary min-h-[44px] text-xs"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('common.copy')}</span>
              </button>

              {shoppingList.length > 0 && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="uf-btn uf-btn-secondary min-h-[44px] text-xs"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-[var(--link-forest)]" aria-hidden="true" />
                  <span>{t('results.shareWhatsApp')}</span>
                </a>
              )}
            </div>
          </div>
        </section>

        {/* Add Custom Item */}
        <form
          onSubmit={handleAdd}
          className="uf-panel-muted grid grid-cols-1 gap-3 sm:grid-cols-12"
        >
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('shopping.itemPlaceholder')}
            className="uf-input sm:col-span-5"
          />
          <input
            type="number"
            step="any"
            min="0.01"
            value={qtyStr}
            onChange={(e) => setQtyStr(e.target.value)}
            aria-label={t('pantry.quantity')}
            className="uf-input sm:col-span-2"
          />
          <select
            value={unit}
            onChange={(e) => setUnit(e.target.value as Unit)}
            aria-label={t('unit.unit')}
            className="uf-select sm:col-span-2"
          >
            <option value="piece">{t('unit.piece')}</option>
            <option value="g">{t('unit.g')}</option>
            <option value="ml">{t('unit.ml')}</option>
          </select>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label={t('pantry.filterByCategory')}
            className="uf-select sm:col-span-2"
          >
            <option value="vegetable">{t('cat.vegetable')}</option>
            <option value="grain_lentil">{t('cat.grain_lentil')}</option>
            <option value="dairy_protein">{t('cat.dairy_protein')}</option>
            <option value="spice_condiment">{t('cat.spice_condiment')}</option>
            <option value="other">{t('cat.all')}</option>
          </select>
          <button
            type="submit"
            aria-label={t('shopping.addItem')}
            className="uf-btn uf-btn-primary text-xs sm:col-span-1"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span className="sm:hidden">{t('shopping.addItem')}</span>
          </button>
        </form>

        {/* List */}
        {shoppingList.length === 0 ? (
          <div className="uf-panel border-dashed py-12 text-center">
            <ShoppingCart className="mx-auto h-8 w-8 text-[var(--text-muted)]" />
            <p className="mt-3 text-sm font-medium text-[var(--text-charcoal)]">
              {t('shopping.emptyTitle')}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {t('shopping.emptyBody')}
            </p>
          </div>
        ) : (
          <div className="uf-panel space-y-6">
            {grouped.map(([cat, items]) => (
              <section key={cat}>
                <h2 className="border-b border-[var(--border-subtle)] pb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {formatCategory(cat)}
                </h2>
                <ul className="divide-y divide-[var(--border-subtle)]">
                  {items.map((item) => {
                    const isEditing = editingId === item.id;
                    const displayName = getDisplayName(item);
                    const unitLabel = t(`unit.${item.unit}` as TranslationKey);
                    return (
                      <li
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                      >
                        {isEditing ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-2.5 py-1 text-xs"
                            />
                            <input
                              type="number"
                              step="any"
                              min="0.01"
                              value={editQty}
                              onChange={(e) => setEditQty(e.target.value)}
                              className="w-20 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-2.5 py-1 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const q = Number(editQty);
                                if (editName.trim() && Number.isFinite(q) && q > 0) {
                                  updateShoppingItem(item.id, q, editName.trim());
                                }
                                setEditingId(null);
                              }}
                              className="min-h-[36px] rounded-lg bg-[var(--primary-forest)] px-2.5 py-1 text-xs font-medium text-white"
                            >
                              {t('common.save')}
                            </button>
                          </div>
                        ) : (
                          <label className="flex cursor-pointer items-center gap-3">
                            <input
                              type="checkbox"
                              checked={item.purchased}
                              onChange={() => toggleShoppingItem(item.id)}
                              className="h-4 w-4 rounded accent-[var(--primary-forest)]"
                            />
                            <span
                              className={
                                item.purchased
                                  ? 'line-through text-[var(--text-muted)]'
                                  : 'font-medium text-[var(--text-charcoal)]'
                              }
                            >
                              {displayName} — {item.quantity}{' '}
                              {unitLabel === `unit.${item.unit}` ? item.unit : unitLabel}
                            </span>
                          </label>
                        )}

                        <div className="flex flex-wrap items-center gap-2">
                          {!item.purchased && !isEditing && (() => {
                            const englishQuery = getEnglishStoreQuery(item);
                            return (
                              <a
                                href={selectedStore.buildSearchUrl(englishQuery)}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`${englishQuery} (${selectedStore.label})`}
                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent-turmeric)] px-3.5 py-2 text-xs font-semibold text-white transition hover:opacity-95"
                              >
                                <span>{selectedStore.label}</span>
                                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                              </a>
                            );
                          })()}
                          {item.purchased && !isEditing && (
                            <button
                              type="button"
                              onClick={() => openAddToPantry(item)}
                              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-[var(--badge-passed-bg)] px-3 py-2 text-xs font-medium text-[var(--badge-passed-text)]"
                            >
                              <Utensils className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{t('shopping.movePurchasedToPantry')}</span>
                            </button>
                          )}
                          {!isEditing && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(item.id);
                                setEditName(item.name);
                                setEditQty(String(item.quantity));
                              }}
                              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl p-2 text-[var(--text-muted)] hover:bg-[var(--bg-warm)]"
                              aria-label={`${t('common.edit')} ${displayName}`}
                            >
                              <Edit3 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => removeShoppingItem(item.id)}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl p-2 text-[var(--text-muted)] hover:bg-[var(--badge-danger-bg)] hover:text-[var(--badge-danger-text)]"
                            aria-label={`${t('common.remove')} ${displayName}`}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </main>

      {/* Add to Pantry Quantity Confirmation Modal */}
      {pantryPromptItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 shadow-xl">
            <h2 className="text-base font-semibold text-[var(--text-charcoal)]">
              {getDisplayName(pantryPromptItem)}
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {t('pantry.quantity')}
            </p>
            <div className="mt-4 flex items-center gap-2">
              <input
                type="number"
                step="any"
                min="0.01"
                value={pantryQtyStr}
                onChange={(e) => setPantryQtyStr(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2 text-sm"
              />
              <span className="text-xs font-medium text-[var(--text-muted)]">
                {pantryPromptItem.unit}
              </span>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPantryPromptItem(null)}
                className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] px-3.5 py-2 text-xs font-medium"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={confirmAddToPantry}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-[var(--primary-forest)] px-4 py-2 text-xs font-semibold text-white"
              >
                <Check className="h-3.5 w-3.5" />
                <span>{t('common.add')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
