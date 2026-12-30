import { useLingui } from '@lingui/react/macro';
import { BookLock } from 'lucide-react';
import { type ReactNode, useMemo } from 'react';
import { graphql, useFragment } from 'react-relay';

import { Badge, EmptyState, Text, TextColor, TextSize } from '@lorewyrm/design-system';
import type { HazardAnswer } from '@lorewyrm/plugin-api';

import { useLocale } from '../i18n/locale-provider';
import { useImageUrl } from '../images/image-url-context';
import { LinkKind } from '../links/link-kind';
import { LinkScope } from '../links/link-scope';
import { MarkdownText } from '../markdown/markdown-text';
import { parseTheme } from '../plugin-display/parse-theme';
import { PluginDisplay } from '../plugin-display/plugin-display';
import { RollTable } from '../roll-tables/roll-table';
import { parseRollTable } from '../roll-tables/table-entry';
import type {
  compendiumEntryView_entry$data,
  compendiumEntryView_entry$key,
} from './__generated__/compendiumEntryView_entry.graphql';
import {
  EntryFigure,
  EntryImage,
  EntryImageCredit,
  EntryViewGrid,
  EntryViewPart,
} from './compendium-entry-view.styled';
import { EntryBadges, EntryCard } from './entry-card.styled';
import { EntryCompletionNotice } from './entry-completion-notice';
import { EntryContentKind } from './entry-content-kind';
import { EntryFacts } from './entry-facts';
import { EntryRarityBadge } from './entry-rarity';
import { EntryRelations } from './entry-relations';
import { EntryRolls, SettledRolls } from './entry-rolls';
import { parseRolls } from './entry-rolls-data';
import { EntryTypeIcon } from './entry-type-icon';
import { EntryViewArea } from './entry-view-area';
import { MonsterStatblock } from './monster-statblock';
import { parseEntryTypeDefinition } from './parse-entry-type-definition';
import { SpellCard } from './spell-card';
import { type EntryContent, useEntryContent } from './use-entry-content';
import { useEntryTypeLabels } from './use-entry-type-labels';
import { useSourceText } from './use-source-text';

type EntryData = compendiumEntryView_entry$data;

function EntryText({ children, language }: { children: string; language: string }) {
  return children === '' ? null : <MarkdownText language={language}>{children}</MarkdownText>;
}

function EntryBody({ content: { body, ...content }, language }: { content: EntryContent; language: string }) {
  const text = <EntryText language={language}>{body}</EntryText>;

  switch (content.kind) {
    case EntryContentKind.Statblock:
      return (
        <MonsterStatblock {...content} language={language}>
          {text}
        </MonsterStatblock>
      );
    case EntryContentKind.Card:
      return (
        <SpellCard {...content} language={language}>
          {text}
        </SpellCard>
      );
    default:
      return (
        <EntryCard>
          <EntryFacts facts={content.facts} language={language} />
          {text}
        </EntryCard>
      );
  }
}

function EntryPicture({ entry, source }: { entry: EntryData; source: string }) {
  return (
    <EntryFigure>
      <EntryImage src={source} alt={entry.imageAlt ?? ''} loading="lazy" />
      {entry.imageCredit && <EntryImageCredit>{entry.imageCredit}</EntryImageCredit>}
    </EntryFigure>
  );
}

export type CompendiumEntryViewProps = {
  entry: compendiumEntryView_entry$key;
  campaignId: string | null;
  hasSideColumn?: boolean;
  preferredSource?: string | null;
  isShort?: boolean;
  // Shown instead of the values of the entry and of the rolls made with them
  body?: ReactNode;
  settled?: SettledEntry;
};

// What the rule system made of the entry, each part it left out stays as the entry has it.
export type SettledEntry = Pick<HazardAnswer, 'data' | 'rolls' | 'description'> & { pluginId: string };

function withSettled(entry: EntryData, settled: SettledEntry | undefined, locale: string): EntryData {
  if (!settled) {
    return entry;
  }
  const { data, rolls, description } = settled;
  return {
    ...entry,
    ...(data ? { data: JSON.stringify(data) } : {}),
    ...(rolls ? { rolls: JSON.stringify(rolls) } : {}),
    ...(description === undefined ? {} : { description, language: locale }),
  };
}

