# UseFirst Security & Operations Runbook

## 1. Supabase Dashboard Checklist (Manual Steps)

1. **Database Schema & RLS**:
   - Run `supabase/schema.sql` (and `supabase/migrations/20261212_harden_kitchen_state.sql` on existing projects).
   - Verify Row-Level Security and policies with:
     ```sql
     select tablename, rowsecurity
     from pg_tables
     where schemaname = 'public' and tablename = 'user_kitchen_state';

     select policyname, cmd, qual, with_check
     from pg_policies
     where schemaname = 'public' and tablename = 'user_kitchen_state';
     ```
     Confirm `rowsecurity = true` and all 4 policies (`select`, `insert`, `update`, `delete`) check `auth.uid() = user_id`.

2. **Authentication & Password Policy**:
   - Under **Authentication → Providers → Email**:
     - Enable **Confirm email**.
     - Set **Minimum password length** to `8`.
   - Under **Authentication → Providers → Google**:
     - Add your Google OAuth Client ID and Client Secret.

3. **URL Configuration**:
   - Under **Authentication → URL Configuration**:
     - Set **Site URL** to your production domain (e.g. `https://your-domain.vercel.app`) or `http://localhost:3000` for local testing.
     - Add Redirect URLs:
       - `https://your-domain.vercel.app/auth/callback`
       - `https://your-domain.vercel.app/auth/reset`
       - `http://localhost:3000/auth/callback`
       - `http://localhost:3000/auth/reset`

4. **Auth Rate Limits & CAPTCHA**:
   - Under **Authentication → Rate Limits**: review sign-in, sign-up, and password-recovery limits.
   - Under **Authentication → Bot and Abuse Protection**: enable **Cloudflare Turnstile**, add your Turnstile **Secret Key** in Supabase, and set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` in Vercel / `.env.local`.

---

## 2. Backup & Recovery Runbook

1. **Check Supabase Backup Plan**:
   - Verify whether your Supabase project tier includes automated daily backups or Point-in-Time Recovery (PITR) under **Database → Backups**.
2. **Manual Export**:
   - For logical backups of `public.user_kitchen_state`, run `pg_dump` against the direct database connection string (stored securely, never committed to git):
     ```bash
     pg_dump --table=public.user_kitchen_state --data-only --column-inserts "$SUPABASE_DB_URL" > kitchen_state_backup.sql
     ```
   - Users can also export their own portable JSON backup anytime from `/settings`.
3. **Test Restore Procedure**:
   - Create a spare/staging Supabase project.
   - Run `supabase/schema.sql` on the spare project.
   - Import the manual SQL dump (`psql "$SPARE_DB_URL" < kitchen_state_backup.sql`) and verify row counts and RLS behavior.
4. **First Successful Test Restore Log**:
   - *Date*: `Pending first manual test restore by project owner`
   - *Verified by*: `—`
