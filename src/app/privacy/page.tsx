import Link from 'next/link';
import type { Metadata } from 'next';
import { AppNavbar } from '@/components/AppNavbar';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description:
    'How UseFirst stores pantry data locally, handles optional cloud sync, and sends recipe requests to external AI and YouTube services.',
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-ivory)] text-[var(--text-charcoal)]">
      <AppNavbar />
      <main id="main" className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 shadow-xs sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-turmeric)]">
            Privacy &amp; Data Handling
          </p>
          <h1 className="font-editorial mt-2 text-3xl text-[var(--text-charcoal)]">
            Privacy Policy
          </h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            UseFirst is designed as a privacy-first kitchen companion. You can use the full app without creating an account.
          </p>

          <div className="mt-6 space-y-5 text-sm leading-relaxed text-[var(--text-charcoal)]">
            <section>
              <h2 className="text-base font-semibold">1. What is stored locally on your device</h2>
              <p className="mt-1 text-[var(--text-muted)]">
                In guest mode (and as a local cache when signed in), UseFirst stores your pantry ingredients, quantities, priorities, optional expiry dates, saved recipes, recipe history, meal plans, and shopping list in your browser&apos;s IndexedDB. Preferences and theme selection are stored in localStorage. Local browser storage is specific to this device and browser.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold">2. What is sent to external AI services</h2>
              <p className="mt-1 text-[var(--text-muted)]">
                When you click Generate Recipes, your entered ingredients, cooking preferences (diet, allergies, excluded items, time and burner limits), and optional cooking request are sent through our server to Google Gemini (or Groq when the backup AI provider is used) to generate recipe suggestions. If you use the optional Grocery Photo Scanner, the uploaded image is sent to Gemini Vision for ingredient detection and is not stored on our server. Optional Voice Input uses your browser&apos;s built-in Web Speech API (when supported) and only resolved ingredient items you confirm are added to your pantry.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold">3. YouTube Watch &amp; Cook</h2>
              <p className="mt-1 text-[var(--text-muted)]">
                If you search for a cooking video inside UseFirst, your search query and language preference are sent to the YouTube Data API v3 via our server. Only the YouTube video ID and timestamp are stored with a saved recipe. When you press play on an embedded video, it streams directly from YouTube (`youtube-nocookie.com`) and YouTube may collect usage data under{' '}
                <a
                  href="https://policies.google.com/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >
                  Google&apos;s Privacy Policy
                </a>
                .
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold">4. Optional Supabase cloud sync</h2>
              <p className="mt-1 text-[var(--text-muted)]">
                If you choose to sign in with email or Google via Supabase, your kitchen state (pantry, preferences, saved recipes, history, meal plan, shopping list, and recent activity) is stored in your private Supabase database row protected by Row-Level Security so only your authenticated account can access it.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold">5. Exporting and deleting your data</h2>
              <p className="mt-1 text-[var(--text-muted)]">
                You can export a portable JSON backup, clear local browser data, or permanently delete your cloud account and database row at any time from{' '}
                <Link href="/settings" className="font-medium text-[var(--primary-forest)] underline">
                  Settings &amp; Privacy
                </Link>
                .
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold">6. Food safety &amp; allergy notice</h2>
              <p className="mt-1 text-[var(--text-muted)]">
                UseFirst checks declared recipe ingredients and step text against your selected rules, but AI-generated recipes are not guaranteed safe, accurate, or free from undeclared allergens or cross-contamination. Always verify physical ingredient labels and food freshness yourself.
              </p>
            </section>
          </div>

          <div className="mt-8 flex flex-wrap gap-3 border-t border-[var(--border-subtle)] pt-5 text-xs">
            <Link
              href="/terms"
              className="font-medium text-[var(--primary-forest)] hover:underline"
            >
              Read Terms of Use →
            </Link>
            <Link
              href="/app"
              className="text-[var(--text-muted)] hover:underline"
            >
              Back to Kitchen Workspace
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
