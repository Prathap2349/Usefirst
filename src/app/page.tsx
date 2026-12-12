'use client';

import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChefHat,
  Clock,
  Cloud,
  Database,
  Flame,
  HardDrive,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { AppNavbar } from '@/components/AppNavbar';

const FEATURES = [
  {
    title: 'Smart pantry management',
    desc: 'Search in English or Tamil aliases, track quantities, and merge duplicate entries automatically.',
    icon: UtensilsCrossed,
  },
  {
    title: 'AI recipe generation',
    desc: 'AI suggests tailored 2-serving Indian recipes based on your pantry and free-text cravings.',
    icon: Sparkles,
  },
  {
    title: 'Ingredient quantity checking',
    desc: 'Every candidate is checked against your actual pantry amounts with strict unit matching.',
    icon: CheckCircle2,
  },
  {
    title: 'Today / Soon / Normal priorities',
    desc: 'Mark urgent ingredients as Today; our engine rejects any recipe that leaves them unused.',
    icon: Clock,
  },
  {
    title: 'Allergy & dietary checks',
    desc: 'Vegetarian, Egg, Non-veg, and 8 allergen groups checked in both ingredients and step text.',
    icon: ShieldCheck,
  },
  {
    title: 'Missing ingredient detection',
    desc: 'Allows up to 2 missing items with a clear checklist so you know exactly what is short.',
    icon: Layers,
  },
  {
    title: 'Ingredient Rescue Score',
    desc: 'Coverage-based ranking (0–100) computed deterministically only after all hard checks pass.',
    icon: Flame,
  },
  {
    title: 'Saved recipes & Cooking Mode',
    desc: 'Bookmark favourites and cook distraction-free with large step-by-step instructions and a timer.',
    icon: Bookmark,
  },
  {
    title: 'Privacy-first local storage',
    desc: 'Use UseFirst as a guest with IndexedDB and localStorage—no account required.',
    icon: HardDrive,
  },
  {
    title: 'Optional cloud sync',
    desc: 'Sign in only if you want cross-device synchronization with safe guest-to-account migration.',
    icon: Cloud,
  },
];

const SHOWCASE_RECIPES = [
  {
    name: 'Simple Tomato Rice (Thakkali Sadam)',
    time: '20 min (AI-est.)',
    score: '100/100',
    image: '/images/recipe-tomato-rice.webp',
    tag: 'Uses Today + Normal items',
  },
  {
    name: 'Aloo Palak Stir-Fry',
    time: '20 min (AI-est.)',
    score: '100/100',
    image: '/images/recipe-aloo-palak.webp',
    tag: 'Prioritizes leafy greens',
  },
  {
    name: 'Homestyle Dal Tadka',
    time: '25 min (AI-est.)',
    score: '90/100',
    image: '/images/recipe-dal-tadka.webp',
    tag: '1 burner • 2 servings',
  },
];

