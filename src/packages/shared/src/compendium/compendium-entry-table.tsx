import { useLingui } from '@lingui/react/macro';
import { PanelRightOpen } from 'lucide-react';
import type { MouseEvent } from 'react';
import { graphql, useFragment } from 'react-relay';
import { Link } from 'react-router';

import { ControlSize, IconButton, Table, TableHead, TableRow, VisuallyHidden } from '@lorewyrm/design-system';

import { useMeasures } from '../measures/use-measures';
import { compendiumEntryPath } from '../routing/app-path';
import type { compendiumEntryTable_entry$key } from './__generated__/compendiumEntryTable_entry.graphql';
import {
  EntryNameCell,
  EntryNameLink,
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
import { parseEntryTypeDefinition } from './parse-entry-type-definition';
import { shortTextOf } from './short-text';
import { useEntryTypeLabels } from './use-entry-type-labels';

export type MainFacet = { readonly key: string; readonly label: string };

type RowProps = {
  entry: compendiumEntryTable_entry$key;
  campaignId: string | null;
  showType: boolean;
  mainFacet: MainFacet | null;
};

function EntryRow({ entry: entryKey, campaignId, showType, mainFacet }: RowProps) {
  const { t } = useLingui();
  const peek = useCompendiumPeek();
  const measures = useMeasures();
  const { typeLabel } = useEntryTypeLabels();
  const entry = useFragment(
    graphql`
      fragment compendiumEntryTable_entry on CompendiumEntry {
        id
        type
        typeDefinition
        name
        language
        description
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
      <EntryTableCell data-column="details">
        {entry.facets
          .filter(({ key }) => key !== mainFacet?.key)
          .map((facet) => valuesOf(facet.values))
          .join(' \u00b7 ')}
      </EntryTableCell>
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

export type CompendiumEntryTableProps = {
  entries: ReadonlyArray<compendiumEntryTable_entry$key & { readonly id: string }>;
  campaignId: string | null;
  showType: boolean;
  mainFacet: MainFacet | null;
};

export function CompendiumEntryTable({ entries, campaignId, showType, mainFacet }: CompendiumEntryTableProps) {
  const { t } = useLingui();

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
        <EntryTableBody>
          {entries.map((entry) => (
            <EntryRow key={entry.id} entry={entry} campaignId={campaignId} showType={showType} mainFacet={mainFacet} />
          ))}
        </EntryTableBody>
      </Table>
    </EntryTableArea>
  );
}
