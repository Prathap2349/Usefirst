'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import {
  createTranslator,
  getLanguageMeta,
  normalizeUiLanguage,
  TranslatorFn,
  UiLanguage,
} from '@/lib/i18n';
import {
  getDefaultPurchaseQuantity,
  INGREDIENT_BY_ID,
} from '@/lib/ingredients/dictionary';
import { computeNextConflictVersion } from '@/lib/recipes/fetchLane';
import { normalizeRecipeName } from '@/lib/recipes/ranking';
import {
  buildBackupPayload,
  parseAndValidateBackup,
  sanitizeSavedRecipes,
  sanitizeVideoAttachment,
} from '@/lib/storage/backup';
import { DEFAULT_PREFERENCES, SAMPLE_PANTRY } from '@/lib/storage/defaults';
import { idbClearAll, idbGet, idbSet } from '@/lib/storage/indexedDb';
import {
  clearAllLocalSettings,
  loadLastSyncedAt,
  loadLocalPreferences,
  loadLocalUpdatedAt,
  loadStorageMode,
  loadThemeMode,
  loadUiLanguage,
  saveLastSyncedAt,
  saveLocalPreferences,
  saveLocalUpdatedAt,
  saveStorageMode,
  saveThemeMode,
  saveUiLanguage,
} from '@/lib/storage/localPrefs';
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from '@/lib/supabase/client';
import {
  CloudKitchenState,
  fetchCloudKitchenState,
  mergeGuestAndCloudState,
  resolveSyncState,
  upsertCloudKitchenState,
  VersionConflictError,
  withExponentialBackoff,
} from '@/lib/supabase/sync';
import { sanitizeCloudKitchenState } from '@/lib/supabase/sanitizeCloud';
import {
  ActivityRecord,
  ActivityType,
  CookingPreferences,
  DayOfWeek,
  GenerateRecipesResponse,
  HistoryRecord,
  MealSlotType,
  PantryItem,
  PlannedMeal,
  Priority,
  RecipeCandidate,
  RecipeVideoAttachment,
  SavedRecipeRecord,
  ShoppingListItem,
  StorageMode,
  SyncStatus,
  ThemeMode,
  ValidatedRecipeEntry,
} from '@/lib/types';

const IDB_KEYS = {
  pantry: 'pantry',
  history: 'history',
  savedRecipes: 'savedRecipes',
  shoppingList: 'shoppingList',
  mealPlan: 'mealPlan',
  activityLog: 'activityLog',
  purchasedMissing: 'purchasedMissing',
} as const;

const PRIORITY_RANK: Record<Priority, number> = {
  Today: 3,
  Soon: 2,
  Normal: 1,
};

