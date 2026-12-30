const headingSelector = 'h1, h2, h3, h4, h5, h6';

export type SectionHeading = { index: number; text: string; isNested: boolean };

export function headingElements(text: HTMLElement): HTMLElement[] {
  return [...text.querySelectorAll<HTMLElement>(headingSelector)];
}

const levelOf = (heading: HTMLElement) => Number(heading.tagName.slice(1));

export function readHeadings(text: HTMLElement): SectionHeading[] {
  const elements = headingElements(text);
  const topLevel = Math.min(...elements.map(levelOf));

  return elements
    .map((element, index) => ({ element, index }))
    .filter(({ element }) => levelOf(element) <= topLevel + 1 && element.textContent.trim() !== '')
    .map(({ element, index }) => ({
      index,
      text: element.textContent.trim(),
      isNested: levelOf(element) > topLevel,
    }));
}

export function jumpToHeading(element: HTMLElement, { isInstant = false } = {}) {
  const isReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  element.tabIndex = -1;
  element.focus({ preventScroll: true });
  element.scrollIntoView({ block: 'start', behavior: isInstant || isReduced ? 'auto' : 'smooth' });
}
