'use client';

import Link from 'next/link';
import { Globe } from 'lucide-react';
import { useState } from 'react';
import { HeroScrollDishTrack } from '@/components/HeroScrollDishTrack';
import { LandingSampleRecipe } from '@/components/LandingSampleRecipe';
import { useAppStore } from '@/components/AppStoreProvider';
import { UI_LANGUAGES } from '@/lib/i18n/languages';

interface LandingPageClientProps {
  hasCustomCutout: boolean;
}

export function LandingPageClient({ hasCustomCutout }: LandingPageClientProps) {
  const { uiLanguage, setUiLanguage, t } = useAppStore();
  const [langOpen, setLangOpen] = useState(false);

  const currentLang = UI_LANGUAGES.find((l) => l.code === uiLanguage) ?? UI_LANGUAGES[0];

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#111512] dark:bg-[#0B0E0C] dark:text-white">
      {/* Minimal Top Bar */}
      <header className="hero-page-enter mx-auto flex max-w-7xl items-center justify-between px-4 py-5 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="font-editorial text-lg font-bold tracking-tight text-[#111512] transition-opacity duration-200 hover:opacity-85 dark:text-white"
        >
          UseFirst
        </Link>
        <div className="flex items-center gap-3 text-xs font-medium text-[#373E39] dark:text-white/95">
          {/* Language Selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setLangOpen((v) => !v)}
              aria-expanded={langOpen}
              aria-label={t('nav.selectLanguage')}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-black/10 bg-white/80 px-3 py-1.5 text-xs font-medium text-[#111512] transition hover:bg-black/5 dark:border-white/15 dark:bg-white/10 dark:text-white"
            >
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{currentLang.nativeName}</span>
            </button>
            {langOpen && (
              <div
                role="menu"
                aria-label={t('nav.chooseLanguage')}
                className="absolute right-0 z-50 mt-1.5 w-48 rounded-xl border border-black/10 bg-white p-1.5 shadow-xl dark:border-white/15 dark:bg-[#171B18]"
              >
                {UI_LANGUAGES.map((lang) => {
                  const active = lang.code === uiLanguage;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => {
                        setUiLanguage(lang.code);
                        setLangOpen(false);
                      }}
                      className={`flex min-h-[44px] w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition ${
                        active
                          ? 'bg-[#1B4332] font-semibold text-white'
                          : 'text-[#111512] hover:bg-black/5 dark:text-white dark:hover:bg-white/10'
                      }`}
                    >
                      <span>{lang.nativeName}</span>
                      <span className="text-[11px] opacity-75">{lang.englishName}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <Link
            href="/dashboard"
            className="inline-flex min-h-[44px] items-center rounded-lg px-2 py-1.5 transition duration-200 hover:text-[#111512] dark:hover:bg-white/10 dark:hover:text-white"
          >
            {t('nav.dashboard')}
          </Link>
          <Link
            href="/app"
            className="inline-flex min-h-[44px] items-center rounded-full border border-transparent bg-[#1B4332] px-4 py-2 font-semibold text-white shadow-sm transition duration-200 hover:bg-[#143325] dark:border-white/15 dark:bg-[#2E6F51] dark:hover:bg-[#367E5D]"
          >
            {t('home.openKitchen')}
          </Link>
        </div>
      </header>

      <main id="main">
        <HeroScrollDishTrack hasCustomCutout={hasCustomCutout} />

        {/* Below the Hero: Validator-First Explanation & Two Lanes */}
        <section
          id="how-it-works"
          className="border-t border-black/10 py-16 sm:py-24 dark:border-white/10"
        >
          <div className="mx-auto max-w-5xl space-y-12 px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#C97A1E]">
                {t('home.howItWorks')}
              </p>
              <h2 className="font-editorial text-3xl font-bold tracking-tight sm:text-4xl">
                {t('home.heroTitle')}
              </h2>
              <p className="text-sm leading-relaxed text-[#4A524C] dark:text-white/80">
                {t('home.heroBody')}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-10 border-t border-black/10 pt-10 md:grid-cols-2 dark:border-white/10">
              <div className="space-y-2">
                <h3 className="text-base font-semibold text-[#111512] dark:text-white">
                  {t('home.yourDishTitle')}
                </h3>
                <p className="text-sm leading-relaxed text-[#4A524C] dark:text-white/80">
                  {t('home.yourDishBody')}
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="text-base font-semibold text-[#111512] dark:text-white">
                  {t('home.cookWithWhatYouHaveTitle')}
                </h3>
                <p className="text-sm leading-relaxed text-[#4A524C] dark:text-white/80">
                  {t('home.cookWithWhatYouHaveBody')}
                </p>
              </div>
            </div>

            <LandingSampleRecipe />

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-black/10 pt-8 dark:border-white/10">
              <p className="text-sm text-[#4A524C] dark:text-white/80">
                {t('home.localPrivacyNote')}
              </p>
              <Link
                href="/app"
                className="inline-flex min-h-[46px] items-center rounded-full bg-gradient-to-r from-[#1E563E] via-[#2E7D5B] to-[#3B8F6A] px-7 py-3 text-sm font-semibold text-white ring-1 ring-white/25 shadow-[0_0_26px_rgba(46,125,91,0.55)] transition duration-200 hover:scale-[1.03] hover:shadow-[0_0_34px_rgba(224,155,69,0.45)]"
              >
                {t('home.openPantry')}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-black/10 py-8 text-xs text-[#4A524C] dark:border-white/10 dark:text-white/80">
        <div className="mx-auto max-w-7xl space-y-3 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[#111512] dark:text-white">
              UseFirst — {t('brand.tagline')}
            </span>
            <div className="flex items-center gap-5">
              <Link href="/privacy" className="hover:underline">
                {t('home.privacyPolicy')}
              </Link>
              <Link href="/terms" className="hover:underline">
                {t('home.termsOfUse')}
              </Link>
            </div>
          </div>
          <p className="leading-relaxed">{t('home.disclaimer')}</p>
        </div>
      </footer>
    </div>
  );
}
