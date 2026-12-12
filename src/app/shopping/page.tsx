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
import { resolveIngredientAlias } from '@/lib/ingredients/dictionary';
import {
  buildWhatsAppShareUrl,
  formatShoppingListText,
  getEnglishStoreQuery,
  getGroceryStoreById,
  GROCERY_STORES,
  GroceryStoreId,
} from '@/lib/shopping/stores';
import { ShoppingListItem, Unit } from '@/lib/types';

const STORE_PREF_KEY = 'usefirst_preferred_grocery_store';

export default function ShoppingListPage() {
  const {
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
      // Ignore storage quota / privacy mode errors
    }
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
      showToast('Shopping list copied.');
    } catch {
      showToast('Could not copy shopping list.');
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
      showToast(
        `"${pantryPromptItem.name}" is a custom item not in the canonical pantry dictionary.`
      );
      setPantryPromptItem(null);
      return;
    }

    addOrMergePantryItem({
      ingredientId: targetId,
      quantity: qty,
      unit: (pantryPromptItem.unit as Unit) || 'piece',
      priority: 'Normal',
    });
    showToast(`Added ${pantryPromptItem.name} to your pantry.`);
    setPantryPromptItem(null);
  };

  const completedCount = shoppingList.filter((s) => s.purchased).length;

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
      showToast(`Moved ${addedCount} purchased item(s) to your pantry.`);
    } else {
      showToast('None of the purchased items matched canonical pantry ingredients.');
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-ivory)] pb-24 text-[var(--text-charcoal)] md:pb-8">
      <AppNavbar />

      <main id="main" className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-editorial text-3xl text-[var(--text-charcoal)]">
              Smart Shopping List
            </h1>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Connected with missing recipe ingredients. Mark purchased items and add them to your pantry.
            </p>
          </div>

          {completedCount > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleBatchAddPurchasedToPantry}
                aria-label={`Move ${completedCount} purchased items to pantry`}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--badge-passed-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--badge-passed-text)] hover:opacity-90"
              >
                <Utensils className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Move purchased to pantry ({completedCount})</span>
              </button>
              <button
                type="button"
                onClick={clearCompletedShopping}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear completed ({completedCount})</span>
              </button>
            </div>
          )}
        </div>

        {/* Order online toolbar */}
        <section
          aria-label="Order online"
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 shadow-xs sm:p-5"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-charcoal)]">
                <ShoppingBag className="h-4 w-4 text-[var(--primary-forest)]" aria-hidden="true" />
                <label htmlFor="grocery-store-select">Order online:</label>
              </div>
              <select
                id="grocery-store-select"
                value={selectedStore.id}
                onChange={(e) => handleStoreChange(e.target.value as GroceryStoreId)}
                aria-label="Select preferred grocery store"
                className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2 text-xs font-medium text-[var(--text-charcoal)]"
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
                  aria-label={`Buy next item (${nextUncheckedQuery}) on ${selectedStore.label}`}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--primary-forest)] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[var(--primary-forest-dark)]"
                >
                  <span>Buy next: {nextUncheckedQuery}</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  aria-label="Buy next item (no unchecked items)"
                  className="inline-flex min-h-[44px] cursor-not-allowed items-center gap-1.5 rounded-xl bg-[var(--primary-forest)]/45 px-3.5 py-2 text-xs font-semibold text-white"
                >
                  <span>Buy next</span>
                </button>
              )}

              <button
                type="button"
                disabled={shoppingList.length === 0}
                onClick={() => void handleCopyList()}
                aria-label="Copy shopping list"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3.5 py-2 text-xs font-medium text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy list</span>
              </button>

              {shoppingList.length > 0 ? (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Share shopping list on WhatsApp"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3.5 py-2 text-xs font-medium text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-[var(--primary-forest)]" aria-hidden="true" />
                  <span>Share on WhatsApp</span>
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  aria-label="Share shopping list on WhatsApp"
                  className="inline-flex min-h-[44px] cursor-not-allowed items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3.5 py-2 text-xs font-medium text-[var(--text-muted)] opacity-50"
                >
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Share on WhatsApp</span>
                </button>
              )}
            </div>
          </div>
          <p className="mt-2.5 text-xs text-[var(--text-muted)]">
            Opens the store&apos;s search. Prices and delivery are set by the store.
          </p>
        </section>

        {/* Add Custom Item */}
        <form
          onSubmit={handleAdd}
          className="grid grid-cols-1 gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-xs sm:grid-cols-12"
        >
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Add item (e.g. Green chilli, Tomato)..."
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2.5 text-sm sm:col-span-5"
          />
          <input
            type="number"
            step="any"
            min="0.01"
            value={qtyStr}
            onChange={(e) => setQtyStr(e.target.value)}
            aria-label="Quantity"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2.5 text-sm sm:col-span-2"
          />
          <select
            value={unit}
            onChange={(e) => setUnit(e.target.value as Unit)}
            aria-label="Unit"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2.5 text-sm sm:col-span-2"
          >
            <option value="piece">piece</option>
            <option value="g">g</option>
            <option value="ml">ml</option>
          </select>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Category"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2.5 text-sm sm:col-span-2"
          >
            <option value="vegetable">Vegetable</option>
            <option value="grain_lentil">Grain / Dal</option>
            <option value="dairy_protein">Dairy / Protein</option>
            <option value="spice_condiment">Spice</option>
            <option value="other">Other</option>
          </select>
          <button
            type="submit"
            aria-label="Add item to shopping list"
            className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-[var(--primary-forest)] px-4 py-2.5 text-xs font-semibold text-white sm:col-span-1"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span className="sm:hidden">Add</span>
          </button>
        </form>

        {/* List */}
        {shoppingList.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface)] p-10 text-center">
            <ShoppingCart className="mx-auto h-8 w-8 text-[var(--text-muted)]" />
            <p className="mt-3 text-sm font-medium text-[var(--text-charcoal)]">
              Your shopping list is empty
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Add missing ingredients from any recipe or enter custom items above.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {grouped.map(([cat, items]) => (
              <section
                key={cat}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-xs"
              >
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {cat.replace(/_/g, ' ')}
                </h2>
                <ul className="mt-3 divide-y divide-[var(--border-subtle)]">
                  {items.map((item) => {
                    const isEditing = editingId === item.id;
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
                              className="rounded-lg bg-[var(--primary-forest)] px-2.5 py-1 text-xs font-medium text-white"
                            >
                              Save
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
                              {item.name} — {item.quantity} {item.unit}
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
                                aria-label={`Buy ${englishQuery} on ${selectedStore.label}`}
                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent-turmeric)] px-3.5 py-2 text-xs font-semibold text-white transition hover:opacity-95"
                              >
                                <span>Buy</span>
                                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                              </a>
                            );
                          })()}
                          {item.purchased && !isEditing && (
                            <button
                              type="button"
                              onClick={() => openAddToPantry(item)}
                              aria-label={`Add ${item.name} to my pantry`}
                              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-[var(--badge-passed-bg)] px-3 py-2 text-xs font-medium text-[var(--badge-passed-text)]"
                            >
                              <Utensils className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Add to my pantry</span>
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
                              aria-label={`Edit ${item.name}`}
                            >
                              <Edit3 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => removeShoppingItem(item.id)}
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl p-2 text-[var(--text-muted)] hover:bg-[var(--badge-danger-bg)] hover:text-[var(--badge-danger-text)]"
                            aria-label={`Remove ${item.name}`}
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
              Add {pantryPromptItem.name} to pantry
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Confirm the quantity you purchased before updating your pantry.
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
                className="rounded-xl border border-[var(--border-subtle)] px-3.5 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmAddToPantry}
                className="inline-flex items-center gap-1 rounded-xl bg-[var(--primary-forest)] px-4 py-2 text-xs font-semibold text-white"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Add to pantry</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
