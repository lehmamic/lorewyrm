import { useLingui } from '@lingui/react/macro';

import { TagInput } from '@lorewyrm/design-system';

const maximumAliases = 20;

export type AliasInputProps = {
  value: readonly string[];
  onChange: (aliases: string[]) => void;
  maxLength: number;
};

export function AliasInput({ value, onChange, maxLength }: AliasInputProps) {
  const { t } = useLingui();

  return (
    <TagInput
      value={value}
      onChange={onChange}
      removeLabel={(alias) => t`Remove ${alias}`}
      placeholder={t`Type a name and press Enter`}
      maxCount={maximumAliases}
      maxLength={maxLength}
    />
  );
}
