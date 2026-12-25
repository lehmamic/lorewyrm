import type { Theme } from '@lorewyrm/plugin-api';

export function parseTheme(json: string | null | undefined): Theme | null {
  if (!json) {
    return null;
  }
  try {
    return JSON.parse(json) as Theme;
  } catch {
    return null;
  }
}
