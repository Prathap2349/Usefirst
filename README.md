# UseFirst

**AI suggests. Our engine checks. Cook more with what you have.**

Most recipe apps start with a craving and send you to the grocery store. UseFirst starts with your actual kitchen — the half-used bunch of spinach, two tomatoes, and leftover potatoes sitting on your counter — and helps you turn them into something worth cooking tonight.

Built for everyday Indian households, UseFirst pairs AI recipe generation (Google Gemini, with Groq as an automatic backup) with a **deterministic backend validation engine**. The AI comes up with ideas, but our backend code checks every pantry-based recipe against your real quantities, units, dietary rules, allergies, cooking time, and available burners before it is ever shown as approved.

---

## Why UseFirst Works Differently

- **AI never approves its own recipes.** Every pantry-based candidate goes through a strict TypeScript constraint engine (`src/lib/validator/`) that normalizes English and Tamil ingredient names, checks exact units (`piece`, `g`, `ml`), enforces diet and allergy exclusions (including inside cooking steps), and verifies `Today` priorities.
- **Two clear cooking lanes:**
  - **Your dish (Lane A):** Craving something specific? Ask for it by name and get the authentic 2-serving recipe with a clear breakdown of what you already have, what you're short on, and what's missing — without silently substituting ingredients.
  - **Cook with what you have (Lane B):** Get 2-serving Indian recipes built from your pantry, ranked by our coverage-based **Ingredient Rescue Score** (never a claim of actual food waste saved, just an honest measure of pantry & priority coverage).
- **Privacy-first by default:** Use the entire app as a guest with zero sign-up. Your pantry, preferences, saved recipes, history, meal plan, and shopping list live in your browser (IndexedDB + `localStorage`), with one-click JSON export and import.
- **Optional cloud sync:** Sign in with Email or Google (via Supabase) only if you want your kitchen synced across devices, protected by Row-Level Security and optimistic version checks.

---

## Core Features

- **Smart Pantry & Tamil Alias Support:** Search ingredients in English or Tamil (e.g., `Tomato` / `தக்காளி`, `Onion` / `வெங்காயம்`), track `Today`, `Soon`, and `Normal` priorities, set optional expiry dates, and adjust stock with quick `+/-` controls.
- **What Can I Cook Today?:** Daily kitchen overview with one-tap prompts (*Quick Breakfast*, *Lunch Ideas*, *Dinner Ideas*, *Snacks*, *Use My Today Ingredients*, *Surprise Me*).
- **Cooking Mode:** Full-screen, distraction-free step-by-step view with adjustable step timers, screen wake lock support, and an explicit *"I cooked this recipe"* prompt to deduct used quantities only when you confirm.
- **Watch & Cook:** Search YouTube cooking videos right inside recipe details (powered server-side by YouTube Data API v3 with quota caching, or open YouTube directly when no API key is configured) and play them via privacy-enhanced `youtube-nocookie.com` embeds.
- **Weekly Meal Planner & Smart Shopping List:** Plan Monday–Sunday meals, see missing ingredients across your plan, and add missing recipe items with sensible quantities straight to your shopping list.
- **Light, Dark & System Themes:** Warm ivory, deep forest green, and turmeric palette with pre-paint theme loading (no white flash) and WCAG-friendly contrast.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | Next.js 16 (App Router, Turbopack), React 19, TypeScript |
| **Styling & Icons** | Tailwind CSS 4, Lucide React, `next/font/google` (`Inter`, `DM Serif Display`) |
| **AI Providers** | Google Gemini (`@google/genai`, primary) + Groq (`openai/gpt-oss-20b`, automatic backup) |
| **Validation & Testing** | Zod, deterministic TypeScript validator (`src/lib/validator/`), Vitest |
| **Auth & Cloud Sync (Optional)** | Supabase Auth (`@supabase/ssr` PKCE cookie sessions) + PostgreSQL with RLS |
| **Video Search (Optional)** | YouTube Data API v3 + YouTube oEmbed |
| **Rate Limiting (Optional)** | Upstash Redis (`@upstash/ratelimit`, `@upstash/redis`) with in-memory fallback |

---

## Getting Started Locally

