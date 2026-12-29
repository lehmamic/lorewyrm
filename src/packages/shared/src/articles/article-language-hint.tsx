import { useLingui } from '@lingui/react/macro';
import { Languages } from 'lucide-react';

import { useLocale } from '../i18n/locale-provider';
import { useLanguageName } from '../i18n/use-language-name';
import { LanguageHint } from './article-view.styled';

type ArticleLanguageHintProps = { language?: string | null; languages?: readonly string[] | null };

// The `lang` of the shown texts, when it is not that of the page.
export function useTextLanguage(language: string | null | undefined): string | undefined {
  const { locale } = useLocale();

  return language && language !== locale ? language : undefined;
}

export function ArticleLanguageHint({ language, languages }: ArticleLanguageHintProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const languageName = useLanguageName();

  // A text in the reader's language is on its way while the page still shows the former one.
  if (!language || language === locale || languages?.includes(locale)) {
    return null;
  }
  const wanted = languageName(locale);
  const shown = languageName(language);

  return (
    <LanguageHint role="note">
      <Languages aria-hidden />
      {t`Not available in ${wanted}. Shown in ${shown}.`}
    </LanguageHint>
  );
}
