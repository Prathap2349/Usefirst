# UseFirst

**AI suggests. Our engine checks. Cook more with what you have.**

**Live demo:** [usefirst-ruby.vercel.app](https://usefirst-ruby.vercel.app) · Built for **Rack It Up 2026** · Track: *AI for Everyday India*

Most recipe apps start with a craving and send you to the grocery store. UseFirst starts with your actual kitchen: the half-used bunch of spinach, two tomatoes and leftover potatoes on your counter. It helps you turn them into something worth cooking tonight, so less food gets wasted.

Built for everyday Indian households, UseFirst pairs AI recipe generation (Google Gemini, with Groq as an automatic backup) with a **deterministic backend validation engine**. The AI comes up with ideas, but our code checks every pantry-based recipe against your real quantities, units, dietary rules, allergies, cooking time and available burners before it is shown as approved.

---

## Why UseFirst Works Differently

- **AI never approves its own recipes.** Every pantry-based candidate goes through a strict TypeScript constraint engine (`src/lib/validator/`). It normalizes ingredient names across languages, checks exact units (`piece`, `g`, `ml`), enforces diet and allergy exclusions (including inside cooking steps), and verifies `Today` priorities.
- **Two clear cooking lanes:**
  - **Your dish (Lane A):** Ask for a specific dish by name and get an authentic 2-serving recipe with a clear breakdown of what you have, what you are short on and what is missing, without silently substituting ingredients.
  - **Cook with what you have (Lane B):** Get 2-serving Indian recipes built from your pantry, ranked by a coverage-based **Ingredient Rescue Score**. It is an honest measure of pantry and priority coverage, never a claim of actual food waste saved.
- **Privacy-first by default.** Use the whole app as a guest with no sign-up. Your pantry, preferences, saved recipes, history, meal plan and shopping list live in your browser (IndexedDB and `localStorage`), with one-click JSON export and import.
- **Optional cloud sync.** Sign in with Email or Google (via Supabase) only if you want your kitchen synced across devices, protected by Row-Level Security and optimistic version checks.
- **Works without AI keys.** With no API keys configured, UseFirst still runs using curated fallback recipes that go through the same validation engine.

---

## Core Features

- **Add your pantry three ways**
  - **Type or search** ingredients in English or Indian languages, with `Today`, `Soon` and `Normal` priorities, optional expiry dates and quick `+/-` stock controls.
  - **Voice add:** speak ingredients in English, Tamil, Hindi, Telugu, Malayalam or Kannada. The parser understands quantities and units, and you confirm everything before it is added. A typed-text fallback is shown in browsers without speech recognition.
  - **Photo scan:** take or choose a grocery photo. Images are resized on your device, then Gemini vision detects the visible ingredients. You review and confirm each one before it is added. Unknown items show suggested matches.
- **6 UI languages:** English, Tamil (தமிழ்), Hindi (हिन्दी), Telugu (తెలుగు), Malayalam (മലയാളം) and Kannada (ಕನ್ನಡ), with multilingual ingredient names.
- **What Can I Cook Today?** A daily kitchen overview with one-tap prompts (*Quick Breakfast*, *Lunch Ideas*, *Dinner Ideas*, *Snacks*, *Use My Today Ingredients*, *Surprise Me*).
- **Tweak and substitute:** adjust a recipe and get ingredient substitution suggestions for what you are missing.
- **Kitchen Assistant:** ask a quick cooking question and get an answer that knows your pantry and what is expiring soon.
- **Cooking Mode:** a full-screen, distraction-free step-by-step view with step timers (based on a real clock, so they stay accurate when the screen locks), spoken steps, screen wake lock support, and an explicit *"I cooked this recipe"* prompt that deducts used quantities only when you confirm.
- **Watch & Cook:** search YouTube cooking videos inside recipe details (server-side YouTube Data API v3 with quota caching, or open YouTube directly when no key is set) and play them through privacy-enhanced `youtube-nocookie.com` embeds.
- **Weekly Meal Planner and Smart Shopping List:** plan Monday to Sunday meals, see missing ingredients across the plan, and add them to your shopping list with sensible quantities.
- **Saved recipes, history and dashboard:** keep favorites, review what you cooked, and see your kitchen at a glance.
- **Light, Dark and System themes** with pre-paint theme loading (no white flash) and WCAG-friendly contrast. Installable as a PWA.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | Next.js 16 (App Router, Turbopack), React 19, TypeScript |
| **Styling and Icons** | Tailwind CSS 4, Lucide React, `next/font/google` |
| **AI Providers** | Google Gemini (`@google/genai`, primary, including vision for photo scan) + Groq (automatic backup) |
| **Voice** | Browser Web Speech API (recognition and synthesis) with a multilingual parser |
| **Validation and Testing** | Zod, deterministic TypeScript validator (`src/lib/validator/`), Vitest (19 test files) |
| **Auth and Cloud Sync (Optional)** | Supabase Auth (`@supabase/ssr`, PKCE cookie sessions) + PostgreSQL with RLS |
| **Video Search (Optional)** | YouTube Data API v3 + YouTube oEmbed |
| **Rate Limiting (Optional)** | Upstash Redis (`@upstash/ratelimit`, `@upstash/redis`) with in-memory fallback |
| **Security** | Nonce-based Content Security Policy, security headers, optional Cloudflare Turnstile CAPTCHA |

---

## Project Structure

```
src/
  app/            Pages (landing, /app, dashboard, planner, shopping, history, saved, settings, auth)
    api/          generate-recipes, pantry-scan, assistant, youtube-search, youtube-oembed, account, health
  components/     UI (pantry, scanner, voice, results, cooking mode, timers, assistant, ...)
  lib/
    validator/    Deterministic recipe validation engine
    recipes/      Orchestrator, Gemini and Groq providers, ranking, fallbacks
    ingredients/  Dictionary, multilingual names, substitutions
    pantry/       Voice parsing, expiry logic
    i18n/         6 UI languages
    storage/      IndexedDB, local preferences, backup and restore
    supabase/     Optional auth and cloud sync
    security/     Rate limiting
supabase/         schema.sql and migrations
docs/             SECURITY.md runbook
```

---

## Getting Started Locally

### Prerequisites
- **Node.js 22+** and **npm**

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
```bash
cp .env.example .env.local
```
At minimum, add `GEMINI_API_KEY` (and optionally `GROQ_API_KEY`) for live AI recipes and photo scanning. Without any keys, UseFirst still runs with curated fallback recipes checked by the same validation engine.

### 3. Run checks and start the dev server
```bash
npx tsc --noEmit && npx eslint && npx vitest run
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

> **Voice input** needs Chrome or Edge with an internet connection and microphone permission. **Photo scan** needs a Gemini API key on the server.

---

## Environment Variables

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Recommended | Public base URL for metadata, `robots.txt` and `sitemap.xml` (default `http://localhost:3000`). Set it to your deployed URL. |
| `GEMINI_API_KEY` | Recommended | Primary server-side Google Gemini key (recipes and photo scan). |
| `GEMINI_API_KEY_BACKUP` / `GEMINI_API_KEY_2` / `GEMINI_API_KEYS` | Optional | Backup Gemini keys rotated automatically when quota is exhausted. |
| `GEMINI_MODEL` | Optional | Gemini model ID for recipes (defaults to `gemini-3.6-flash`). |
| `GEMINI_VISION_MODEL` | Optional | Gemini model ID override for photo scan. |
| `GEMINI_TEMPERATURE` | Optional | Generation temperature clamped `0.2` to `1.0` (defaults to `0.8`). |
| `GROQ_API_KEY` | Optional | Server-side Groq key used automatically when Gemini fails or is unconfigured. |
| `GROQ_MODEL` | Optional | Groq model ID (defaults to `openai/gpt-oss-20b`). |
| `GROQ_VISION_MODEL` | Optional | Groq vision-capable model for photo-scan fallback. The fallback is off when unset. |
| `AI_PROVIDER_ORDER` | Optional | Comma-separated provider priority (defaults to `gemini,groq`). |
| `YOUTUBE_API_KEY` | Optional | Server-side YouTube Data API v3 key for in-app Watch & Cook search. |
| `YOUTUBE_DAILY_SEARCH_CAP` | Optional | Daily soft cap for YouTube `search.list` calls (defaults to `80`). |
| `NEXT_PUBLIC_SUPABASE_URL` | Optional | Supabase project URL for sign-in and cloud sync. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional | Supabase publishable/anon key. |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional | Server-only key used by `/api/account/delete`. Never expose to the client. |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Optional | Upstash Redis credentials for shared serverless rate limiting and daily quotas. |
| `TRUST_PROXY_HEADERS` | Optional | Set to `true` only behind a trusted proxy to read `cf-connecting-ip` / `x-forwarded-for`. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Optional | Cloudflare Turnstile site key for optional CAPTCHA on `/auth` and `/auth/reset`. |

Never commit `.env.local`. All API keys are server-side only.

---

## Optional Supabase Setup

1. Create a Supabase project and run [`supabase/schema.sql`](supabase/schema.sql) in the **SQL Editor** (for existing projects, also run [`supabase/migrations/20261212_harden_kitchen_state.sql`](supabase/migrations/20261212_harden_kitchen_state.sql)).
2. Under **Authentication, URL Configuration**, set your **Site URL** and add `/auth/callback` and `/auth/reset` to **Redirect URLs** (for both `http://localhost:3000` and your production domain).
3. Under **Authentication, Providers**, enable **Email** (confirmation on, minimum password length **8**) and optionally **Google**.
4. Add the three Supabase environment variables to `.env.local` and your hosting provider.

See [`docs/SECURITY.md`](docs/SECURITY.md) for the full security and operations checklist.

---

## Deploying to Vercel

1. Push your repository to GitHub.
2. Import the project in Vercel (Node.js 22.x).
3. Add your server-side environment variables in **Project Settings, Environment Variables**, and set `NEXT_PUBLIC_SITE_URL` to your deployed URL.
4. Before shipping, run locally:
   - `npm ci` passes cleanly.
   - `npx tsc --noEmit && npx eslint && npx vitest run && npm run build` passes with 0 errors.
   - `.env.local` stays gitignored and no secrets exist in `src/` or `public/`.
   - `/privacy`, `/terms`, `/robots.txt`, `/sitemap.xml` and `/manifest.webmanifest` are live.

---

## Built With

Developed for Rack It Up 2026. Parts of the codebase, including the bug-fix and cleanup pass, were committed with the [OxCode](https://oxcode.ai) coding agent.

---

## Disclaimer

UseFirst checks declared recipe ingredients and step text against your pantry and preferences, but AI-generated recipes are not guaranteed safe, accurate or free from undeclared allergens or cross-contamination. Photo-scan and voice results can be wrong, so always review detected items. Cooking times and equipment requirements are AI estimates, and priority labels (`Today`, `Soon`, `Normal`) are organizational tools, not food-safety judgements.
