import type { Entry } from '@lorewyrm/plugin-api';

import { displayPath } from '../read-json.ts';

const namedIds = 5;

const textFields = ['description', 'summary'] as const;

export function textWarnings(entries: readonly Entry[], directory: string): string[] {
  const folder = displayPath(directory);
  return textFields.flatMap((field) => {
    const ids = entries.filter((entry) => !entry[field]).map((entry) => entry.id);
    if (ids.length === 0) {
      return [];
    }
    const count = ids.length === 1 ? '1 entry has' : `${ids.length} entries have`;
    const more = ids.length > namedIds ? ', …' : '';
    return [
      `Warning: ${count} no ${field} (${ids.slice(0, namedIds).join(', ')}${more}). See all with: lorewyrm inspect ${folder}`,
    ];
  });
}
