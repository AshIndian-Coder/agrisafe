/**
 * Centralized API client.
 * Requests go to Spring Boot directly (the Vite dev proxy forwards
 * /api/v1 to localhost:8080 — see vite.config.ts).
 * Handles JWT, token refresh, error envelope parsing.
 */

import type { ApiResponse } from '../types';

// Default: relative '/api/v1' (Vite proxy in dev/preview forwards it to the
// backend). For a production build hosted on a different origin, set
// VITE_API_URL=https://api.example.com/api/v1 at build time.
const BASE_URL = ((import.meta.env.VITE_API_URL as string | undefined) || '/api/v1').replace(/\/$/, '');

/** Absolute base for raw URLs (QR images, downloads) that bypass the JSON client. */
export const API_BASE_URL = BASE_URL;

class ApiError extends Error {
  httpStatus: number;
  code: string;
  traceId: string | undefined;
  constructor(
    httpStatus: number,
    code: string,
    message: string,
    traceId?: string,
  ) {
    super(message);
    this.httpStatus = httpStatus;
    this.code = code;
    this.traceId = traceId;
    this.name = 'ApiError';
  }
}

/**
 * Zustand's persist middleware stores `{ state: {...}, version }`, so the
 * token is one level below the top-level object. Read both shapes so a
 * session written by an older build (or by hand) still works.
 */
function readSession(): Record<string, unknown> | null {
  try {
    const raw = localStorage.getItem('agri_session');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if ('state' in parsed && parsed.state && typeof parsed.state === 'object') {
      return parsed.state as Record<string, unknown>;
    }
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function getAccessToken(): string | null {
  return (readSession()?.accessToken as string | undefined) ?? null;
}

function getRefreshToken(): string | null {
  return (readSession()?.refreshToken as string | undefined) ?? null;
}

/**
 * True when the JWT is missing, malformed or within 5s of expiry.
 * The backend answers unauthenticated requests with 403, so a stale token
 * would otherwise surface as "role not permitted" instead of a refresh.
 */
function tokenExpired(token: string | null): boolean {
  if (!token) return true;
  try {
    const part = token.split('.')[1];
    if (!part) return true;
    const padded = part.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (part.length % 4)) % 4);
    const payload = JSON.parse(atob(padded)) as { exp?: number };
    return typeof payload.exp !== 'number' || payload.exp * 1000 <= Date.now() + 5000;
  } catch {
    return true;
  }
}

function setSession(data: { accessToken: string; refreshToken: string }) {
  try {
    const raw = localStorage.getItem('agri_session');
    const parsed = raw ? JSON.parse(raw) : {};
    if (parsed && typeof parsed === 'object' && 'state' in parsed) {
      // Keep the persisted shape intact so the auth store stays in sync.
      parsed.state = {
        ...parsed.state,
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        signedIn: true,
      };
    } else {
      parsed.accessToken = data.accessToken;
      parsed.refreshToken = data.refreshToken;
    }
    localStorage.setItem('agri_session', JSON.stringify(parsed));
  } catch { /* ignore */ }
}

async function tryRefresh(): Promise<boolean> {
  const rt = getRefreshToken();
  if (!rt) return false;
  try {
    const res = await fetch(`${BASE_URL}/auth/refresh?refreshToken=${encodeURIComponent(rt)}`, {
      method: 'POST',
    });
    if (!res.ok) return false;
    const envelope: ApiResponse<unknown> = await res.json();
    if (envelope.success && envelope.data) {
      const d = envelope.data as Record<string, string>;
      setSession({
        accessToken: d.access_token,
        refreshToken: d.refresh_token,
      });
      return true;
    }
  } catch { /* ignore */ }
  return false;
}

async function request<T = unknown>(
  method: string,
  path: string,
  options: {
    body?: unknown;
    query?: Record<string, string>;
    auth?: boolean;
    raw?: boolean;
    /** Set false for credential checks: a 401 is an answer, not an expired session. */
    retryOnUnauthorized?: boolean;
  } = {},
): Promise<T> {
  const { body, query, auth = true, raw = false, retryOnUnauthorized = true } = options;

  let url = `${BASE_URL}${path}`;
  if (query && Object.keys(query).length > 0) {
    const params = new URLSearchParams(query);
    url += `?${params.toString()}`;
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (auth) {
    let token = getAccessToken();
    // Refresh proactively: an expired token is rejected as 403 by the
    // backend's authority checks, not 401, so waiting for the response
    // would show a bogus permission error.
    if ((!token || tokenExpired(token)) && retryOnUnauthorized) {
      const refreshed = await tryRefresh();
      if (refreshed) token = getAccessToken();
    }
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  // Try token refresh on 401, and on 403 when the token we sent was already
  // expired (older backends answer anonymous requests with 403).
  const shouldRetry =
    auth &&
    retryOnUnauthorized &&
    (res.status === 401 || (res.status === 403 && tokenExpired(getAccessToken())));

  if (shouldRetry) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      return request<T>(method, path, { body, query, auth, raw, retryOnUnauthorized });
    }
    if (!getRefreshToken() || tokenExpired(getAccessToken())) {
      // The session cannot be recovered: clear it and send the user to sign in.
      try { localStorage.removeItem('agri_session'); } catch { /* ignore */ }
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
        window.location.assign('/login');
      }
    }
  }

  const text = await res.text();
  let parsed: unknown;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }

  if (raw) return parsed as T;

  // Unwrap ApiResponse envelope
  if (parsed && typeof parsed === 'object' && 'success' in parsed) {
    const envelope = parsed as ApiResponse<unknown>;
    if (envelope.success) return envelope.data as T;
    throw new ApiError(
      envelope.status || res.status,
      envelope.code || 'ERROR',
      envelope.message || 'Request failed',
      envelope.traceId,
    );
  }

  if (res.ok) return parsed as T;

  throw new ApiError(
    res.status,
    res.status === 401
      ? 'UNAUTHORIZED'
      : res.status === 403
        ? 'FORBIDDEN'
        : `HTTP_${res.status}`,
    res.status === 401
      ? 'Session expired. Sign in again.'
      : res.status === 403
        ? 'Your role is not permitted for this operation.'
        : `Backend returned HTTP ${res.status}.`,
  );
}

export const api = {
  get: <T = unknown>(path: string, opts?: { query?: Record<string, string>; auth?: boolean }) =>
    request<T>('GET', path, opts),

  post: <T = unknown>(path: string, opts?: { body?: unknown; query?: Record<string, string>; auth?: boolean; retryOnUnauthorized?: boolean }) =>
    request<T>('POST', path, opts),

  put: <T = unknown>(path: string, opts?: { body?: unknown; query?: Record<string, string>; auth?: boolean }) =>
    request<T>('PUT', path, opts),

  delete: <T = unknown>(path: string, opts?: { auth?: boolean }) =>
    request<T>('DELETE', path, opts),
};

export { ApiError };
