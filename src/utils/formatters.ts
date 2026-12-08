import { UnitType, UNIT_LABELS } from '../types';

export function formatBHD(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `BHD ${safe.toFixed(3)}`;
}

export function formatUnitPrice(priceBHD: number, unitType: UnitType): string {
  return `${formatBHD(priceBHD)} / ${UNIT_LABELS[unitType]}`;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'material-item';
}

export function sanitizeId(text: string): string {
  return text.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || `id_${Date.now()}`;
}

export function formatTimestamp(value: unknown): string {
  if (!value) return 'Just now';
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  if (value instanceof Date) {
    return value.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  return 'Recent';
}
