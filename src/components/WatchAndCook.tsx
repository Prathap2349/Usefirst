'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  Play,
  RefreshCw,
  Search,
  Trash2,
  Video,
} from 'lucide-react';
import { useAppStore } from '@/components/AppStoreProvider';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import {
  loadYouTubeLanguage,
  saveYouTubeLanguage,
} from '@/lib/storage/localPrefs';
import { RecipeCandidate, ValidatedRecipeEntry } from '@/lib/types';
import {
  readSessionSearchCache,
  writeSessionSearchCache,
} from '@/lib/youtube/clientCache';
import {
  buildEmbedUrl,
  buildThumbnailUrl,
  buildWatchUrl,
  buildYouTubeSuggestions,
  cleanRecipeSearchName,
  parseYouTubeUrl,
} from '@/lib/youtube/parseVideoUrl';
import type { YouTubeOEmbedResponse } from '@/app/api/youtube-oembed/route';
import type {
  YouTubeSearchResponse,
  YouTubeSearchResultItem,
} from '@/lib/youtube/searchService';

interface WatchAndCookProps {
  recipeName: string;
  nameTa?: string;
  signature: string;
  autoSavePayload:
    | { kind: 'validated'; entry: ValidatedRecipeEntry }
    | { kind: 'original'; recipe: RecipeCandidate };
  collapsible?: boolean;
  defaultOpen?: boolean;
}

const KEYWORD_CHIPS = [
  'Tamil cooking',
  'English cooking',
  'Easy recipe',
  'Beginner-friendly',
  'Traditional Indian recipe',
  'Quick cooking',
];

