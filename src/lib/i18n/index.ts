import { normalizeUiLanguage } from '@/lib/i18n/languages';
import { en } from '@/lib/i18n/translations/en';
import { hi } from '@/lib/i18n/translations/hi';
import { kn } from '@/lib/i18n/translations/kn';
import { ml } from '@/lib/i18n/translations/ml';
import { ta } from '@/lib/i18n/translations/ta';
import { te } from '@/lib/i18n/translations/te';
import {
  TranslationDictionary,
  TranslationKey,
  TranslationVars,
  TranslatorFn,
  UiLanguage,
} from '@/lib/i18n/types';

export type {
  LanguageMeta,
  TranslationDictionary,
  TranslationKey,
  TranslationVars,
  TranslatorFn,
  UiLanguage,
} from '@/lib/i18n/types';
export {
  getLanguageMeta,
  isUiLanguage,
  normalizeUiLanguage,
  UI_LANGUAGES,
} from '@/lib/i18n/languages';

export const TRANSLATIONS: Record<UiLanguage, TranslationDictionary> = {
  en,
  ta,
  hi,
  te,
  ml,
  kn,
};

const warnedMissingKeys = new Set<string>();

function interpolate(template: string, vars?: TranslationVars): string {
  if (!vars) return template;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (full, key: string) => {
    const val = vars[key];
    return val === undefined ? full : String(val);
  });
}

export function translate(
  lang: UiLanguage,
  key: TranslationKey,
  vars?: TranslationVars
): string {
  const safeLang = normalizeUiLanguage(lang);
  const dict = TRANSLATIONS[safeLang];
  const candidate = dict?.[key];

  if (typeof candidate === 'string' && candidate.length > 0) {
    return interpolate(candidate, vars);
  }

  if (
    process.env.NODE_ENV === 'development' &&
    safeLang !== 'en' &&
    !warnedMissingKeys.has(`${safeLang}:${key}`)
  ) {
    warnedMissingKeys.add(`${safeLang}:${key}`);
    console.warn(`[i18n] Missing translation for "${key}" in "${safeLang}", falling back to "en".`);
  }

  const fallback = en[key] ?? key;
  return interpolate(fallback, vars);
}

export function createTranslator(lang: UiLanguage): TranslatorFn {
  const safeLang = normalizeUiLanguage(lang);
  return (key: TranslationKey, vars?: TranslationVars) =>
    translate(safeLang, key, vars);
}
