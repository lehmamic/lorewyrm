export function fieldOf(value: unknown, key: string): unknown {
  return value !== null && typeof value === 'object' && !Array.isArray(value) && Object.hasOwn(value, key)
    ? (value as Record<string, unknown>)[key]
    : undefined;
}

export function valueAt(data: unknown, path: string): unknown {
  return path.split('.').reduce(fieldOf, data);
}
