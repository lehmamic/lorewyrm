export function withPickNumber(label: string, pick: number): string {
  return pick > 1 ? `${label} (${pick})` : label;
}
