const globalId = /^[A-Za-z]+:([0-9a-f]{8})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{12})$/;

export function uuidOfGlobalId(id: string): string | null {
  try {
    return globalId.exec(atob(id))?.slice(1).join('-') ?? null;
  } catch {
    return null;
  }
}
