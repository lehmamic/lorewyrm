import { useLingui } from '@lingui/react/macro';
import { CircleCheck } from 'lucide-react';
import { useMemo, useRef } from 'react';

import { Checkbox, Text, TextColor, TextElement, TextSize } from '@lorewyrm/design-system';

import { EntryRarityBadge } from '../compendium/entry-rarity';
import type { EntryLabel } from '../compendium/use-entry-names';
import { useLocale } from '../i18n/locale-provider';
import { findAllDice, formatDice, rollExpression, withRolls } from '../loot/dice-expression';
import { countedName } from '../loot/loot-item';
import { LootLink } from '../loot/loot-list';
import { RollLootButton } from '../loot/loot-roll';
import {
  groupedBy,
  isRolled,
  type LootLine as Line,
  type LootMark,
  type LootUnit,
  markOf,
  originText,
  rollTotals,
} from './fight-loot';
import {
  LootActions,
  LootCheck,
  LootCount,
  LootFacts,
  LootHandedOut,
  LootLineRoot,
  LootResult,
  LootTitle,
} from './fight-loot.styled';
import { GiveLootPopover } from './give-loot-popover';
import type { LootGift, LootRecipient } from './use-give-loot';

const maxItemName = 200;

type LootLineProps = {
  line: Line;
  label: EntryLabel | undefined;
  recipients: readonly LootRecipient[] | null;
  nameOf: (characterId: string) => string;
  onMark: (marks: readonly LootMark[]) => void;
  onTakeBack: (units: readonly LootUnit[], what: string) => void;
  onGive: (gift: LootGift) => void;
};

export function LootLine({
  line: { entryId, text, count, units },
  label,
  recipients,
  nameOf,
  onMark,
  onTakeBack,
  onGive,
}: LootLineProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const checkRef = useRef<HTMLSpanElement>(null);
  const dice = useMemo(() => findAllDice(text ?? '').map((found) => found.dice), [text]);
  const itemName = text ?? label?.name ?? entryId ?? '';
  const name = countedName(count, itemName);
  const total = units.length;
  const open = units.filter(({ isHandedOut }) => !isHandedOut);
  const handedOut = units.filter(({ isHandedOut }) => isHandedOut);
  const hasDice = dice.length > 0;
  const areRolled = (some: readonly LootUnit[]) => some.length > 0 && some.every((unit) => isRolled(unit, dice.length));
  const resultOf = (some: readonly LootUnit[]) => withRolls(itemName, rollTotals(some), locale);
  const isReady = areRolled(open);
  const unrolled = open.filter((unit) => !isRolled(unit, dice.length));
  const openCount = open.length;
  const rolledCount = openCount - unrolled.length;
  const toRoll = isReady ? open : unrolled;
  const each = dice.map((expression) => formatDice(expression, locale)).join(', ');
  const expression = toRoll.length > 1 ? `${toRoll.length} \u00d7 ${each}` : each;

  // A dagger that says 1d4 is still a dagger, so nothing has to be rolled
  const isOneSum = hasDice && isReady;
  const canGive = openCount > 0 && (!hasDice || isReady || rolledCount === 0);

  const give = (recipient: LootRecipient, quantity: number) => {
    const what = isOneSum ? resultOf(open) : itemName;
    const item = entryId
      ? { entry: entryId, quantity: quantity * count }
      : { name: what.slice(0, maxItemName), quantity };
    onGive({
      recipient,
      what: countedName(quantity * count, what),
      item: isOneSum ? { ...item, quantity: 1 } : item,
      units: isOneSum ? open : open.slice(0, quantity),
    });
  };

  const handedOutText = (characterId: string | null, some: readonly LootUnit[]) => {
    const amount = areRolled(some) ? resultOf(some) : String(some.length * count);
    const recipient = characterId && nameOf(characterId);
    return recipient ? t`Given to ${recipient}: ${amount}` : t`Handed out: ${amount}`;
  };

  return (
    <LootLineRoot $isDone={openCount === 0} aria-label={name}>
      <LootCheck ref={checkRef}>
        <Checkbox
          aria-label={t`${name} handed out`}
          checked={openCount === 0 ? true : handedOut.length > 0 ? 'indeterminate' : false}
          onCheckedChange={(checked) =>
            checked === true
              ? onMark(open.map((unit) => markOf(unit, { isHandedOut: true, characterId: null })))
              : onTakeBack(handedOut, name)
          }
        />
      </LootCheck>
      <LootFacts>
        <LootTitle>
          {entryId ? (
            <span>
              {count > 1 && `${count} \u00d7 `}
              <LootLink entryId={entryId} name={itemName} rarity={label?.rarity ?? null} />
            </span>
          ) : (
            <span>{name}</span>
          )}
          {total > 1 && <LootCount>{`\u00d7 ${total}`}</LootCount>}
          <EntryRarityBadge rarity={label?.rarity} />
        </LootTitle>
        <Text as={TextElement.Span} size={TextSize.Small} color={TextColor.Secondary}>
          {originText(units)}
        </Text>
        {[...groupedBy(handedOut, ({ characterId }) => characterId)].map(([characterId, some]) => (
          <LootHandedOut key={characterId ?? ''}>
            <CircleCheck aria-hidden />
            <span>{handedOutText(characterId, some)}</span>
          </LootHandedOut>
        ))}
      </LootFacts>
      <LootActions>
        {hasDice && (
          <LootResult role="status">
            {isReady ? resultOf(open) : rolledCount > 0 ? t`Rolled for ${rolledCount} of ${openCount}` : null}
          </LootResult>
        )}
        {hasDice && openCount > 0 && (
          <RollLootButton
            label={name}
            expression={expression}
            isRolled={isReady}
            onRoll={() => onMark(toRoll.map((unit) => markOf(unit, { rolls: dice.map((one) => rollExpression(one)) })))}
          />
        )}
        {recipients && canGive && (
          <GiveLootPopover
            name={name}
            count={isOneSum ? 1 : openCount}
            recipients={recipients}
            onGive={give}
            onGiven={() => checkRef.current?.querySelector('button')?.focus()}
          />
        )}
      </LootActions>
    </LootLineRoot>
  );
}
