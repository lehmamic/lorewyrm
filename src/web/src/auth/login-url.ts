export function loginUrl(locale: string): string {
  const returnUrl = window.location.pathname + window.location.search;
  return `/bff/login?${new URLSearchParams({ returnUrl, locale }).toString()}`;
}
