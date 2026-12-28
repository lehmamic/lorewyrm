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
  // A gap is filled for good, so it never shares a dialog with a change that can be undone.
  const samePlace = (list: ChosenList) =>
    changeable.filter(
      (other) =>
        tableLists.includes(other) === tableLists.includes(list) &&
        other.missing.length > 0 === list.missing.length > 0,
    );

  return (list) =>
    changeable.includes(list) && (
      <ChangePencil
        name={nameOf([list])}
        isMissing={list.missing.length > 0}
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
  const nameOf = useListsName(pack);
  const { options, entryIds } = chosenPicks({ members: readableMembers(list, isLocked) }, character.choices);
  const all = chosenPicks(list, character.choices);
  const hasLockedPicks = all.options.length > options.length || all.entryIds.length > entryIds.length;
  const pencil = pencilOf(list);

  if (!pencil && (hidesPicks || (options.length === 0 && entryIds.length === 0))) {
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
      entries={entryIds.map((id) => {
        const entry = find(id);
        return { id, name: entry ? localize(entry.name) : id, marks: isLocked(id) && <BookNotAvailable /> };
      })}
    />
  );
}
