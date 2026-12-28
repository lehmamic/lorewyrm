export type UrlParameter<T> = {
  read: (params: URLSearchParams) => T;
  write: (params: URLSearchParams, value: T) => void;
};

export type Facets = ReadonlyArray<{ key: string; values: string[] }>;

export const pageParameterName = 'page';
export const maximumPage = 50;

function setOrDelete(params: URLSearchParams, name: string, value: string | null) {
  if (value) {
    params.set(name, value);
  } else {
    params.delete(name);
  }
}

export function textParameter(name: string): UrlParameter<string> {
  return {
    read: (params) => params.get(name)?.trim() ?? '',
    write: (params, value) => setOrDelete(params, name, value.trim()),
  };
}

export function optionalParameter(name: string): UrlParameter<string | null> {
  return {
    read: (params) => params.get(name) || null,
    write: (params, value) => setOrDelete(params, name, value),
  };
}

export function choiceParameter<T extends string>(
  name: string,
  choices: readonly T[],
  defaultChoice: T,
): UrlParameter<T> {
  return {
    read: (params) => choices.find((choice) => choice === params.get(name)) ?? defaultChoice,
    write: (params, value) => setOrDelete(params, name, value === defaultChoice ? null : value),
  };
}

export function pageParameter(): UrlParameter<number> {
  return {
    read: (params) => {
      const text = params.get(pageParameterName) ?? '';
      const page = /^\d{1,4}$/.test(text) ? Number(text) : 1;
      return page >= 1 && page <= maximumPage ? page : 1;
    },
    write: (params, page) =>
      setOrDelete(params, pageParameterName, page > 1 ? String(Math.min(page, maximumPage)) : null),
  };
}

export function shownParameter(name: string, step: number): UrlParameter<number> {
  return {
    read: (params) => {
      const text = params.get(name) ?? '';
      const shown = /^\d{1,6}$/.test(text) ? Number(text) : step;
      return Math.max(shown, step);
    },
    write: (params, shown) => setOrDelete(params, name, shown > step ? String(shown) : null),
  };
}

export function facetsParameter(prefix: string): UrlParameter<Facets> {
  const namesIn = (params: URLSearchParams) => [...new Set(params.keys())].filter((name) => name.startsWith(prefix));

  return {
    read: (params) =>
      namesIn(params)
        .map((name) => ({ key: name.slice(prefix.length), values: params.getAll(name).filter(Boolean) }))
        .filter(({ values }) => values.length > 0),
    write: (params, facets) => {
      const kept = new Set(facets.map(({ key }) => `${prefix}${key}`));
      namesIn(params)
        .filter((name) => !kept.has(name))
        .forEach((name) => params.delete(name));
      for (const { key, values } of facets) {
        const name = `${prefix}${key}`;
        const [first, ...others] = values;
        setOrDelete(params, name, first ?? null);
        others.forEach((value) => params.append(name, value));
      }
    },
  };
}
