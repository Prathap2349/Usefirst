import fs from 'node:fs';
import path from 'node:path';
import Link from 'next/link';
import { HeroDishCutout } from '@/components/HeroDishCutout';

export default function LandingPage() {
  const hasCustomCutout = fs.existsSync(
    path.join(process.cwd(), 'public', 'images', 'hero-dish-cutout.png')
  );
  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#111512] dark:bg-[#0B0E0C] dark:text-[#F2F5F2]">
      {/* Minimal Top Bar */}
      <header className="mx-auto flex max-w-7xl items-center justify-between px-4 py-5 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="font-editorial text-lg font-bold tracking-tight text-[#111512] dark:text-[#F2F5F2]"
        >
          UseFirst
        </Link>
        <div className="flex items-center gap-5 text-xs font-medium text-[#4A524C] dark:text-[#A5B1A8]">
          <Link
            href="/dashboard"
            className="transition hover:text-[#111512] dark:hover:text-white"
          >
            Dashboard
          </Link>
          <Link
            href="/app"
            className="rounded-full bg-[#1B4332] px-4 py-2 font-semibold text-white transition hover:bg-[#143325] dark:bg-[#2E6F51] dark:hover:bg-[#255A41]"
          >
            Open kitchen
          </Link>
        </div>
      </header>

      <main id="main">
        {/* 6-Step Editorial Hero */}
        <section
          aria-label="UseFirst introduction"
          className="relative mx-auto flex min-h-[calc(100svh-84px)] max-w-7xl flex-col justify-between px-4 pt-4 pb-8 sm:px-6 lg:px-8"
        >
          {/* Top corner callouts */}
          <div className="flex items-start justify-between gap-4 text-xs font-medium text-[#4A524C] dark:text-[#A5B1A8]">
            <span>2 servings per recipe</span>
            <span lang="ta">English + தமிழ்</span>
          </div>

          {/* Edge-to-edge headline behind centered floating dish */}
          <div className="relative my-auto flex flex-col items-center justify-center py-10">
            <h1 className="font-editorial hero-metallic-sweep relative z-10 w-full select-none text-center text-[clamp(4.25rem,18vw,13.5rem)] leading-[0.88] font-extrabold tracking-[-0.04em] text-[#111512] dark:text-[#F2F5F2]">
              UseFirst
            </h1>
            <div className="-mt-16 sm:-mt-24 md:-mt-28">
              <HeroDishCutout hasCustomCutout={hasCustomCutout} />
            </div>
          </div>

          {/* Bottom corner callouts + single frosted-glass dock */}
          <div className="space-y-6">
            <div className="flex flex-col items-center justify-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white/75 p-1.5 shadow-lg backdrop-blur-md dark:border-white/15 dark:bg-black/60">
                <Link
                  href="/app"
                  className="inline-flex min-h-[44px] items-center rounded-full bg-[#1B4332] px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-[#143325] dark:bg-[#2E6F51] dark:hover:bg-[#255A41]"
                >
                  Start cooking
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex min-h-[44px] items-center rounded-full px-5 py-2.5 text-xs font-semibold text-[#111512] transition hover:bg-black/5 dark:text-[#F2F5F2] dark:hover:bg-white/10"
                >
                  How it works
                </a>
              </div>
            </div>

            <div className="flex items-end justify-between gap-4 text-xs font-medium text-[#4A524C] dark:text-[#A5B1A8]">
              <span>Works without sign-up</span>
              <span>Gemini with Groq backup</span>
            </div>
          </div>
        </section>

        {/* Below the Hero: Validator-First Explanation & Two Lanes */}
        <section
          id="how-it-works"
          className="border-t border-black/10 py-16 sm:py-24 dark:border-white/10"
        >
          <div className="mx-auto max-w-5xl space-y-12 px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#C97A1E]">
                How UseFirst works
              </p>
              <h2 className="font-editorial text-3xl font-bold tracking-tight sm:text-4xl">
                AI suggests. Our engine checks.
              </h2>
              <p className="text-sm leading-relaxed text-[#4A524C] dark:text-[#A5B1A8]">
                Tell UseFirst what is in your kitchen, along with your dietary rules, allergies, cooking time limit, and available burners. Gemini (with Groq as an automatic backup) generates recipe candidates, and our deterministic backend engine verifies every pantry-based recipe before it reaches your screen.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-10 border-t border-black/10 pt-10 md:grid-cols-2 dark:border-white/10">
              <div className="space-y-2">
                <h3 className="text-base font-semibold text-[#111512] dark:text-[#F2F5F2]">
                  Your dish
                </h3>
                <p className="text-sm leading-relaxed text-[#4A524C] dark:text-[#A5B1A8]">
                  When you ask for a specific dish by name, UseFirst prepares the authentic 2-serving recipe and compares every ingredient against your pantry so you can see what you have, what is short, and what to pick up.
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="text-base font-semibold text-[#111512] dark:text-[#F2F5F2]">
                  Cook with what you have
                </h3>
                <p className="text-sm leading-relaxed text-[#4A524C] dark:text-[#A5B1A8]">
                  Every pantry suggestion is checked against canonical English and Tamil ingredient names, exact units, dietary exclusions, allergens in ingredients and steps, and your Today priorities.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-black/10 pt-8 dark:border-white/10">
              <p className="text-sm text-[#4A524C] dark:text-[#A5B1A8]">
                Your pantry, saved recipes, meal plan, and shopping list stay on your device unless you choose optional cloud sync.
              </p>
              <Link
                href="/app"
                className="inline-flex min-h-[44px] items-center rounded-full bg-[#1B4332] px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-[#143325] dark:bg-[#2E6F51] dark:hover:bg-[#255A41]"
              >
                Open your pantry
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-black/10 py-8 text-xs text-[#4A524C] dark:border-white/10 dark:text-[#A5B1A8]">
        <div className="mx-auto max-w-7xl space-y-3 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[#111512] dark:text-[#F2F5F2]">
              UseFirst — AI suggests. Our engine checks.
            </span>
            <div className="flex items-center gap-5">
              <Link href="/privacy" className="hover:underline">
                Privacy Policy
              </Link>
              <Link href="/terms" className="hover:underline">
                Terms of Use
              </Link>
            </div>
          </div>
          <p className="leading-relaxed">
            UseFirst checks declared recipe ingredients against your pantry and preferences, but cannot guarantee protection from undeclared allergens or cross-contamination. Cooking times and equipment requirements are AI estimates. Priority labels and optional expiry dates are organizational tools, not food-safety judgements.
          </p>
        </div>
      </footer>
    </div>
  );
}
