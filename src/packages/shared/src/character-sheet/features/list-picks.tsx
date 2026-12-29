import { useLingui } from '@lingui/react/macro';
import { Lock } from 'lucide-react';
import type { ReactNode } from 'react';

import { Badge } from '@lorewyrm/design-system';
import type { CharacterDraft, PluginPack } from '@lorewyrm/plugin-api';

import { useListsName } from '../../characters/use-lists-name';
import { ChangePencil } from '../../features/change-pencil';
import { type ChosenList, chosenPicks, listsOfFeature, readableMembers } from '../../features/chosen-lists';
import { ChosenPicks } from '../../features/chosen-picks';
import { useMeasures } from '../../measures/use-measures';
import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { useChoiceChanges } from '../choice-changes-context';
import { useSheetFeatures } from './sheet-features-context';
import { usePickText } from './use-pick-text';

export function BookNotAvailable() {
  const { t } = useLingui();

  return (
    <Badge>
      <Lock aria-hidden />
      {t`Book not available`}
    </Badge>
  );
}

export function useIsLocked(): (entryId: string) => boolean {
  const ruleEntries = useRuleEntries();
  return (entryId) => ruleEntries?.find(entryId)?.isOpen === false;
}

export function useChangePencil(pack: PluginPack): (list: ChosenList) => ReactNode {
  const { changeable, change } = useChoiceChanges();
  const nameOf = useListsName(pack);
  const { tableLists } = useSheetFeatures();
  const samePlace = (list: ChosenList) =>
    changeable.filter((other) => tableLists.includes(other) === tableLists.includes(list));

  return (list) =>
    changeable.includes(list) && (
      <ChangePencil
        name={nameOf([list])}
        isMissing={list.isGap}
        onClick={() => change(listsOfFeature(samePlace(list), list))}
      />
    );
}

type ListPicksProps = {
  list: ChosenList;
  pack: PluginPack;
  character: CharacterDraft;
  isNamed?: boolean;
  hidesPicks?: boolean;
};

export function ListPicks({ list, pack, character, isNamed = true, hidesPicks = false }: ListPicksProps) {
  const localize = useLocalize();
  const measures = useMeasures();
  const find = useFindEntry(pack);
  const isLocked = useIsLocked();
  const pencilOf = useChangePencil(pack);
  const textOf = usePickText(list, character.choices);
  const nameOf = useListsName(pack);
  const { options, entries } = chosenPicks({ members: readableMembers(list, isLocked) }, character.choices);
  const all = chosenPicks(list, character.choices);
  const hasLockedPicks = all.options.length > options.length || all.entries.length > entries.length;
  const pencil = pencilOf(list);

  if (!pencil && (hidesPicks || (options.length === 0 && entries.length === 0))) {
    return null;
  }
  return (
    <ChosenPicks
      name={isNamed ? nameOf([list]) : undefined}
      action={pencil}
      hidesPicks={hidesPicks}
      emptyMark={hasLockedPicks && <BookNotAvailable />}
      selfId={list.featureId ?? undefined}
      options={options.map(({ id, label, summary, description }) => ({
        id,
        label: label ? localize(label) : id,
        summary: summary ? measures.text(localize(summary)) : null,
        description: description ? measures.text(localize(description)) : null,
      }))}
      entries={entries.map((pick) => {
        const { id } = pick;
        const entry = find(id);
        const name = entry ? localize(entry.name) : id;
        return { ...pick, name, marks: isLocked(id) && <BookNotAvailable />, description: textOf(pick) };
      })}
    />
  );
}
