import { useLingui } from '@lingui/react/macro';
import { BookLock } from 'lucide-react';
import { graphql, useFragment } from 'react-relay';

import { Badge, EmptyState, Text, TextColor, TextSize } from '@dm-tool/design-system';

import { useLocale } from '../i18n/locale-provider';
import { useImageUrl } from '../images/image-url-context';
import { LinkKind } from '../links/link-kind';
import { LinkScope } from '../links/link-scope';
import { MarkdownText } from '../markdown/markdown-text';
import type {
  compendiumEntryView_entry$data,
  compendiumEntryView_entry$key,
} from './__generated__/compendiumEntryView_entry.graphql';
import { EntryFigure, EntryImage, EntryImageCredit } from './compendium-entry-view.styled';
import { EntryBadges, EntryCard } from './entry-card.styled';
import { EntryContentKind } from './entry-content-kind';
import { EntryFacts } from './entry-facts';
import { EntryRolls } from './entry-rolls';
import { EntryTypeIcon } from './entry-type-icon';
import { MonsterStatblock } from './monster-statblock';
import { SpellCard } from './spell-card';
import { useEntryContent } from './use-entry-content';
import { useEntryTypeLabels } from './use-entry-type-labels';
import { useSourceText } from './use-source-text';

type EntryData = compendiumEntryView_entry$data;

function EntryText({ children }: { children: string }) {
  return children === '' ? null : <MarkdownText>{children}</MarkdownText>;
}

function EntryBody({ entry }: { entry: EntryData }) {
  const contentOf = useEntryContent();
  const { body, ...content } = contentOf(entry);
  const text = <EntryText>{body}</EntryText>;

  switch (content.kind) {
    case EntryContentKind.Monster:
      return <MonsterStatblock {...content}>{text}</MonsterStatblock>;
    case EntryContentKind.Spell:
      return <SpellCard {...content}>{text}</SpellCard>;
    default:
      return (
        <EntryCard>
          <EntryFacts facts={content.facts} />
          {text}
        </EntryCard>
      );
  }
}

function EntryPicture({ entry }: { entry: EntryData }) {
  const imageUrl = useImageUrl();
  const source = entry.imageId ? imageUrl(entry.imageId, entry.imageCampaignId) : entry.imageUrl;

  if (!source) {
    return null;
  }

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
};

export function CompendiumEntryView({ entry: entryKey, campaignId }: CompendiumEntryViewProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { typeLabel } = useEntryTypeLabels();
  const sourceText = useSourceText();
  const entry = useFragment(
    graphql`
      fragment compendiumEntryView_entry on CompendiumEntry {
        id
        type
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
        rolls
        facets {
          key
          label
          values
        }
      }
    `,
    entryKey,
  );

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

  return (
    <LinkScope self={{ kind: LinkKind.Compendium, id: entry.id }}>
      <EntryCard>
        <EntryBadges>
          <Badge icon={<EntryTypeIcon type={entry.type} />}>{typeLabel(entry.type)}</Badge>
          {entry.language !== locale && <Badge>{t`Not translated`}</Badge>}
          {entry.removed && <Badge>{t`No longer in the compendium`}</Badge>}
        </EntryBadges>
        <EntryPicture entry={entry} />
        <EntryBody entry={entry} />
        <EntryRolls key={entry.id} entryId={entry.id} rolls={entry.rolls} campaignId={campaignId} />
        {source && (
          <Text size={TextSize.ExtraSmall} color={TextColor.Muted}>
            {source}
          </Text>
        )}
      </EntryCard>
    </LinkScope>
  );
}
