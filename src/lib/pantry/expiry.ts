import { PantryItem } from '@/lib/types';

/**
 * Computes calendar days from today until `expiryDate` (YYYY-MM-DD).
 * Returns negative numbers if past the date, 0 for today, or null if invalid/unset.
 * Note: Expiry dates are user-entered organizational labels, not food-safety guarantees.
 */
export function getDaysUntilExpiry(
  expiryDate?: string,
  now: Date = new Date()
): number | null {
  if (!expiryDate) return null;
  const match = expiryDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const target = new Date(year, month, day);
  if (
    target.getFullYear() !== year ||
    target.getMonth() !== month ||
    target.getDate() !== day
  ) {
    return null;
  }

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = target.getTime() - today.getTime();
  return Math.round(diffMs / 86_400_000);
}

export interface ExpiringPantryEntry {
  item: PantryItem;
  daysLeft: number;
}

export function getExpiringSoonItems(
  pantry: PantryItem[],
  withinDays: number = 3,
  now: Date = new Date()
): ExpiringPantryEntry[] {
  const entries: ExpiringPantryEntry[] = [];
  for (const item of pantry) {
    const daysLeft = getDaysUntilExpiry(item.expiryDate, now);
    if (daysLeft !== null && daysLeft <= withinDays) {
      entries.push({ item, daysLeft });
    }
  }
  entries.sort((a, b) => a.daysLeft - b.daysLeft);
  return entries;
}

export function formatExpiryCountdown(daysLeft: number): string {
  if (daysLeft < 0) return `Past date (${Math.abs(daysLeft)}d ago)`;
  if (daysLeft === 0) return 'Today';
  if (daysLeft === 1) return 'Tomorrow';
  return `In ${daysLeft} days`;
}
