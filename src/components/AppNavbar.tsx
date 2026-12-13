'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bookmark,
  CalendarDays,
  CheckCircle2,
  ChefHat,
  Cloud,
  CloudOff,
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
import { ThemeMode } from '@/lib/types';

const NAV_ITEMS = [
  { href: '/app', label: 'Cook', icon: ChefHat },
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/planner', label: 'Planner', icon: CalendarDays },
  { href: '/shopping', label: 'Shopping', icon: ShoppingCart },
  { href: '/history', label: 'History', icon: History },
  { href: '/saved', label: 'Saved', icon: Bookmark },
  { href: '/settings', label: 'Settings', icon: Settings },
];

const MOBILE_BOTTOM_ITEMS = [
  { href: '/dashboard', label: 'Home', icon: Home },
  { href: '/app', label: 'Cook', icon: ChefHat },
  { href: '/app#pantry-section', label: 'Pantry', icon: UtensilsCrossed },
  { href: '/saved', label: 'Saved', icon: Bookmark },
  { href: '/settings', label: 'Profile', icon: UserCircle2 },
];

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
  } = useAppStore();
  const [mobileOpen, setMobileOpen] = useState(false);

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
          <span>Offline</span>
        </>
      );
    }
    if (syncStatus === 'syncing') {
      return (
        <>
          <RefreshCw className="h-3 w-3 animate-spin text-[var(--primary-forest)]" aria-hidden="true" />
          <span>Syncing...</span>
        </>
      );
    }
    if (syncStatus === 'synced' && user) {
      return (
        <>
          <Cloud className="h-3 w-3 text-[var(--primary-forest)]" aria-hidden="true" />
          <span>Synced</span>
        </>
      );
    }
    if (syncStatus === 'sync_failed' && user) {
      return (
        <>
          <CloudOff className="h-3 w-3 text-[var(--badge-danger-text)]" aria-hidden="true" />
          <span>Sync failed</span>
        </>
      );
    }
    return (
      <>
        <HardDrive className="h-3 w-3" aria-hidden="true" />
        <span>Local guest</span>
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
                AI suggests. Our engine checks.
              </p>
            </div>
          </Link>

          {/* Desktop Nav */}
          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-1 lg:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-xs transition ${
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
          <div className="flex shrink-0 items-center gap-2">
            {/* AI Status */}
            <div
              className="hidden h-9 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface)] px-3 text-[11px] font-medium text-[var(--text-charcoal)] xl:inline-flex"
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
                  ? 'Checking AI...'
                  : aiAvailable
                    ? 'AI Ready'
                    : 'Fallback Mode'}
              </span>
            </div>

            {/* Sync / Storage Status */}
            {user && syncStatus === 'sync_failed' ? (
              <button
                type="button"
                onClick={() => void syncNow()}
                className="inline-flex h-9 items-center gap-1 rounded-full border border-[var(--badge-danger-border)] bg-[var(--badge-danger-bg)] px-3 text-[11px] font-medium text-[var(--badge-danger-text)] transition hover:opacity-90"
                title="Sync failed — click to retry"
              >
                {renderSyncPill()}
                <span className="underline">Retry</span>
              </button>
            ) : (
              <Link
                href="/settings"
                className={`${user ? 'inline-flex' : 'hidden sm:inline-flex'} h-9 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface)] px-3 text-[11px] font-medium text-[var(--text-muted)] transition hover:text-[var(--text-charcoal)]`}
                title="Storage & sync status"
              >
                {renderSyncPill()}
              </Link>
            )}

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={cycleTheme}
              className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] text-xs font-medium text-[var(--text-charcoal)] transition hover:bg-[var(--bg-warm)]"
              title={`Theme: ${themeMode} (click to switch)`}
              aria-label={`Switch theme (current: ${themeMode})`}
            >
              <ThemeIcon className="h-4 w-4" aria-hidden="true" />
            </button>

            {/* Auth / Account */}
            <Link
              href="/auth"
              className="hidden h-10 items-center gap-1.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--text-charcoal)] transition hover:bg-[var(--bg-warm)] sm:inline-flex"
            >
              <UserCircle2 className="h-4 w-4 text-[var(--link-forest)]" aria-hidden="true" />
              <span>{user ? 'Account' : 'Sign in'}</span>
            </Link>

            {/* Mobile/Tablet Menu Toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface)] text-[var(--text-charcoal)] lg:hidden"
              aria-label="Toggle navigation menu"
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
              {NAV_ITEMS.map((item) => {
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
                <span>{user ? 'Account' : 'Sign in'}</span>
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
          {MOBILE_BOTTOM_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.label}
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
