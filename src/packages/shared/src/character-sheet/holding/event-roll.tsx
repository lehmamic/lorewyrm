import { useLingui } from '@lingui/react/macro';
import { Dices } from 'lucide-react';
import { useEffect, useState } from 'react';

import {
  Button,
  ButtonVariant,
  ControlSize,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@lorewyrm/design-system';

import { useLocale } from '../../i18n/locale-provider';
import { useMeasures } from '../../measures/use-measures';
import { rollTable } from '../../roll-tables/rolled-table';
import { openTableOf, type TableEntries } from '../../roll-tables/table-entry';
import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import type { ItemsContent } from '../sheet-content';
import type { SheetPlay } from '../sheet-play';
import { ButtonRow } from './holding.styled';
import { loadEventEntries, turnResultsOf } from './holding-events';
import { setEvent } from './holding-patches';
import { takenTurns } from './holding-state';

type EventRollProps = { tables: readonly string[]; content: ItemsContent; play: SheetPlay };

export function EventRoll({ tables, content, play }: EventRollProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const measures = useMeasures();
  const source = useRuleEntries();
  const [entries, setEntries] = useState<TableEntries | null>(null);
  const wanted = tables.join(' ');
  const [latest] = takenTurns(content.character.play);

  useEffect(() => {
    if (!source || wanted === '') {
      return;
    }
    let active = true;
    loadEventEntries(wanted.split(' '), source, locale).then(
      (loaded) => active && setEntries(loaded),
      () => active && setEntries(null),
    );
    return () => {
      active = false;
    };
  }, [locale, source, wanted]);

  const open = entries ? tables.filter((id) => openTableOf(entries, id)) : [];
  if (!latest || !entries || open.length === 0) {
    return null;
  }
  const { number, turn } = latest;
  const roll = (tableId: string) => {
    const rolled = rollTable(tableId, entries);
    const event = {
      table: rolled.tableId,
      results: turnResultsOf(rolled.results, entries, (id) => source?.find(id)?.entry.name ?? { en: id }),
    };
    const { patch, undoPatch } = setEvent(content.character.play, number, event);
    void play.changeWithUndo({ title: t`Event of turn ${number} rolled`, patch, undoPatch });
  };
  const button = (onClick?: () => void) => (
    <Button
      variant={ButtonVariant.Secondary}
      size={ControlSize.Small}
      iconStart={<Dices aria-hidden />}
      disabled={play.isFrozen}
      onClick={onClick}
    >
      {turn.event ? t`Roll the event again` : t`Roll an event`}
    </Button>
  );

  return (
    <ButtonRow>
      {open.length === 1 ? (
        button(() => roll(open[0]!))
      ) : (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>{button()}</DropdownMenuTrigger>
          <DropdownMenuContent>
            {open.map((id) => (
              <DropdownMenuItem key={id} onSelect={() => roll(id)}>
                {measures.text(entries.get(id)?.name ?? id)}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </ButtonRow>
  );
}
