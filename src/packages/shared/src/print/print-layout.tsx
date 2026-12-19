import { Plural, useLingui } from '@lingui/react/macro';
import { ArrowLeft, Printer } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { Alert, Button, ButtonVariant, SegmentedControl, Spinner, Tone, VisuallyHidden } from '@dm-tool/design-system';

import { isLocale, Locale } from '../i18n/locale';
import { useLocale } from '../i18n/locale-provider';
import { LocaleScope } from '../i18n/locale-scope';
import { PageQueryBoundary } from '../pages/page-query-boundary';
import { type PrintDocument, PrintDocumentContext } from './print-document-context';
import { PrintContent, PrintLayoutRoot, PrintNotices, PrintToolbar, PrintToolbarEnd } from './print-layout.styled';

export const printLocaleParameter = 'lang';

type PrintLayoutProps = {
  backTo: string;
  children: ReactNode;
};

export function PrintLayout({ backTo, children }: PrintLayoutProps) {
  const { t } = useLingui();
  const { locale: appLocale } = useLocale();
  const [params, setParams] = useSearchParams();
  const [printed, setPrinted] = useState<PrintDocument | null>(null);
  const requested = params.get(printLocaleParameter);
  const locale = isLocale(requested) ? requested : appLocale;
  const title = printed?.title;
  const lockedCount = printed?.lockedCount ?? 0;

  useEffect(() => {
    if (title === undefined) {
      return;
    }
    const previous = document.title;
    document.title = title;
    return () => {
      document.title = previous;
    };
  }, [title]);

  const changeLocale = (next: string) =>
    setParams(
      (current) => {
        const changed = new URLSearchParams(current);
        changed.set(printLocaleParameter, next);
        return changed;
      },
      { replace: true },
    );

  return (
    <PrintLayoutRoot>
      <PrintToolbar>
        <VisuallyHidden asChild>
          <h1>{t`Print view`}</h1>
        </VisuallyHidden>
        <Button asChild variant={ButtonVariant.Ghost} iconStart={<ArrowLeft aria-hidden />}>
          <Link to={backTo}>{t`Back`}</Link>
        </Button>
        <PrintToolbarEnd>
          <SegmentedControl
            aria-label={t`Language of the print`}
            value={locale}
            onValueChange={changeLocale}
            options={[
              { value: Locale.English, label: 'English' },
              { value: Locale.German, label: 'Deutsch' },
            ]}
          />
          <Button
            variant={ButtonVariant.Primary}
            iconStart={<Printer aria-hidden />}
            disabled={!printed}
            onClick={() => window.print()}
          >
            {t`Print`}
          </Button>
        </PrintToolbarEnd>
      </PrintToolbar>
      {lockedCount > 0 && (
        <PrintNotices>
          <Alert
            tone={Tone.Info}
            title={
              <Plural
                value={lockedCount}
                one="# locked entry is not printed"
                other="# locked entries are not printed"
              />
            }
            description={t`Their books are not unlocked for you here.`}
          />
        </PrintNotices>
      )}
      <PrintDocumentContext value={setPrinted}>
        <PrintContent>
          <LocaleScope locale={locale} fallback={<Spinner label={t`Loading`} />}>
            <PageQueryBoundary>{children}</PageQueryBoundary>
          </LocaleScope>
        </PrintContent>
      </PrintDocumentContext>
    </PrintLayoutRoot>
  );
}
