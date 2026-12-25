import type { PluginBundle, Theme } from '@lorewyrm/plugin-api';

import { testBundle } from './test-plugin-host';

export const testTheme: Theme = testBundle('mausritter').pack.theme!;

export const testSurface = testTheme.tokens!.surface!;

const computed = (color: string): string => {
  const element = document.createElement('span');
  element.style.color = color;
  return element.style.color;
};

export const testColors = {
  border: computed(testTheme.tokens!.border!.light),
  divider: computed(testTheme.tokens!.divider!.light),
  header: computed(testTheme.tokens!.header!.light),
  headerText: computed(testTheme.tokens!['header-text']!.light),
};

export const themed = (bundle: PluginBundle, theme: Theme = testTheme): PluginBundle => ({
  ...bundle,
  pack: { ...bundle.pack, theme },
});

export const unthemed = (bundle: PluginBundle): PluginBundle => ({
  ...bundle,
  pack: { ...bundle.pack, theme: undefined },
});

export const scopeOf = (element: Element): HTMLElement | null => element.closest<HTMLElement>('[data-theme-scope]');

export const isInAppTheme = (element: Element): boolean => element.closest('[data-app-theme]') !== null;

export const surfaceOf = (element: Element): string =>
  getComputedStyle(scopeOf(element)!).getPropertyValue('--surface').trim();

export const headingLookOf = (heading: Element) => {
  const { backgroundColor, color, paddingTop, fontFamily } = getComputedStyle(heading);
  return { backgroundColor, color, paddingTop, font: fontFamily.split(',')[0]!.replaceAll(/["']/g, '') };
};

export const themedHeading: ReturnType<typeof headingLookOf> = {
  backgroundColor: testColors.header,
  color: testColors.headerText,
  paddingTop: '1.88976px',
  font: 'Source Serif 4 Variable',
};

export const plainHeading: ReturnType<typeof headingLookOf> = {
  backgroundColor: 'rgba(0, 0, 0, 0)',
  color: 'rgb(15, 23, 42)',
  paddingTop: '0px',
  font: 'Plus Jakarta Sans Variable',
};
