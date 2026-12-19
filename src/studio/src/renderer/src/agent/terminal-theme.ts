import type { ITheme } from '@xterm/xterm';

const tokens = {
  background: '--bg',
  foreground: '--text',
  cursor: '--accent',
  cursorAccent: '--bg',
  selectionBackground: '--active',
  black: '--surface-3',
  red: '--danger',
  green: '--success',
  yellow: '--warning',
  blue: '--accent',
  magenta: '--spell',
  cyan: '--info',
  white: '--text-2',
  brightBlack: '--muted',
  brightRed: '--danger-hover',
  brightGreen: '--world',
  brightYellow: '--item',
  brightBlue: '--accent-text',
  brightMagenta: '--dm',
  brightCyan: '--rule',
  brightWhite: '--text',
} satisfies ITheme;

export const tokenValue = (name: string): string =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export const terminalTheme = (): ITheme =>
  Object.fromEntries(
    Object.entries(tokens).flatMap(([color, token]) => {
      const value = tokenValue(token);
      return value ? [[color, value]] : [];
    }),
  );