const FAQS = [
  {
    q: 'Do I need to create an account to use UseFirst?',
    a: 'No. You can enter UseFirst immediately as a guest. Your pantry, preferences, history, and saved recipes are stored locally on your browser and device.',
  },
  {
    q: 'Why does UseFirst reject some AI-generated recipes?',
    a: 'AI models can suggest ingredients you do not have, exceed your cooking time or burner count, or miss an urgent ingredient marked Today. Our deterministic backend engine checks every candidate so only compliant recipes pass.',
  },
  {
    q: 'Does UseFirst guarantee allergy safety?',
    a: 'No. UseFirst checks declared recipe ingredients and step text against your exclusions, but it cannot guarantee protection from undeclared allergens or cross-contamination.',
  },
  {
    q: 'What data leaves my device?',
    a: 'When you generate recipes, your entered ingredients, preferences, and optional cooking prompt are sent to the configured AI service (Google Gemini, or Groq when the backup is used). Your personal pantry stays local unless you opt into cloud sync.',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-ivory)] text-[var(--text-charcoal)]">
      <AppNavbar />

      <main id="main">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-[var(--border-subtle)]">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--primary-forest)] shadow-xs">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>AI suggests. Our engine checks.</span>
              </div>

              <h1 className="font-editorial mt-5 text-4xl leading-[1.1] tracking-tight text-[var(--text-charcoal)] sm:text-5xl lg:text-6xl">
                Your kitchen has more possibilities than you think.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--text-muted)] sm:text-lg">
                Tell us what ingredients you have. Discover new recipes, use what needs attention first, and make everyday cooking easier.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  href="/app"
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary-forest)] px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--primary-forest-dark)]"
                >
                  <span>Enter UseFirst</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface)] px-5 py-3.5 text-sm font-medium text-[var(--text-charcoal)] transition hover:bg-[var(--bg-warm)]"
                >
                  <span>See How It Works</span>
                </a>
                <Link
                  href="/dashboard"
                  className="text-xs font-medium text-[var(--primary-forest)] underline-offset-4 hover:underline"
                >
                  Open Dashboard
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap gap-6 border-t border-[var(--border-subtle)] pt-6 text-xs text-[var(--text-muted)]">
                <div>
                  <strong className="block text-sm text-[var(--text-charcoal)]">
                    No account required
                  </strong>
                  <span>Guest mode works locally</span>
                </div>
                <div>
                  <strong className="block text-sm text-[var(--text-charcoal)]">
                    English &amp; Tamil aliases
                  </strong>
                  <span>Canonical ingredient matching</span>
                </div>
                <div>
                  <strong className="block text-sm text-[var(--text-charcoal)]">
                    Deterministic checks
                  </strong>
                  <span>Backend-verified constraints</span>
                </div>
              </div>
            </div>

            <div className="relative lg:col-span-6">
              <div className="relative h-[360px] overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface)] shadow-lg sm:h-[460px]">
                <Image
                  src="/images/hero-indian-kitchen.webp"
                  alt="Fresh Indian kitchen ingredients including tomatoes, onions, spinach, basmati rice, and spices"
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />
              </div>

              {/* Subtle floating kitchen card */}
              <div className="animate-float-slow absolute -bottom-4 left-4 hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)]/95 p-4 shadow-lg backdrop-blur sm:block">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--badge-passed-bg)] text-[var(--badge-passed-text)]">
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-charcoal)]">
                      Deterministic Check Passed
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Spinach (Today) used • 0 missing items
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How UseFirst Works */}
        <section
          id="how-it-works"
          className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
        >
          <div className="max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-turmeric)]">
              Simple workflow
            </span>
            <h2 className="font-editorial mt-2 text-3xl text-[var(--text-charcoal)] sm:text-4xl">
              How UseFirst works
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                num: '01',
                title: 'Add your ingredients',
                desc: 'Enter what is in your kitchen with quantities, optional expiry dates, and Today / Soon / Normal priorities.',
                icon: UtensilsCrossed,
              },
              {
                num: '02',
                title: 'Tell us your preferences',
                desc: 'Choose dietary rules, allergies, excluded items, maximum cooking time, and available burners.',
                icon: ChefHat,
              },
              {
                num: '03',
                title: 'Discover verified recipes',
                desc: 'AI suggests recipes, and our backend checks whether they satisfy every one of your constraints.',
                icon: ShieldCheck,
              },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-editorial text-3xl text-[var(--accent-turmeric)]">
                      {step.num}
                    </span>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--badge-passed-bg)] text-[var(--badge-passed-text)]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-[var(--text-charcoal)]">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                    {step.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* How Validation Works Architecture */}
        <section className="border-y border-[var(--border-subtle)] bg-[var(--bg-warm)]/60 py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--primary-forest)]">
                Core architecture
              </span>
              <h2 className="font-editorial mt-2 text-3xl text-[var(--text-charcoal)] sm:text-4xl">
                AI generates. Our engine verifies.
              </h2>
              <p className="mt-2 text-sm text-[var(--text-muted)]">
                Never rely on an AI model to approve its own output. Every candidate—whether from AI or curated fallbacks—passes through the same deterministic backend engine.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-5">
              {[
                'User Pantry & Rules',
                'AI Recipe Generation',
                'Ingredient Normalisation',
                'Deterministic Validation Engine',
                'Accepted or Rejected Results',
              ].map((stage, i) => (
                <div
                  key={stage}
                  className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4 text-center shadow-xs"
                >
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-turmeric)]">
                    Stage {i + 1}
                  </span>
                  <p className="mt-2 text-sm font-semibold text-[var(--text-charcoal)]">
                    {stage}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-editorial text-3xl text-[var(--text-charcoal)] sm:text-4xl">
              Built for real Indian kitchens
            </h2>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              Practical controls designed to help you reduce unnecessary food waste, cook faster, and stay in control of your data.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-5 shadow-xs"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--badge-passed-bg)] text-[var(--badge-passed-text)]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3 text-base font-semibold text-[var(--text-charcoal)]">
                    {f.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                    {f.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Example Recipe Showcase */}
        <section className="border-y border-[var(--border-subtle)] bg-[var(--bg-warm)]/50 py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-editorial text-3xl text-[var(--text-charcoal)] sm:text-4xl">
                  Example validated dishes
                </h2>
                <p className="mt-1 text-sm text-[var(--text-muted)]">
                  Scored by pantry coverage and Soon-priority usage.
                </p>
              </div>
              <Link
                href="/app"
                className="text-xs font-semibold text-[var(--primary-forest)] hover:underline"
              >
                Try with your own ingredients &rarr;
              </Link>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
              {SHOWCASE_RECIPES.map((r) => (
                <div
                  key={r.name}
                  className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] shadow-xs"
                >
                  <div className="relative h-48 w-full overflow-hidden">
                    <Image
                      src={r.image}
                      alt={r.name}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover"
                    />
                  </div>
                  <div className="p-5">
                    <span className="rounded-full bg-[var(--badge-passed-bg)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--badge-passed-text)]">
                      {r.tag}
                    </span>
                    <h3 className="mt-2.5 text-base font-semibold text-[var(--text-charcoal)]">
                      {r.name}
                    </h3>
                    <div className="mt-2 flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span>{r.time}</span>
                      <span className="font-semibold text-[var(--primary-forest)]">
                        Rescue Score: {r.score}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Privacy Explanation & FAQ */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 shadow-xs lg:col-span-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--badge-passed-bg)] text-[var(--badge-passed-text)]">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="font-editorial mt-4 text-2xl text-[var(--text-charcoal)]">
                Privacy-first by design
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                Start in Local-only Guest Mode with IndexedDB and localStorage—your pantry stays on your device. Sign in only if you want optional cloud sync across devices.
              </p>
              <div className="mt-4 space-y-2 text-xs text-[var(--text-muted)]">
                <p className="flex items-center gap-2">
                  <Database className="h-3.5 w-3.5 text-[var(--primary-forest)]" />
                  <span>Full JSON export, import, and one-click clear controls.</span>
                </p>
                <p className="flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--accent-turmeric)]" />
                  <span>Only recipe prompts &amp; ingredients are sent to the external AI service on generation.</span>
                </p>
              </div>
              <Link
                href="/settings"
                className="mt-5 inline-block text-xs font-semibold text-[var(--primary-forest)] hover:underline"
              >
                Review privacy &amp; storage settings &rarr;
              </Link>
            </div>

            <div className="space-y-4 lg:col-span-7">
              <h2 className="font-editorial text-2xl text-[var(--text-charcoal)]">
                Frequently asked questions
              </h2>
              <div className="space-y-3">
                {FAQS.map((item) => (
                  <div
                    key={item.q}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-4"
                  >
                    <h3 className="text-sm font-semibold text-[var(--text-charcoal)]">
                      {item.q}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
                      {item.a}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="border-t border-[var(--border-subtle)] bg-[var(--primary-forest)] py-14 text-white">
          <div className="mx-auto flex max-w-5xl flex-col items-center px-4 text-center sm:px-6">
            <h2 className="font-editorial text-3xl sm:text-4xl">
              Ready to cook with what you have?
            </h2>
            <p className="mt-2 max-w-xl text-sm text-white/80">
              Enter your pantry in seconds—no account required.
            </p>
            <Link
              href="/app"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[var(--accent-turmeric)] px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
            >
              <span>Enter UseFirst</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-ivory)] py-8 text-xs text-[var(--text-muted)]">
        <div className="mx-auto max-w-7xl space-y-2 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold text-[var(--text-charcoal)]">
              UseFirst — AI suggests. Our engine checks.
            </p>
            <div className="flex items-center gap-4">
              <Link href="/privacy" className="hover:underline">
                Privacy Policy
              </Link>
              <Link href="/terms" className="hover:underline">
                Terms of Use
              </Link>
            </div>
          </div>
          <p>
            UseFirst checks declared recipe ingredients against your pantry and preferences. It cannot guarantee protection from undeclared allergens or cross-contamination. Cooking times and equipment requirements are AI estimates. UseFirst does not assess ingredient freshness or guarantee food safety. &lsquo;Today&rsquo; is your priority label, not a safety judgement.
          </p>
        </div>
      </footer>
    </div>
  );
}
