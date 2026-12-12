'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
} from 'lucide-react';
import { AppNavbar } from '@/components/AppNavbar';
import { useAppStore } from '@/components/AppStoreProvider';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import {
  isTurnstileEnabled,
  TurnstileWidget,
} from '@/components/TurnstileWidget';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

function sanitizeNextPath(raw: string | null): string {
  if (!raw) return '/dashboard';
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return '/dashboard';
  }
  return trimmed;
}

function mapAuthError(rawMessage: string): {
  message: string;
  needsConfirmation?: boolean;
} {
  const lower = rawMessage.toLowerCase();
  if (lower.includes('email not confirmed')) {
    return {
      message:
        'Please confirm your email address before signing in. Check your inbox or resend the confirmation email below.',
      needsConfirmation: true,
    };
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return {
      message: 'Too many authentication attempts. Please wait a minute and try again.',
    };
  }
  if (lower.includes('fetch') || lower.includes('network')) {
    return {
      message: 'Network error while contacting authentication service. Please check your connection.',
    };
  }
  return {
    message: 'Unable to complete authentication. Please verify your details and try again.',
  };
}

function GoogleMark() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

function AuthPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeNextPath(searchParams.get('next'));
  const urlError = searchParams.get('error');

  const { supabaseConfigured, user, signOut, clearAllLocal, showToast } = useAppStore();

  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [showResend, setShowResend] = useState(false);
  const [confirmClearSignOut, setConfirmClearSignOut] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(urlError);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [, setFailedAttempts] = useState(0);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const t = setTimeout(() => setCooldownSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldownSeconds]);

  const recordAuthFailure = () => {
    setFailedAttempts((prev) => {
      const next = prev + 1;
      const delay = Math.min(60, 2 ** Math.min(next, 6));
      setCooldownSeconds(delay);
      return next;
    });
  };

  const handleGoogleSignIn = async () => {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    setErrorMsg(null);
    setGoogleLoading(true);
    try {
      const callbackUrl = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
      const { error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: callbackUrl,
        },
      });
      if (error) {
        setErrorMsg(mapAuthError(error.message).message);
        setGoogleLoading(false);
      }
    } catch {
      setErrorMsg('Unable to start Google sign-in. Please check your connection.');
      setGoogleLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    const client = getSupabaseBrowserClient();
    if (!client || !email.trim()) return;
    setResending(true);
    setErrorMsg(null);
    try {
      const { error } = await client.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
        },
      });
      if (error) {
        setErrorMsg(mapAuthError(error.message).message);
      } else {
        setInfoMsg('Confirmation email resent. Please check your inbox.');
      }
    } catch {
      setErrorMsg('Network error while resending confirmation email.');
    } finally {
      setResending(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cooldownSeconds > 0) return;
    const client = getSupabaseBrowserClient();
    if (!client) return;
    if (isTurnstileEnabled() && !captchaToken) {
      setErrorMsg('Please complete the verification check before continuing.');
      return;
    }
    setErrorMsg(null);
    setInfoMsg(null);
    setShowResend(false);
    setLoading(true);

    try {
      if (mode === 'forgot') {
        const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/auth/reset`,
          ...(captchaToken ? { captchaToken } : {}),
        });
        if (error) {
          recordAuthFailure();
        }
        // Generic response so email existence is never disclosed
        setInfoMsg(
          'If an account matches that email, a password reset link has been sent.'
        );
      } else if (mode === 'signup') {
        if (password.length < 8) {
          setErrorMsg('Password must be at least 8 characters.');
          return;
        }
        const { error } = await client.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
            ...(captchaToken ? { captchaToken } : {}),
          },
        });
        if (error) {
          recordAuthFailure();
          setErrorMsg(mapAuthError(error.message).message);
        } else {
          setFailedAttempts(0);
          setShowResend(true);
          setInfoMsg(
            'If this email is eligible, a confirmation link has been sent. Please check your inbox.'
          );
        }
      } else {
        const { error } = await client.auth.signInWithPassword({
          email: email.trim(),
          password,
          options: {
            ...(captchaToken ? { captchaToken } : {}),
          },
        });
        if (error) {
          recordAuthFailure();
          const mapped = mapAuthError(error.message);
          setErrorMsg(mapped.message);
          if (mapped.needsConfirmation) setShowResend(true);
        } else {
          setFailedAttempts(0);
          showToast('Signed in to your UseFirst account.');
          router.push(nextPath);
        }
      }
    } catch {
      recordAuthFailure();
      setErrorMsg('Network error during authentication. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOutAndClear = async () => {
    setConfirmClearSignOut(false);
    await clearAllLocal();
    await signOut();
  };

  return (
    <div className="min-h-screen bg-[var(--bg-ivory)] text-[var(--text-charcoal)]">
      <AppNavbar />

      <main id="main" className="mx-auto max-w-md px-4 py-12 pb-24 sm:px-6 md:pb-12">
        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 shadow-sm sm:p-8">
          <Link
            href="/app"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--primary-forest)] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to guest mode</span>
          </Link>

          {user ? (
            <div className="mt-6 space-y-4">
              <div className="flex items-center gap-2 text-[var(--badge-passed-text)]">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                <h1 className="font-editorial text-2xl text-[var(--text-charcoal)]">
                  Signed in
                </h1>
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                Active account: <strong>{user.email}</strong>
              </p>
              <div className="flex flex-wrap gap-2.5 pt-2">
                <Link
                  href={nextPath}
                  className="rounded-xl bg-[var(--primary-forest)] px-4 py-2.5 text-xs font-semibold text-white"
                >
                  Continue
                </Link>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-4 py-2.5 text-xs font-medium"
                >
                  Sign out
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearSignOut(true)}
                  className="rounded-xl border border-[var(--badge-danger-border)] bg-[var(--badge-danger-bg)] px-4 py-2.5 text-xs font-medium text-[var(--badge-danger-text)]"
                >
                  Sign out &amp; clear device data
                </button>
              </div>
            </div>
          ) : !supabaseConfigured ? (
            <div className="mt-6 space-y-4">
              <h1 className="font-editorial text-2xl text-[var(--text-charcoal)]">
                Optional Cloud Sync Setup
              </h1>
              <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                Cloud authentication is not currently configured on this deployment (`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are unset).
              </p>
              <div className="rounded-xl border border-[var(--badge-warn-border)] bg-[var(--badge-warn-bg)] p-3.5 text-xs text-[var(--badge-warn-text)]">
                You do not need an account to use UseFirst. Guest mode stores your pantry, preferences, history, and saved recipes locally on this device.
              </div>
              <Link
                href="/app"
                className="inline-flex w-full items-center justify-center rounded-xl bg-[var(--primary-forest)] px-4 py-3 text-xs font-semibold text-white"
              >
                Continue in Guest Mode
              </Link>
            </div>
          ) : (
            <div className="mt-6">
              <h1 className="font-editorial text-3xl text-[var(--text-charcoal)]">
                {mode === 'signup'
                  ? 'Create your UseFirst account.'
                  : mode === 'forgot'
                    ? 'Reset your password.'
                    : 'Welcome back to your kitchen.'}
              </h1>
              <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                {mode === 'signup'
                  ? 'Creating an account enables optional cloud synchronisation across your devices.'
                  : mode === 'forgot'
                    ? 'Enter your email and we will send you a password reset link.'
                    : 'Sign in to access your saved recipes and pantry across your devices.'}
              </p>

              {mode !== 'forgot' && (
                <>
                  <button
                    type="button"
                    disabled={loading || googleLoading}
                    onClick={() => void handleGoogleSignIn()}
                    className="mt-6 flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-4 py-2.5 text-xs font-semibold text-[var(--text-charcoal)] transition hover:bg-[var(--bg-warm)] disabled:opacity-60"
                  >
                    {googleLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <GoogleMark />
                    )}
                    <span>{googleLoading ? 'Connecting to Google…' : 'Continue with Google'}</span>
                  </button>

                  <div className="my-5 flex items-center gap-3 text-xs text-[var(--text-muted)]">
                    <span className="h-px flex-1 bg-[var(--border-subtle)]" />
                    <span>or continue with email</span>
                    <span className="h-px flex-1 bg-[var(--border-subtle)]" />
                  </div>
                </>
              )}

              <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="auth-email"
                    className="mb-1 block text-xs font-medium text-[var(--text-charcoal)]"
                  >
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] py-2.5 pr-3 pl-9 text-sm text-[var(--text-charcoal)] focus:border-[var(--primary-forest)] focus:outline-none"
                    />
                  </div>
                </div>

                {mode !== 'forgot' && (
                  <div>
                    <label
                      htmlFor="auth-password"
                      className="mb-1 block text-xs font-medium text-[var(--text-charcoal)]"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={
                          mode === 'signup' ? 'new-password' : 'current-password'
                        }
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
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    {mode === 'signup' && (
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        Minimum 8 characters.
                      </p>
                    )}
                  </div>
                )}

                {errorMsg && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-xl border border-[var(--badge-danger-border)] bg-[var(--badge-danger-bg)] p-3 text-xs text-[var(--badge-danger-text)]"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {infoMsg && (
                  <div
                    role="status"
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--badge-passed-bg)] p-3 text-xs text-[var(--badge-passed-text)]"
                  >
                    {infoMsg}
                  </div>
                )}

                {showResend && email.trim() && (
                  <button
                    type="button"
                    disabled={resending}
                    onClick={() => void handleResendConfirmation()}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)] px-3 py-2 text-xs font-medium text-[var(--primary-forest)] hover:bg-[var(--bg-warm)] disabled:opacity-60"
                  >
                    {resending ? 'Resending…' : 'Resend confirmation email'}
                  </button>
                )}

                <TurnstileWidget onToken={setCaptchaToken} />

                <button
                  type="submit"
                  disabled={loading || googleLoading || cooldownSeconds > 0}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary-forest)] px-4 py-3 text-xs font-semibold text-white hover:bg-[var(--primary-forest-dark)] disabled:opacity-60"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  <span>
                    {cooldownSeconds > 0
                      ? `Please wait ${cooldownSeconds}s`
                      : mode === 'signup'
                        ? 'Create account'
                        : mode === 'forgot'
                          ? 'Send reset link'
                          : 'Sign in'}
                  </span>
                </button>
              </form>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                {mode === 'signin' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('signup');
                        setErrorMsg(null);
                        setInfoMsg(null);
                      }}
                      className="font-medium text-[var(--primary-forest)] hover:underline"
                    >
                      Need an account? Sign up
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setErrorMsg(null);
                        setInfoMsg(null);
                      }}
                      className="hover:underline"
                    >
                      Forgot password?
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className="font-medium text-[var(--primary-forest)] hover:underline"
                  >
                    Already have an account? Sign in
                  </button>
                )}
              </div>

              <p className="mt-5 border-t border-[var(--border-subtle)] pt-4 text-xs text-[var(--text-muted)]">
                By signing in, you agree to our{' '}
                <Link href="/privacy" className="underline">
                  Privacy Policy
                </Link>{' '}
                and{' '}
                <Link href="/terms" className="underline">
                  Terms of Use
                </Link>
                .
              </p>
            </div>
          )}
        </div>
      </main>

      <ConfirmDialog
        open={confirmClearSignOut}
        title="Sign out and clear this device?"
        description="This will sign you out and remove your local pantry, saved recipes, history, meal plan, and shopping list from this browser. Your cloud data (if synced) stays safe."
        confirmLabel="Sign out & clear device"
        destructive
        onConfirm={() => void handleSignOutAndClear()}
        onCancel={() => setConfirmClearSignOut(false)}
      />
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg-ivory)]" />}>
      <AuthPageInner />
    </Suspense>
  );
}
