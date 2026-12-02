import type { PropertyRecord } from './types';

export function isCurrentProperty(property: PropertyRecord, now = Date.now()): boolean {
  if (property.status === 'housing-directory') return true;
  return Boolean(property.expiresAt && Date.parse(property.expiresAt) > now);
}