export function WatchAndCook({
  recipeName,
  nameTa,
  signature,
  autoSavePayload,
  collapsible = false,
  defaultOpen = true,
}: WatchAndCookProps) {
  const { savedRecipes, setRecipeVideo, removeRecipeVideo } = useAppStore();

  const savedRecord = useMemo(
    () => savedRecipes.find((r) => r.signature === signature),
    [savedRecipes, signature]
  );
  const attachedVideo = savedRecord?.video;

  const [expanded, setExpanded] = useState(defaultOpen);
  const [lang, setLang] = useState<'english' | 'tamil'>(() =>
    loadYouTubeLanguage()
  );
  const [searchQuery, setSearchQuery] = useState(() =>
    cleanRecipeSearchName(recipeName)
  );
  const [pasteUrl, setPasteUrl] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [replacing, setReplacing] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [thumbError, setThumbError] = useState(false);

  // In-app search state
  const [searching, setSearching] = useState(false);
  const [searchState, setSearchState] = useState<YouTubeSearchResponse | null>(
    null
  );
  const [brokenThumbs, setBrokenThumbs] = useState<Record<string, boolean>>({});

  // Live oEmbed metadata keyed by videoId (never persisted to storage)
  const [oembedById, setOembedById] = useState<
    Record<string, YouTubeOEmbedResponse>
  >({});

  const suggestions = useMemo(
    () => buildYouTubeSuggestions(recipeName, lang),
    [lang, recipeName]
  );

  // Fetch oEmbed live when a video is attached
  useEffect(() => {
    const vid = attachedVideo?.videoId;
    if (!vid || oembedById[vid]) {
      return;
    }

    let active = true;
    fetch('/api/youtube-oembed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoId: vid }),
    })
      .then(async (r) => {
        if (!r.ok) return { status: 'error' } as YouTubeOEmbedResponse;
        return (await r.json()) as YouTubeOEmbedResponse;
      })
      .then((data: YouTubeOEmbedResponse) => {
        if (active) {
          setOembedById((prev) => ({ ...prev, [vid]: data }));
        }
      })
      .catch(() => {
        if (active) {
          setOembedById((prev) => ({ ...prev, [vid]: { status: 'error' } }));
        }
      });

    return () => {
      active = false;
    };
  }, [attachedVideo?.videoId, oembedById]);

  const oembedLoading = Boolean(
    attachedVideo?.videoId && !oembedById[attachedVideo.videoId]
  );
  const oembedState = attachedVideo?.videoId
    ? oembedById[attachedVideo.videoId] ?? null
    : null;

  const toggleLanguage = (next: 'english' | 'tamil') => {
    setLang(next);
    saveYouTubeLanguage(next);
  };

  const appendKeyword = (kw: string) => {
    const lower = searchQuery.toLowerCase();
    if (lower.includes(kw.toLowerCase())) return;
    const next = `${searchQuery.trim()} ${kw}`.trim().slice(0, 120);
    setSearchQuery(next);
  };

  const handleOpenExternalYouTube = () => {
    const q = searchQuery.trim().slice(0, 120) || cleanRecipeSearchName(recipeName);
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleInAppSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = searchQuery.trim().slice(0, 120);
    if (q.length < 3 || searching) return;

    const apiLang: 'en' | 'ta' = lang === 'tamil' ? 'ta' : 'en';
    const cached = readSessionSearchCache(q, apiLang);
    if (cached) {
      setSearchState({ status: 'ok', results: cached });
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setSearchState({ status: 'error' });
      return;
    }

    setSearching(true);
    try {
      const res = await fetch('/api/youtube-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, language: apiLang }),
      });
      if (!res.ok) {
        setSearchState({ status: res.status === 429 ? 'quota_exceeded' : 'error' });
        return;
      }
      const data = (await res.json()) as YouTubeSearchResponse;
      setSearchState(data);
      if (data.status === 'ok') {
        writeSessionSearchCache(q, apiLang, data.results);
      }
    } catch {
      setSearchState({ status: 'error' });
    } finally {
      setSearching(false);
    }
  };

  const handleSelectSearchResult = (item: YouTubeSearchResultItem) => {
    setRecipeVideo(
      signature,
      {
        videoId: item.videoId,
        addedAt: new Date().toISOString(),
        source: 'search_result',
      },
      autoSavePayload
    );
    setReplacing(false);
    setPlaying(false);
    setThumbError(false);
  };

  const handleAttachLink = (e: React.FormEvent) => {
    e.preventDefault();
    setPasteError(null);
    const parsed = parseYouTubeUrl(pasteUrl);
    if (!parsed.ok) {
      setPasteError(parsed.reason);
      return;
    }

    setRecipeVideo(
      signature,
      {
        videoId: parsed.videoId,
        addedAt: new Date().toISOString(),
        source: 'pasted',
      },
      autoSavePayload
    );
    setPasteUrl('');
    setReplacing(false);
    setPlaying(false);
    setThumbError(false);
  };

  const showSearchAndPaste = !attachedVideo || replacing;

  return (
    <section
      aria-label="Watch and Cook"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] p-4 text-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Video
            className="h-4 w-4 text-[var(--accent-turmeric)]"
            aria-hidden="true"
          />
          <h3 className="text-sm font-semibold text-[var(--text-charcoal)]">
            Watch &amp; Cook
          </h3>
          {nameTa && (
            <span className="hidden text-[11px] text-[var(--text-muted)] sm:inline">
              • {nameTa}
            </span>
          )}
        </div>

        {collapsible && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-charcoal)]"
          >
            <span>
              {expanded ? 'Hide' : attachedVideo ? 'Show video' : 'Find video'}
            </span>
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>

      {expanded && (
        <div className="mt-3 space-y-4">
          {/* Attached Video View */}
          {attachedVideo && !replacing && (
            <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-3.5">
              <div className="relative aspect-video min-h-[200px] w-full overflow-hidden rounded-xl bg-black">
                {playing && oembedState?.status !== 'not_embeddable' ? (
                  <iframe
                    src={buildEmbedUrl(attachedVideo.videoId)}
                    title={oembedState?.title ?? `${recipeName} video`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                    loading="lazy"
                    className="h-full w-full border-0"
                  />
                ) : (
                  <div className="relative flex h-full w-full items-center justify-center">
                    {!thumbError ? (
                      <Image
                        src={buildThumbnailUrl(attachedVideo.videoId)}
                        alt={oembedState?.title ?? `${recipeName} thumbnail`}
                        fill
                        sizes="(max-width: 768px) 100vw, 480px"
                        onError={() => setThumbError(true)}
                        className="object-cover opacity-85"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-neutral-900 text-neutral-400">
                        <Video className="h-10 w-10" />
                      </div>
                    )}
                    {oembedState?.status !== 'not_embeddable' &&
                      oembedState?.status !== 'unavailable' && (
                        <button
                          type="button"
                          onClick={() => setPlaying(true)}
                          className="absolute inline-flex items-center gap-2 rounded-full bg-[var(--primary-forest)] px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                          aria-label="Play YouTube video"
                        >
                          <Play className="h-4 w-4 fill-current" />
                          <span>Play</span>
                        </button>
                      )}
                  </div>
                )}
              </div>

              {oembedLoading ? (
                <div className="flex items-center gap-2 text-[var(--text-muted)]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Checking video details...</span>
                </div>
              ) : (
                <div className="space-y-1">
                  {oembedState?.title && (
                    <p className="text-sm font-semibold text-[var(--text-charcoal)]">
                      {oembedState.title}
                    </p>
                  )}
                  {oembedState?.author && (
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Channel: {oembedState.author}
                    </p>
                  )}
                  {oembedState?.status === 'unavailable' && (
                    <p className="text-xs font-medium text-[var(--badge-danger-text)]">
                      This video is deleted or private.
                    </p>
                  )}
                  {oembedState?.status === 'not_embeddable' && (
                    <p className="text-xs font-medium text-[var(--badge-warn-text)]">
                      The owner does not allow playing it here. You can still open it on YouTube.
                    </p>
                  )}
                  {oembedState?.status === 'error' && (
                    <p className="text-xs text-[var(--text-muted)]">
                      Could not check the video. You can still open it on YouTube.
                    </p>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {!playing &&
                  oembedState?.status !== 'not_embeddable' &&
                  oembedState?.status !== 'unavailable' && (
                    <button
                      type="button"
                      onClick={() => setPlaying(true)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--primary-forest)] px-3 py-1.5 font-medium text-white"
                    >
                      <Play className="h-3 w-3" />
                      <span>Play</span>
                    </button>
                  )}
                <a
                  href={buildWatchUrl(attachedVideo.videoId)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-1.5 font-medium text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]"
                >
                  <ExternalLink className="h-3 w-3" />
                  <span>Open on YouTube</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setReplacing(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-1.5 font-medium text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Replace</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRemove(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--badge-danger-border)] bg-[var(--badge-danger-bg)] px-3 py-1.5 font-medium text-[var(--badge-danger-text)]"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Remove</span>
                </button>
              </div>
            </div>
          )}

          {/* Search & Paste Form */}
          {showSearchAndPaste && (
            <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-[var(--text-muted)]">
                  Search cooking videos or paste a YouTube link to watch it here.
                </p>

                <div
                  role="group"
                  aria-label="YouTube search language"
                  className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-ivory)] p-0.5 text-[11px]"
                >
                  <button
                    type="button"
                    onClick={() => toggleLanguage('english')}
                    className={`rounded-md px-2 py-0.5 font-medium ${
                      lang === 'english'
                        ? 'bg-[var(--primary-forest)] text-white'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    English
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleLanguage('tamil')}
                    className={`rounded-md px-2 py-0.5 font-medium ${
                      lang === 'tamil'
                        ? 'bg-[var(--primary-forest)] text-white'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    Tamil
                  </button>
                </div>
              </div>

              {/* Search row: primary in-app Search + secondary Open in YouTube */}
              <form
                onSubmit={(e) => void handleInAppSearch(e)}
                className="flex flex-col gap-2 sm:flex-row"
              >
                <input
                  type="text"
                  maxLength={120}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  aria-label="YouTube search query"
                  className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2 text-xs text-[var(--text-charcoal)] focus:border-[var(--primary-forest)] focus:outline-none"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={searching || searchQuery.trim().length < 3}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--primary-forest)] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[var(--primary-forest-dark)] disabled:opacity-50 sm:flex-initial"
                  >
                    {searching ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Search className="h-3.5 w-3.5" />
                    )}
                    <span>Search</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenExternalYouTube}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2 text-xs font-medium text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Open in YouTube</span>
                  </button>
                </div>
              </form>

              {/* Deterministic suggestions */}
              <div className="flex flex-wrap gap-1.5">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSearchQuery(s)}
                    className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-2.5 py-1 text-[11px] text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]"
                  >
                    {s}
                  </button>
                ))}
              </div>

              {/* Append keyword chips */}
              <div className="flex flex-wrap gap-1.5">
                {KEYWORD_CHIPS.map((kw) => (
                  <button
                    key={kw}
                    type="button"
                    onClick={() => appendKeyword(kw)}
                    className="rounded-lg border border-dashed border-[var(--border-subtle)] px-2 py-0.5 text-[10px] text-[var(--text-muted)] hover:text-[var(--text-charcoal)]"
                  >
                    + {kw}
                  </button>
                ))}
              </div>

              {/* In-app search results & states */}
              <div aria-live="polite" className="space-y-2">
                {searching && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {[1, 2, 3, 4].map((n) => (
                      <div
                        key={n}
                        className="flex animate-pulse gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] p-2"
                      >
                        <div className="h-14 w-24 shrink-0 rounded-lg bg-[var(--bg-warm)]" />
                        <div className="flex-1 space-y-2 py-1">
                          <div className="h-3 w-full rounded bg-[var(--bg-warm)]" />
                          <div className="h-2.5 w-20 rounded bg-[var(--bg-warm)]" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {!searching && searchState?.status === 'ok' && (
                  <>
                    {searchState.results.length === 0 ? (
                      <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] p-3 text-xs text-[var(--text-muted)]">
                        No videos found. Try different words.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {searchState.results.map((item) => (
                            <div
                              key={item.videoId}
                              className="flex flex-col justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] p-2 transition hover:border-[var(--primary-forest)]"
                            >
                              <button
                                type="button"
                                onClick={() => handleSelectSearchResult(item)}
                                className="flex items-start gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-forest)]"
                                aria-label={`Select and preview video ${item.title} by ${item.channelTitle}`}
                              >
                                <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg bg-neutral-900">
                                  {!brokenThumbs[item.videoId] ? (
                                    <Image
                                      src={item.thumbnail}
                                      alt={item.title}
                                      fill
                                      sizes="96px"
                                      onError={() =>
                                        setBrokenThumbs((prev) => ({
                                          ...prev,
                                          [item.videoId]: true,
                                        }))
                                      }
                                      className="object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-full w-full items-center justify-center text-neutral-400">
                                      <Video className="h-5 w-5" />
                                    </div>
                                  )}
                                </div>

                                <div className="min-w-0 flex-1">
                                  <span
                                    className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                      item.bestMatch
                                        ? 'bg-[var(--badge-passed-bg)] text-[var(--badge-passed-text)]'
                                        : 'bg-[var(--bg-warm)] text-[var(--text-muted)]'
                                    }`}
                                  >
                                    {item.bestMatch ? 'Best match' : 'Related'}
                                  </span>
                                  <p className="mt-1 line-clamp-2 text-xs font-medium text-[var(--text-charcoal)]">
                                    {item.title}
                                  </p>
                                  <p className="mt-0.5 truncate text-[10px] text-[var(--text-muted)]">
                                    {item.channelTitle}
                                  </p>
                                </div>
                              </button>

                              <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-1.5 text-[11px]">
                                <button
                                  type="button"
                                  onClick={() => handleSelectSearchResult(item)}
                                  className="font-semibold text-[var(--primary-forest)] hover:underline"
                                >
                                  Select &amp; attach
                                </button>
                                <a
                                  href={buildWatchUrl(item.videoId)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-[var(--text-charcoal)]"
                                >
                                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                  <span>Watch</span>
                                </a>
                              </div>
                            </div>
                          ))}
                        </div>
                        <p className="text-[10px] text-[var(--text-muted)]">
                          Search results come from YouTube.
                        </p>
                      </div>
                    )}
                  </>
                )}

                {!searching && searchState?.status === 'quota_exceeded' && (
                  <div className="rounded-xl border border-[var(--badge-warn-border)] bg-[var(--badge-warn-bg)] p-3 text-xs text-[var(--badge-warn-text)]">
                    Daily in-app search limit reached. You can still open YouTube search below.
                  </div>
                )}

                {!searching && searchState?.status === 'not_configured' && (
                  <div className="rounded-xl border border-[var(--badge-warn-border)] bg-[var(--badge-warn-bg)] p-3 text-xs text-[var(--badge-warn-text)]">
                    In-app YouTube search is not configured on this server. Use &ldquo;Open in YouTube&rdquo; or paste a video link below.
                  </div>
                )}

                {!searching && searchState?.status === 'error' && (
                  <div className="rounded-xl border border-[var(--badge-danger-border)] bg-[var(--badge-danger-bg)] p-3 text-xs text-[var(--badge-danger-text)]">
                    Search failed. Try again or open YouTube.
                  </div>
                )}
              </div>

              {/* Paste YouTube Link */}
              <form onSubmit={handleAttachLink} className="space-y-2 pt-1">
                <label
                  htmlFor={`paste-yt-${signature}`}
                  className="block text-[11px] font-medium text-[var(--text-charcoal)]"
                >
                  Or paste a YouTube link (watch, youtu.be, or Shorts)
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id={`paste-yt-${signature}`}
                    type="url"
                    value={pasteUrl}
                    onChange={(e) => {
                      setPasteUrl(e.target.value);
                      setPasteError(null);
                    }}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2 text-xs text-[var(--text-charcoal)] focus:border-[var(--primary-forest)] focus:outline-none"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="rounded-xl bg-[var(--primary-forest)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--primary-forest-dark)]"
                    >
                      Add
                    </button>
                    {replacing && (
                      <button
                        type="button"
                        onClick={() => {
                          setReplacing(false);
                          setPasteError(null);
                        }}
                        className="rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-xs"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
                {pasteError && (
                  <p
                    role="alert"
                    className="flex items-center gap-1.5 text-xs text-[var(--badge-danger-text)]"
                  >
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>{pasteError}</span>
                  </p>
                )}
              </form>
            </div>
          )}

          {/* Privacy line */}
          <p className="text-[11px] text-[var(--text-muted)]">
            Videos play from YouTube. YouTube may collect data when you press play.{' '}
            <a
              href="https://www.youtube.com/t/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              YouTube Terms
            </a>{' '}
            •{' '}
            <a
              href="https://policies.google.com/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              Google Privacy
            </a>
          </p>
        </div>
      )}

      <ConfirmDialog
        open={confirmRemove}
        title="Remove attached video?"
        description="This removes the YouTube video link from this saved recipe."
        confirmLabel="Remove"
        destructive
        onConfirm={() => {
          setConfirmRemove(false);
          setPlaying(false);
          removeRecipeVideo(signature);
        }}
        onCancel={() => setConfirmRemove(false)}
      />
    </section>
  );
}
