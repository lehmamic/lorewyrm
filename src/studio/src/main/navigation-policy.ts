function parse(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

export function isExternalHttpUrl(url: string): boolean {
  const parsed = parse(url);

  return parsed?.protocol === 'http:' || parsed?.protocol === 'https:';
}

export function isAppUrl(url: string, appUrl: string): boolean {
  const target = parse(url);
  const app = parse(appUrl);

  if (!target || !app || target.protocol !== app.protocol) {
    return false;
  }

  return app.protocol === 'file:' ? target.pathname === app.pathname : target.origin === app.origin;
}
