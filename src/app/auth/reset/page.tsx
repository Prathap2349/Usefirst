'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
} from 'lucide-react';
import { AppNavbar } from '@/components/AppNavbar';
import { useAppStore } from '@/components/AppStoreProvider';
import {
  isTurnstileEnabled,
  TurnstileWidget,
} from '@/components/TurnstileWidget';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

function getPasswordStrengthLabel(password: string): {
  label: string;
  tone: string;
} {
  if (password.length === 0) {
    return { label: 'Minimum 8 characters', tone: 'text-[var(--text-muted)]' };
  }
  if (password.length < 8) {
    return {
      label: `${8 - password.length} more character(s) needed`,
      tone: 'text-[var(--badge-danger-text)]',
    };
  }
  const hasMixed =
    /[A-Z]/.test(password) && /[0-9]/.test(password) && password.length >= 10;
  if (hasMixed) {
    return { label: 'Strong password', tone: 'text-[var(--badge-passed-text)]' };
  }
  return { label: 'Good length', tone: 'text-[var(--primary-forest)]' };
}

export default function ResetPasswordPage() {
  const router = useRouter();
  const { t, supabaseConfigured, showToast } = useAppStore();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const t = setTimeout(() => setCooldownSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldownSeconds]);

  const strength = getPasswordStrengthLabel(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cooldownSeconds > 0) return;
    setErrorMsg(null);
    if (isTurnstileEnabled() && !captchaToken) {
      setErrorMsg('Please complete the verification check before continuing.');
      return;
    }

    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    const client = getSupabaseBrowserClient();
    if (!client) {
      setErrorMsg('Cloud authentication is not configured.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await client.auth.updateUser({ password });
      if (error) {
        setCooldownSeconds((prev) => Math.min(60, Math.max(2, prev * 2 || 2)));
        setErrorMsg('Could not update password. Your reset link may have expired.');
        return;
      }
      setDone(true);
      showToast('Password updated successfully.');
      setTimeout(() => router.push('/dashboard'), 1200);
    } catch {
      setErrorMsg('Network error while updating your password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-ivory)] text-[var(--text-charcoal)]">
      <AppNavbar />
      <main id="main" className="mx-auto max-w-md px-4 py-12 pb-24 sm:px-6 md:pb-12">
        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 shadow-sm sm:p-8">
          <Link
            href="/auth"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-medium text-[var(--primary-forest)] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('auth.signInBtn')}</span>
          </Link>

          <h1 className="font-editorial mt-5 text-3xl text-[var(--text-charcoal)]">
            {t('auth.forgotTitle')}
          </h1>
          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            Choose a strong password of at least 8 characters for your UseFirst account.
          </p>

          {!supabaseConfigured ? (
            <div className="mt-6 rounded-xl border border-[var(--badge-warn-border)] bg-[var(--badge-warn-bg)] p-4 text-xs text-[var(--badge-warn-text)]">
              Cloud authentication is not configured on this deployment.
            </div>
          ) : done ? (
            <div className="mt-6 space-y-4">
              <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--badge-passed-bg)] p-4 text-xs text-[var(--badge-passed-text)]">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Password updated. Redirecting to your dashboard…</span>
              </div>
              <Link
                href="/dashboard"
                className="inline-flex w-full items-center justify-center rounded-xl bg-[var(--primary-forest)] px-4 py-2.5 text-xs font-semibold text-white"
              >
                Go to Dashboard
              </Link>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="new-password"
                  className="mb-1 block text-xs font-medium text-[var(--text-charcoal)]"
                >
                  New password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    id="new-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] py-2.5 pr-10 pl-9 text-sm text-[var(--text-charcoal)] focus:border-[var(--primary-forest)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-[var(--text-muted)]"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className={`mt-1 text-xs ${strength.tone}`}>{strength.label}</p>
              </div>

              <div>
                <label
                  htmlFor="confirm-password"
                  className="mb-1 block text-xs font-medium text-[var(--text-charcoal)]"
                >
                  Confirm new password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    id="confirm-password"
                    type={showConfirm ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] py-2.5 pr-10 pl-9 text-sm text-[var(--text-charcoal)] focus:border-[var(--primary-forest)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((s) => !s)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-[var(--text-muted)]"
                    aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-[var(--badge-danger-border)] bg-[var(--badge-danger-bg)] p-3 text-xs text-[var(--badge-danger-text)]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <TurnstileWidget onToken={setCaptchaToken} />

              <button
                type="submit"
                disabled={loading || cooldownSeconds > 0}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary-forest)] px-4 py-3 text-xs font-semibold text-white hover:bg-[var(--primary-forest-dark)] disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>
                  {cooldownSeconds > 0
                    ? `Please wait ${cooldownSeconds}s`
                    : 'Update password'}
                </span>
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
