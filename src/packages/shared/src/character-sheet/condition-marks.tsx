import { useLingui } from '@lingui/react/macro';
import { Plus } from 'lucide-react';
import { useRef, useState } from 'react';

import {
  Button,
  ControlSize,
  Popover,
  PopoverContent,
  PopoverTrigger,
  StatusMark,
  Tone,
} from '@lorewyrm/design-system';

import { useCompendiumPeek } from '../compendium/compendium-peek-context';
import { EntryName } from '../links/entry-name';
import { PluginIcon } from '../rule-engine/plugin-icon';
import { useLoadRuleEntries } from '../rule-engine/rule-entries/use-load-rule-entries';
import { MarkList, MarksRoot } from './condition-marks.styled';
import { ConditionOverview } from './condition-overview';
import { type ActiveCondition, type ConditionCatalog, heldConditions } from './use-condition-catalog';
import { missingValue } from './widgets/widget-props';

type ConditionMarksProps = {
  label: string;
  active: readonly ActiveCondition[];
  catalog: ConditionCatalog;
  onChange?: (entryId: string, level: number) => void;
  explains?: boolean;
};

export function ConditionMarks({ label, active, catalog, onChange, explains = false }: ConditionMarksProps) {
  const { t } = useLingui();
  const peek = useCompendiumPeek();
  const [isOpen, setIsOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  useLoadRuleEntries(active.map(({ entryId }) => entryId));
  const held = heldConditions(active, catalog.of);
  const isEmpty = held.length === 0;

  const returnFocus = (event: Event) => {
    event.preventDefault();
    if (document.activeElement === document.body) {
      opener.current?.focus({ preventScroll: true });
    }
  };

  return (
    <MarksRoot>
      {onChange && (
        <Popover open={isOpen} onOpenChange={setIsOpen}>
          <PopoverTrigger asChild>
            <Button ref={opener} size={ControlSize.Medium} aria-label={isEmpty ? undefined : t`Change conditions`}>
              <Plus aria-hidden />
              {isEmpty && t`Add a condition`}
            </Button>
          </PopoverTrigger>
          <PopoverContent aria-label={label} onCloseAutoFocus={returnFocus}>
            <ConditionOverview catalog={catalog} held={held} onChange={onChange} explains={explains} />
          </PopoverContent>
        </Popover>
      )}
      {isEmpty && !onChange && missingValue}
      {!isEmpty && (
        <MarkList aria-label={label}>
          {held.map(({ condition: { id, name, icon, highest }, level, savedId }) => {
            const shown = highest > 1 || level > 1 ? t`${name} ${level}` : name;
            const shared = { tone: Tone.Warning, icon: <PluginIcon icon={icon} /> };
            const mark = peek ? (
              <StatusMark {...shared} actionLabel={t`Details of ${shown}`} onClick={() => peek.open(savedId)}>
                {shown}
              </StatusMark>
            ) : (
              <StatusMark {...shared}>{shown}</StatusMark>
            );
            return (
              <li key={id}>
                {explains ? (
                  <EntryName entryId={savedId} as="label">
                    {mark}
                  </EntryName>
                ) : (
                  mark
                )}
              </li>
            );
          })}
        </MarkList>
      )}
    </MarksRoot>
  );
}
