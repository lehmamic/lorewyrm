import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import { Expandable } from '@lorewyrm/design-system';

import { PluginText } from '../links/plugin-text';

type SummarizedTextProps = { self?: string; summary?: string | null; text: ReactNode };

export function SummarizedText({ self, summary, text }: SummarizedTextProps) {
  const { t } = useLingui();
  const short = summary ? <PluginText self={self}>{summary}</PluginText> : undefined;

  if (!text) {
    return short ? <div>{short}</div> : null;
  }
  return (
    <Expandable moreLabel={t`Show more`} lessLabel={t`Show less`} preview={short}>
      {text}
    </Expandable>
  );
}
