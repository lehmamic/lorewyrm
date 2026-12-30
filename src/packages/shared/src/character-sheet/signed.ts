import type { SheetField } from '@lorewyrm/plugin-api';

export function signed(value: number): string {
  return value < 0 ? `−${Math.abs(value)}` : `+${value}`;
}

export function numberText(field: Pick<SheetField, 'signed'>, value: number | string): string {
  return field.signed && typeof value === 'number' ? signed(value) : String(value);
}
