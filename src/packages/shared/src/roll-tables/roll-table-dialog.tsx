import { useLingui } from '@lingui/react/macro';
import { ArrowLeft } from 'lucide-react';
import { useRef, useState } from 'react';

import {
  ButtonVariant,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogSize,
  DialogTitle,
} from '@lorewyrm/design-system';

import { DialogDetails } from '../characters/dialog-details';
import type { LootTargets } from './loot-target';
import { RollTable } from './roll-table';
import { RollControl, RollControls } from './roll-table.styled';
import { TableSearch } from './table-search';

// One table, or a search among those of the rule system.
export type TableSource = { tableId: string } | { systemId: string };

type RollTableDialogProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  campaignId: string | null;
  source: TableSource;
  targets?: LootTargets;
};

type DialogTableProps = Omit<RollTableDialogProps, 'isOpen' | 'onOpenChange'> & { onHandedOver: () => void };

function DialogTable({ campaignId, source, targets, onHandedOver }: DialogTableProps) {
  const { t } = useLingui();
  const [picked, setPicked] = useState<string | null>(null);
  const tableId = 'tableId' in source ? source.tableId : picked;

  if (tableId === null) {
    return campaignId && 'systemId' in source ? (
      <TableSearch campaignId={campaignId} systemId={source.systemId} onPick={setPicked} />
    ) : null;
  }

  return (
    <>
      {'systemId' in source && (
        <RollControls>
          <RollControl
            variant={ButtonVariant.Ghost}
            iconStart={<ArrowLeft aria-hidden />}
            onClick={() => setPicked(null)}
          >
            {t`Choose another table`}
          </RollControl>
        </RollControls>
      )}
      <DialogDetails>
        <RollTable
          key={tableId}
          tableId={tableId}
          campaignId={campaignId}
          targets={targets}
          onHandedOver={onHandedOver}
        />
      </DialogDetails>
    </>
  );
}

export function RollTableDialog({ isOpen, onOpenChange, ...content }: RollTableDialogProps) {
  const { t } = useLingui();
  const opener = useRef<Element | null>(null);

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent
        size={DialogSize.Large}
        closeLabel={t`Close`}
        onOpenAutoFocus={() => {
          opener.current = document.activeElement;
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (opener.current instanceof HTMLElement) {
            opener.current.focus({ preventScroll: true });
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>{t`Roll a table`}</DialogTitle>
          <DialogDescription>{t`Only you see the result.`}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          {/* Closes, so that the toast with its undo is in reach */}
          <DialogTable {...content} onHandedOver={() => onOpenChange(false)} />
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
