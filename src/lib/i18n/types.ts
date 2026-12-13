export type UiLanguage = 'en' | 'ta' | 'hi' | 'te' | 'ml' | 'kn';

export interface LanguageMeta {
  code: UiLanguage;
  nativeName: string;
  englishName: string;
  speechLocale: string;
  htmlLang: string;
  shortLabel: string;
}

export type TranslationVars = Record<string, string | number>;

export type TranslatorFn = (key: TranslationKey, vars?: TranslationVars) => string;

import type { en } from '@/lib/i18n/translations/en';

export type TranslationKey = keyof typeof en;
export type TranslationDictionary = Record<TranslationKey, string>;
