import { useLingui } from '@lingui/react/macro';
import { graphql, useFragment } from 'react-relay';

import { LicenseLink } from '../books/license-link';
import { useLocale } from '../i18n/locale-provider';
import type { entryCompletionNotice_entry$key } from './__generated__/entryCompletionNotice_entry.graphql';
import { CompletionAttribution, CompletionNotice } from './entry-completion-notice.styled';

const rulePart = /^(?:data|choices|grants|rolls|progression|prerequisites|params|capacity|contents)(?:\.|$)/;

export type EntryCompletionNoticeProps = { entry: entryCompletionNotice_entry$key; isShort?: boolean };

export function EntryCompletionNotice({ entry: entryKey, isShort = false }: EntryCompletionNoticeProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { completion, language } = useFragment(
    graphql`
      fragment entryCompletionNotice_entry on CompendiumEntry {
        language
        completion {
          source
          page
          parts
          credit {
            name
            license
            attribution
          }
        }
      }
    `,
    entryKey,
  );

  if (!completion) {
    return null;
  }

  const { credit, page, parts } = completion;
  const shown = [
    parts.includes(`name.${locale}`) && t`Name`,
    parts.includes(`description.${language}`) && t`Description`,
    parts.includes('image') && t`Image`,
    parts.some((part) => rulePart.test(part)) && t`Rule values`,
  ].filter((label) => label !== false);

  if (shown.length === 0) {
    return null;
  }

  const name = credit?.name ?? completion.source;
  const source = page ? t`${name}, page ${page}` : name;
  const list = shown.join(', ');

  return (
    <CompletionNotice aria-label={t`Added from the SRD`}>
      <p>
        {t`Not in the book, from ${source}: ${list}`}
        {credit?.license && (
          <>
            {' \u00b7 '}
            <LicenseLink license={credit.license} />
          </>
        )}
      </p>
      {credit?.attribution && !isShort && <CompletionAttribution>{credit.attribution}</CompletionAttribution>}
    </CompletionNotice>
  );
}
