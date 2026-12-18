export type MatchPart = { text: string; isMatch: boolean };

export function splitMatches(text: string, search: string): MatchPart[] {
  const needle = search.trim().toLowerCase();
  const haystack = text.toLowerCase();

  if (needle === '' || haystack.length !== text.length) {
    return [{ text, isMatch: false }];
  }

  const parts: MatchPart[] = [];
  let position = 0;

  for (let found = haystack.indexOf(needle); found >= 0; found = haystack.indexOf(needle, position)) {
    if (found > position) {
      parts.push({ text: text.slice(position, found), isMatch: false });
    }
    position = found + needle.length;
    parts.push({ text: text.slice(found, position), isMatch: true });
  }

  return position < text.length ? [...parts, { text: text.slice(position), isMatch: false }] : parts;
}
