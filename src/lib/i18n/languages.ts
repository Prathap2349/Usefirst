import { LanguageMeta, UiLanguage } from '@/lib/i18n/types';

export const UI_LANGUAGES: readonly LanguageMeta[] = [
  {
    code: 'en',
    nativeName: 'English',
    englishName: 'English',
    speechLocale: 'en-IN',
    htmlLang: 'en',
    shortLabel: 'EN',
  },
  {
    code: 'ta',
    nativeName: 'தமிழ்',
    englishName: 'Tamil',
    speechLocale: 'ta-IN',
    htmlLang: 'ta',
    shortLabel: 'தமிழ்',
  },
  {
    code: 'hi',
    nativeName: 'हिन्दी',
    englishName: 'Hindi',
    speechLocale: 'hi-IN',
    htmlLang: 'hi',
    shortLabel: 'हिन्दी',
  },
  {
    code: 'te',
    nativeName: 'తెలుగు',
    englishName: 'Telugu',
    speechLocale: 'te-IN',
    htmlLang: 'te',
    shortLabel: 'తెలుగు',
  },
  {
    code: 'ml',
    nativeName: 'മലയാളം',
    englishName: 'Malayalam',
    speechLocale: 'ml-IN',
    htmlLang: 'ml',
    shortLabel: 'മലയാളം',
  },
  {
    code: 'kn',
    nativeName: 'ಕನ್ನಡ',
    englishName: 'Kannada',
    speechLocale: 'kn-IN',
    htmlLang: 'kn',
    shortLabel: 'ಕನ್ನಡ',
  },
] as const;

const LANGUAGE_MAP: Map<UiLanguage, LanguageMeta> = new Map(
  UI_LANGUAGES.map((item) => [item.code, item])
);

export function isUiLanguage(value: unknown): value is UiLanguage {
  return (
    typeof value === 'string' &&
    LANGUAGE_MAP.has(value as UiLanguage)
  );
}

export function normalizeUiLanguage(value: unknown): UiLanguage {
  if (typeof value !== 'string') return 'en';
  const trimmed = value.trim().toLowerCase() as UiLanguage;
  return LANGUAGE_MAP.has(trimmed) ? trimmed : 'en';
}

export function getLanguageMeta(lang: UiLanguage): LanguageMeta {
  return LANGUAGE_MAP.get(lang) ?? UI_LANGUAGES[0];
}
