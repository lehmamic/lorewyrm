import { useLingui } from '@lingui/react/macro';
import { BookLock } from 'lucide-react';
import { graphql, useFragment } from 'react-relay';

import { PrintCardGrid, PrintCardSize, PrintPaper, Spinner } from '@lorewyrm/design-system';
import { type Entry, entrySections, type EntryViews, type LocalizedText, type Theme } from '@lorewyrm/plugin-api';

import { EntryContentKind } from '../../compendium/entry-content-kind';
import { parseJson } from '../../compendium/parse-json';
import { useEntryContent } from '../../compendium/use-entry-content';
import { useSourceText } from '../../compendium/use-source-text';
import { useLocale } from '../../i18n/locale-provider';
import { useMeasures } from '../../measures/use-measures';
import { PluginDisplay } from '../../plugin-display/plugin-display';
import { PluginDisplaySurface } from '../../plugin-display/plugin-display-surface';
import { useLocalize } from '../../rule-engine/use-localize';
import { PrintReady } from '../print-document-context';
import { usePrintFormat } from '../print-format-context';
import { PrintMessage } from '../print-message';
import { useFontsReady } from '../use-fonts-ready';
import type { printEntryCards_entries$key } from './__generated__/printEntryCards_entries.graphql';
import { CardsAttribution } from './cards-attribution';
import { PrintCardsRoot } from './print-card-content.styled';
import { PrintMonsterCard } from './print-monster-card';
import { PrintSpellCard } from './print-spell-card';

type PrintEntryCardsProps = {
  entries: printEntryCards_entries$key;
  title: string;
  requestedCount: number;
  packEntries?: readonly Entry[];
  packViews?: EntryViews;
  attribution: LocalizedText | null | undefined;
  theme: Theme | null | undefined;
};

export function PrintEntryCards({
  entries: entriesKey,
  title,
  requestedCount,
  packEntries = [],
  packViews,
  attribution,
  theme,
}: PrintEntryCardsProps) {
  const { t } = useLingui();
  const format = usePrintFormat();
  const { locale } = useLocale();
  const localize = useLocalize();
  const contentOf = useEntryContent();
  const measures = useMeasures();
  const sourceText = useSourceText();
  const areFontsReady = useFontsReady(theme?.headingFont);
  const entries = useFragment(
    graphql`
      fragment printEntryCards_entries on CompendiumEntry @relay(plural: true) {
        id
        type
        name
        description
        language
        restricted
        tags
        sources {
          source
          page
        }
        data
        view
        facets {
          key
          label
          values
        }
        relations {
          facet
          label
          totalCount
          values {
            label
            entryId
          }
        }
      }
    `,
    entriesKey,
  );
  const known = new Set(entries.map(({ id }) => id));
  const fromPack = packEntries
    .filter(({ id }) => !known.has(id))
    .map(({ id, type, tags, name, description, data }) => ({
      id,
      type,
      tags: tags ?? [],
      name: localize(name),
      description: description ? localize(description) : null,
      data: data ? JSON.stringify(data) : null,
      view: packViews?.[type] ? JSON.stringify(packViews[type]) : null,
      facets: [],
      relations: [],
      sources: [],
    }));
  const cards = [...entries.filter(({ restricted }) => !restricted), ...fromPack].map((entry) => {
    const content = contentOf(entry);
    const language = 'language' in entry ? entry.language : undefined;
    const related = entry.relations.map(({ label, totalCount, values }) => ({
      label,
      value:
        values.length === 0
          ? String(totalCount)
          : values.map((value) => (value.entryId ? value.label : measures.text(value.label, language))).join(', '),
    }));
    return {
      entry,
      content: { ...content, facts: [...related, ...content.facts] },
      source: sourceText(entry.sources),
    };
  });
  // The order of the list the cards are printed from.
  const open = entrySections(cards, {
    entryOf: ({ entry }) => ({
      id: entry.id,
      type: entry.type,
      tags: [...entry.tags],
      data: (parseJson(entry.data) ?? undefined) as Entry['data'],
    }),
    types: cards.map(({ entry }) => entry.type),
    views: packViews,
    compareNames: (left, right) => left.entry.name.localeCompare(right.entry.name, locale),
  }).flatMap((section) => section.items);
  const lockedNames = entries
    .filter(({ restricted }) => restricted)
    .map(({ name }) => name)
    .sort((left, right) => left.localeCompare(right, locale))
    .join(', ');

  if (open.length === 0) {
    return (
      <PrintMessage
        icon={<BookLock />}
        title={requestedCount > 1 ? t`All these entries are locked` : t`This entry is locked`}
        description={
          <>
            {requestedCount > 1
              ? t`They come from books that are not unlocked for you here.`
              : t`It comes from a book that is not unlocked in this campaign.`}
            {lockedNames && <br />}
            {lockedNames}
          </>
        }
      />
    );
  }
  if (!areFontsReady) {
    return <Spinner label={t`Loading`} />;
  }

  const spells = open.flatMap(({ entry, content, source }) =>
    content.kind === EntryContentKind.Card
      ? [<PrintSpellCard key={entry.id} title={entry.name} content={content} source={source} />]
      : [],
  );
  const others = open.flatMap(({ entry, content, source }) =>
    content.kind === EntryContentKind.Card
      ? []
      : [
          <PrintMonsterCard
            key={entry.id}
            title={entry.name}
            subtitle={content.subtitle}
            facts={content.facts}
            badges={content.kind === EntryContentKind.Statblock ? content.badges : []}
            abilities={content.kind === EntryContentKind.Statblock ? content.abilities : []}
            sections={[{ id: entry.id, text: content.body }]}
            source={source}
          />,
        ],
  );

  return (
    <PluginDisplay theme={theme} surface={PluginDisplaySurface.Print}>
      <PrintPaper format={format}>
        <PrintCardsRoot>
          {spells.length > 0 && <PrintCardGrid>{spells}</PrintCardGrid>}
          {others.length > 0 && <PrintCardGrid size={PrintCardSize.Wide}>{others}</PrintCardGrid>}
          <CardsAttribution text={attribution} />
        </PrintCardsRoot>
        <PrintReady title={title} lockedCount={requestedCount - open.length} lockedNames={lockedNames} />
      </PrintPaper>
    </PluginDisplay>
  );
}
