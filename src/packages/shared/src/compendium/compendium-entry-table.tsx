import { useLingui } from '@lingui/react/macro';
import { PanelRightOpen } from 'lucide-react';
import { type MouseEvent, useMemo } from 'react';
import { graphql, useFragment } from 'react-relay';
import { Link } from 'react-router';

import { ControlSize, IconButton, Table, TableHead, TableRow, VisuallyHidden } from '@lorewyrm/design-system';
import { type Entry, type EntrySection, entrySectionKey, type EntryViews } from '@lorewyrm/plugin-api';

import { useMeasures } from '../measures/use-measures';
import { compendiumEntryPath } from '../routing/app-path';
import type { compendiumEntryTable_entry$key } from './__generated__/compendiumEntryTable_entry.graphql';
import {
  EntryNameCell,
  EntryNameLink,
  EntrySectionHead,
  EntrySectionRow,
  EntryShortText,
  EntryTableArea,
  EntryTableBody,
  EntryTableCell,
  EntryTableHead,
  EntryTableRow,
  EntryTypeName,
} from './compendium-entry-table.styled';
import { useCompendiumPeek } from './compendium-peek-context';
import { EntryRarityBadge, EntryRarityName } from './entry-rarity';
import { EntryTypeIcon } from './entry-type-icon';
import { entryTypesOfRows, type ListedRow, sectionsOfRows, viewsOfRows } from './listed-rows';
import { parseEntryTypeDefinition } from './parse-entry-type-definition';
import { parseJson } from './parse-json';
import { shortTextOf } from './short-text';
import { useEntryFactsLine } from './use-entry-facts-line';
import { useEntryTypeLabels } from './use-entry-type-labels';
import { useSectionLabel } from './use-section-label';

export type MainFacet = { readonly key: string; readonly label: string };

type RowProps = {
  entry: compendiumEntryTable_entry$key;
  campaignId: string | null;
  showType: boolean;
  mainFacet: MainFacet | null;
  views: EntryViews;
};

function EntryRow({ entry: entryKey, campaignId, showType, mainFacet, views }: RowProps) {
  const { t } = useLingui();
  const peek = useCompendiumPeek();
  const measures = useMeasures();
  const { typeLabel } = useEntryTypeLabels();
  const factsOf = useEntryFactsLine();
  const entry = useFragment(
    graphql`
      fragment compendiumEntryTable_entry on CompendiumEntry {
        id
        type
        typeDefinition
        name
        language
        description
        tags
        data
        summary
        summaryLanguage
        rarity {
          level
          name
        }
        facets {
          key
          values
        }
      }
    `,
    entryKey,
  );
  const name = entry.name;
  const valuesOf = (values: readonly string[]) =>
    values.map((value) => measures.text(value, entry.language)).join(', ');
  const short = shortTextOf(entry, measures.text);
  const typeDefinition = parseEntryTypeDefinition(entry.typeDefinition);
  const view = Object.hasOwn(views, entry.type) ? views[entry.type] : undefined;
  const facets = entry.facets.filter(({ values }) => values.length > 0);
  // A facet shows the label of its value, a fact of the same value only the value.
  const shownByFacet = (view?.facts ?? []).filter(({ id, path }) =>
    facets.some(({ key }) => key === id || key === path),
  );
  const listed = {
    type: entry.type,
    tags: [...entry.tags],
    data: (parseJson(entry.data) ?? undefined) as Entry['data'],
  };
  const details = [
    factsOf(listed, views, new Set(shownByFacet.map(({ id }) => id))),
    ...facets.filter(({ key }) => key !== mainFacet?.key).map((facet) => valuesOf(facet.values)),
  ]
    .filter(Boolean)
    .join(' \u00b7 ');

  const openPeek = (event: MouseEvent<HTMLTableRowElement>) => {
    if (!(event.target as HTMLElement).closest('a, button')) {
      peek?.open(entry.id);
    }
  };

  return (
    <EntryTableRow interactive onClick={openPeek}>
      <EntryTableCell data-column="name">
        <EntryNameCell>
          <EntryNameLink>
            <Link to={compendiumEntryPath(campaignId, entry.id)}>
              <EntryRarityName rarity={entry.rarity}>{name}</EntryRarityName>
            </Link>
          </EntryNameLink>
          <EntryRarityBadge rarity={entry.rarity} />
        </EntryNameCell>
        {short && <EntryShortText>{short}</EntryShortText>}
      </EntryTableCell>
      {showType && (
        <EntryTableCell data-column="type">
          <EntryTypeName>
            <EntryTypeIcon type={entry.type} definition={typeDefinition} />
            {typeLabel(entry.type, typeDefinition)}
          </EntryTypeName>
        </EntryTableCell>
      )}
      {mainFacet && (
        <EntryTableCell data-column="main">
          {valuesOf(entry.facets.find(({ key }) => key === mainFacet.key)?.values ?? [])}
        </EntryTableCell>
      )}
      <EntryTableCell data-column="details">{details}</EntryTableCell>
      <EntryTableCell data-column="peek" numeric>
        <IconButton
          label={t`Peek at ${name}`}
          icon={<PanelRightOpen aria-hidden />}
          size={ControlSize.Small}
          tooltip={false}
          onClick={() => peek?.open(entry.id)}
        />
      </EntryTableCell>
    </EntryTableRow>
  );
}

type TableEntry = compendiumEntryTable_entry$key & { readonly id: string } & ListedRow;

export type CompendiumEntryTableProps = {
  entries: readonly TableEntry[];
  campaignId: string | null;
  showType: boolean;
  mainFacet: MainFacet | null;
};

export function CompendiumEntryTable({ entries, campaignId, showType, mainFacet }: CompendiumEntryTableProps) {
  const { t } = useLingui();
  const sectionLabel = useSectionLabel(entryTypesOfRows(entries));
  const views = useMemo(() => viewsOfRows(entries), [entries]);
  // The list of all types is flat.
  const sections: EntrySection<TableEntry>[] = showType
    ? [{ kind: 'all', items: [...entries] }]
    : sectionsOfRows(entries, views);
  const columns = 3 + Number(showType) + Number(mainFacet !== null);

  return (
    <EntryTableArea>
      <Table>
        <EntryTableHead>
          <TableRow>
            <TableHead>{t`Name`}</TableHead>
            {showType && <TableHead>{t`Type`}</TableHead>}
            {mainFacet && <TableHead>{mainFacet.label}</TableHead>}
            <TableHead>{t`Details`}</TableHead>
            <TableHead>
              <VisuallyHidden>{t`Peek`}</VisuallyHidden>
            </TableHead>
          </TableRow>
        </EntryTableHead>
        {sections.map((section, index) => {
          const heading = sectionLabel(section);
          return (
            <EntryTableBody key={`${index}:${entrySectionKey(section)}`}>
              {heading !== null && (
                <EntrySectionRow>
                  <EntrySectionHead scope="rowgroup" colSpan={columns}>
                    {heading}
                  </EntrySectionHead>
                </EntrySectionRow>
              )}
              {section.items.map((entry) => (
                <EntryRow
                  key={entry.id}
                  entry={entry}
                  campaignId={campaignId}
                  showType={showType}
                  mainFacet={mainFacet}
                  views={views}
                />
              ))}
            </EntryTableBody>
          );
        })}
      </Table>
    </EntryTableArea>
  );
}
