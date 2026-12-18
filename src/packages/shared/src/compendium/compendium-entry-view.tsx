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
import type { EntryFact } from './entry-fact';
import { EntryFacts } from './entry-facts';
import { EntryRolls } from './entry-rolls';
import { EntryType } from './entry-type';
import { EntryTypeIcon } from './entry-type-icon';
import { formatModifier } from './format-modifier';
import { MonsterStatblock } from './monster-statblock';
import { type MonsterData, parseMonsterData } from './parse-monster-data';
import { parseSpellData, type SpellData } from './parse-spell-data';
import { SpellCard } from './spell-card';
import { splitDescription } from './split-description';
import { useEntryTypeLabels } from './use-entry-type-labels';

type EntryData = compendiumEntryView_entry$data;

function facetFacts(entry: EntryData): EntryFact[] {
  return entry.facets.map((facet) => ({ label: facet.label, value: facet.values.join(', ') }));
}

function useDataFacts() {
  const { t } = useLingui();
  const present = (facts: Array<[string, string | number | null]>): EntryFact[] =>
    facts.flatMap(([label, value]) => (value === null ? [] : [{ label, value: String(value) }]));

  return {
    monsterFacts: (monster: MonsterData) =>
      present([
        [t`Armor class`, monster.armorClass],
        [t`Initiative`, monster.initiative === null ? null : formatModifier(monster.initiative)],
        [
          t`Hit points`,
          monster.hitPoints !== null && monster.hitDice
            ? `${monster.hitPoints} (${monster.hitDice})`
            : monster.hitPoints,
        ],
        [t`Challenge rating`, monster.challengeRating],
        [t`Experience points`, monster.experience],
      ]),
    spellFacts: (spell: SpellData) =>
      present([
        [t`Casting time`, spell.castingTime],
        [t`Range`, spell.range],
        [t`Components`, spell.components],
        [t`Duration`, spell.duration],
      ]),
  };
}

function EntryText({ children }: { children: string }) {
  return children === '' ? null : <MarkdownText>{children}</MarkdownText>;
}

function EntryBody({ entry }: { entry: EntryData }) {
  const { monsterFacts, spellFacts } = useDataFacts();
  const description = entry.description ?? '';
  const monster = entry.type === EntryType.Monster ? parseMonsterData(entry.data) : null;
  const spell = entry.type === EntryType.Spell ? parseSpellData(entry.data) : null;

  if (monster) {
    const { subtitle, facts, body } = splitDescription(description, { dropTables: monster.abilities.length > 0 });

    return (
      <MonsterStatblock
        subtitle={subtitle}
        facts={facts.length > 0 ? facts : monsterFacts(monster)}
        abilities={monster.abilities}
      >
        <EntryText>{body}</EntryText>
      </MonsterStatblock>
    );
  }

  if (spell) {
    const { subtitle, facts, body } = splitDescription(description, { dropTables: false });

    return (
      <SpellCard
        subtitle={subtitle}
        facts={facts.length > 0 ? facts : [...facetFacts(entry), ...spellFacts(spell)]}
        isConcentration={spell.isConcentration}
        isRitual={spell.isRitual}
      >
        <EntryText>{body}</EntryText>
      </SpellCard>
    );
  }

  return (
    <EntryCard>
      <EntryFacts facts={facetFacts(entry)} />
      <EntryText>{description}</EntryText>
    </EntryCard>
  );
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

  const sources = entry.sources
    .map(({ source, page }) => (page ? t`${source}, page ${page}` : source))
    .join(' \u00b7 ');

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
        {sources && (
          <Text size={TextSize.ExtraSmall} color={TextColor.Muted}>
            {t`Source: ${sources}`}
          </Text>
        )}
      </EntryCard>
    </LinkScope>
  );
}
