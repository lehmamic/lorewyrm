const highlightDuration = 2500;
const attribute = 'data-spotlight';

const timers = new WeakMap<Element, ReturnType<typeof setTimeout>>();

export function highlightElement(element: HTMLElement) {
  const isReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  clearTimeout(timers.get(element));
  element.setAttribute(attribute, '');
  element.scrollIntoView({ block: 'nearest', behavior: isReduced ? 'auto' : 'smooth' });
  timers.set(
    element,
    setTimeout(() => element.removeAttribute(attribute), highlightDuration),
  );
}
