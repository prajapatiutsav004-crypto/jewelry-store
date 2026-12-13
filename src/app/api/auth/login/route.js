import { NextResponse } from 'next/server';
import { createSessionToken } from '@/lib/auth';
import { ADMIN_SESSION_COOKIE, getAdminCookieOptions } from '@/lib/adminSession';
import { enforceRateLimit, loginRateLimiter } from '@/lib/rateLimit';
import { defaultStore } from '@/lib/serverStore';
import { handleApiError, parseJsonBody } from '@/lib/apiResponse';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    enforceRateLimit(request, loginRateLimiter);
    const body = await parseJsonBody(request);
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');

    if (!email || !password) {
      const err = new Error('Enter both admin email and password.');
      err.status = 400;
      throw err;
    }

    const admin = await defaultStore.verifyAdminCredentials(email, password);
    if (!admin) {
      const err = new Error('Invalid admin email or password.');
      err.status = 401;
      throw err;
    }

    const token = createSessionToken({
      adminId: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
      tokenVersion: admin.tokenVersion,
    });

    const response = NextResponse.json({ admin });
    response.cookies.set(ADMIN_SESSION_COOKIE, token, getAdminCookieOptions());
    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
