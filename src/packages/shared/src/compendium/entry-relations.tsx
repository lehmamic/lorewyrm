import { Plural, useLingui } from '@lingui/react/macro';
import { graphql, useFragment } from 'react-relay';

import {
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionListLayout,
  DescriptionTerm,
} from '@lorewyrm/design-system';

import { useMeasures } from '../measures/use-measures';
import { compendiumPath } from '../routing/app-path';
import { isPlainClick } from '../routing/is-plain-click';
import { useSideToolFrame } from '../side-tools/side-tool-frame';
import type { entryRelations_entry$data, entryRelations_entry$key } from './__generated__/entryRelations_entry.graphql';
import { BookScope, useBookScope } from './book-scope';
import { CompendiumEntryLink } from './compendium-entry-link';
import { EntryPeekButton, EntryTextLink } from './compendium-entry-link.styled';
import { useCompendiumPeek } from './compendium-peek-context';
import { RelationNames } from './entry-relations.styled';
import { compendiumFilterSearch } from './use-compendium-filters';
import { systemSearch } from './use-selected-system';

const shortLimit = 3;

type Relation = entryRelations_entry$data['relations'][number];

type RelationProps = {
  relation: Relation;
  entry: entryRelations_entry$data;
  language?: string;
  campaignId: string | null;
  isShort: boolean;
};

function AllOfRelation({ relation, entry, campaignId }: RelationProps) {
  const { t } = useLingui();
  const { onLeave, staysHere } = useSideToolFrame();
  const bookScope = useBookScope();
  const { list, totalCount: count, label } = relation;

  // Why: the list searches the books of the reader, and a character counts others.
  if (
    !list ||
    staysHere ||
    bookScope === BookScope.OwnCharacter ||
    (!campaignId && bookScope !== BookScope.Reader)
  ) {
    return <Plural value={count} one="# entry" other="# entries" />;
  }
  const filters = { type: list.type, search: '', facets: [{ key: list.facet, values: [list.value] }] };
  const search = campaignId ? compendiumFilterSearch(filters) : systemSearch(entry.systemId, filters);

  return (
    <EntryTextLink
      to={compendiumPath(campaignId, search)}
      aria-label={t`Show all ${count}: ${label}`}
      onClick={(event) => isPlainClick(event) && onLeave?.()}
    >
      {t`Show all ${count}`}
    </EntryTextLink>
  );
}

function RelationValues(props: RelationProps) {
  const { t } = useLingui();
  const measures = useMeasures();
  const peek = useCompendiumPeek();
  const { relation, entry, language, isShort } = props;

  if (relation.list) {
    return <AllOfRelation {...props} />;
  }
  const shown = isShort ? relation.values.slice(0, shortLimit) : relation.values;
  const rest = relation.totalCount - shown.length;
  const label = relation.label;

  return (
    <RelationNames role="list" aria-label={label}>
      {shown.map((value, position) => (
        <li key={value.entryId ?? position}>
          {value.entryId ? (
            <CompendiumEntryLink entryId={value.entryId}>{value.label}</CompendiumEntryLink>
          ) : (
            measures.text(value.label, language)
          )}
        </li>
      ))}
      {rest > 0 && (
        <li>
          {peek ? (
            <EntryPeekButton type="button" aria-label={t`+${rest} more: ${label}`} onClick={() => peek.open(entry.id)}>
              +{rest}
            </EntryPeekButton>
          ) : (
            `+${rest}`
          )}
        </li>
      )}
    </RelationNames>
  );
}

export type EntryRelationsProps = {
  entry: entryRelations_entry$key;
  language?: string;
  campaignId: string | null;
  isShort?: boolean;
};

export function EntryRelations({ entry: entryKey, language, campaignId, isShort = false }: EntryRelationsProps) {
  const entry = useFragment(
    graphql`
      fragment entryRelations_entry on CompendiumEntry {
        id
        systemId
        relations {
          key
          label
          totalCount
          values {
            label
            entryId
          }
          list {
            type
            facet
            value
          }
        }
      }
    `,
    entryKey,
  );
  const relations = isShort ? entry.relations.slice(0, shortLimit) : entry.relations;

  if (relations.length === 0) {
    return null;
  }

  return (
    <DescriptionList layout={DescriptionListLayout.Inline}>
      {relations.map((relation) => (
        <DescriptionItem key={relation.key}>
          <DescriptionTerm>{relation.label}</DescriptionTerm>
          <DescriptionDetails>
            <RelationValues
              relation={relation}
              entry={entry}
              language={language}
              campaignId={campaignId}
              isShort={isShort}
            />
          </DescriptionDetails>
        </DescriptionItem>
      ))}
    </DescriptionList>
  );
}
