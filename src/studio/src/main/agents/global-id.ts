const globalId = /^([A-Za-z]+):([0-9a-f]{8})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{12})$/;

export function uuidOfGlobalId(id: string | null): string | null {
  const match = globalId.exec(Buffer.from(id ?? '', 'base64').toString('utf8'));
  return match ? match.slice(2).join('-') : null;
}
