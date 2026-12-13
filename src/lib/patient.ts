import { format } from 'date-fns';
import type { CalendarResponse } from '../types';

export const HEARING_LOSS_STAGES = [
  'Normal',
  'Mild',
  'Mild - Severe',
  'Severe',
  'Profound',
] as const;

export const STAFF_SERVICES = [
  { key: 'free_screening', label: 'Free Hearing Screening Test' },
  { key: 'full_diagnostic', label: 'Full Diagnostic Hearing Assessment' },
  { key: 'ear_wax_removal', label: 'Ear Wax Removal Appointment' },
  { key: 'spark2_consult_check', label: 'Free Consult Check for Spark 2' },
  { key: 'ear_wax_check', label: 'Ear Wax Check' },
] as const;

const STAMP = 'MMM d, yyyy HH:mm';

export function formatTimestamp(value: string | null | undefined, empty = ''): string {
  if (!value) return empty;
  return format(new Date(value), STAMP);
}

export function formatAppointmentSlot(value: string | null | undefined, empty = ''): string {
  if (!value) return empty;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  if (!match) return formatTimestamp(value, empty);
  const wall = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4]),
    Number(match[5]),
  );
  return format(wall, STAMP);
}

export function normalizeStoreToken(value: string): string {
  return value
    .toLowerCase()
    .replace(/\b(branch|store)\b/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export function matchStoreCalendars(
  stores: CalendarResponse[],
  branch: string | null | undefined,
): CalendarResponse[] {
  const branchToken = normalizeStoreToken(branch ?? '');
  if (branchToken.length < 4) return [];
  return stores.filter((store) => {
    for (const raw of [store.display_name, store.location]) {
      const token = normalizeStoreToken(raw ?? '');
      if (token.length < 4) continue;
      if (token === branchToken || token.startsWith(branchToken) || branchToken.startsWith(token)) {
        return true;
      }
    }
    return false;
  });
}
