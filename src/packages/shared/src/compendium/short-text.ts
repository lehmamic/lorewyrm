import type { ChoiceOption, Entry } from '@lorewyrm/plugin-api';

import { excerptOf } from '../links/plain-text';
import type { Measures } from '../measures/use-measures';
import type { Localize } from '../rule-engine/use-localize';
import { splitDescription } from './split-description';

export type EntryTexts = {
  summary?: string | null;
  summaryLanguage?: string | null;
  description?: string | null;
  language?: string | null;
};

export function shortTextOf(
  { summary, summaryLanguage, description, language }: EntryTexts,
  convert: Measures['text'],
): string | null {
  if (summary) {
    return convert(summary, summaryLanguage ?? undefined);
  }
  const { body } = splitDescription(description ?? '', { dropTables: true });
  return excerptOf(convert(body, language ?? undefined)) || null;
}

export function ruleShortTextOf(entry: Entry, localize: Localize, convert: Measures['text']): string | null {
  const summary = entry.summary && localize(entry.summary);
  const description = entry.description && localize(entry.description);
  return shortTextOf({ summary, description }, convert);
}

export function optionTextOf(
  { summary, description }: Pick<ChoiceOption, 'summary' | 'description'>,
  localize: Localize,
  convert: Measures['text'],
): string | undefined {
  const texts = { summary: summary && localize(summary), description: description && localize(description) };
  return shortTextOf(texts, convert) ?? undefined;
}