export function CompendiumEntryView({
  entry: entryKey,
  campaignId,
  hasSideColumn = false,
  preferredSource,
  isShort,
  body,
  settled,
}: CompendiumEntryViewProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { typeLabel } = useEntryTypeLabels();
  const sourceText = useSourceText();
  const imageUrl = useImageUrl();
  const contentOf = useEntryContent();
  const entry = useFragment(
    graphql`
      fragment compendiumEntryView_entry on CompendiumEntry {
        id
        type
        typeDefinition
        description
        language
        restricted
        removed
        sources {
          source
          page
        }
        imageId
        imageCampaignId
        imageUrl
        imageAlt
        imageCredit
        data
        view
        theme
        rolls
        rollTable
        rarity {
          level
          name
        }
        facets {
          key
          label
          values
        }
        relations {
          facet
          label
        }
        completion {
          source
        }
        ...entryRelations_entry
        ...entryCompletionNotice_entry
      }
    `,
    entryKey,
  );
  const theme = useMemo(() => parseTheme(entry.theme), [entry.theme]);

  if (entry.restricted) {
    return (
      <EmptyState
        icon={<BookLock />}
        title={t`This entry is locked`}
        description={t`It comes from a book that is not unlocked in this campaign.`}
      />
    );
  }

  const source = sourceText(entry.sources);
  const typeDefinition = parseEntryTypeDefinition(entry.typeDefinition);
  const picture = entry.imageId ? imageUrl(entry.imageId, entry.imageCampaignId) : entry.imageUrl;
  const shown = withSettled(entry, settled, locale);
  const hasRolls = !body && parseRolls(shown.rolls).length > 0;
  const content = contentOf(shown);
  const rollTable = body ? null : parseRollTable(entry.rollTable);
  const canMoveFacts = content.facts.length > 0 && content.body !== '';
  const preferredSide = picture
    ? EntryViewArea.Picture
    : hasRolls
      ? EntryViewArea.Rolls
      : canMoveFacts
        ? EntryViewArea.Facts
        : undefined;
  const side = hasSideColumn ? preferredSide : undefined;
  const hasFactsBeside = side === EntryViewArea.Facts;

  return (
    <PluginDisplay theme={theme}>
      <LinkScope self={{ kind: LinkKind.Compendium, id: entry.id }}>
        <EntryViewGrid data-side={side}>
          <EntryViewPart $area={EntryViewArea.Badges}>
            <EntryCard>
              <EntryBadges>
                <Badge icon={<EntryTypeIcon type={entry.type} definition={typeDefinition} />}>
                  {typeLabel(entry.type, typeDefinition)}
                </Badge>
                <EntryRarityBadge rarity={entry.rarity} />
                {shown.language !== locale && <Badge>{t`Not translated`}</Badge>}
                {entry.removed && <Badge>{t`No longer in the compendium`}</Badge>}
              </EntryBadges>
              <EntryRelations entry={entry} language={entry.language} campaignId={campaignId} isShort={isShort} />
            </EntryCard>
          </EntryViewPart>
          {picture && (
            <EntryViewPart $area={EntryViewArea.Picture}>
              <EntryPicture entry={entry} source={picture} />
            </EntryViewPart>
          )}
          {hasFactsBeside && (
            <EntryViewPart $area={EntryViewArea.Facts}>
              <EntryFacts
                facts={content.facts}
                language={entry.language}
                isLinked={
                  content.kind === EntryContentKind.Statblock ||
                  (content.kind === EntryContentKind.Card && content.isLinked)
                }
              />
            </EntryViewPart>
          )}
          <EntryViewPart $area={EntryViewArea.Body}>
            {body ?? (
              <EntryBody content={hasFactsBeside ? { ...content, facts: [] } : content} language={shown.language} />
            )}
            {rollTable && (
              <RollTable
                key={entry.id}
                tableId={entry.id}
                campaignId={campaignId}
                shownTable={rollTable}
                isReadOnly={isShort}
              />
            )}
          </EntryViewPart>
          {hasRolls && (
            <EntryViewPart $area={EntryViewArea.Rolls}>
              {settled ? (
                <SettledRolls key={entry.id} pluginId={settled.pluginId} rolls={shown.rolls} campaignId={campaignId} />
              ) : (
                <EntryRolls
                  key={entry.id}
                  entryId={entry.id}
                  rolls={entry.rolls}
                  campaignId={campaignId}
                  preferredSource={preferredSource}
                />
              )}
            </EntryViewPart>
          )}
          {(source || entry.completion) && (
            <EntryViewPart $area={EntryViewArea.Source}>
              <EntryCard>
                {source && (
                  <Text size={TextSize.ExtraSmall} color={TextColor.Muted}>
                    {source}
                  </Text>
                )}
                <EntryCompletionNotice entry={entry} isShort={isShort} />
              </EntryCard>
            </EntryViewPart>
          )}
        </EntryViewGrid>
      </LinkScope>
    </PluginDisplay>
  );
}
