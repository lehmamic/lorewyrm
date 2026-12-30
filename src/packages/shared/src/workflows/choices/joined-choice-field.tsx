import { Trans } from '@lingui/react/macro';
import { Fragment } from 'react';

import { type CharacterDraft, countRange, type PluginPack, type StepOptions, sum } from '@lorewyrm/plugin-api';

import { type PickMember, sourceOf } from '../../features/chosen-lists';
import { joinedPick, joinedPicks, selectionOfPicks } from '../../features/list-selection';
import { mergedState } from '../../features/merged-state';
import type { OfferedChoice } from '../../features/offered-choices';
import { EntryName } from '../../links/entry-name';
import { useFindEntry } from '../../rule-engine/use-find-entry';
import { useLocalize } from '../../rule-engine/use-localize';
import { ChoiceField, type ChoiceFieldProps } from './choice-field';
import { ChoiceHint } from './choice-field.styled';

type JoinedChoiceFieldProps = Omit<
  ChoiceFieldProps,
  'open' | 'state' | 'selection' | 'memberKeys' | 'offered' | 'states' | 'bonuses' | 'origins'
> & {
  members: readonly PickMember[];
  states: StepOptions['states'];
  offered: readonly OfferedChoice[];
};

type ShownSource = { entryId: string; name: string; option: string | null; count: number };

function useSources(
  members: readonly PickMember[],
  offered: readonly OfferedChoice[],
  selections: CharacterDraft['choices'],
  pack: PluginPack,
) {
  const localize = useLocalize();
  const find = useFindEntry(pack);
  const sources = new Map<string, ShownSource>();
  for (const member of members) {
    const source = sourceOf(member, offered, selections);
    const entry = source && find(source.entryId);
    if (!entry) {
      return [];
    }
    const option = source.option && localize(source.option);
    const id = JSON.stringify([entry.id, option]);
    const count = countRange(member.choice.count).max + (sources.get(id)?.count ?? 0);
    sources.set(id, { entryId: entry.id, name: localize(entry.name), option, count });
  }
  return [...sources.values()];
}

function SumOfSources({ sources }: { sources: readonly ShownSource[] }) {
  const total = sum(sources.map(({ count }) => count));

  return (
    <ChoiceHint>
      <Trans>Choose {total}:</Trans>{' '}
      {sources.map(({ entryId, name, option, count }, index) => (
        <Fragment key={`${entryId} ${option}`}>
          {index > 0 && ', '}
          <Trans>
            {count} from <EntryName entryId={entryId}>{name}</EntryName>
          </Trans>
          {option && `: ${option}`}
        </Fragment>
      ))}
    </ChoiceHint>
  );
}

export function JoinedChoiceField({ members, states, offered, ...props }: JoinedChoiceFieldProps) {
  const choice = joinedPick(members);
  const picked = joinedPicks(members, props.character.choices);
  const sources = useSources(members, offered, props.character.choices, props.pack);

  return (
    <ChoiceField
      {...props}
      open={{ key: members[0]!.key, choice }}
      selection={picked.length > 0 ? selectionOfPicks(choice, picked) : undefined}
      state={mergedState(members, states, props.character.choices)}
      memberKeys={members.map((member) => member.key)}
      offered={offered}
      states={states}
      origins={sources.length > 1 ? <SumOfSources sources={sources} /> : undefined}
    />
  );
}
