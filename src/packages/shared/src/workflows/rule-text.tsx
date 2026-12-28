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

export function firstParagraph(text: string): string {
  return text.trim().split(/\n\s*\n/)[0]!;
}

export function RuleText({ entryId, text, preview, isOpen }: RuleTextProps) {
  const { t } = useLingui();
  const whole = <EntryText entryId={entryId} text={text} isOpen={isOpen} />;

  if (!isOpen || !text || !preview) {
    return whole;
  }
  return (
    <Expandable moreLabel={t`Read the whole rule`} lessLabel={t`Shorten the rule`} preview={preview}>
      {whole}
    </Expandable>
  );
}
