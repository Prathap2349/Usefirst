import { createServerClient } from '@supabase/ssr';
import { createClient, type User } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

export async function createSupabaseServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;

  const cookieStore = await cookies();
  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component where setting cookies is not allowed
        }
      },
    },
  });
}

/**
 * Resolves the authenticated Supabase user from either SSR cookies
 * or an explicit Authorization: Bearer <token> header.
 */
export async function getUserFromRequest(
  request?: Request
): Promise<User | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;

  // 1. Try explicit Bearer token if supplied
  const authHeader = request?.headers.get('authorization');
  const token = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';
  if (token) {
    try {
      const tokenClient = createClient(url, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await tokenClient.auth.getUser(token);
      if (!error && data.user) return data.user;
    } catch {
      return null;
    }
  }

  // 2. Fall back to SSR cookie session
  try {
    const serverClient = await createSupabaseServerClient();
    if (!serverClient) return null;
    const { data, error } = await serverClient.auth.getUser();
    if (error || !data.user) return null;
    return data.user;
  } catch {
    return null;
  }
}
