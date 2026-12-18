// eslint-disable-next-line no-control-regex
const completeLinks = /https:\/\/[^\s\x07\x1b"'<>]+(?=[\s\x07\x1b"'<>])/g;

export function findLoginLink(output: string, isAllowedHost: (host: string) => boolean): string | undefined {
  return [...output.matchAll(completeLinks)]
    .map(([link]) => link)
    .find((link) => URL.canParse(link) && isAllowedHost(new URL(link).hostname));
}
