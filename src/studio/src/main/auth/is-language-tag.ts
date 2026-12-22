const maxLength = 10;

export function isLanguageTag(value: unknown): value is string {
  return typeof value === 'string' && value.length <= maxLength && /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(value);
}
