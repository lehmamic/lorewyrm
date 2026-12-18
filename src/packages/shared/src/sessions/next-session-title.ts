export function nextSessionNumber(titles: readonly string[], titleOf: (number: number) => string): number {
  const taken = new Set(titles);
  let number = titles.length + 1;

  while (taken.has(titleOf(number))) {
    number += 1;
  }

  return number;
}
