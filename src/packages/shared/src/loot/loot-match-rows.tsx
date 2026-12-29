import { useLingui } from '@lingui/react/macro';
import { BookMarked } from 'lucide-react';

import { CommandItem } from '@lorewyrm/design-system';

import { EntryRarityName } from '../compendium/entry-rarity';
import type { EntryLabel } from '../compendium/use-entry-names';
import type { LinkTarget } from '../links/link-target';
import { useTargetKindLabel } from '../links/use-target-kind-label';
import { countedName } from './loot-item';
import type { LootMatch } from './loot-match';
import { LootSourceDescription } from './loot-source-description';

export type MatchedEntry = { id: string; name: string; rarity: EntryLabel['rarity']; count: number };

export const candidateValue = ({ id }: LinkTarget) => `candidate:${id}`;

const entryOf = (target: LinkTarget, count: number, label: EntryLabel | undefined): MatchedEntry => ({
  id: target.id,
  name: target.name,
  rarity: label?.rarity,
  count,
});

type LootMatchRowProps = {
  entered: string;
  match: LootMatch;
  labels: ReadonlyMap<string, EntryLabel>;
  onPick: (entry: MatchedEntry) => void;
  onAsk: () => void;
};

export function LootMatchRow({ entered, match, labels, onPick, onAsk }: LootMatchRowProps) {
  const { t } = useLingui();
  const [first, ...others] = match.targets;

  if (!first) {
    return null;
  }

  if (others.length > 0) {
    const found = match.targets.length;
    return (
      <CommandItem
        value="match"
        icon={<BookMarked aria-hidden />}
        description={t`${found} items have this name`}
        onSelect={onAsk}
      >
        {t`Add «${entered}»`}
      </CommandItem>
    );
  }

  const label = labels.get(first.id);
  const counted = countedName(match.count, first.name);

  return (
    <CommandItem
      value="match"
      icon={<BookMarked aria-hidden />}
      description={<LootSourceDescription rarity={label?.rarity} source={label?.source ?? null} />}
      onSelect={() => onPick(entryOf(first, match.count, label))}
    >
      {t`Add «${entered}» as ${counted}`}
    </CommandItem>
  );
}

type LootCandidateRowsProps = Pick<LootMatchRowProps, 'match' | 'labels' | 'onPick'>;

export function LootCandidateRows({ match, labels, onPick }: LootCandidateRowsProps) {
  const kindLabel = useTargetKindLabel();

  return match.targets.map((target) => {
    const label = labels.get(target.id);
    const source = [kindLabel(target), label?.source].filter(Boolean).join(' \u00b7 ');

    return (
      <CommandItem
        key={target.id}
        value={candidateValue(target)}
        icon={<BookMarked aria-hidden />}
        description={<LootSourceDescription rarity={label?.rarity} source={source} />}
        onSelect={() => onPick(entryOf(target, match.count, label))}
      >
        <EntryRarityName rarity={label?.rarity}>{countedName(match.count, target.name)}</EntryRarityName>
      </CommandItem>
    );
  });
}
