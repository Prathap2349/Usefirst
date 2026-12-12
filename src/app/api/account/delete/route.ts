import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit, getClientIp } from '@/lib/security/rateLimit';
import { getUserFromRequest } from '@/lib/supabase/server';

const DeleteAccountSchema = z.object({
  confirmEmail: z.string().trim().email().max(254),
});

export async function POST(request: NextRequest) {
  const clientIp = getClientIp(request);
  const rateCheck = await checkRateLimit(`acct-delete:${clientIp}`, 5, 60_000);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { ok: false, error: 'Too many requests. Please wait a minute and try again.' },
      { status: 429 }
    );
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !anonKey || !serviceKey) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Cloud account deletion requires Supabase server configuration.',
      },
      { status: 503 }
    );
  }

  const user = await getUserFromRequest(request);
  if (!user) {
    return NextResponse.json(
      { ok: false, error: 'Authentication required.' },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Please enter your account email to confirm deletion.' },
      { status: 400 }
    );
  }

  const parsed = DeleteAccountSchema.safeParse(body);
  if (
    !parsed.success ||
    !user.email ||
    parsed.data.confirmEmail.toLowerCase() !== user.email.trim().toLowerCase()
  ) {
    return NextResponse.json(
      { ok: false, error: 'Confirmation email does not match your signed-in account.' },
      { status: 400 }
    );
  }

  const adminClient = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Delete user's kitchen state first, then auth user
  const { error: rowErr } = await adminClient
    .from('user_kitchen_state')
    .delete()
    .eq('user_id', user.id);

  if (rowErr) {
    return NextResponse.json(
      { ok: false, error: 'Unable to delete kitchen data right now.' },
      { status: 500 }
    );
  }

  const { error: deleteErr } = await adminClient.auth.admin.deleteUser(user.id);
  if (deleteErr) {
    return NextResponse.json(
      { ok: false, error: 'Unable to delete account right now.' },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
