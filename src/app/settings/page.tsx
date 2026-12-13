'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import {
  Cloud,
  Download,
  Globe,
  HardDrive,
  LogOut,
  Monitor,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppNavbar } from '@/components/AppNavbar';
import { useAppStore } from '@/components/AppStoreProvider';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { MasalaBoxEditor } from '@/components/MasalaBoxEditor';
import { UI_LANGUAGES } from '@/lib/i18n/languages';
import { DEFAULT_MASALA_BOX_IDS } from '@/lib/storage/defaults';
import { ThemeMode } from '@/lib/types';

type DestructiveAction =
  | 'pantry'
  | 'history'
  | 'saved'
  | 'shopping'
  | 'all_local'
  | 'signout_clear'
  | 'delete_account'
  | null;

export default function SettingsPage() {
  const {
    uiLanguage,
    setUiLanguage,
    t,
    themeMode,
    setThemeMode,
    preferences,
    setPreferences,
    storageMode,
    syncStatus,
    isOnline,
    user,
    supabaseConfigured,
    lastSyncedAt,
    syncing,
    syncNow,
    signOut,
    deleteAccount,
    exportBackupJson,
    importBackupJson,
    clearPantry,
    clearHistory,
    clearSaved,
    clearShoppingList,
    clearAllLocal,
    showToast,
  } = useAppStore();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmAction, setConfirmAction] = useState<DestructiveAction>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [deleteConfirmEmail, setDeleteConfirmEmail] = useState('');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const handleDownloadBackup = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `usefirst-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`${t('settings.exportBackup')} ✓`);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importBackupJson(text);
    if (!res.ok) {
      setImportError(res.error ?? 'Failed to import backup.');
    }
    e.target.value = '';
  };

  const executeDestructive = async () => {
    const action = confirmAction;
    setConfirmAction(null);
    if (action === 'pantry') await clearPantry();
    if (action === 'history') await clearHistory();
    if (action === 'saved') await clearSaved();
    if (action === 'shopping') await clearShoppingList();
    if (action === 'all_local') await clearAllLocal();
    if (action === 'signout_clear') {
      await clearAllLocal();
      await signOut();
    }
  };

  const handleConfirmDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await deleteAccount(deleteConfirmEmail);
    if (!res.ok) {
      showToast(res.error ?? 'Account deletion failed.');
      return;
    }
    setDeleteDialogOpen(false);
    setDeleteConfirmEmail('');
    setConfirmAction('all_local');
  };

  const confirmCopy: Record<
    Exclude<DestructiveAction, null>,
    { title: string; desc: string; label: string }
  > = {
    pantry: {
      title: t('settings.clearLocalConfirmTitle'),
      desc: t('settings.clearLocalConfirmDesc'),
      label: t('common.clear'),
    },
    history: {
      title: t('history.clearConfirmTitle'),
      desc: t('history.clearConfirmDesc'),
      label: t('history.clearAll'),
    },
    saved: {
      title: t('settings.clearLocalConfirmTitle'),
      desc: t('settings.clearLocalConfirmDesc'),
      label: t('common.clear'),
    },
    shopping: {
      title: t('shopping.clearAll'),
      desc: t('settings.clearLocalConfirmDesc'),
      label: t('shopping.clearAll'),
    },
    all_local: {
      title: t('settings.clearLocalConfirmTitle'),
      desc: t('settings.clearLocalConfirmDesc'),
      label: t('settings.clearLocalBtn'),
    },
    signout_clear: {
      title: t('auth.signOutBtn'),
      desc: t('settings.clearLocalConfirmDesc'),
      label: t('auth.signOutBtn'),
    },
    delete_account: {
      title: t('common.delete'),
      desc: t('settings.clearLocalConfirmDesc'),
      label: t('common.delete'),
    },
  };

  return (
    <div className="min-h-screen bg-[var(--bg-ivory)] text-[var(--text-charcoal)]">
      <AppNavbar />

      <main id="main" className="mx-auto max-w-7xl space-y-8 px-4 py-8 pb-24 sm:px-6 md:pb-8 lg:px-8">
        <div className="border-b border-[var(--border-subtle)] pb-6">
          <h1 className="font-editorial text-3xl text-[var(--text-charcoal)] sm:text-4xl">
            {t('settings.title')}
          </h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {t('settings.subtitle')}
          </p>
        </div>

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          {/* Side menu */}
          <nav
            aria-label={t('settings.title')}
            className="uf-panel flex flex-wrap gap-1.5 p-3 lg:sticky lg:top-24 lg:col-span-3 lg:flex-col"
          >
            {[
              { href: '#language', label: t('settings.languageTitle') },
              { href: '#appearance', label: t('settings.appearanceTitle') },
              { href: '#masala-box', label: t('prefs.masalaBox') },
              { href: '#storage', label: t('settings.storageTitle') },
              { href: '#backup', label: t('settings.backupTitle') },
              { href: '#clear-data', label: t('settings.clearLocalTitle') },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="inline-flex min-h-[44px] items-center rounded-[10px] px-3 py-2 text-xs font-medium text-[var(--text-charcoal)] transition hover:bg-[var(--sage-soft)] hover:text-[var(--link-forest)]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="space-y-6 lg:col-span-9">
            {/* App & Voice Language */}
            <section id="language" className="uf-panel scroll-mt-24">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-[var(--primary-forest)]" aria-hidden="true" />
                <h2 className="text-base font-semibold text-[var(--text-charcoal)]">
                  {t('settings.languageTitle')}
                </h2>
              </div>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {t('settings.languageDesc')}
              </p>

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {UI_LANGUAGES.map((lang) => {
                  const active = lang.code === uiLanguage;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => setUiLanguage(lang.code)}
                      aria-pressed={active}
                      className={`flex min-h-[48px] flex-col items-start justify-center rounded-[10px] border px-3.5 py-2.5 text-left transition ${
                        active
                          ? 'border-[var(--primary-forest)] bg-[var(--sage-soft)] text-[var(--link-forest)] ring-1 ring-[var(--primary-forest)]'
                          : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]'
                      }`}
                    >
                      <span className="text-sm font-semibold">{lang.nativeName}</span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {lang.englishName}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Appearance */}
            <section id="appearance" className="uf-panel scroll-mt-24">
              <h2 className="text-base font-semibold text-[var(--text-charcoal)]">
                {t('settings.appearanceTitle')}
              </h2>

              <div className="mt-4 grid grid-cols-3 gap-3">
                {(
                  [
                    { value: 'light', label: t('settings.themeLight'), icon: Sun },
                    { value: 'dark', label: t('settings.themeDark'), icon: Moon },
                    { value: 'system', label: t('settings.themeSystem'), icon: Monitor },
                  ] as { value: ThemeMode; label: string; icon: typeof Sun }[]
                ).map((opt) => {
                  const Icon = opt.icon;
                  const active = themeMode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setThemeMode(opt.value)}
                      className={`flex min-h-[44px] items-center justify-center gap-2 rounded-[10px] border py-3 text-xs font-medium transition ${
                        active
                          ? 'border-[var(--primary-forest)] bg-[var(--sage-soft)] font-semibold text-[var(--link-forest)] ring-1 ring-[var(--primary-forest)]'
                          : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]'
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* My masala box */}
            <section id="masala-box" className="uf-panel scroll-mt-24 space-y-3">
              <MasalaBoxEditor
                selectedIds={preferences.masalaBox ?? DEFAULT_MASALA_BOX_IDS}
                onChange={(nextIds) =>
                  setPreferences({ ...preferences, masalaBox: nextIds })
                }
              />
            </section>

            {/* Storage Mode */}
            <section id="storage" className="uf-panel scroll-mt-24 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {storageMode === 'cloud' && user ? (
                    <Cloud className="h-5 w-5 text-[var(--primary-forest)]" />
                  ) : (
                    <HardDrive className="h-5 w-5 text-[var(--primary-forest)]" />
                  )}
                  <div>
                    <h2 className="text-base font-semibold text-[var(--text-charcoal)]">
                      {storageMode === 'cloud' && user
                        ? `${t('settings.cloudMode')} (${!isOnline ? t('nav.offline') : syncStatus.replace('_', ' ')})`
                        : `${t('settings.localMode')} (${isOnline ? '' : t('nav.offline')})`}
                    </h2>
                    {lastSyncedAt && user && (
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {t('nav.synced')}: {new Date(lastSyncedAt).toLocaleString()}
                      </p>
                    )}
                  </div>
                </div>

                {user ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={syncing}
                      onClick={() => void syncNow()}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--primary-forest)] px-3.5 py-2 text-xs font-medium text-white disabled:opacity-60"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                      <span>{syncing ? t('nav.syncing') : t('nav.synced')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void signOut()}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2 text-xs font-medium"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>{t('auth.signOutBtn')}</span>
                    </button>
                  </div>
                ) : (
                  <Link
                    href="/auth"
                    className="inline-flex min-h-[44px] items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3.5 py-2 text-xs font-medium text-[var(--link-forest)] hover:bg-[var(--bg-warm)]"
                  >
                    {supabaseConfigured ? t('nav.signIn') : t('settings.cloudMode')}
                  </Link>
                )}
              </div>

              <div className="grid grid-cols-1 gap-6 pt-2 text-xs sm:grid-cols-2">
                <div>
                  <p className="font-semibold text-[var(--text-charcoal)]">
                    {t('settings.localMode')}
                  </p>
                  <p className="mt-1.5 leading-relaxed text-[var(--text-muted)]">
                    {t('home.localPrivacyNote')}
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-[var(--text-charcoal)]">
                    {t('settings.cloudMode')}
                  </p>
                  <p className="mt-1.5 leading-relaxed text-[var(--text-muted)]">
                    {t('cook.aiNote')}
                  </p>
                </div>
              </div>
            </section>

            {/* Export & Import */}
            <section id="backup" className="uf-panel scroll-mt-24">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[var(--link-forest)]" />
                <h2 className="text-base font-semibold text-[var(--text-charcoal)]">
                  {t('settings.backupTitle')}
                </h2>
              </div>

              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  className="uf-btn uf-btn-primary min-h-[44px] text-xs"
                >
                  <Download className="h-4 w-4" />
                  <span>{t('settings.exportBackup')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="uf-btn uf-btn-secondary min-h-[44px] text-xs"
                >
                  <Upload className="h-4 w-4" />
                  <span>{t('settings.importBackup')}</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) => void handleImportFile(e)}
                  className="hidden"
                />
              </div>

              {importError && (
                <p className="mt-3 text-xs text-[var(--badge-danger-text)]">
                  {importError}
                </p>
              )}
            </section>

            {/* Destructive Controls */}
            <section id="clear-data" className="uf-panel scroll-mt-24 border-[var(--badge-danger-border)]">
              <h2 className="text-base font-semibold text-[var(--badge-danger-text)]">
                {t('settings.clearLocalTitle')}
              </h2>

              <div className="mt-4 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmAction('pantry')}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3.5 py-2 text-xs font-medium text-[var(--text-charcoal)] hover:bg-[var(--badge-danger-bg)] hover:text-[var(--badge-danger-text)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t('nav.pantry')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction('history')}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3.5 py-2 text-xs font-medium text-[var(--text-charcoal)] hover:bg-[var(--badge-danger-bg)] hover:text-[var(--badge-danger-text)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t('history.clearAll')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction('saved')}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3.5 py-2 text-xs font-medium text-[var(--text-charcoal)] hover:bg-[var(--badge-danger-bg)] hover:text-[var(--badge-danger-text)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t('nav.saved')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction('shopping')}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3.5 py-2 text-xs font-medium text-[var(--text-charcoal)] hover:bg-[var(--badge-danger-bg)] hover:text-[var(--badge-danger-text)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t('shopping.clearAll')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction('all_local')}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--badge-danger-border)] bg-[var(--badge-danger-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--badge-danger-text)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t('settings.clearLocalBtn')}</span>
                </button>

                {user && (
                  <>
                    <button
                      type="button"
                      onClick={() => setConfirmAction('signout_clear')}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--badge-danger-border)] bg-[var(--bg-ivory)] px-3.5 py-2 text-xs font-medium text-[var(--badge-danger-text)] hover:bg-[var(--badge-danger-bg)]"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>{t('auth.signOutBtn')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteConfirmEmail('');
                        setDeleteDialogOpen(true);
                      }}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#b91c1c] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#991b1b]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{t('common.delete')}</span>
                    </button>
                  </>
                )}
              </div>
            </section>

            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[var(--text-muted)]">
              <span>UseFirst — {t('brand.tagline')}</span>
              <div className="flex items-center gap-4">
                <Link href="/privacy" className="hover:underline">
                  {t('home.privacyPolicy')}
                </Link>
                <Link href="/terms" className="hover:underline">
                  {t('home.termsOfUse')}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>

      {confirmAction && (
        <ConfirmDialog
          open
          title={confirmCopy[confirmAction].title}
          description={confirmCopy[confirmAction].desc}
          confirmLabel={confirmCopy[confirmAction].label}
          destructive
          onConfirm={() => void executeDestructive()}
          onCancel={() => setConfirmAction(null)}
        />
      )}

      {deleteDialogOpen && user && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-title"
        >
          <form
            onSubmit={(e) => void handleConfirmDeleteAccount(e)}
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 shadow-xl"
          >
            <h2
              id="delete-account-title"
              className="text-base font-semibold text-[var(--badge-danger-text)]"
            >
              {t('common.delete')}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
              <strong className="text-[var(--text-charcoal)]">{user.email}</strong>
            </p>
            <input
              type="email"
              required
              value={deleteConfirmEmail}
              onChange={(e) => setDeleteConfirmEmail(e.target.value)}
              placeholder={user.email ?? 'you@example.com'}
              aria-label={user.email ?? 'Email'}
              className="mt-4 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2.5 text-sm text-[var(--text-charcoal)]"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteDialogOpen(false)}
                className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={
                  deleteConfirmEmail.trim().toLowerCase() !==
                  (user.email ?? '').trim().toLowerCase()
                }
                className="min-h-[44px] rounded-xl bg-[#b91c1c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#991b1b] disabled:opacity-50"
              >
                {t('common.delete')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
