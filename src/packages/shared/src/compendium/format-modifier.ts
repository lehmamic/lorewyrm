export function formatModifier(value: number): string {
  return value < 0 ? `\u2212${Math.abs(value)}` : `+${value}`;
}
