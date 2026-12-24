import type { ApiEnvelope } from '@/types/api';

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000'
).replace(/\/+$/, '');

export class ApiError extends Error {
  status: number;
  errors?: Record<string, string[]>;

  constructor(
    message: string,
    status: number,
    errors?: Record<string, string[]>
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }

  getFirstFieldError(field: string): string | undefined {
    return this.errors?.[field]?.[0];
  }
}

function getCookie(name: string): string | null {
  if (typeof document === 'undefined') {
    return null;
  }

  const target = `${name}=`;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(target)) {
      return decodeURIComponent(trimmed.slice(target.length));
    }
  }
  return null;
}

let csrfPromise: Promise<void> | null = null;

export async function ensureCsrfCookie(force = false): Promise<void> {
  if (typeof document === 'undefined') {
    return;
  }
  if (!force && getCookie('XSRF-TOKEN')) {
    return;
  }

  if (!csrfPromise || force) {
    csrfPromise = fetch(`${API_BASE}/sanctum/csrf-cookie`, {
      method: 'GET',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
      },
    }).then(() => undefined);
  }

  try {
    await csrfPromise;
  } finally {
    csrfPromise = null;
  }
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

function buildUrl(path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (normalized.startsWith('/api/')) {
    return `${API_BASE}${normalized}`;
  }
  return `${API_BASE}/api/v1${normalized}`;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<ApiEnvelope<T>> {
  const method = (options.method ?? 'GET').toUpperCase();
  const isMutation = method !== 'GET' && method !== 'HEAD';

  if (isMutation) {
    await ensureCsrfCookie(false);
  }

  const executeFetch = async (): Promise<Response> => {
    const xsrfToken = getCookie('XSRF-TOKEN');
    const isFormData =
      typeof FormData !== 'undefined' && options.body instanceof FormData;

    const headers: Record<string, string> = {
      Accept: 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(options.headers ?? {}),
    };

    if (xsrfToken) {
      headers['X-XSRF-TOKEN'] = xsrfToken;
    }

    let bodyPayload: BodyInit | undefined;
    if (options.body !== undefined && method !== 'GET') {
      if (isFormData) {
        bodyPayload = options.body as FormData;
      } else {
        headers['Content-Type'] = 'application/json';
        bodyPayload = JSON.stringify(options.body);
      }
    }

    return fetch(buildUrl(path), {
      method,
      credentials: 'include',
      headers,
      body: bodyPayload,
      signal: options.signal,
    });
  };

  let response = await executeFetch();

  // Retry 1x jika token CSRF kadaluarsa (HTTP 419)
  if (response.status === 419 && isMutation) {
    await ensureCsrfCookie(true);
    response = await executeFetch();
  }

  let json: Record<string, unknown> | null = null;
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      json = (await response.json()) as Record<string, unknown>;
    } catch {
      json = null;
    }
  }

  if (!response.ok) {
    const message =
      (typeof json?.message === 'string' && json.message) ||
      (response.status === 401
        ? 'Sesi login Anda telah berakhir. Silakan login kembali.'
        : response.status === 403
          ? 'Anda tidak memiliki izin untuk mengakses aksi ini.'
          : response.status === 429
            ? 'Terlalu banyak percobaan. Silakan tunggu sebentar.'
            : 'Permintaan gagal diproses.');

    const errors =
      json?.errors && typeof json.errors === 'object'
        ? (json.errors as Record<string, string[]>)
        : undefined;

    throw new ApiError(message, response.status, errors);
  }

  return (
    (json as unknown as ApiEnvelope<T>) ?? {
      message: 'Berhasil.',
      data: null as T,
    }
  );
}

export const api = {
  get: <T>(path: string, signal?: AbortSignal) =>
    apiRequest<T>(path, { method: 'GET', signal }),
  post: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: 'POST', body }),
  put: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: 'PATCH', body }),
  delete: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: 'DELETE', body }),
};

export function getBackendBaseUrl(): string {
  return API_BASE;
}
