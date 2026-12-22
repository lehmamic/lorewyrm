import { pageParameterName, type UrlParameter } from './url-parameter';

export type UrlSchema<T> = { readonly [K in keyof T]: UrlParameter<T[K]> };

export function readUrlState<T extends object>(schema: UrlSchema<T>, params: URLSearchParams): T {
  return Object.fromEntries((Object.keys(schema) as (keyof T)[]).map((key) => [key, schema[key].read(params)])) as T;
}

export function changeUrlState<T extends object>(
  schema: UrlSchema<T>,
  current: URLSearchParams,
  changes: Partial<T>,
): URLSearchParams {
  const next = new URLSearchParams(current);

  for (const key of Object.keys(changes) as (keyof T)[]) {
    schema[key].write(next, changes[key]!);
  }
  if (next.toString() !== current.toString() && !(pageParameterName in changes)) {
    next.delete(pageParameterName);
  }
  return next;
}

export function urlSearchOf<T extends object>(schema: UrlSchema<T>, values: Partial<T>): string {
  const params = new URLSearchParams();

  for (const key of Object.keys(values) as (keyof T)[]) {
    schema[key].write(params, values[key]!);
  }
  return params.toString();
}
