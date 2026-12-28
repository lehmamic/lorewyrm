import { useLingui } from '@lingui/react/macro';
import { type ReactNode, useId, useRef } from 'react';

import { Checkbox, Heading, HeadingSize } from '@lorewyrm/design-system';

import { AddCombatant } from '../encounters/add-combatant';
import { CombatantQuantity, CombatantSideChoice } from '../encounters/combatant-controls';
import { CombatantControls, CombatantFacts, CombatantItems, CombatantRoot } from '../encounters/combatant-item.styled';
import { type CombatantRow, newCombatantRow, withStableKeys } from '../encounters/combatant-row';
import type { CombatantSide } from '../encounters/combatant-side';
import { EncounterHint, EncounterSection } from '../encounters/encounter-builder.styled';
import { useCombatantKind } from '../encounters/use-combatant-kind';
import type { AddedRow } from './line-up';
import { SideBadge } from './side-badge';
import type { LineUpSources } from './use-line-up-sources';

type LineUpRowProps = {
  row: Omit<CombatantRow, 'id' | 'loot'>;
  isIn: boolean;
  onToggle: (isIn: boolean) => void;
  onQuantity: (quantity: number) => void;
  onSide?: (side: CombatantSide) => void;
};

export function LineUpRow({ row, isIn, onToggle, onQuantity, onSide }: LineUpRowProps) {
  const kindOf = useCombatantKind();
  const { name, npcId, side, quantity } = row;

  return (
    <CombatantRoot aria-label={name}>
      <CombatantFacts>
        <Checkbox
          label={name}
          description={kindOf(row)}
          checked={isIn}
          onCheckedChange={(checked) => onToggle(checked === true)}
        />
        <CombatantControls>
          {!npcId && <CombatantQuantity name={name} quantity={quantity} disabled={!isIn} onChange={onQuantity} />}
          {onSide ? (
            <CombatantSideChoice name={name} side={side} disabled={!isIn} onChange={onSide} />
          ) : (
            <SideBadge side={side} />
          )}
        </CombatantControls>
      </CombatantFacts>
    </CombatantRoot>
  );
}

type LineUpCombatantsProps = {
  sources: LineUpSources;
  takenNpcIds: ReadonlySet<string | null>;
  added: readonly AddedRow[];
  onAddedChange: (update: (current: readonly AddedRow[]) => readonly AddedRow[]) => void;
  emptyText: string;
  prepared?: readonly ReactNode[];
};

export function LineUpCombatants({
  sources: { scope, statblocks, npcs },
  takenNpcIds,
  added,
  onAddedChange,
  emptyText,
  prepared = [],
}: LineUpCombatantsProps) {
  const { t } = useLingui();
  const headingId = useId();
  const addRef = useRef<HTMLButtonElement>(null);
  const patch = (index: number, change: Partial<AddedRow>) =>
    onAddedChange((current) => current.map((row, position) => (position === index ? { ...row, ...change } : row)));

  return (
    <EncounterSection aria-labelledby={headingId}>
      <Heading level={3} size={HeadingSize.Small} id={headingId}>
        {t`Opponents and allies`}
      </Heading>
      {prepared.length + added.length > 0 ? (
        <CombatantItems aria-labelledby={headingId}>
          {prepared}
          {withStableKeys(added).map(({ key, row }, index) => (
            <LineUpRow
              key={key}
              row={row}
              isIn={row.isIn}
              onToggle={(isIn) => patch(index, { isIn })}
              onQuantity={(quantity) => patch(index, { quantity })}
              onSide={(side) => patch(index, { side })}
            />
          ))}
        </CombatantItems>
      ) : (
        <EncounterHint>{emptyText}</EncounterHint>
      )}
      <AddCombatant
        scope={scope}
        statblocks={statblocks}
        npcs={npcs.filter(({ id }) => !takenNpcIds.has(id) && !added.some(({ npcId }) => npcId === id))}
        toggleRef={addRef}
        onAdd={(source) => onAddedChange((current) => [...current, { ...newCombatantRow(source), isIn: true }])}
      />
    </EncounterSection>
  );
}
