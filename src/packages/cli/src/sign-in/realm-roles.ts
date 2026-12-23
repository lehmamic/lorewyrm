export function hasRealmRole(accessToken: string, roles: string[]): boolean {
  try {
    const payload = JSON.parse(Buffer.from(accessToken.split('.')[1] ?? '', 'base64url').toString('utf8')) as {
      realm_access?: { roles?: string[] };
    };
    return payload.realm_access?.roles?.some((role) => roles.includes(role)) ?? false;
  } catch {
    return false;
  }
}
