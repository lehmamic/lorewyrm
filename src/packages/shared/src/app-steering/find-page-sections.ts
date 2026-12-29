export type PageSection = { key: string; title: string; element: HTMLElement };

const rootSelector = 'main, [data-side-tools], [data-slot="sheet"]';
const headingSelector = 'h1, h2, h3, h4, h5, h6';
const labelledSelector = ['section', 'article', 'li']
  .flatMap((name) => [`${name}[aria-label]`, `${name}[aria-labelledby]`])
  .join(', ');

// Marks a part whose headings never appear in a command, neither for a person nor for an agent
export const unlistedAttribute = 'data-unlisted';

const oneLine = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();

function titleOf(element: HTMLElement): string {
  if (element.matches(headingSelector)) {
    return oneLine(element.textContent);
  }
  const labels = (element.getAttribute('aria-labelledby') ?? '')
    .split(/\s+/)
    .map((id) => (id ? element.ownerDocument.getElementById(id)?.textContent : null));

  return oneLine(labels.join(' ')) || oneLine(element.getAttribute('aria-label'));
}

export function findPageSections(page: Document = document): PageSection[] {
  const elements = [...page.querySelectorAll<HTMLElement>(`${headingSelector}, ${labelledSelector}`)].filter(
    (element) => element.closest(rootSelector) && !element.closest(`[hidden], [${unlistedAttribute}]`),
  );
  const found: PageSection[] = [];
  const counts = new Map<string, number>();

  for (const element of elements) {
    const title = titleOf(element);
    const isNamedTwice = found.some((section) => section.title === title && section.element.contains(element));

    if (title && !isNamedTwice) {
      const count = (counts.get(title) ?? 0) + 1;
      counts.set(title, count);
      found.push({ key: `${title}#${count}`, title, element });
    }
  }

  return found;
}