interface AppStoreContextValue {
  hydrated: boolean;
  isOnline: boolean;
  aiAvailable: boolean | null;
  supabaseConfigured: boolean;
  user: User | null;
  storageMode: StorageMode;
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  syncing: boolean;
  themeMode: ThemeMode;
  resolvedTheme: 'light' | 'dark';
  uiLanguage: UiLanguage;
  t: TranslatorFn;
  pantry: PantryItem[];
  preferences: CookingPreferences;
  history: HistoryRecord[];
  savedRecipes: SavedRecipeRecord[];
  shoppingList: ShoppingListItem[];
  mealPlan: PlannedMeal[];
  activityLog: ActivityRecord[];
  purchasedMissing: string[];
  toastMessage: string | null;
  showToast: (msg: string) => void;
  setThemeMode: (mode: ThemeMode) => void;
  setUiLanguage: (lang: UiLanguage) => void;
  addOrMergePantryItem: (item: PantryItem) => void;
  updatePantryItem: (
    ingredientId: string,
    quantity: number,
    priority: Priority,
    expiryDate?: string,
    isLow?: boolean
  ) => void;
  adjustPantryQuantity: (ingredientId: string, delta: number) => void;
  removePantryItem: (ingredientId: string) => void;
  loadSamplePantry: () => void;
  deductCookedIngredients: (
    recipeName: string,
    deductions: { ingredientId: string; quantity: number }[],
    note?: string
  ) => { ok: boolean; error?: string };
  canUndoDeduction: boolean;
  undoLastDeduction: () => void;
  updateSavedRecipeJournal: (
    signature: string,
    patch: { rating?: number; notes?: string }
  ) => void;
  setPreferences: (next: CookingPreferences) => void;
  recordGenerationRun: (res: GenerateRecipesResponse, pantryCount: number) => void;
  saveRecipe: (entry: ValidatedRecipeEntry) => void;
  saveOriginalDish: (recipe: RecipeCandidate) => void;
  setRecipeVideo: (
    signature: string,
    video: RecipeVideoAttachment,
    autoSavePayload?:
      | { kind: 'validated'; entry: ValidatedRecipeEntry }
      | { kind: 'original'; recipe: RecipeCandidate }
  ) => void;
  removeRecipeVideo: (signature: string) => void;
  removeSavedRecipe: (signature: string) => void;
  toggleFavouriteRecipe: (signature: string) => void;
  isRecipeSaved: (signature: string) => boolean;
  togglePurchasedMissing: (key: string) => void;
  deleteHistoryRecord: (id: string) => void;
  clearHistory: () => Promise<void>;
  clearPantry: () => Promise<void>;
  clearSaved: () => Promise<void>;
  clearShoppingList: () => Promise<void>;
  clearAllLocal: () => Promise<void>;
  addShoppingItem: (item: Omit<ShoppingListItem, 'id' | 'addedAt' | 'purchased'>) => void;
  addMissingToShoppingList: (
    items: { ingredientId?: string; name: string; quantity: number; unit: string }[]
  ) => void;
  toggleShoppingItem: (id: string) => void;
  updateShoppingItem: (id: string, quantity: number, name: string) => void;
  removeShoppingItem: (id: string) => void;
  clearCompletedShopping: () => void;
  addPlannedMeal: (params: {
    day: DayOfWeek;
    slot: MealSlotType;
    recipeName: string;
    recipeSignature?: string;
    candidate?: RecipeCandidate;
  }) => void;
  removePlannedMeal: (id: string) => void;
  movePlannedMeal: (id: string, day: DayOfWeek, slot: MealSlotType) => void;
  togglePlannedMealCompleted: (id: string) => void;
  exportBackupJson: () => string;
  importBackupJson: (raw: string) => { ok: boolean; error?: string };
  syncNow: () => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: (confirmEmail: string) => Promise<{ ok: boolean; error?: string }>;
}

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [aiAvailable, setAiAvailable] = useState<boolean | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [storageMode, setStorageModeState] = useState<StorageMode>('local');
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local_only');
  const [lastSyncedAt, setLastSyncedAtState] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light');
  const [uiLanguage, setUiLanguageState] = useState<UiLanguage>('en');

  const [pantry, setPantry] = useState<PantryItem[]>([]);
  const [preferences, setPreferencesState] =
    useState<CookingPreferences>(DEFAULT_PREFERENCES);
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [savedRecipes, setSavedRecipes] = useState<SavedRecipeRecord[]>([]);
  const [shoppingList, setShoppingList] = useState<ShoppingListItem[]>([]);
  const [mealPlan, setMealPlan] = useState<PlannedMeal[]>([]);
  const [activityLog, setActivityLog] = useState<ActivityRecord[]>([]);
  const [purchasedMissing, setPurchasedMissing] = useState<string[]>([]);
  const [lastPantrySnapshot, setLastPantrySnapshot] = useState<PantryItem[] | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [migrationDialogOpen, setMigrationDialogOpen] = useState(false);
  const [pendingCloudUser, setPendingCloudUser] = useState<User | null>(null);
  const [conflictCloudState, setConflictCloudState] =
    useState<CloudKitchenState | null>(null);

  const supabaseConfigured = isSupabaseConfigured();
  const autoSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncInFlightRef = useRef(false);
  const lastHandledUserIdRef = useRef<string | null>(null);
  const lastCloudVersionRef = useRef<number | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [undoEntry, setUndoEntry] = useState<{
    label: string;
    restore: () => void;
  } | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const markLocalMutated = useCallback(() => {
    saveLocalUpdatedAt(new Date().toISOString());
  }, []);

  const appendActivity = useCallback((type: ActivityType, label: string) => {
    const entry: ActivityRecord = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type,
      label,
      timestamp: new Date().toISOString(),
    };
    setActivityLog((prev) => {
      const next = [entry, ...prev].slice(0, 80);
      void idbSet(IDB_KEYS.activityLog, next);
      return next;
    });
  }, []);

  // Online / Offline listeners
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const updateOnline = () => {
      const online = navigator.onLine;
      setIsOnline(online);
      if (!online) {
        setSyncStatus('offline');
      }
    };
    updateOnline();
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    return () => {
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
    };
  }, []);

  // Hydrate local IndexedDB + localStorage + health check
  useEffect(() => {
    let active = true;
    async function hydrate() {
      const [
        storedPantry,
        storedHistory,
        storedSaved,
        storedShopping,
        storedMealPlan,
        storedActivity,
        storedPurchased,
      ] = await Promise.all([
        idbGet<PantryItem[]>(IDB_KEYS.pantry, []),
        idbGet<HistoryRecord[]>(IDB_KEYS.history, []),
        idbGet<SavedRecipeRecord[]>(IDB_KEYS.savedRecipes, []),
        idbGet<ShoppingListItem[]>(IDB_KEYS.shoppingList, []),
        idbGet<PlannedMeal[]>(IDB_KEYS.mealPlan, []),
        idbGet<ActivityRecord[]>(IDB_KEYS.activityLog, []),
        idbGet<string[]>(IDB_KEYS.purchasedMissing, []),
      ]);

      if (!active) return;
      setPantry(storedPantry);
      setHistory(storedHistory);
      setSavedRecipes(sanitizeSavedRecipes(storedSaved));
      setShoppingList(storedShopping);
      setMealPlan(storedMealPlan);
      setActivityLog(storedActivity);
      setPurchasedMissing(storedPurchased);
      const loadedPrefs = loadLocalPreferences();
      const loadedLang = loadUiLanguage();
      const resolvedLang = normalizeUiLanguage(
        loadedLang !== 'en' ? loadedLang : loadedPrefs.uiLanguage
      );
      setPreferencesState({ ...loadedPrefs, uiLanguage: resolvedLang });
      setUiLanguageState(resolvedLang);
      setThemeModeState(loadThemeMode());
      setStorageModeState(loadStorageMode());
      setLastSyncedAtState(loadLastSyncedAt());
      setHydrated(true);
    }

    void hydrate();

    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { aiAvailable?: boolean } | null) => {
        if (active && data) setAiAvailable(Boolean(data.aiAvailable));
      })
      .catch(() => {
        if (active) setAiAvailable(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Apply light / dark / system theme
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const apply = () => {
      const nextResolved: 'light' | 'dark' =
        themeMode === 'system'
          ? media.matches
            ? 'dark'
            : 'light'
          : themeMode;
      setResolvedTheme(nextResolved);
      const root = document.documentElement;
      if (nextResolved === 'dark') {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    };

    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [themeMode]);

  // Sync <html lang> with selected UI language
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = getLanguageMeta(uiLanguage).htmlLang;
  }, [uiLanguage]);

  const applyCloudStateLocally = useCallback((rawCloud: CloudKitchenState) => {
    const cloud = sanitizeCloudKitchenState(rawCloud);
    const cloudLang = normalizeUiLanguage(cloud.preferences.uiLanguage);
    setPantry(cloud.pantry);
    setPreferencesState({ ...cloud.preferences, uiLanguage: cloudLang });
    setUiLanguageState(cloudLang);
    saveUiLanguage(cloudLang);
    setSavedRecipes(cloud.saved_recipes);
    setHistory(cloud.history);
    setShoppingList(cloud.shopping_list);
    setMealPlan(cloud.meal_plan);
    setActivityLog(cloud.activity_log);
    setThemeModeState(cloud.theme_mode);

    void idbSet(IDB_KEYS.pantry, cloud.pantry);
    void idbSet(IDB_KEYS.savedRecipes, cloud.saved_recipes);
    void idbSet(IDB_KEYS.history, cloud.history);
    void idbSet(IDB_KEYS.shoppingList, cloud.shopping_list);
    void idbSet(IDB_KEYS.mealPlan, cloud.meal_plan);
    void idbSet(IDB_KEYS.activityLog, cloud.activity_log);
    saveLocalPreferences(cloud.preferences);
    saveThemeMode(cloud.theme_mode);

    setStorageModeState('cloud');
    saveStorageMode('cloud');
    lastCloudVersionRef.current = cloud.version ?? 1;
    setLastSyncedAtState(cloud.updated_at);
    saveLastSyncedAt(cloud.updated_at);
    saveLocalUpdatedAt(cloud.updated_at);
    setSyncStatus('synced');
  }, []);

  const syncNow = useCallback(async () => {
    if (syncInFlightRef.current) {
      return;
    }
    const client = getSupabaseBrowserClient();
    if (!client || !user) {
      setSyncStatus(supabaseConfigured ? 'sign_in_required' : 'local_only');
      return;
    }
    if (!navigator.onLine) {
      setSyncStatus('offline');
      return;
    }

    syncInFlightRef.current = true;
    setSyncing(true);
    setSyncStatus('syncing');
    try {
      const cloud = await withExponentialBackoff(() =>
        fetchCloudKitchenState(client, user.id)
      );
      if (cloud) {
        lastCloudVersionRef.current = cloud.version ?? 1;
      }
      const resolution = resolveSyncState({
        local: {
          pantry,
          preferences,
          savedRecipes,
          history,
          shoppingList,
          mealPlan,
          activityLog,
          themeMode,
        },
        localUpdatedAt: loadLocalUpdatedAt(),
        lastSyncedAt: loadLastSyncedAt(),
        cloud,
      });

      if (resolution.action === 'pull') {
        applyCloudStateLocally(resolution.state);
      } else if (resolution.action === 'push') {
        const expectedVersion = cloud ? cloud.version : null;
        const saved = await withExponentialBackoff(() =>
          upsertCloudKitchenState(
            client,
            user.id,
            resolution.payload,
            expectedVersion
          )
        );
        lastCloudVersionRef.current = saved.version ?? 1;
        setLastSyncedAtState(saved.updated_at);
        saveLastSyncedAt(saved.updated_at);
        saveLocalUpdatedAt(saved.updated_at);
        setStorageModeState('cloud');
        saveStorageMode('cloud');
        setSyncStatus('synced');
      } else if (resolution.action === 'conflict') {
        setConflictCloudState(resolution.cloud);
        setSyncStatus('sync_failed');
      } else {
        setSyncStatus('synced');
      }
    } catch (err) {
      if (err instanceof VersionConflictError) {
        try {
          const latestCloud = await fetchCloudKitchenState(client, user.id);
          if (latestCloud) {
            setConflictCloudState(latestCloud);
          }
        } catch {
          // Ignore follow-up fetch failure
        }
      }
      setSyncStatus('sync_failed');
    } finally {
      syncInFlightRef.current = false;
      setSyncing(false);
    }
  }, [
    activityLog,
    applyCloudStateLocally,
    history,
    mealPlan,
    pantry,
    preferences,
    savedRecipes,
    shoppingList,
    supabaseConfigured,
    themeMode,
    user,
  ]);

  const latestAuthSyncRef = useRef({
    hasLocal: false,
    syncNow,
  });
  useEffect(() => {
    latestAuthSyncRef.current = {
      hasLocal:
        pantry.length > 0 ||
        savedRecipes.length > 0 ||
        history.length > 0 ||
        shoppingList.length > 0 ||
        mealPlan.length > 0,
      syncNow,
    };
  }, [pantry.length, savedRecipes.length, history.length, shoppingList.length, mealPlan.length, syncNow]);

  const latestLocalStateRef = useRef({
    pantry,
    preferences,
    savedRecipes,
    history,
    shoppingList,
    mealPlan,
    activityLog,
    themeMode,
  });
  useEffect(() => {
    latestLocalStateRef.current = {
      pantry,
      preferences,
      savedRecipes,
      history,
      shoppingList,
      mealPlan,
      activityLog,
      themeMode,
    };
  }, [
    pantry,
    preferences,
    savedRecipes,
    history,
    shoppingList,
    mealPlan,
    activityLog,
    themeMode,
  ]);

  // Restore cloud session on startup & listen to auth state changes
  useEffect(() => {
    if (!hydrated) return;
    const client = getSupabaseBrowserClient();
    if (!client) {
      return;
    }

    void client.auth.getSession().then(async ({ data }) => {
      const sessionUser = data.session?.user ?? null;
      lastHandledUserIdRef.current = sessionUser?.id ?? null;
      setUser(sessionUser);
      if (sessionUser && loadStorageMode() === 'cloud' && navigator.onLine) {
        setSyncStatus('syncing');
        try {
          const cloud = await fetchCloudKitchenState(client, sessionUser.id);
          if (cloud) {
            lastCloudVersionRef.current = cloud.version ?? 1;
            const res = resolveSyncState({
              local: latestLocalStateRef.current,
              localUpdatedAt: loadLocalUpdatedAt(),
              lastSyncedAt: loadLastSyncedAt(),
              cloud,
            });
            if (res.action === 'pull') {
              applyCloudStateLocally(res.state);
            } else if (res.action === 'conflict') {
              setConflictCloudState(res.cloud);
              setSyncStatus('sync_failed');
            } else {
              setSyncStatus('synced');
            }
          }
        } catch {
          setSyncStatus('sync_failed');
        }
      }
    });

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);

      if (event === 'PASSWORD_RECOVERY') {
        if (typeof window !== 'undefined' && window.location.pathname !== '/auth/reset') {
          router.push('/auth/reset');
        }
        return;
      }

      if (event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        return;
      }

      if (event === 'SIGNED_IN' && nextUser) {
        // Ignore duplicate SIGNED_IN events fired on tab focus or session restore
        if (lastHandledUserIdRef.current === nextUser.id) {
          return;
        }
        lastHandledUserIdRef.current = nextUser.id;

        const { hasLocal, syncNow: latestSyncNow } = latestAuthSyncRef.current;
        if (hasLocal && loadStorageMode() === 'local') {
          setPendingCloudUser(nextUser);
          setMigrationDialogOpen(true);
        } else {
          setStorageModeState('cloud');
          saveStorageMode('cloud');
          void latestSyncNow();
        }
      }
      if (event === 'SIGNED_OUT') {
        lastHandledUserIdRef.current = null;
        lastCloudVersionRef.current = null;
        setStorageModeState('local');
        saveStorageMode('local');
        setSyncStatus('local_only');
      }
    });

    return () => subscription.unsubscribe();
  }, [hydrated, router, applyCloudStateLocally]);

  // Automatic debounced background sync when authenticated in cloud mode
  useEffect(() => {
    if (!hydrated || !user || storageMode !== 'cloud' || !isOnline) return;
    if (autoSyncTimerRef.current) clearTimeout(autoSyncTimerRef.current);
    autoSyncTimerRef.current = setTimeout(() => {
      void syncNow();
    }, 2500);
    return () => {
      if (autoSyncTimerRef.current) clearTimeout(autoSyncTimerRef.current);
    };
  }, [
    hydrated,
    user,
    storageMode,
    isOnline,
    pantry,
    preferences,
    savedRecipes,
    history,
    shoppingList,
    mealPlan,
    activityLog,
    themeMode,
    syncNow,
  ]);

  const setThemeMode = useCallback(
    (mode: ThemeMode) => {
      setThemeModeState(mode);
      saveThemeMode(mode);
      markLocalMutated();
    },
    [markLocalMutated]
  );

  const setUiLanguage = useCallback(
    (lang: UiLanguage) => {
      const safeLang = normalizeUiLanguage(lang);
      setUiLanguageState(safeLang);
      saveUiLanguage(safeLang);
      setPreferencesState((prev) => {
        const next = { ...prev, uiLanguage: safeLang };
        saveLocalPreferences(next);
        return next;
      });
      markLocalMutated();
    },
    [markLocalMutated]
  );

  const addOrMergePantryItem = useCallback(
    (incoming: PantryItem) => {
      const now = new Date().toISOString();
      setPantry((prev) => {
        const idx = prev.findIndex((p) => p.ingredientId === incoming.ingredientId);
        let next: PantryItem[];
        if (idx === -1) {
          next = [...prev, { ...incoming, addedAt: incoming.addedAt ?? now }];
        } else {
          next = [...prev];
          const existing = next[idx];
          next[idx] = {
            ...existing,
            quantity: Number((existing.quantity + incoming.quantity).toFixed(3)),
            priority:
              PRIORITY_RANK[incoming.priority] > PRIORITY_RANK[existing.priority]
                ? incoming.priority
                : existing.priority,
            expiryDate: incoming.expiryDate ?? existing.expiryDate,
            addedAt: now,
          };
        }
        void idbSet(IDB_KEYS.pantry, next);
        return next;
      });
      markLocalMutated();
      const label =
        INGREDIENT_BY_ID.get(incoming.ingredientId)?.name ?? incoming.ingredientId;
      appendActivity(
        'ingredient_added',
        `Added ${label} (${incoming.quantity} ${incoming.unit})`
      );
    },
    [appendActivity, markLocalMutated]
  );

  const updatePantryItem = useCallback(
    (
      ingredientId: string,
      quantity: number,
      priority: Priority,
      expiryDate?: string,
      isLow?: boolean
    ) => {
      setPantry((prev) => {
        const next = prev.map((item) =>
          item.ingredientId === ingredientId
            ? { ...item, quantity, priority, expiryDate, isLow }
            : item
        );
        void idbSet(IDB_KEYS.pantry, next);
        return next;
      });
      markLocalMutated();
      const label = INGREDIENT_BY_ID.get(ingredientId)?.name ?? ingredientId;
      appendActivity('pantry_updated', `Updated ${label}`);
    },
    [appendActivity, markLocalMutated]
  );

  const adjustPantryQuantity = useCallback(
    (ingredientId: string, delta: number) => {
      setPantry((prev) => {
        const next = prev
          .map((item) => {
            if (item.ingredientId !== ingredientId) return item;
            const updated = Number((item.quantity + delta).toFixed(3));
            return updated > 0 ? { ...item, quantity: updated } : null;
          })
          .filter((x): x is PantryItem => x !== null);
        void idbSet(IDB_KEYS.pantry, next);
        return next;
      });
      markLocalMutated();
    },
    [markLocalMutated]
  );

  const removePantryItem = useCallback(
    (ingredientId: string) => {
      const removedItem = pantry.find((item) => item.ingredientId === ingredientId);
      setPantry((prev) => {
        const next = prev.filter((item) => item.ingredientId !== ingredientId);
        void idbSet(IDB_KEYS.pantry, next);
        return next;
      });
      markLocalMutated();
      const label = INGREDIENT_BY_ID.get(ingredientId)?.name ?? ingredientId;
      appendActivity('pantry_updated', `Removed ${label}`);

      if (removedItem) {
        if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
        setUndoEntry({
          label: `Removed ${label}`,
          restore: () => {
            setPantry((prev) => {
              if (prev.some((p) => p.ingredientId === removedItem.ingredientId)) {
                return prev;
              }
              const next = [...prev, removedItem];
              void idbSet(IDB_KEYS.pantry, next);
              return next;
            });
            markLocalMutated();
            showToast(`Restored ${label} to pantry.`);
          },
        });
        undoTimerRef.current = setTimeout(() => setUndoEntry(null), 5000);
      }
    },
    [appendActivity, markLocalMutated, pantry, showToast]
  );

  const loadSamplePantry = useCallback(() => {
    const now = new Date().toISOString();
    const withTs = SAMPLE_PANTRY.map((i) => ({ ...i, addedAt: now }));
    setPantry(withTs);
    void idbSet(IDB_KEYS.pantry, withTs);
    markLocalMutated();
    appendActivity('pantry_updated', 'Loaded sample Indian pantry');
    showToast('Sample pantry loaded.');
  }, [appendActivity, markLocalMutated, showToast]);

  const deductCookedIngredients = useCallback(
    (
      recipeName: string,
      deductions: { ingredientId: string; quantity: number }[],
      note?: string
    ): { ok: boolean; error?: string } => {
      const byId = new Map(pantry.map((p) => [p.ingredientId, p]));
      for (const d of deductions) {
        if (!Number.isFinite(d.quantity) || d.quantity < 0) {
          return { ok: false, error: 'Consumed quantities must be non-negative.' };
        }
        const existing = byId.get(d.ingredientId);
        if (existing && d.quantity > existing.quantity) {
          const name =
            INGREDIENT_BY_ID.get(d.ingredientId)?.name ?? d.ingredientId;
          return {
            ok: false,
            error: `Cannot deduct ${d.quantity} ${existing.unit} of ${name}; only ${existing.quantity} ${existing.unit} in pantry.`,
          };
        }
      }

      const deductionMap = new Map(
        deductions.map((d) => [d.ingredientId, d.quantity])
      );
      const nextPantry: PantryItem[] = [];
      for (const item of pantry) {
        const used = deductionMap.get(item.ingredientId) ?? 0;
        const remaining = Number((item.quantity - used).toFixed(3));
        if (remaining > 0) {
          nextPantry.push({ ...item, quantity: remaining });
        }
      }

      setLastPantrySnapshot(pantry);
      setPantry(nextPantry);
      void idbSet(IDB_KEYS.pantry, nextPantry);

      // Update cooking journal metadata on matching saved recipe if present
      const normCookedForSaved = normalizeRecipeName(recipeName);
      setSavedRecipes((prev) => {
        let changed = false;
        const nowIso = new Date().toISOString();
        const next = prev.map((r) => {
          if (normalizeRecipeName(r.candidate.name) === normCookedForSaved) {
            changed = true;
            return {
              ...r,
              cookedCount: (r.cookedCount ?? 0) + 1,
              lastCookedAt: nowIso,
              notes: note && note.trim() ? note.trim() : r.notes,
              updatedAt: nowIso,
            };
          }
          return r;
        });
        if (changed) {
          void idbSet(IDB_KEYS.savedRecipes, next);
          return next;
        }
        return prev;
      });

      // Auto-complete matching uncompleted planned meal(s)
      const normCooked = normalizeRecipeName(recipeName);
      setMealPlan((prev) => {
        let changed = false;
        const next = prev.map((m) => {
          if (!m.completed && normalizeRecipeName(m.recipeName) === normCooked) {
            changed = true;
            return { ...m, completed: true };
          }
          return m;
        });
        if (changed) {
          void idbSet(IDB_KEYS.mealPlan, next);
          return next;
        }
        return prev;
      });

      markLocalMutated();
      appendActivity(
        'pantry_updated',
        `Cooked "${recipeName}"${note ? ` — ${note}` : ''}`
      );
      showToast('Pantry updated after cooking.');
      return { ok: true };
    },
    [appendActivity, markLocalMutated, pantry, showToast]
  );

  const undoLastDeduction = useCallback(() => {
    if (!lastPantrySnapshot) return;
    setPantry(lastPantrySnapshot);
    void idbSet(IDB_KEYS.pantry, lastPantrySnapshot);
    setLastPantrySnapshot(null);
    markLocalMutated();
    appendActivity('pantry_updated', 'Undid last cooking pantry deduction');
    showToast('Restored pantry quantities.');
  }, [appendActivity, lastPantrySnapshot, markLocalMutated, showToast]);

  const setPreferences = useCallback(
    (next: CookingPreferences) => {
      setPreferencesState(next);
      saveLocalPreferences(next);
      markLocalMutated();
    },
    [markLocalMutated]
  );

  const recordGenerationRun = useCallback(
    (res: GenerateRecipesResponse, pantryCount: number) => {
      const now = new Date().toISOString();
      const newRecords: HistoryRecord[] = [
        ...res.accepted.map((entry) => ({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          recipeName: entry.candidate.name,
          nameTa: entry.candidate.nameTa,
          generatedAt: now,
          status: 'accepted' as const,
          source: entry.source,
          score: entry.validation.score.total,
          candidate: entry.candidate,
          validation: entry.validation,
          pantrySnapshotCount: pantryCount,
        })),
        ...res.rejected.map((rej) => ({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          recipeName: rej.candidate.name || 'Unnamed candidate',
          nameTa: rej.candidate.nameTa,
          generatedAt: now,
          status: 'rejected' as const,
          source: rej.source,
          candidate: rej.candidate,
          validation: rej.validation,
          pantrySnapshotCount: pantryCount,
        })),
      ];

      if (newRecords.length > 0) {
        setHistory((prev) => {
          const next = [...newRecords, ...prev].slice(0, 100);
          void idbSet(IDB_KEYS.history, next);
          return next;
        });
        markLocalMutated();
        appendActivity(
          'recipe_generated',
          `Checked ${newRecords.length} recipe candidate(s) (${res.accepted.length} passed)`
        );
      }
    },
    [appendActivity, markLocalMutated]
  );

  const saveRecipe = useCallback(
    (entry: ValidatedRecipeEntry) => {
      const sig = entry.validation.normalizedSignature;
      setSavedRecipes((prev) => {
        if (prev.some((r) => r.signature === sig)) return prev;
        const now = new Date().toISOString();
        const next: SavedRecipeRecord[] = [
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            signature: sig,
            savedAt: now,
            updatedAt: now,
            isFavourite: false,
            source: entry.source,
            origin: 'validated_pantry',
            candidate: entry.candidate,
            validation: entry.validation,
          },
          ...prev,
        ];
        void idbSet(IDB_KEYS.savedRecipes, next);
        return next;
      });
      markLocalMutated();
      appendActivity('recipe_saved', `Saved "${entry.candidate.name}"`);
      showToast(`Saved "${entry.candidate.name}" to Saved Recipes.`);
    },
    [appendActivity, markLocalMutated, showToast]
  );

  const saveOriginalDish = useCallback(
    (recipe: RecipeCandidate) => {
      const sig = `original::${normalizeRecipeName(recipe.name)}`;
      setSavedRecipes((prev) => {
        if (prev.some((r) => r.signature === sig)) return prev;
        const now = new Date().toISOString();
        const next: SavedRecipeRecord[] = [
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            signature: sig,
            savedAt: now,
            updatedAt: now,
            isFavourite: false,
            source: 'ai',
            origin: 'original_dish',
            candidate: recipe,
          },
          ...prev,
        ];
        void idbSet(IDB_KEYS.savedRecipes, next);
        return next;
      });
      markLocalMutated();
      appendActivity('recipe_saved', `Saved "${recipe.name}"`);
      showToast(`Saved "${recipe.name}" to Saved Recipes.`);
    },
    [appendActivity, markLocalMutated, showToast]
  );

  const setRecipeVideo = useCallback(
    (
      signature: string,
      rawVideo: RecipeVideoAttachment,
      autoSavePayload?:
        | { kind: 'validated'; entry: ValidatedRecipeEntry }
        | { kind: 'original'; recipe: RecipeCandidate }
    ) => {
      const cleanVideo = sanitizeVideoAttachment(rawVideo);
      if (!cleanVideo) return;

      let changed = false;
      let autoSaved = false;

      setSavedRecipes((prev) => {
        const idx = prev.findIndex((r) => r.signature === signature);
        const now = new Date().toISOString();

        if (idx === -1) {
          if (!autoSavePayload) return prev;
          autoSaved = true;
          changed = true;
          const newRecord: SavedRecipeRecord =
            autoSavePayload.kind === 'validated'
              ? {
                  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                  signature,
                  savedAt: now,
                  updatedAt: now,
                  isFavourite: false,
                  source: autoSavePayload.entry.source,
                  origin: 'validated_pantry',
                  candidate: autoSavePayload.entry.candidate,
                  validation: autoSavePayload.entry.validation,
                  video: cleanVideo,
                }
              : {
                  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                  signature,
                  savedAt: now,
                  updatedAt: now,
                  isFavourite: false,
                  source: 'ai',
                  origin: 'original_dish',
                  candidate: autoSavePayload.recipe,
                  video: cleanVideo,
                };
          const next = [newRecord, ...prev];
          void idbSet(IDB_KEYS.savedRecipes, next);
          return next;
        }

        const existing = prev[idx];
        if (existing.video?.videoId === cleanVideo.videoId) {
          return prev;
        }

        changed = true;
        const next = [...prev];
        next[idx] = {
          ...existing,
          updatedAt: now,
          video: cleanVideo,
        };
        void idbSet(IDB_KEYS.savedRecipes, next);
        return next;
      });

      if (changed) {
        markLocalMutated();
        showToast(
          autoSaved
            ? 'Saved recipe and attached YouTube video.'
            : 'Updated YouTube video for recipe.'
        );
      }
    },
    [markLocalMutated, showToast]
  );

  const removeRecipeVideo = useCallback(
    (signature: string) => {
      let changed = false;
      setSavedRecipes((prev) => {
        const idx = prev.findIndex((r) => r.signature === signature);
        if (idx === -1 || !prev[idx].video) return prev;
        changed = true;
        const next = [...prev];
        const copy = { ...next[idx], updatedAt: new Date().toISOString() };
        delete copy.video;
        next[idx] = copy;
        void idbSet(IDB_KEYS.savedRecipes, next);
        return next;
      });
      if (changed) {
        markLocalMutated();
        showToast('Removed video from recipe.');
      }
    },
    [markLocalMutated, showToast]
  );

  const removeSavedRecipe = useCallback(
    (signature: string) => {
      setSavedRecipes((prev) => {
        const next = prev.filter((r) => r.signature !== signature);
        void idbSet(IDB_KEYS.savedRecipes, next);
        return next;
      });
      markLocalMutated();
      showToast('Removed from Saved Recipes.');
    },
    [markLocalMutated, showToast]
  );

  const toggleFavouriteRecipe = useCallback(
    (signature: string) => {
      setSavedRecipes((prev) => {
        const next = prev.map((r) =>
          r.signature === signature
            ? {
                ...r,
                isFavourite: !r.isFavourite,
                updatedAt: new Date().toISOString(),
              }
            : r
        );
        void idbSet(IDB_KEYS.savedRecipes, next);
        return next;
      });
      markLocalMutated();
    },
    [markLocalMutated]
  );

  const updateSavedRecipeJournal = useCallback(
    (signature: string, patch: { rating?: number; notes?: string }) => {
      setSavedRecipes((prev) => {
        const next = prev.map((r) =>
          r.signature === signature
            ? {
                ...r,
                ...(patch.rating !== undefined ? { rating: patch.rating } : {}),
                ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
                updatedAt: new Date().toISOString(),
              }
            : r
        );
        void idbSet(IDB_KEYS.savedRecipes, next);
        return next;
      });
      markLocalMutated();
      showToast('Cooking journal updated.');
    },
    [markLocalMutated, showToast]
  );

  const isRecipeSaved = useCallback(
    (signature: string) => savedRecipes.some((r) => r.signature === signature),
    [savedRecipes]
  );

  const togglePurchasedMissing = useCallback((key: string) => {
    setPurchasedMissing((prev) => {
      const next = prev.includes(key)
        ? prev.filter((k) => k !== key)
        : [...prev, key];
      void idbSet(IDB_KEYS.purchasedMissing, next);
      return next;
    });
  }, []);

  const deleteHistoryRecord = useCallback(
    (id: string) => {
      setHistory((prev) => {
        const next = prev.filter((h) => h.id !== id);
        void idbSet(IDB_KEYS.history, next);
        return next;
      });
      markLocalMutated();
    },
    [markLocalMutated]
  );

  const clearHistory = useCallback(async () => {
    setHistory([]);
    await idbSet(IDB_KEYS.history, []);
    markLocalMutated();
    showToast('Generation history cleared.');
  }, [markLocalMutated, showToast]);

  const clearPantry = useCallback(async () => {
    setPantry([]);
    await idbSet(IDB_KEYS.pantry, []);
    markLocalMutated();
    showToast('Pantry cleared.');
  }, [markLocalMutated, showToast]);

  const clearSaved = useCallback(async () => {
    setSavedRecipes([]);
    await idbSet(IDB_KEYS.savedRecipes, []);
    markLocalMutated();
    showToast('Saved recipes cleared.');
  }, [markLocalMutated, showToast]);

  const clearShoppingList = useCallback(async () => {
    setShoppingList([]);
    await idbSet(IDB_KEYS.shoppingList, []);
    markLocalMutated();
    showToast('Shopping list cleared.');
  }, [markLocalMutated, showToast]);

  const clearAllLocal = useCallback(async () => {
    setPantry([]);
    setHistory([]);
    setSavedRecipes([]);
    setShoppingList([]);
    setMealPlan([]);
    setActivityLog([]);
    setPurchasedMissing([]);
    setPreferencesState(DEFAULT_PREFERENCES);
    setUiLanguageState('en');
    setThemeModeState('system');
    setStorageModeState('local');
    await idbClearAll();
    clearAllLocalSettings();
    showToast('All local application data cleared.');
  }, [showToast]);

  // Shopping List CRUD
  const addShoppingItem = useCallback(
    (item: Omit<ShoppingListItem, 'id' | 'addedAt' | 'purchased'>) => {
      const normName = item.name.trim().toLowerCase();
      if (!normName) return;
      setShoppingList((prev) => {
        const existingIdx = prev.findIndex(
          (s) => s.name.trim().toLowerCase() === normName && s.unit === item.unit
        );
        let next: ShoppingListItem[];
        if (existingIdx >= 0) {
          next = [...prev];
          next[existingIdx] = {
            ...next[existingIdx],
            quantity: Number(
              (next[existingIdx].quantity + item.quantity).toFixed(3)
            ),
            purchased: false,
          };
        } else {
          next = [
            {
              ...item,
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              purchased: false,
              addedAt: new Date().toISOString(),
            },
            ...prev,
          ];
        }
        void idbSet(IDB_KEYS.shoppingList, next);
        return next;
      });
      markLocalMutated();
    },
    [markLocalMutated]
  );

  const addMissingToShoppingList = useCallback(
    (
      items: { ingredientId?: string; name: string; quantity?: number; unit: string }[]
    ) => {
      for (const item of items) {
        const canonical = item.ingredientId
          ? INGREDIENT_BY_ID.get(item.ingredientId)
          : undefined;
        const safeQty =
          item.quantity && item.quantity > 0
            ? item.quantity
            : item.ingredientId
              ? getDefaultPurchaseQuantity(item.ingredientId)
              : 1;
        addShoppingItem({
          ingredientId: item.ingredientId,
          name: item.name,
          quantity: safeQty,
          unit: canonical?.defaultUnit ?? item.unit,
          category: canonical?.category ?? 'other',
        });
      }
      showToast(`Added ${items.length} item(s) to Shopping List.`);
    },
    [addShoppingItem, showToast]
  );

  const toggleShoppingItem = useCallback(
    (id: string) => {
      setShoppingList((prev) => {
        const next = prev.map((s) =>
          s.id === id ? { ...s, purchased: !s.purchased } : s
        );
        void idbSet(IDB_KEYS.shoppingList, next);
        return next;
      });
      markLocalMutated();
    },
    [markLocalMutated]
  );

  const updateShoppingItem = useCallback(
    (id: string, quantity: number, name: string) => {
      setShoppingList((prev) => {
        const next = prev.map((s) =>
          s.id === id ? { ...s, quantity, name } : s
        );
        void idbSet(IDB_KEYS.shoppingList, next);
        return next;
      });
      markLocalMutated();
    },
    [markLocalMutated]
  );

  const removeShoppingItem = useCallback(
    (id: string) => {
      setShoppingList((prev) => {
        const next = prev.filter((s) => s.id !== id);
        void idbSet(IDB_KEYS.shoppingList, next);
        return next;
      });
      markLocalMutated();
    },
    [markLocalMutated]
  );

  const clearCompletedShopping = useCallback(() => {
    setShoppingList((prev) => {
      const next = prev.filter((s) => !s.purchased);
      void idbSet(IDB_KEYS.shoppingList, next);
      return next;
    });
    markLocalMutated();
    showToast('Cleared purchased items.');
  }, [markLocalMutated, showToast]);

  // Meal Planner CRUD
  const addPlannedMeal = useCallback(
    (params: {
      day: DayOfWeek;
      slot: MealSlotType;
      recipeName: string;
      recipeSignature?: string;
      candidate?: RecipeCandidate;
    }) => {
      const entry: PlannedMeal = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        day: params.day,
        slot: params.slot,
        recipeName: params.recipeName,
        recipeSignature: params.recipeSignature,
        candidate: params.candidate,
        completed: false,
        addedAt: new Date().toISOString(),
      };
      setMealPlan((prev) => {
        const next = [...prev, entry];
        void idbSet(IDB_KEYS.mealPlan, next);
        return next;
      });
      markLocalMutated();
      showToast(`Planned "${params.recipeName}" for ${params.day} (${params.slot}).`);
    },
    [markLocalMutated, showToast]
  );

  const removePlannedMeal = useCallback(
    (id: string) => {
      setMealPlan((prev) => {
        const next = prev.filter((m) => m.id !== id);
        void idbSet(IDB_KEYS.mealPlan, next);
        return next;
      });
      markLocalMutated();
    },
    [markLocalMutated]
  );

  const movePlannedMeal = useCallback(
    (id: string, day: DayOfWeek, slot: MealSlotType) => {
      setMealPlan((prev) => {
        const next = prev.map((m) => (m.id === id ? { ...m, day, slot } : m));
        void idbSet(IDB_KEYS.mealPlan, next);
        return next;
      });
      markLocalMutated();
    },
    [markLocalMutated]
  );

  const togglePlannedMealCompleted = useCallback(
    (id: string) => {
      setMealPlan((prev) => {
        const next = prev.map((m) =>
          m.id === id ? { ...m, completed: !m.completed } : m
        );
        void idbSet(IDB_KEYS.mealPlan, next);
        return next;
      });
      markLocalMutated();
    },
    [markLocalMutated]
  );

  const exportBackupJson = useCallback(() => {
    const payload = buildBackupPayload({
      pantry,
      preferences,
      savedRecipes,
      history,
      shoppingList,
      mealPlan,
      activityLog,
      themeMode,
      uiLanguage,
    });
    appendActivity('data_exported', 'Exported local JSON backup');
    return JSON.stringify(payload, null, 2);
  }, [
    activityLog,
    appendActivity,
    history,
    mealPlan,
    pantry,
    preferences,
    savedRecipes,
    shoppingList,
    themeMode,
    uiLanguage,
  ]);

  const importBackupJson = useCallback(
    (raw: string): { ok: boolean; error?: string } => {
      const parsed = parseAndValidateBackup(raw);
      if (!parsed.ok) return { ok: false, error: parsed.error };
      const d = parsed.data;
      const restoredLang = normalizeUiLanguage(d.uiLanguage ?? d.preferences.uiLanguage);
      setPantry(d.pantry);
      setPreferencesState({ ...d.preferences, uiLanguage: restoredLang });
      setUiLanguageState(restoredLang);
      setSavedRecipes(d.savedRecipes);
      setHistory(d.history);
      setShoppingList(d.shoppingList ?? []);
      setMealPlan(d.mealPlan ?? []);
      setActivityLog(d.activityLog);
      setThemeModeState(d.themeMode);

      void idbSet(IDB_KEYS.pantry, d.pantry);
      void idbSet(IDB_KEYS.savedRecipes, d.savedRecipes);
      void idbSet(IDB_KEYS.history, d.history);
      void idbSet(IDB_KEYS.shoppingList, d.shoppingList ?? []);
      void idbSet(IDB_KEYS.mealPlan, d.mealPlan ?? []);
      void idbSet(IDB_KEYS.activityLog, d.activityLog);
      saveLocalPreferences({ ...d.preferences, uiLanguage: restoredLang });
      saveUiLanguage(restoredLang);
      saveThemeMode(d.themeMode);
      markLocalMutated();

      appendActivity('data_imported', 'Imported backup data');
      showToast('Backup restored successfully.');
      return { ok: true };
    },
    [appendActivity, markLocalMutated, showToast]
  );

  const confirmGuestMigration = async () => {
    setMigrationDialogOpen(false);
    if (!pendingCloudUser) return;
    const client = getSupabaseBrowserClient();
    if (!client) return;
    setSyncing(true);
    setSyncStatus('syncing');
    try {
      const cloud = await fetchCloudKitchenState(client, pendingCloudUser.id);
      const merged = mergeGuestAndCloudState(
        {
          pantry,
          preferences,
          savedRecipes,
          history,
          shoppingList,
          mealPlan,
          activityLog,
          themeMode,
        },
        cloud
      );
      const saved = await upsertCloudKitchenState(
        client,
        pendingCloudUser.id,
        merged,
        cloud ? cloud.version : null
      );
      applyCloudStateLocally(saved);
      showToast('Local data safely merged with your cloud account.');
    } catch {
      setSyncStatus('sync_failed');
      showToast('Migration failed. Your local data remains untouched.');
    } finally {
      setSyncing(false);
      setPendingCloudUser(null);
    }
  };

  const declineGuestMigration = () => {
    setMigrationDialogOpen(false);
    setPendingCloudUser(null);
    setStorageModeState('local');
    saveStorageMode('local');
    setSyncStatus('local_only');
    showToast('Kept local-only data on this device.');
  };

  const resolveConflictWithCloud = () => {
    if (!conflictCloudState) return;
    applyCloudStateLocally(conflictCloudState);
    setConflictCloudState(null);
    showToast('Restored newer cloud kitchen data.');
  };

  const resolveConflictWithLocal = async () => {
    const cloudSnapshot = conflictCloudState;
    setConflictCloudState(null);
    const client = getSupabaseBrowserClient();
    if (!client || !user) return;
    setSyncing(true);
    try {
      const saved = await upsertCloudKitchenState(
        client,
        user.id,
        {
          pantry,
          preferences,
          saved_recipes: savedRecipes,
          history,
          shopping_list: shoppingList,
          meal_plan: mealPlan,
          activity_log: activityLog,
          theme_mode: themeMode,
          version: computeNextConflictVersion(cloudSnapshot?.version),
          updated_at: new Date().toISOString(),
        },
        cloudSnapshot?.version ?? null
      );
      lastCloudVersionRef.current = saved.version ?? 1;
      setLastSyncedAtState(saved.updated_at);
      saveLastSyncedAt(saved.updated_at);
      saveLocalUpdatedAt(saved.updated_at);
      setSyncStatus('synced');
      showToast('Uploaded local kitchen data to cloud.');
    } catch {
      setSyncStatus('sync_failed');
    } finally {
      setSyncing(false);
    }
  };

  const signOut = useCallback(async () => {
    const client = getSupabaseBrowserClient();
    if (client) await client.auth.signOut();
    setUser(null);
    setStorageModeState('local');
    saveStorageMode('local');
    setSyncStatus('local_only');
    showToast('Signed out. Switched to local-only mode.');
  }, [showToast]);

  const deleteAccount = useCallback(
    async (
      confirmEmail: string
    ): Promise<{
      ok: boolean;
      error?: string;
    }> => {
    const client = getSupabaseBrowserClient();
    if (!client) {
      return { ok: false, error: 'Cloud authentication is not configured.' };
    }
    const { data } = await client.auth.getSession();
    const token = data.session?.access_token;
    if (!token) {
      return { ok: false, error: 'No active session found.' };
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return {
        ok: false,
        error: 'You are offline. Connect to the internet to delete your cloud account.',
      };
    }

    try {
      const res = await fetch('/api/account/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ confirmEmail: confirmEmail.trim() }),
      });
      let json: { ok?: boolean; error?: string } | null = null;
      try {
        json = (await res.json()) as { ok?: boolean; error?: string };
      } catch {
        json = null;
      }
      if (!res.ok || !json?.ok) {
        return { ok: false, error: json?.error ?? 'Failed to delete account.' };
      }
    } catch {
      return {
        ok: false,
        error: 'Network error while deleting account. Please try again.',
      };
    }
    await client.auth.signOut();
    setUser(null);
    setStorageModeState('local');
    saveStorageMode('local');
    setSyncStatus('local_only');
    showToast('Account deleted from cloud.');
    return { ok: true };
  }, [showToast]);

  const t = useMemo(() => createTranslator(uiLanguage), [uiLanguage]);

  return (
    <AppStoreContext.Provider
      value={{
        hydrated,
        isOnline,
        aiAvailable,
        supabaseConfigured,
        user,
        storageMode,
        syncStatus,
        lastSyncedAt,
        syncing,
        themeMode,
        resolvedTheme,
        uiLanguage,
        t,
        pantry,
        preferences,
        history,
        savedRecipes,
        shoppingList,
        mealPlan,
        activityLog,
        purchasedMissing,
        toastMessage,
        showToast,
        setThemeMode,
        setUiLanguage,
        addOrMergePantryItem,
        updatePantryItem,
        adjustPantryQuantity,
        removePantryItem,
        loadSamplePantry,
        deductCookedIngredients,
        canUndoDeduction: Boolean(lastPantrySnapshot),
        undoLastDeduction,
        updateSavedRecipeJournal,
        setPreferences,
        recordGenerationRun,
        saveRecipe,
        saveOriginalDish,
        setRecipeVideo,
        removeRecipeVideo,
        removeSavedRecipe,
        toggleFavouriteRecipe,
        isRecipeSaved,
        togglePurchasedMissing,
        deleteHistoryRecord,
        clearHistory,
        clearPantry,
        clearSaved,
        clearShoppingList,
        clearAllLocal,
        addShoppingItem,
        addMissingToShoppingList,
        toggleShoppingItem,
        updateShoppingItem,
        removeShoppingItem,
        clearCompletedShopping,
        addPlannedMeal,
        removePlannedMeal,
        movePlannedMeal,
        togglePlannedMealCompleted,
        exportBackupJson,
        importBackupJson,
        syncNow,
        signOut,
        deleteAccount,
      }}
    >
      {children}

      <ConfirmDialog
        open={migrationDialogOpen}
        title="Transfer local kitchen data to your account?"
        description="We detected existing pantry items, saved recipes, shopping list, meal plan, or history on this device. Would you like to merge them into your cloud account? Your local data stays safe until migration succeeds."
        confirmLabel="Transfer & Sync"
        cancelLabel="Keep Local-only"
        onConfirm={() => void confirmGuestMigration()}
        onCancel={declineGuestMigration}
      />

      <ConfirmDialog
        open={Boolean(conflictCloudState)}
        title="Sync conflict detected"
        description="Both this device and your cloud account were updated since the last sync. Choose whether to restore the cloud version or upload this device's version."
        confirmLabel="Use Cloud Version"
        cancelLabel="Keep This Device's Version"
        onConfirm={resolveConflictWithCloud}
        onCancel={() => void resolveConflictWithLocal()}
      />

      {(toastMessage || undoEntry) && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-20 z-50 flex items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--primary-forest)] px-4 py-2.5 text-xs font-medium text-white shadow-lg md:bottom-4"
        >
          <span>{undoEntry ? undoEntry.label : toastMessage}</span>
          {undoEntry && (
            <button
              type="button"
              onClick={() => {
                undoEntry.restore();
                setUndoEntry(null);
              }}
              className="rounded-lg bg-white/20 px-2.5 py-1 font-semibold text-white hover:bg-white/30"
            >
              Undo
            </button>
          )}
        </div>
      )}
    </AppStoreContext.Provider>
  );
}

export function useAppStore() {
  const ctx = useContext(AppStoreContext);
  if (!ctx) {
    throw new Error('useAppStore must be used within AppStoreProvider');
  }
  return ctx;
}
