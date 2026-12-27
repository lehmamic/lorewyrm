const entryIdPattern = /^[a-z0-9]+(-[a-z0-9]+)*(:[a-z0-9]+(-[a-z0-9]+)*){2}$/;
const maxLength = 200;

export function isEntryId(id: string): boolean {
  return id.length <= maxLength && entryIdPattern.test(id);
}
