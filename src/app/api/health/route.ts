import { NextResponse } from 'next/server';
import { getAiProviderAvailability } from '@/lib/recipes/aiProvider';

export async function GET() {
  return NextResponse.json({
    ok: true,
    ...getAiProviderAvailability(),
  });
}
