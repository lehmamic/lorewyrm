import { Plural, useLingui } from '@lingui/react/macro';
import { SearchX } from 'lucide-react';
import { useId } from 'react';
import { graphql, useLazyLoadQuery, usePaginationFragment } from 'react-relay';

import { Button, EmptyState, Heading, HeadingSize, Text, TextColor } from '@lorewyrm/design-system';
import { type Entry, type EntrySection, entrySectionKey } from '@lorewyrm/plugin-api';

import { useCompendiumPeek } from '../../compendium/compendium-peek-context';
import { EntryRarityName } from '../../compendium/entry-rarity';
import { EntryTypeIcon } from '../../compendium/entry-type-icon';
import { entryTypesOfRows, sectionsOfRows, viewsOfRows } from '../../compendium/listed-rows';
import { parseEntryTypeDefinition } from '../../compendium/parse-entry-type-definition';
import { parseJson } from '../../compendium/parse-json';
import { shortTextOf } from '../../compendium/short-text';
import { useEntryFactsLine } from '../../compendium/use-entry-facts-line';
import { useEntryTypeLabels } from '../../compendium/use-entry-type-labels';
import { useSectionLabel } from '../../compendium/use-section-label';
import { useLocale } from '../../i18n/locale-provider';
import { useMeasures } from '../../measures/use-measures';
import { useRefreshLoadedPages } from '../../relay/use-refresh-loaded-pages';
import type { compendiumToolList_query$key } from './__generated__/compendiumToolList_query.graphql';
import type { compendiumToolListPaginationQuery } from './__generated__/compendiumToolListPaginationQuery.graphql';
import type { compendiumToolListQuery } from './__generated__/compendiumToolListQuery.graphql';
import {
  ToolEntryButton,
  ToolEntryList,
  ToolEntryName,
  ToolEntryText,
  ToolEntryType,
} from './compendium-tool-search.styled';

const pageSize = 50;
const maximumRequest = 200;

const entryListFragment = graphql`
  fragment compendiumToolList_query on Query
  @argumentDefinitions(
    systemId: { type: "String!" }
    campaignId: { type: "ID" }
    types: { type: "[String!]" }
    search: { type: "String" }
    locale: { type: "String!" }
    count: { type: "Int", defaultValue: 50 }
    cursor: { type: "String" }
  )
  @refetchable(queryName: "compendiumToolListPaginationQuery") {
    compendiumEntries(
      systemId: $systemId
      campaignId: $campaignId
      types: $types
      search: $search
      locale: $locale
      first: $count
      after: $cursor
      hideUnlisted: true
    ) @connection(key: "compendiumToolList_compendiumEntries") {
      totalCount
      edges {
        node {
          id
          type
          typeDefinition
          name
          language
          description
          tags
          data
          view
          summary
          summaryLanguage
          rarity {
            level
            name
          }
        }
      }
    }
  }
`;

type CompendiumToolListProps = {
  systemId: string;
  campaignId: string | null;
  type: string | null;
  search: string;
};

function EntryList({ query, showType }: { query: compendiumToolList_query$key; showType: boolean }) {
  const { t } = useLingui();
  const { typeLabel } = useEntryTypeLabels();
  const peek = useCompendiumPeek();
  const measures = useMeasures();
  const textId = useId();
  const factsOf = useEntryFactsLine();
  const { data, loadNext, hasNext, isLoadingNext } = usePaginationFragment<
    compendiumToolListPaginationQuery,
    compendiumToolList_query$key
  >(entryListFragment, query);
  const entries = data.compendiumEntries?.edges?.map(({ node }) => node) ?? [];
  const total = data.compendiumEntries?.totalCount ?? entries.length;
  useRefreshLoadedPages({ fragment: entryListFragment, query, loaded: entries.length, pageSize, maximumRequest });
  const sectionLabel = useSectionLabel(entryTypesOfRows(entries));
  const views = viewsOfRows(entries);
  // The list of all types is flat.
  const sections: EntrySection<(typeof entries)[number]>[] = showType
    ? [{ kind: 'all', items: [...entries] }]
    : sectionsOfRows(entries, views);

  const row = (entry: (typeof entries)[number]) => {
    const { id, type, tags, data, name, rarity } = entry;
    const definition = parseEntryTypeDefinition(entry.typeDefinition);
    const short = shortTextOf(entry, measures.text);
    const facts = factsOf({ type, tags: [...tags], data: (parseJson(data) ?? undefined) as Entry['data'] }, views);
    const describedBy = short || facts ? `${textId}-${id}` : undefined;
    return (
      <li key={id}>
        <ToolEntryButton type="button" aria-describedby={describedBy} onClick={() => peek?.open(id)}>
          <EntryTypeIcon type={type} definition={definition} />
          <ToolEntryName>
            <EntryRarityName rarity={rarity}>{name}</EntryRarityName>
            {describedBy && (
              // Why: hidden from the name of the button and read as its description.
              <ToolEntryText id={describedBy} aria-hidden>
                {[facts, short].filter(Boolean).join(' \u00b7 ')}
              </ToolEntryText>
            )}
          </ToolEntryName>
          {showType && <ToolEntryType>{typeLabel(type, definition)}</ToolEntryType>}
        </ToolEntryButton>
      </li>
    );
  };

  return (
    <>
      <Text color={TextColor.Muted} role="status">
        <Plural value={total} one="# entry" other="# entries" />
      </Text>
      {entries.length === 0 ? (
        <EmptyState icon={<SearchX />} title={t`No entries found`} description={t`Try another search or type.`} />
      ) : (
        <ToolEntryList aria-label={t`Compendium entries`}>
          {sections.map((section, index) => {
            const heading = sectionLabel(section);
            const headingId = `${textId}-section-${index}`;
            return heading === null ? (
              section.items.map(row)
            ) : (
              <li key={`${index}:${entrySectionKey(section)}`}>
                <Heading level={3} size={HeadingSize.Small} id={headingId}>
                  {heading}
                </Heading>
                <ToolEntryList aria-labelledby={headingId}>{section.items.map(row)}</ToolEntryList>
              </li>
            );
          })}
        </ToolEntryList>
      )}
      {hasNext && <Button isLoading={isLoadingNext} onClick={() => loadNext(pageSize)}>{t`Load more`}</Button>}
    </>
  );
}

export function CompendiumToolList({ type, search, ...scope }: CompendiumToolListProps) {
  const { locale } = useLocale();
  const data = useLazyLoadQuery<compendiumToolListQuery>(
    graphql`
      query compendiumToolListQuery(
        $systemId: String!
        $campaignId: ID
        $types: [String!]
        $search: String
        $locale: String!
      ) {
        ...compendiumToolList_query
          @arguments(systemId: $systemId, campaignId: $campaignId, types: $types, search: $search, locale: $locale)
      }
    `,
    { ...scope, types: type ? [type] : null, search: search || null, locale },
    { fetchPolicy: 'store-or-network' },
  );

  return <EntryList query={data} showType={type === null} />;
}
