import type { YouTubeSearchResultItem } from '@/lib/youtube/searchService';

const SESSION_CACHE_KEY = 'usefirst_yt_search_cache_v1';
const TTL_MS = 30 * 60 * 1000;
const MAX_ENTRIES = 10;

interface StoredEntry {
  results: YouTubeSearchResultItem[];
  expiresAt: number;
}

export function buildClientSearchKey(
  query: string,
  language: 'en' | 'ta'
): string {
  return `${language}:${query.trim().toLowerCase().replace(/\s+/g, ' ')}`;
}

export function readSessionSearchCache(
  query: string,
  language: 'en' | 'ta',
  now: number = Date.now()
): YouTubeSearchResultItem[] | null {
  if (typeof window === 'undefined' || typeof window.sessionStorage === 'undefined') {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, StoredEntry>;
    const key = buildClientSearchKey(query, language);
    const entry = map[key];
    if (!entry || now > entry.expiresAt) {
      return null;
    }
    return Array.isArray(entry.results) ? entry.results : null;
  } catch {
    return null;
  }
}

export function writeSessionSearchCache(
  query: string,
  language: 'en' | 'ta',
  results: YouTubeSearchResultItem[],
  now: number = Date.now()
): void {
  if (typeof window === 'undefined' || typeof window.sessionStorage === 'undefined') {
    return;
  }
  try {
    const raw = window.sessionStorage.getItem(SESSION_CACHE_KEY);
    const map: Record<string, StoredEntry> = raw
      ? (JSON.parse(raw) as Record<string, StoredEntry>)
      : {};
    const key = buildClientSearchKey(query, language);

    // Prune expired and bound to MAX_ENTRIES
    for (const k of Object.keys(map)) {
      if (now > map[k].expiresAt) {
        delete map[k];
      }
    }
    const keys = Object.keys(map);
    if (keys.length >= MAX_ENTRIES && !map[key]) {
      delete map[keys[0]];
    }

    map[key] = { results, expiresAt: now + TTL_MS };
    window.sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}
