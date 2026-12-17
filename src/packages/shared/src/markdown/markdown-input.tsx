import { useLingui } from '@lingui/react/macro';

import { MarkdownField, type MarkdownFieldProps } from '@dm-tool/design-system';

export type MarkdownInputProps = Omit<
  MarkdownFieldProps,
  'writeLabel' | 'previewLabel' | 'modeLabel' | 'emptyPreviewText' | 'hint'
>;

export function MarkdownInput(props: MarkdownInputProps) {
  const { t } = useLingui();

  return (
    <MarkdownField
      writeLabel={t`Write`}
      previewLabel={t`Preview`}
      modeLabel={t`Editor mode`}
      emptyPreviewText={t`Nothing to preview`}
      hint={t`Markdown supported`}
      {...props}
    />
  );
}
