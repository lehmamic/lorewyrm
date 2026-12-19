import type { AppCommandParameters } from './app-command';

export function findParameterIssue(
  schema: AppCommandParameters,
  values: Readonly<Record<string, unknown>>,
): string | null {
  const missing = schema.required.find((name) => values[name] === undefined);
  if (missing) {
    return `"${missing}" is required`;
  }

  for (const [name, value] of Object.entries(values)) {
    const property = Object.hasOwn(schema.properties, name) ? schema.properties[name] : undefined;

    if (!property) {
      return `"${name}" is not a parameter`;
    }
    if (typeof value !== 'string') {
      return `"${name}" must be a string`;
    }
    if (property.enum && !property.enum.includes(value)) {
      return `"${name}" must be one of ${property.enum.join(', ')}`;
    }
    if (value.length < (property.minLength ?? 0)) {
      return `"${name}" is too short`;
    }
    if (value.length > (property.maxLength ?? Infinity)) {
      return `"${name}" is too long`;
    }
  }

  return null;
}
