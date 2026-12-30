import { isApplePlatform } from './is-apple-platform';

export function hasCommandModifier(event: KeyboardEvent): boolean {
  return isApplePlatform() ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
}

export function shortcutText(letter: string): string {
  return isApplePlatform() ? `⌘${letter.toUpperCase()}` : `Ctrl ${letter.toUpperCase()}`;
}

export function ariaShortcut(letter: string): string {
  return `${isApplePlatform() ? 'Meta' : 'Control'}+${letter.toUpperCase()}`;
}
