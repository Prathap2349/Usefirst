import fs from 'node:fs';
import path from 'node:path';
import Link from 'next/link';
import { HeroScrollDishTrack } from '@/components/HeroScrollDishTrack';
import { LandingSampleRecipe } from '@/components/LandingSampleRecipe';

export default function LandingPage() {
  const hasCustomCutout = fs.existsSync(
    path.join(process.cwd(), 'public', 'images', 'hero-dish-cutout.png')
  );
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
        <div className="flex items-center gap-5 text-xs font-medium text-[#373E39] dark:text-white/95">
          <Link
            href="/dashboard"
            className="rounded-lg px-2 py-1.5 transition duration-200 hover:text-[#111512] dark:hover:bg-white/10 dark:hover:text-white"
          >
            Dashboard
          </Link>
          <Link
            href="/app"
            className="rounded-full border border-transparent bg-[#1B4332] px-4 py-2 font-semibold text-white shadow-sm transition duration-200 hover:bg-[#143325] dark:border-white/15 dark:bg-[#2E6F51] dark:hover:bg-[#367E5D]"
          >
            Open kitchen
          </Link>
        </div>
      </header>

      <main id="main">
        {/* 6-Step Editorial Hero with 3D Scroll-Driven 5-Dish Track */}
        <HeroScrollDishTrack hasCustomCutout={hasCustomCutout} />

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
              <p className="text-sm leading-relaxed text-[#4A524C] dark:text-white/80">
                Tell UseFirst what is in your kitchen, along with your dietary rules, allergies, cooking time limit, and available burners. Gemini (with Groq as an automatic backup) generates recipe candidates, and our deterministic backend engine verifies every pantry-based recipe before it reaches your screen.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-10 border-t border-black/10 pt-10 md:grid-cols-2 dark:border-white/10">
              <div className="space-y-2">
                <h3 className="text-base font-semibold text-[#111512] dark:text-white">
                  Your dish
                </h3>
                <p className="text-sm leading-relaxed text-[#4A524C] dark:text-white/80">
                  When you ask for a specific dish by name, UseFirst prepares the authentic 2-serving recipe and compares every ingredient against your pantry so you can see what you have, what is short, and what to pick up.
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="text-base font-semibold text-[#111512] dark:text-white">
                  Cook with what you have
                </h3>
                <p className="text-sm leading-relaxed text-[#4A524C] dark:text-white/80">
                  Every pantry suggestion is checked against canonical English and Tamil ingredient names, exact units, dietary exclusions, allergens in ingredients and steps, and your Today priorities.
                </p>
              </div>
            </div>

            <LandingSampleRecipe />

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-black/10 pt-8 dark:border-white/10">
              <p className="text-sm text-[#4A524C] dark:text-white/80">
                Your pantry, saved recipes, meal plan, and shopping list stay on your device unless you choose optional cloud sync.
              </p>
              <Link
                href="/app"
                className="inline-flex min-h-[46px] items-center rounded-full bg-gradient-to-r from-[#1E563E] via-[#2E7D5B] to-[#3B8F6A] px-7 py-3 text-sm font-semibold text-white ring-1 ring-white/25 shadow-[0_0_26px_rgba(46,125,91,0.55)] transition duration-200 hover:scale-[1.03] hover:shadow-[0_0_34px_rgba(224,155,69,0.45)]"
              >
                Open your pantry
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-black/10 py-8 text-xs text-[#4A524C] dark:border-white/10 dark:text-white/80">
        <div className="mx-auto max-w-7xl space-y-3 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[#111512] dark:text-white">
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
