import { useLingui } from '@lingui/react/macro';

type EntrySource = { readonly source: string; readonly page: number | null | undefined };

export function useSourceText() {
  const { t } = useLingui();

  return (entrySources: readonly EntrySource[]): string | null => {
    const sources = entrySources
      .map(({ source, page }) => (page ? t`${source}, page ${page}` : source))
      .join(' \u00b7 ');
    return sources ? t`Source: ${sources}` : null;
  };
}
