import { useLingui } from '@lingui/react/macro';
import { PanelRightOpen } from 'lucide-react';
import type { MouseEvent } from 'react';
import { graphql, useFragment } from 'react-relay';
import { Link } from 'react-router';

import {
  ControlSize,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  VisuallyHidden,
} from '@lorewyrm/design-system';

import { useMeasures } from '../measures/use-measures';
import { compendiumEntryPath } from '../routing/app-path';
import type { compendiumEntryTable_entry$key } from './__generated__/compendiumEntryTable_entry.graphql';
import { EntryNameCell, EntryNameLink } from './compendium-entry-table.styled';
import { useCompendiumPeek } from './compendium-peek-context';
import { EntryRarityBadge, EntryRarityName } from './entry-rarity';
import { useEntryTypeLabels } from './use-entry-type-labels';

type RowProps = {
  entry: compendiumEntryTable_entry$key;
  campaignId: string | null;
  showType: boolean;
};

function EntryRow({ entry: entryKey, campaignId, showType }: RowProps) {
  const { t } = useLingui();
  const peek = useCompendiumPeek();
  const measures = useMeasures();
  const { typeLabel } = useEntryTypeLabels();
  const entry = useFragment(
    graphql`
      fragment compendiumEntryTable_entry on CompendiumEntry {
        id
        type
        name
        language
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

  const openPeek = (event: MouseEvent<HTMLTableRowElement>) => {
    if (!(event.target as HTMLElement).closest('a, button')) {
      peek?.open(entry.id);
    }
  };

  return (
    <TableRow interactive onClick={openPeek}>
      <TableCell>
        <EntryNameCell>
          <EntryNameLink>
            <Link to={compendiumEntryPath(campaignId, entry.id)}>
              <EntryRarityName rarity={entry.rarity}>{name}</EntryRarityName>
            </Link>
          </EntryNameLink>
          <EntryRarityBadge rarity={entry.rarity} />
        </EntryNameCell>
      </TableCell>
      {showType && <TableCell>{typeLabel(entry.type)}</TableCell>}
      <TableCell>
        {entry.facets
          .map((facet) => facet.values.map((value) => measures.text(value, entry.language)).join(', '))
          .join(' \u00b7 ')}
      </TableCell>
      <TableCell numeric>
        <IconButton
          label={t`Peek at ${name}`}
          icon={<PanelRightOpen aria-hidden />}
          size={ControlSize.Small}
          tooltip={false}
          onClick={() => peek?.open(entry.id)}
        />
      </TableCell>
    </TableRow>
  );
}

export type CompendiumEntryTableProps = {
  entries: ReadonlyArray<compendiumEntryTable_entry$key & { readonly id: string }>;
  campaignId: string | null;
  showType: boolean;
};

export function CompendiumEntryTable({ entries, campaignId, showType }: CompendiumEntryTableProps) {
  const { t } = useLingui();

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t`Name`}</TableHead>
          {showType && <TableHead>{t`Type`}</TableHead>}
          <TableHead>{t`Details`}</TableHead>
          <TableHead>
            <VisuallyHidden>{t`Peek`}</VisuallyHidden>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((entry) => (
          <EntryRow key={entry.id} entry={entry} campaignId={campaignId} showType={showType} />
        ))}
      </TableBody>
    </Table>
  );
}
