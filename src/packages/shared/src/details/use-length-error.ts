import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';

export function useLengthError() {
  const { t } = useLingui();

  return (text: string, maxLength: number | undefined): string | undefined => {
    const excess = maxLength === undefined ? 0 : text.length - maxLength;
    return excess > 0
      ? t`${plural(excess, { one: '# character too long', other: '# characters too long' })}`
      : undefined;
  };
}
