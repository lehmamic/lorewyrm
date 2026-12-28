import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import { Expandable } from '@lorewyrm/design-system';

import { EntryText } from './entry-text';

type RuleTextProps = {
  entryId: string;
  text: string | undefined;
  // Stands for the text until the whole rule is asked for.
  preview?: ReactNode;
  isOpen: boolean;
};

const heading = /^#{1,6}\s/;
const tableRow = /^\|/;
const emphasised = /^(\*{1,3}|_{1,3})(?![\s*_])(?:(?!\1).)+\1$/;

const isProse = (block: string) =>
  block
    .split('\n')
    .map((line) => line.trim())
    .some((line) => line !== '' && ![heading, tableRow, emphasised].some((label) => label.test(line)));

export const startsWithProse = (text: string) => isProse(text.trim().split(/\n\s*\n/)[0]!);

// The rule up to its first prose, a label or a table alone says too little.
export function rulePreview(text: string): string {
  const whole = text.trim();
  const blocks = whole.split(/(\n\s*\n)/);
  const first = blocks.findIndex(isProse);
  return first < 0 ? whole : blocks.slice(0, first + 1).join('');
}

export function RuleText({ entryId, text, preview, isOpen }: RuleTextProps) {
  const { t } = useLingui();
  const whole = <EntryText entryId={entryId} text={text} isOpen={isOpen} />;

  if (!isOpen || !text || preview === undefined) {
    return whole;
  }
  return (
    <Expandable moreLabel={t`Read the whole rule`} lessLabel={t`Shorten the rule`} preview={preview}>
      {whole}
    </Expandable>
  );
}
