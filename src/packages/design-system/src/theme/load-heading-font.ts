import type { HeadingFont } from './heading-font';

export async function loadHeadingFont(font: HeadingFont): Promise<void> {
  const family = getComputedStyle(document.documentElement).getPropertyValue(`--font-${font}`);
  await document.fonts.load(`1em ${family}`);
}
