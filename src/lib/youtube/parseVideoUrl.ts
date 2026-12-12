export const YOUTUBE_VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

const ALLOWED_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

export type ParseYouTubeResult =
  | {
      ok: true;
      videoId: string;
      watchUrl: string;
      embedUrl: string;
    }
  | {
      ok: false;
      reason: string;
    };

export function buildWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

export function buildEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&playsinline=1`;
}

export function buildThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

/**
 * Strictly parses a user-supplied YouTube URL and rebuilds safe canonical watch/embed URLs.
 * Never reuses the raw user URL.
 */
export function parseYouTubeUrl(input: string): ParseYouTubeResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, reason: 'Please paste a YouTube link.' };
  }
  if (trimmed.length > 500) {
    return { ok: false, reason: 'Link is too long.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: 'Not a valid link.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, reason: 'Not a YouTube link.' };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'Unsupported YouTube link.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_HOSTS.has(host)) {
    return { ok: false, reason: 'Not a YouTube link.' };
  }

  const pathSegments = parsed.pathname
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);

  let rawId: string | null = null;

  if (host === 'youtu.be') {
    // Only accept https://youtu.be/<ID>
    if (pathSegments.length === 1) {
      rawId = pathSegments[0];
    }
  } else {
    // youtube.com / www.youtube.com / m.youtube.com / youtube-nocookie.com
    if (parsed.pathname === '/watch') {
      rawId = parsed.searchParams.get('v');
    } else if (
      pathSegments.length >= 2 &&
      (pathSegments[0] === 'shorts' ||
        pathSegments[0] === 'embed' ||
        pathSegments[0] === 'live')
    ) {
      rawId = pathSegments[1];
    } else if (parsed.pathname === '/playlist') {
      return { ok: false, reason: 'Link has no video (playlist links are not supported).' };
    }
  }

  if (!rawId) {
    return { ok: false, reason: 'Link has no video.' };
  }

  if (!YOUTUBE_VIDEO_ID_REGEX.test(rawId)) {
    return { ok: false, reason: 'Unsupported YouTube link.' };
  }

  return {
    ok: true,
    videoId: rawId,
    watchUrl: buildWatchUrl(rawId),
    embedUrl: buildEmbedUrl(rawId),
  };
}

/**
 * Strips parenthetical notes (e.g. "(Thakkali Sadam)") for cleaner YouTube search queries.
 */
export function cleanRecipeSearchName(name: string): string {
  return name
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

/**
 * Deterministically builds YouTube search suggestion chips from a recipe name (no AI).
 */
export function buildYouTubeSuggestions(
  recipeName: string,
  language: 'english' | 'tamil' = 'english'
): string[] {
  const clean = cleanRecipeSearchName(recipeName) || 'Indian recipe';
  const base = [
    `${clean} recipe`,
    `${clean} recipe Tamil`,
    `easy ${clean}`,
    `${clean} step by step`,
    `${clean} beginner cooking`,
  ];
  if (language === 'tamil') {
    return [
      `${clean} recipe Tamil`,
      `${clean} Tamil cooking`,
      `${clean} recipe`,
      `easy ${clean}`,
      `${clean} step by step`,
    ].map((s) => s.slice(0, 120));
  }
  return base.map((s) => s.slice(0, 120));
}
