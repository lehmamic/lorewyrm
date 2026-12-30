import { useLingui } from '@lingui/react/macro';
import { Dices } from 'lucide-react';
import { useState } from 'react';

import { Heading, HeadingSize } from '@lorewyrm/design-system';

import { LinkedTableList, LinkedTableRow } from './linked-roll-tables.styled';
import { RollPermission } from './roll-permission';
import { RollControl } from './roll-table.styled';
import { RollTableDialog } from './roll-table-dialog';
import { openTableOf } from './table-entry';
import { useTableEntries } from './use-table-entries';

type TablesProps = { entryIds: readonly string[]; campaignId: string | null };

function Tables({ entryIds, campaignId }: TablesProps) {
  const { t } = useLingui();
  const { entries } = useTableEntries(entryIds, campaignId);
  const [picked, setPicked] = useState<string | null>(null);
  const tables = [
    ...new Map(
      entryIds.flatMap((id) => {
        const entry = entries && openTableOf(entries, id) ? entries.get(id)! : null;
        return entry ? [[entry.id, entry] as const] : [];
      }),
    ).values(),
  ];

  if (tables.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="linked-tables-heading">
      <Heading level={2} size={HeadingSize.Small} id="linked-tables-heading">
        {t`Random tables`}
      </Heading>
      <LinkedTableList>
        {tables.map(({ id, name }) => (
          <LinkedTableRow key={id}>
            {name}
            <RollControl
              iconStart={<Dices aria-hidden />}
              aria-label={t`Roll on ${name}`}
              onClick={() => setPicked(id)}
            >
              {t`Roll`}
            </RollControl>
          </LinkedTableRow>
        ))}
      </LinkedTableList>
      {picked !== null && (
        <RollTableDialog
          isOpen
          onOpenChange={(isOpen) => !isOpen && setPicked(null)}
          campaignId={campaignId}
          source={{ tableId: picked }}
        />
      )}
    </section>
  );
}

// The tables that a text links, for who may roll them.
export function LinkedRollTables({ entryIds, campaignId }: TablesProps) {
  return entryIds.length === 0 ? null : (
    <RollPermission campaignId={campaignId}>
      {(canRoll) => canRoll && <Tables entryIds={entryIds} campaignId={campaignId} />}
    </RollPermission>
  );
}
