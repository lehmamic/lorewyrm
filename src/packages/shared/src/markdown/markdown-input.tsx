import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';

import { MarkdownField, type MarkdownFieldProps } from '@lorewyrm/design-system';

import { useReferenceCompletion } from '../links/use-reference-completion';
import { MarkdownText } from './markdown-text';

export type MarkdownInputProps = Omit<
  MarkdownFieldProps,
  'writeLabel' | 'previewLabel' | 'modeLabel' | 'emptyPreviewText' | 'hint'
> & { language?: string };

export function MarkdownInput({ extensions, language, ...props }: MarkdownInputProps) {
  const { t } = useLingui();
  const completion = useReferenceCompletion();
  const allExtensions = useMemo(() => (extensions ? [completion, extensions] : completion), [completion, extensions]);

  return (
    <MarkdownField
      writeLabel={t`Write`}
      previewLabel={t`Preview`}
      modeLabel={t`Editor mode`}
      emptyPreviewText={t`Nothing to preview`}
      hint={t`Markdown supported`}
      renderPreview={(value) => <MarkdownText language={language}>{value}</MarkdownText>}
      extensions={allExtensions}
      {...props}
    />
  );
}
