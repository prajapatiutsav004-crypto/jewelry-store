import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const GLOBAL_SECRET_KEY = '__suvarnaSessionSecret';

export function hashPassword(password) {
  const raw = String(password || '');
  if (raw.length < 6) {
    const err = new Error('Password must be at least 6 characters.');
    err.status = 400;
    throw err;
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(raw, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (typeof storedHash !== 'string' || !storedHash.includes(':')) return false;
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(String(password || ''), salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function getSessionSecret() {
  const envSecret = process.env.ADMIN_SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (globalThis[GLOBAL_SECRET_KEY]) {
    return globalThis[GLOBAL_SECRET_KEY];
  }
  const secretFile = path.join(process.cwd(), 'data', '.session-secret');
  try {
    const existing = fs.readFileSync(secretFile, 'utf8').trim();
    if (existing.length >= 32) {
      globalThis[GLOBAL_SECRET_KEY] = existing;
      return existing;
    }
  } catch {
    // Generate once below
  }
  const generated = crypto.randomBytes(32).toString('hex');
  try {
    fs.mkdirSync(path.dirname(secretFile), { recursive: true });
    fs.writeFileSync(secretFile, generated, { mode: 0o600 });
  } catch {
    // Fallback to process-local memory if directory is read-only
  }
  globalThis[GLOBAL_SECRET_KEY] = generated;
  return generated;
}

export function createSessionToken(payload, secret = getSessionSecret(), ttlSeconds = 60 * 60 * 24 * 7) {
  const body = {
    adminId: payload.adminId,
    email: payload.email,
    name: payload.name || 'Atelier Admin',
    role: payload.role || 'Owner',
    tokenVersion: Number(payload.tokenVersion || 1),
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token, secret = getSessionSecret()) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  try {
    const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
    const providedBuf = Buffer.from(providedSig);
    const expectedBuf = Buffer.from(expectedSig);
    if (providedBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!decoded || typeof decoded.exp !== 'number' || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}
