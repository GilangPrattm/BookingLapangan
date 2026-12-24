const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatRupiah(amount: number | string | null | undefined): string {
  const numeric = typeof amount === 'string' ? Number.parseFloat(amount) : (amount ?? 0);
  if (Number.isNaN(numeric)) {
    return 'Rp 0';
  }
  return rupiahFormatter.format(numeric);
}

export function formatTanggalIndo(
  dateInput: string | Date | null | undefined,
  withWeekday = false
): string {
  if (!dateInput) {
    return '-';
  }

  const parsed =
    typeof dateInput === 'string'
      ? new Date(dateInput.length === 10 ? `${dateInput}T00:00:00` : dateInput)
      : dateInput;

  if (Number.isNaN(parsed.getTime())) {
    return String(dateInput);
  }

  return new Intl.DateTimeFormat('id-ID', {
    weekday: withWeekday ? 'long' : undefined,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(parsed);
}

export function formatTanggalPendek(dateInput: string | Date | null | undefined): string {
  if (!dateInput) {
    return '-';
  }
  const parsed =
    typeof dateInput === 'string'
      ? new Date(dateInput.length === 10 ? `${dateInput}T00:00:00` : dateInput)
      : dateInput;

  if (Number.isNaN(parsed.getTime())) {
    return String(dateInput);
  }

  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getInitials(name: string | null | undefined): string {
  if (!name) {
    return 'SF';
  }
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}