### Prerequisites
- **Node.js 22+** and **npm**

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy the example file and add the keys you want to use:
```bash
cp .env.example .env.local
```
At minimum, add `GEMINI_API_KEY` (and optionally `GROQ_API_KEY`) for live AI recipe generation. Even without any API keys, UseFirst runs cleanly using curated fallback recipes checked by the same validation engine.

### 3. Run checks and start the dev server
```bash
npx tsc --noEmit && npx eslint && npx vitest run
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Environment Variables

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Recommended | Public base URL for metadata, `robots.txt`, and `sitemap.xml` (default `http://localhost:3000`). |
| `GEMINI_API_KEY` | Recommended | Primary server-side Google Gemini API key. |
| `GEMINI_API_KEY_BACKUP` / `GEMINI_API_KEY_2` / `GEMINI_API_KEYS` | Optional | Backup Gemini keys rotated automatically when quota is exhausted. |
| `GEMINI_MODEL` | Optional | Gemini model ID (defaults to `gemini-3.5-flash`). |
| `GEMINI_TEMPERATURE` | Optional | Generation temperature clamped `0.2`–`1.0` (defaults to `0.8`). |
| `GROQ_API_KEY` | Optional | Server-side Groq API key used automatically when Gemini fails or is unconfigured. |
| `GROQ_MODEL` | Optional | Groq model ID (defaults to `openai/gpt-oss-20b`). |
| `AI_PROVIDER_ORDER` | Optional | Comma-separated provider priority (defaults to `gemini,groq`). |
| `YOUTUBE_API_KEY` | Optional | Server-side YouTube Data API v3 key for in-app Watch & Cook search. |
| `YOUTUBE_DAILY_SEARCH_CAP` | Optional | Daily soft cap for YouTube `search.list` calls (defaults to `80`). |
| `NEXT_PUBLIC_SUPABASE_URL` | Optional | Supabase project URL for optional sign-in & cloud sync. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional | Supabase publishable/anon key. |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional | Server-only service role key used by `/api/account/delete`. Never expose to the client. |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Optional | Upstash Redis REST credentials for shared serverless rate limiting and daily quotas. |
| `TRUST_PROXY_HEADERS` | Optional | Set to `true` only behind a trusted proxy to read `cf-connecting-ip` / `x-forwarded-for`. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Optional | Cloudflare Turnstile site key for optional CAPTCHA on `/auth` and `/auth/reset`. |

---

## Optional Supabase Setup

1. Create a Supabase project and run [`supabase/schema.sql`](supabase/schema.sql) in the **SQL Editor** (for existing projects, also run [`supabase/migrations/20261212_harden_kitchen_state.sql`](supabase/migrations/20261212_harden_kitchen_state.sql)).
2. Under **Authentication → URL Configuration**, set your **Site URL** and add `/auth/callback` and `/auth/reset` to **Redirect URLs** (for both `http://localhost:3000` and your production domain).
3. Under **Authentication → Providers**, enable **Email** (with email confirmation on and minimum password length set to **8**) and optionally **Google** (with your Google OAuth Client ID and Secret).
4. Add the three Supabase environment variables to `.env.local` and your hosting provider.

---

## Deploying to Vercel

1. Push your repository to GitHub.
2. Import the project in Vercel (Node.js 22.x).
3. Add your server-side environment variables in **Project Settings → Environment Variables**.
4. Run the pre-deploy checklist locally before shipping:
   - `npm ci` passes cleanly with no extra flags.
   - `npx tsc --noEmit && npx eslint && npx vitest run && npm run build` passes with 0 errors.
   - `.env.local` stays gitignored and no secrets exist in `src/` or `public/`.
   - `/privacy`, `/terms`, `/robots.txt`, `/sitemap.xml`, and `/manifest.webmanifest` are live.

---

## Disclaimer

UseFirst checks declared recipe ingredients and step text against your pantry and preferences, but AI-generated recipes are not guaranteed safe, accurate, or free from undeclared allergens or cross-contamination. Cooking times and equipment requirements are AI estimates, and priority labels (`Today`, `Soon`, `Normal`) are organizational tools rather than food-safety judgements.
