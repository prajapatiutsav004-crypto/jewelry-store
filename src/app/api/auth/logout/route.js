import { NextResponse } from 'next/server';
import { ADMIN_SESSION_COOKIE, getAdminCookieOptions } from '@/lib/adminSession';

export const dynamic = 'force-dynamic';

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_SESSION_COOKIE, '', getAdminCookieOptions(0));
  return response;
}
