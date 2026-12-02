export type DeliveryLabel = 'PENDING' | 'SENT' | 'DELIVERED' | 'READ' | 'REPLIED' | 'FAILED';

const FAILED = new Set(['failed', 'undelivered', 'undeliverable', 'error']);

export function outboundDeliveryLabel(status: string | null | undefined): DeliveryLabel {
  const value = (status || '').toLowerCase().replace(/[\s_-]/g, '');
  if (FAILED.has(value)) return 'FAILED';
  if (value === 'replied') return 'REPLIED';
  if (value === 'read') return 'READ';
  if (value === 'delivered') return 'DELIVERED';
  if (value === 'sent') return 'SENT';
  return 'PENDING';
}

export function deliveryLabelClass(label: DeliveryLabel): string {
  if (label === 'FAILED') return 'text-rose-600 font-semibold';
  if (label === 'DELIVERED' || label === 'READ' || label === 'REPLIED') return 'text-emerald-700 font-semibold';
  return 'text-slate-500 font-semibold';
}
