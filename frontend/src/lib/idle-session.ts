export const IDLE_TIMEOUT_MINUTES = 45;
export const IDLE_TIMEOUT_MS = IDLE_TIMEOUT_MINUTES * 60 * 1000;
export const IDLE_ACTIVITY_STORAGE_KEY = 'sportfield:last-auth-activity';

export function markAuthActivity(timestamp = Date.now()): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(
      IDLE_ACTIVITY_STORAGE_KEY,
      String(timestamp)
    );
  } catch {
    // localStorage bisa diblokir; timer di memori tetap berjalan.
  }
}

export function clearAuthActivity(): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.removeItem(IDLE_ACTIVITY_STORAGE_KEY);
  } catch {
    // abaikan
  }
}

export function readAuthActivity(): number | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(IDLE_ACTIVITY_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const timestamp = Number(raw);
    return Number.isFinite(timestamp) && timestamp > 0 ? timestamp : null;
  } catch {
    return null;
  }
}
