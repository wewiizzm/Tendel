import { createHmac, timingSafeEqual } from 'node:crypto';

const SESSION_COOKIE_NAME = 'tendel_admin_session';
const SESSION_DURATION_SECONDS = 60 * 60 * 12;

function getRequiredEnv(name) {
  const value = String(process.env[name] || '').trim();
  if (!value) {
    throw new Error(`Variavel ${name} nao configurada.`);
  }
  return value;
}

function getAdminUsername() {
  return getRequiredEnv('ADMIN_USERNAME');
}

function getAdminPassword() {
  return getRequiredEnv('ADMIN_PASSWORD');
}

function getSessionSecret() {
  return getRequiredEnv('ADMIN_SESSION_SECRET');
}

function toBase64Url(value) {
  return Buffer.from(value).toString('base64url');
}

function fromBase64Url(value) {
  return Buffer.from(value, 'base64url').toString('utf8');
}

function createSignature(value) {
  return createHmac('sha256', getSessionSecret()).update(value).digest('base64url');
}

function safeCompare(left, right) {
  const leftBuffer = Buffer.from(String(left || ''));
  const rightBuffer = Buffer.from(String(right || ''));
  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }
  return timingSafeEqual(leftBuffer, rightBuffer);
}

function parseCookies(headerValue) {
  return String(headerValue || '')
    .split(';')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .reduce((cookies, entry) => {
      const separatorIndex = entry.indexOf('=');
      if (separatorIndex === -1) {
        return cookies;
      }
      const key = entry.slice(0, separatorIndex).trim();
      const value = entry.slice(separatorIndex + 1).trim();
      cookies[key] = decodeURIComponent(value);
      return cookies;
    }, {});
}

function createSessionToken(username) {
  const payload = toBase64Url(
    JSON.stringify({
      username,
      expiresAt: Date.now() + SESSION_DURATION_SECONDS * 1000
    })
  );
  const signature = createSignature(payload);
  return `${payload}.${signature}`;
}

function readSessionPayload(token) {
  if (!token || !token.includes('.')) {
    return null;
  }
  const [payload, signature] = token.split('.');
  if (!payload || !signature || !safeCompare(signature, createSignature(payload))) {
    return null;
  }
  try {
    const parsed = JSON.parse(fromBase64Url(payload));
    if (!parsed?.username || !parsed?.expiresAt || parsed.expiresAt < Date.now()) {
      return null;
    }
    return parsed;
  } catch (_) {
    return null;
  }
}

export function validateAdminCredentials(username, password) {
  return (
    safeCompare(String(username || '').trim(), getAdminUsername()) &&
    safeCompare(String(password || ''), getAdminPassword())
  );
}

export function getAuthenticatedAdmin(request) {
  const cookies = parseCookies(request.headers.get('cookie'));
  const session = readSessionPayload(cookies[SESSION_COOKIE_NAME]);
  return session?.username || null;
}

export function createSessionCookie(request, username) {
  const url = new URL(request.url);
  const isSecure = url.protocol === 'https:' || Boolean(process.env.VERCEL);
  const parts = [
    `${SESSION_COOKIE_NAME}=${createSessionToken(username)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_DURATION_SECONDS}`
  ];
  if (isSecure) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function createClearedSessionCookie(request) {
  const url = new URL(request.url);
  const isSecure = url.protocol === 'https:' || Boolean(process.env.VERCEL);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0'
  ];
  if (isSecure) {
    parts.push('Secure');
  }
  return parts.join('; ');
}
