'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bookmark,
  CalendarDays,
  Check,
  CheckCircle2,
  ChefHat,
  ChevronDown,
  Cloud,
  CloudOff,
  Globe,
  HardDrive,
  History,
  Home,
  LayoutDashboard,
  Menu,
  Monitor,
  Moon,
  RefreshCw,
  Settings,
  ShoppingCart,
  Sparkles,
  Sun,
  UserCircle2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useAppStore } from '@/components/AppStoreProvider';
import { getLanguageMeta, UI_LANGUAGES } from '@/lib/i18n';
import { ThemeMode } from '@/lib/types';

export function AppNavbar() {
  const pathname = usePathname();
  const {
    aiAvailable,
    user,
    syncStatus,
    isOnline,
    syncNow,
    themeMode,
    setThemeMode,
    uiLanguage,
    setUiLanguage,
    t,
  } = useAppStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const langMenuRef = useRef<HTMLDivElement | null>(null);

  const navItems = [
    { href: '/app', label: t('nav.cook'), icon: ChefHat },
    { href: '/dashboard', label: t('nav.dashboard'), icon: LayoutDashboard },
    { href: '/planner', label: t('nav.planner'), icon: CalendarDays },
    { href: '/shopping', label: t('nav.shopping'), icon: ShoppingCart },
    { href: '/history', label: t('nav.history'), icon: History },
    { href: '/saved', label: t('nav.saved'), icon: Bookmark },
    { href: '/settings', label: t('nav.settings'), icon: Settings },
  ];

  const mobileBottomItems = [
    { href: '/dashboard', label: t('nav.home'), icon: Home },
    { href: '/app', label: t('nav.cook'), icon: ChefHat },
    { href: '/app#pantry-section', label: t('nav.pantry'), icon: UtensilsCrossed },
    { href: '/saved', label: t('nav.saved'), icon: Bookmark },
    { href: '/settings', label: t('nav.profile'), icon: UserCircle2 },
  ];

  const currentLangMeta = getLanguageMeta(uiLanguage);

  useEffect(() => {
    if (!langOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setLangOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLangOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [langOpen]);

  const cycleTheme = () => {
    const order: ThemeMode[] = ['light', 'dark', 'system'];
    const idx = order.indexOf(themeMode);
    setThemeMode(order[(idx + 1) % order.length]);
  };

  const ThemeIcon =
    themeMode === 'dark' ? Moon : themeMode === 'light' ? Sun : Monitor;

  const renderSyncPill = () => {
    if (!isOnline || syncStatus === 'offline') {
      return (
        <>
          <CloudOff className="h-3 w-3 text-[var(--badge-warn-text)]" aria-hidden="true" />
          <span>{t('nav.offline')}</span>
        </>
      );
    }
    if (syncStatus === 'syncing') {
      return (
        <>
          <RefreshCw className="h-3 w-3 animate-spin text-[var(--primary-forest)]" aria-hidden="true" />
          <span>{t('nav.syncing')}</span>
        </>
      );
    }
    if (syncStatus === 'synced' && user) {
      return (
        <>
          <Cloud className="h-3 w-3 text-[var(--primary-forest)]" aria-hidden="true" />
          <span>{t('nav.synced')}</span>
        </>
      );
    }
    if (syncStatus === 'sync_failed' && user) {
      return (
        <>
          <CloudOff className="h-3 w-3 text-[var(--badge-danger-text)]" aria-hidden="true" />
          <span>{t('nav.syncFailed')}</span>
        </>
      );
    }
    return (
      <>
        <HardDrive className="h-3 w-3" aria-hidden="true" />
        <span>{t('nav.localGuest')}</span>
      </>
    );
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-ivory)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6 lg:px-8">
          {/* Brand */}
          <Link href="/" className="flex min-h-[44px] shrink-0 items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary-forest)] text-white shadow-xs">
              <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <span className="font-editorial text-xl tracking-tight text-[var(--text-charcoal)]">
                UseFirst
              </span>
              <p className="hidden text-[11px] text-[var(--text-muted)] xl:block">
                {t('brand.tagline')}
              </p>
            </div>
          </Link>

          {/* Desktop Nav */}
          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-1 lg:flex"
          >
            {navItems.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] px-2.5 py-1.5 text-xs transition ${
                    active
                      ? 'bg-[var(--sage-soft)] font-semibold text-[var(--link-forest)]'
                      : 'font-medium text-[var(--text-muted)] hover:bg-[var(--bg-warm)] hover:text-[var(--text-charcoal)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* AI Status */}
            <div
              className="hidden h-9 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface)] px-3 text-[11px] font-medium text-[var(--text-charcoal)] 2xl:inline-flex"
              title="Server-side AI service status"
            >
              {aiAvailable === null ? (
                <span className="h-2 w-2 rounded-full bg-gray-400" />
              ) : aiAvailable ? (
                <CheckCircle2
                  className="h-3.5 w-3.5 text-[var(--primary-forest)]"
                  aria-hidden="true"
                />
              ) : (
                <Sparkles
                  className="h-3.5 w-3.5 text-[var(--accent-turmeric)]"
                  aria-hidden="true"
                />
              )}
              <span>
                {aiAvailable === null
                  ? t('common.loading')
                  : aiAvailable
                    ? t('nav.aiReady')
                    : t('nav.aiFallback')}
              </span>
            </div>

            {/* Sync / Storage Status */}
            {user && syncStatus === 'sync_failed' ? (
              <button
                type="button"
                onClick={() => void syncNow()}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-[var(--badge-danger-border)] bg-[var(--badge-danger-bg)] px-3 text-[11px] font-medium text-[var(--badge-danger-text)] transition hover:opacity-90"
                title={t('nav.syncFailed')}
              >
                {renderSyncPill()}
                <span className="underline">{t('common.retry')}</span>
              </button>
            ) : (
              <Link
                href="/settings"
                className={`${user ? 'inline-flex' : 'hidden xl:inline-flex'} h-9 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface)] px-3 text-[11px] font-medium text-[var(--text-muted)] transition hover:text-[var(--text-charcoal)]`}
                title={t('settings.storageTitle')}
              >
                {renderSyncPill()}
              </Link>
            )}

            {/* Global Language Selector */}
            <div className="relative" ref={langMenuRef}>
              <button
                type="button"
                onClick={() => setLangOpen((prev) => !prev)}
                aria-haspopup="listbox"
                aria-expanded={langOpen}
                aria-label={t('nav.languageLabel', {
                  language: currentLangMeta.nativeName,
                })}
                title={t('nav.selectLanguage')}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--text-charcoal)] transition hover:bg-[var(--bg-warm)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-forest)] sm:px-3"
              >
                <Globe
                  className="h-4 w-4 shrink-0 text-[var(--link-forest)]"
                  aria-hidden="true"
                />
                <span className="max-w-[84px] truncate sm:max-w-none">
                  {currentLangMeta.nativeName}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-transform ${
                    langOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {langOpen && (
                <div
                  role="listbox"
                  aria-label={t('nav.chooseLanguage')}
                  className="absolute right-0 z-50 mt-2 w-60 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-1.5 shadow-xl"
                >
                  <p className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    {t('nav.chooseLanguage')}
                  </p>
                  <div className="space-y-1">
                    {UI_LANGUAGES.map((lang) => {
                      const selected = lang.code === uiLanguage;
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          role="option"
                          aria-selected={selected}
                          onClick={() => {
                            setUiLanguage(lang.code);
                            setLangOpen(false);
                          }}
                          className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--primary-forest)] ${
                            selected
                              ? 'bg-[var(--sage-soft)] font-semibold text-[var(--link-forest)]'
                              : 'text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]'
                          }`}
                        >
                          <span className="flex flex-col leading-tight">
                            <span className="text-sm font-medium">{lang.nativeName}</span>
                            {lang.nativeName !== lang.englishName && (
                              <span className="text-[11px] text-[var(--text-muted)]">
                                {lang.englishName}
                              </span>
                            )}
                          </span>
                          {selected && (
                            <Check
                              className="h-4 w-4 shrink-0 text-[var(--link-forest)]"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={cycleTheme}
              className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] text-xs font-medium text-[var(--text-charcoal)] transition hover:bg-[var(--bg-warm)]"
              title={t('nav.themeLabel', { mode: themeMode })}
              aria-label={t('nav.themeLabel', { mode: themeMode })}
            >
              <ThemeIcon className="h-4 w-4" aria-hidden="true" />
            </button>

            {/* Auth / Account */}
            <Link
              href="/auth"
              className="hidden min-h-[44px] items-center gap-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--text-charcoal)] transition hover:bg-[var(--bg-warm)] sm:inline-flex"
            >
              <UserCircle2 className="h-4 w-4 text-[var(--link-forest)]" aria-hidden="true" />
              <span>{user ? t('nav.account') : t('nav.signIn')}</span>
            </Link>

            {/* Mobile/Tablet Menu Toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--text-charcoal)] lg:hidden"
              aria-label={mobileOpen ? t('nav.closeMenu') : t('nav.openMenu')}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile/Tablet Drawer */}
        {mobileOpen && (
          <div className="border-t border-[var(--border-subtle)] bg-[var(--surface)] px-4 py-3 lg:hidden">
            <nav className="grid grid-cols-2 gap-1.5" aria-label="Mobile navigation drawer">
              {navItems.map((item) => {
                const active = pathname === item.href;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={`inline-flex min-h-[44px] items-center gap-2 rounded-[10px] px-3 py-2 text-xs transition ${
                      active
                        ? 'bg-[var(--sage-soft)] font-semibold text-[var(--link-forest)]'
                        : 'font-medium text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
              <Link
                href="/auth"
                onClick={() => setMobileOpen(false)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] px-3 py-2 text-xs font-medium text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]"
              >
                <UserCircle2 className="h-4 w-4 shrink-0 text-[var(--link-forest)]" aria-hidden="true" />
                <span>{user ? t('nav.account') : t('nav.signIn')}</span>
              </Link>
            </nav>
          </div>
        )}
      </header>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile bottom navigation"
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--surface)]/95 backdrop-blur md:hidden"
      >
        <div className="grid grid-cols-5">
          {mobileBottomItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 py-2 text-[10px] ${
                  active
                    ? 'font-semibold text-[var(--link-forest)]'
                    : 'font-medium text-[var(--text-muted)]'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
