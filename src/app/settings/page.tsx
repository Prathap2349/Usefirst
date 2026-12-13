'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import {
  Cloud,
  Download,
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
    showToast('Backup JSON downloaded.');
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
      title: 'Clear your pantry?',
      desc: 'This removes all ingredients from your local pantry. Your saved recipes and history remain intact.',
      label: 'Clear Pantry',
    },
    history: {
      title: 'Clear generation history?',
      desc: 'This deletes all recorded recipe-generation history on this device.',
      label: 'Clear History',
    },
    saved: {
      title: 'Clear saved recipes?',
      desc: 'This removes all bookmarked and favourite recipes from this device.',
      label: 'Clear Saved Recipes',
    },
    shopping: {
      title: 'Clear shopping list?',
      desc: 'This removes all items from your shopping list on this device.',
      label: 'Clear Shopping List',
    },
    all_local: {
      title: 'Clear all local UseFirst data?',
      desc: 'This permanently deletes your local pantry, preferences, saved recipes, history, and activity log on this browser.',
      label: 'Clear All Local Data',
    },
    signout_clear: {
      title: 'Sign out and clear data on this device?',
      desc: 'Signs you out and wipes all local UseFirst data on this browser. Recommended on shared devices.',
      label: 'Sign Out & Clear Device',
    },
    delete_account: {
      title: 'Delete your cloud account?',
      desc: 'This permanently deletes your cloud-synced kitchen data and authentication account. Local browser data on this device is not automatically erased unless you clear it separately.',
      label: 'Delete Account',
    },
  };

  return (
    <div className="min-h-screen bg-[var(--bg-ivory)] text-[var(--text-charcoal)]">
      <AppNavbar />

      <main id="main" className="mx-auto max-w-7xl space-y-8 px-4 py-8 pb-24 sm:px-6 md:pb-8 lg:px-8">
        <div className="border-b border-[var(--border-subtle)] pb-6">
          <h1 className="font-editorial text-3xl text-[var(--text-charcoal)] sm:text-4xl">
            Settings &amp; Privacy
          </h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Manage appearance, local browser storage, backups, and optional cloud synchronization.
          </p>
        </div>

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          {/* Side menu (desktop) / Top row (mobile) */}
          <nav
            aria-label="Settings sections"
            className="uf-panel flex flex-wrap gap-1.5 p-3 lg:sticky lg:top-24 lg:col-span-3 lg:flex-col"
          >
            {[
              { href: '#appearance', label: 'Appearance' },
              { href: '#masala-box', label: 'Masala box' },
              { href: '#storage', label: 'Storage & Sync' },
              { href: '#backup', label: 'Backup & Restore' },
              { href: '#clear-data', label: 'Clear data' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="inline-flex min-h-[42px] items-center rounded-[10px] px-3 py-2 text-xs font-medium text-[var(--text-charcoal)] transition hover:bg-[var(--sage-soft)] hover:text-[var(--link-forest)]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="space-y-6 lg:col-span-9">
        {/* Appearance */}
        <section id="appearance" className="uf-panel scroll-mt-24">
          <h2 className="text-base font-semibold text-[var(--text-charcoal)]">
            Appearance
          </h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Choose Light (warm ivory), Dark (deep charcoal &amp; forest), or follow your operating system.
          </p>

          <div className="mt-4 grid grid-cols-3 gap-3">
            {(
              [
                { value: 'light', label: 'Light', icon: Sun },
                { value: 'dark', label: 'Dark', icon: Moon },
                { value: 'system', label: 'System', icon: Monitor },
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

        {/* Storage Mode & Privacy Explanation */}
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
                  Current storage mode:{' '}
                  {storageMode === 'cloud' && user
                    ? `Cloud sync (${!isOnline ? 'Offline' : syncStatus.replace('_', ' ')})`
                    : `Local-only Guest (${isOnline ? 'Online' : 'Offline'})`}
                </h2>
                {lastSyncedAt && user && (
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Last synced: {new Date(lastSyncedAt).toLocaleString()}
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
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-forest)] px-3.5 py-2 text-xs font-medium text-white disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  <span>{syncing ? 'Syncing...' : 'Sync now'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2 text-xs font-medium"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign out</span>
                </button>
              </div>
            ) : (
              <Link
                href="/auth"
                className="inline-flex min-h-[44px] items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3.5 py-2 text-xs font-medium text-[var(--link-forest)] hover:bg-[var(--bg-warm)]"
              >
                {supabaseConfigured
                  ? 'Sign in for optional cloud sync'
                  : 'Cloud sync (Setup info)'}
              </Link>
            )}
          </div>

          <div className="grid grid-cols-1 gap-6 pt-2 text-xs sm:grid-cols-2">
            <div>
              <p className="font-semibold text-[var(--text-charcoal)]">
                What is stored locally
              </p>
              <p className="mt-1.5 leading-relaxed text-[var(--text-muted)]">
                Pantry ingredients, quantities, priorities, expiry dates, saved recipes, and generation history are stored in IndexedDB; preferences and theme are stored in localStorage. Local browser storage is specific to this device and browser—signing into the same Google/Gmail account on another device does not automatically synchronize local browser storage.
              </p>
            </div>
            <div>
              <p className="font-semibold text-[var(--text-charcoal)]">
                External AI &amp; Cloud storage
              </p>
              <p className="mt-1.5 leading-relaxed text-[var(--text-muted)]">
                When you click Generate Recipes, your entered ingredients, cooking preferences, and optional prompt are sent to the configured AI service (Google Gemini, or Groq when the backup is used). Cloud sync only activates if you explicitly sign in with an optional account.
              </p>
            </div>
          </div>
        </section>

        {/* Export & Import */}
        <section id="backup" className="uf-panel scroll-mt-24">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[var(--link-forest)]" />
            <h2 className="text-base font-semibold text-[var(--text-charcoal)]">
              Data Export &amp; Import
            </h2>
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Download a portable JSON backup of your pantry, preferences, saved recipes, and history, or restore from a previous backup.
          </p>

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="uf-btn uf-btn-primary text-xs"
            >
              <Download className="h-4 w-4" />
              <span>Export personal data (JSON)</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="uf-btn uf-btn-secondary text-xs"
            >
              <Upload className="h-4 w-4" />
              <span>Import backup</span>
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
            Clear Data &amp; Account Controls
          </h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Every destructive action asks for confirmation before deleting your data.
          </p>

          <div className="mt-4 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => setConfirmAction('pantry')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3.5 py-2 text-xs font-medium text-[var(--text-charcoal)] hover:bg-[var(--badge-danger-bg)] hover:text-[var(--badge-danger-text)]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear pantry</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmAction('history')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3.5 py-2 text-xs font-medium text-[var(--text-charcoal)] hover:bg-[var(--badge-danger-bg)] hover:text-[var(--badge-danger-text)]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear history</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmAction('saved')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3.5 py-2 text-xs font-medium text-[var(--text-charcoal)] hover:bg-[var(--badge-danger-bg)] hover:text-[var(--badge-danger-text)]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear saved recipes</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmAction('shopping')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3.5 py-2 text-xs font-medium text-[var(--text-charcoal)] hover:bg-[var(--badge-danger-bg)] hover:text-[var(--badge-danger-text)]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear shopping list</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmAction('all_local')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--badge-danger-border)] bg-[var(--badge-danger-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--badge-danger-text)]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear all local data</span>
            </button>

            {user && (
              <>
                <button
                  type="button"
                  onClick={() => setConfirmAction('signout_clear')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--badge-danger-border)] bg-[var(--bg-ivory)] px-3.5 py-2 text-xs font-medium text-[var(--badge-danger-text)] hover:bg-[var(--badge-danger-bg)]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign out &amp; clear device</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteConfirmEmail('');
                    setDeleteDialogOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#b91c1c] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#991b1b]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete cloud account</span>
                </button>
              </>
            )}
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[var(--text-muted)]">
          <span>UseFirst — AI suggests. Our engine checks.</span>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:underline">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:underline">
              Terms of Use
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
              Delete your cloud account?
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
              This permanently deletes your cloud-synced kitchen data and authentication account. Type{' '}
              <strong className="text-[var(--text-charcoal)]">{user.email}</strong> to confirm.
            </p>
            <input
              type="email"
              required
              value={deleteConfirmEmail}
              onChange={(e) => setDeleteConfirmEmail(e.target.value)}
              placeholder={user.email ?? 'Enter your email'}
              aria-label="Type your email to confirm account deletion"
              className="mt-4 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2.5 text-sm text-[var(--text-charcoal)]"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteDialogOpen(false)}
                className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  deleteConfirmEmail.trim().toLowerCase() !==
                  (user.email ?? '').trim().toLowerCase()
                }
                className="rounded-xl bg-[#b91c1c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#991b1b] disabled:opacity-50"
              >
                Delete Account
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
