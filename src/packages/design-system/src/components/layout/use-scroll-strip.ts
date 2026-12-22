import { type RefObject, useEffect, useRef } from 'react';

const tolerance = 1;
const currentItem = "[aria-current], [aria-selected='true']";

function markEdges(strip: HTMLElement) {
  const hidden = strip.scrollWidth - strip.clientWidth;

  strip.toggleAttribute('data-more-start', strip.scrollLeft > tolerance);
  strip.toggleAttribute('data-more-end', hidden - strip.scrollLeft > tolerance);
}

function showCurrent(strip: HTMLElement) {
  const current = strip.querySelector<HTMLElement>(currentItem);

  if (current) {
    const frame = strip.getBoundingClientRect();
    const item = current.getBoundingClientRect();
    strip.scrollLeft += item.left - frame.left - (frame.width - item.width) / 2;
  }
  markEdges(strip);
}

export function useScrollStrip<TElement extends HTMLElement>(): RefObject<TElement | null> {
  const ref = useRef<TElement>(null);

  useEffect(() => {
    const strip = ref.current;

    if (!strip) {
      return;
    }

    const onScroll = () => markEdges(strip);
    const onChange = () => showCurrent(strip);
    const sizes = new ResizeObserver(onChange);
    const items = new MutationObserver(onChange);

    onChange();
    strip.addEventListener('scroll', onScroll, { passive: true });
    sizes.observe(strip);
    items.observe(strip, { attributeFilter: ['aria-current', 'aria-selected'], childList: true, subtree: true });

    return () => {
      strip.removeEventListener('scroll', onScroll);
      sizes.disconnect();
      items.disconnect();
    };
  }, []);

  return ref;
}
