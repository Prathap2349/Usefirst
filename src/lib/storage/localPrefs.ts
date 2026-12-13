import { normalizeUiLanguage, UiLanguage } from '@/lib/i18n';
import { DEFAULT_PREFERENCES } from '@/lib/storage/defaults';
import { CookingPreferences, StorageMode, ThemeMode } from '@/lib/types';

const PREFS_KEY = 'usefirst_preferences';
const THEME_KEY = 'usefirst_theme_mode';
const STORAGE_MODE_KEY = 'usefirst_storage_mode';
const LAST_SYNCED_KEY = 'usefirst_last_synced';
const LOCAL_UPDATED_KEY = 'usefirst_local_updated_at';
const YOUTUBE_LANG_KEY = 'usefirst_youtube_lang';
const UI_LANGUAGE_KEY = 'usefirst_ui_language';

const memoryPrefs = new Map<string, string>();

function readRaw(key: string): string | null {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return memoryPrefs.get(key) ?? null;
  }
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeRaw(key: string, value: string): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    memoryPrefs.set(key, value);
    return;
  }
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota errors
  }
}

function removeRaw(key: string): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    memoryPrefs.delete(key);
    return;
  }
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore
  }
}

export function loadLocalPreferences(): CookingPreferences {
  const raw = readRaw(PREFS_KEY);
  if (!raw) return DEFAULT_PREFERENCES;
  try {
    const parsed = JSON.parse(raw) as Partial<CookingPreferences>;
    return { ...DEFAULT_PREFERENCES, ...parsed };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function saveLocalPreferences(prefs: CookingPreferences): void {
  writeRaw(PREFS_KEY, JSON.stringify(prefs));
}

export function loadThemeMode(): ThemeMode {
  const raw = readRaw(THEME_KEY);
  if (raw === 'light' || raw === 'dark' || raw === 'system') {
    return raw;
  }
  return 'system';
}

export function saveThemeMode(mode: ThemeMode): void {
  writeRaw(THEME_KEY, mode);
}

export function loadStorageMode(): StorageMode {
  const raw = readRaw(STORAGE_MODE_KEY);
  return raw === 'cloud' ? 'cloud' : 'local';
}

export function saveStorageMode(mode: StorageMode): void {
  writeRaw(STORAGE_MODE_KEY, mode);
}

export function loadLastSyncedAt(): string | null {
  return readRaw(LAST_SYNCED_KEY);
}

export function saveLastSyncedAt(iso: string): void {
  writeRaw(LAST_SYNCED_KEY, iso);
}

export function loadLocalUpdatedAt(): string | null {
  return readRaw(LOCAL_UPDATED_KEY);
}

export function saveLocalUpdatedAt(iso: string): void {
  writeRaw(LOCAL_UPDATED_KEY, iso);
}

export function loadYouTubeLanguage(): 'english' | 'tamil' {
  const raw = readRaw(YOUTUBE_LANG_KEY);
  return raw === 'tamil' ? 'tamil' : 'english';
}

export function saveYouTubeLanguage(lang: 'english' | 'tamil'): void {
  writeRaw(YOUTUBE_LANG_KEY, lang);
}

export function loadUiLanguage(): UiLanguage {
  const raw = readRaw(UI_LANGUAGE_KEY);
  return normalizeUiLanguage(raw);
}

export function saveUiLanguage(lang: UiLanguage): void {
  writeRaw(UI_LANGUAGE_KEY, normalizeUiLanguage(lang));
}

export function clearAllLocalSettings(): void {
  removeRaw(PREFS_KEY);
  removeRaw(THEME_KEY);
  removeRaw(STORAGE_MODE_KEY);
  removeRaw(LAST_SYNCED_KEY);
  removeRaw(LOCAL_UPDATED_KEY);
  removeRaw(YOUTUBE_LANG_KEY);
  removeRaw(UI_LANGUAGE_KEY);
}
