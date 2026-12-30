import { useLingui } from '@lingui/react/macro';
import { ListChecks } from 'lucide-react';
import { useState } from 'react';

import { ButtonVariant, Popover, PopoverContent, PopoverTrigger } from '@lorewyrm/design-system';
import type { RollTable } from '@lorewyrm/plugin-api';

import { RollControl, RowChoices, RowRange } from './roll-table.styled';
import type { TableTexts } from './use-table-texts';

type ChooseRowProps = {
  label: string;
  text: string;
  table: RollTable;
  texts: TableTexts;
  onChoose: (rowIndex: number) => void;
};

export function ChooseRow({ label, text, table, texts, onChoose }: ChooseRowProps) {
  const { t } = useLingui();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <RollControl variant={ButtonVariant.Ghost} iconStart={<ListChecks aria-hidden />} aria-label={label}>
          {text}
        </RollControl>
      </PopoverTrigger>
      <PopoverContent align="start" aria-label={label}>
        <RowChoices role="group" aria-label={t`Rows`}>
          {table.rows.map((row, index) => (
            <RollControl
              key={index}
              variant={ButtonVariant.Ghost}
              onClick={() => {
                setIsOpen(false);
                onChoose(index);
              }}
            >
              <RowRange>{texts.range(row)}</RowRange> {texts.row(row)}
            </RollControl>
          ))}
        </RowChoices>
      </PopoverContent>
    </Popover>
  );
}
