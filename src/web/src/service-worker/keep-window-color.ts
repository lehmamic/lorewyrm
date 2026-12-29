// The title bar of the installed app takes the color of the header
export function keepWindowColor(document: Document): void {
  const paint = () => {
    const color = getComputedStyle(document.documentElement).getPropertyValue('--surface').trim();
    if (color) {
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
    }
  };
  new MutationObserver(paint).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  // The tokens can arrive after this runs
  window.addEventListener('load', paint, { once: true });
  paint();
}
