import { cookies } from 'next/headers';
import { verifySessionToken } from './auth.js';
import { defaultStore } from './serverStore.js';

export const ADMIN_SESSION_COOKIE = 'suvarna_admin_session';
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

export function getAdminCookieOptions(maxAge = ADMIN_SESSION_TTL_SECONDS) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || '';
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge,
    secure: process.env.NODE_ENV === 'production' && siteUrl.startsWith('https://'),
  };
}

export async function getAdminSession() {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
    if (!raw) return null;
    const session = verifySessionToken(raw);
    if (!session) return null;
    const admin = await defaultStore.getAdminById(session.adminId);
    if (!admin) return null;
    if ((session.tokenVersion ?? 1) !== (admin.tokenVersion ?? 1)) {
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export async function requireAdminSession() {
  const session = await getAdminSession();
  if (!session) {
    const err = new Error('Atelier admin sign-in required.');
    err.status = 401;
    throw err;
  }
  return session;
}
