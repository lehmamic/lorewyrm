import { Plural, useLingui } from '@lingui/react/macro';
import { graphql, useFragment } from 'react-relay';
import { Link } from 'react-router';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  Alert,
  Button,
  ButtonVariant,
  ControlSize,
  SettingsSectionBody,
  Tone,
} from '@lorewyrm/design-system';

import { compendiumEntryPath } from '../routing/app-path';
import type { campaignBookConflicts_campaign$key } from './__generated__/campaignBookConflicts_campaign.graphql';
import { bookSourceOf } from './book-source';
import { ConflictLinks, ConflictList, ConflictRow, ConflictTrigger } from './campaign-book-conflicts.styled';

export function CampaignBookConflicts({ campaign }: { campaign: campaignBookConflicts_campaign$key }) {
  const { t } = useLingui();
  const { id: campaignId, bookConflicts } = useFragment(
    graphql`
      fragment campaignBookConflicts_campaign on Campaign @argumentDefinitions(locale: { type: "String!" }) {
        id
        bookConflicts(locale: $locale) {
          shownBookId
          shownBookName
          replacedBookId
          replacedBookName
          entries {
            entryId
            name
          }
        }
      }
    `,
    campaign,
  );

  if (bookConflicts.length === 0) {
    return null;
  }

  const count = new Set(bookConflicts.flatMap(({ entries }) => entries.map(({ entryId }) => entryId))).size;

  return (
    <SettingsSectionBody>
      <Alert
        tone={Tone.Warning}
        role="status"
        title={
          <Plural
            value={count}
            one="# entry has different rules in two books"
            other="# entries have different rules in two books"
          />
        }
        description={t`The upper book applies. Change the order if you want the other version.`}
      >
        <Accordion type="multiple">
          {bookConflicts.map(({ shownBookId, shownBookName, replacedBookId, replacedBookName, entries }) => {
            const pair = `${shownBookId} ${replacedBookId}`;
            const entryCount = entries.length;

            return (
              <AccordionItem key={pair} value={pair}>
                <ConflictTrigger>{t`${shownBookName} replaces ${replacedBookName} (${entryCount})`}</ConflictTrigger>
                <AccordionContent>
                  <ConflictList>
                    {entries.map(({ entryId, name }) => (
                      <ConflictRow key={entryId}>
                        <span>{name}</span>
                        <ConflictLinks>
                          {[
                            { bookId: shownBookId, bookName: shownBookName },
                            { bookId: replacedBookId, bookName: replacedBookName },
                          ].map(({ bookId, bookName }) => (
                            <Button key={bookId} asChild variant={ButtonVariant.Link} size={ControlSize.Small}>
                              <Link
                                to={compendiumEntryPath(campaignId, entryId, bookSourceOf(bookId))}
                                aria-label={t`${name} in ${bookName}`}
                              >
                                {bookName}
                              </Link>
                            </Button>
                          ))}
                        </ConflictLinks>
                      </ConflictRow>
                    ))}
                  </ConflictList>
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      </Alert>
    </SettingsSectionBody>
  );
}
