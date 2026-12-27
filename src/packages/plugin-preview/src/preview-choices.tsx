import { type ReactNode, useEffect, useMemo, useRef } from 'react';

import { type CharacterDraft, type PluginPack } from '@lorewyrm/plugin-api';
import {
  changeChoicesOf,
  ChoiceChanges,
  type ChoiceSaving,
  keptChoicesOf,
  useMutationQueue,
  useOfferedChoices,
  useStepInputsOf,
} from '@lorewyrm/shared/workflows';

const noRuleOptions: never[] = [];

const stateOf = ({ play: _, additions: __, ...character }: CharacterDraft) => JSON.stringify(character);

type PreviewChoicesProps = {
  pack: PluginPack;
  pluginId: string;
  api: string;
  character: CharacterDraft;
  hasGroups: boolean;
  onChange: (character: CharacterDraft) => void;
  children: ReactNode;
};

// The pencils of the sheet and the change after a rest, computed here as the server would.
export function PreviewChoices({ pack, pluginId, api, character, hasGroups, onChange, children }: PreviewChoicesProps) {
  const creation = pack.workflows?.find(({ kind }) => kind === 'create');
  const kept = useMemo(
    () => (pack.ruleOptions && creation ? JSON.stringify(keptChoicesOf(character, creation)) : null),
    [character, creation, pack],
  );
  const inputs = useStepInputsOf(pack, noRuleOptions, kept);
  const { load } = useOfferedChoices({ pack, pluginId, character: null, inputs });
  const { enqueue } = useMutationQueue();
  // Why: an undo keeps the saving that it was made with.
  const latest = useRef(character);
  useEffect(() => {
    latest.current = character;
  }, [character]);
  const saving = useMemo(
    (): ChoiceSaving => ({
      change: async (changes) => {
        const changed = await changeChoicesOf(latest.current, changes, async (made) => {
          const { choices } = await load(made);
          return new Set(choices.map(({ key }) => key));
        });
        latest.current = changed;
        onChange(changed);
        return stateOf(changed);
      },
      keptChoices: (_, render) => render(kept),
    }),
    [kept, load, onChange],
  );
  const state = useMemo(() => stateOf(character), [character]);
  const additions = useMemo(
    () => (character.additions ?? []).map(({ id, as }) => ({ entryId: id, role: as })),
    [character.additions],
  );

  return (
    <ChoiceChanges
      pack={pack}
      pluginId={pluginId}
      api={api}
      saving={saving}
      state={state}
      additions={additions}
      ruleOptions={noRuleOptions}
      isAllowed
      hasGroups={hasGroups}
      enqueue={enqueue}
    >
      {children}
    </ChoiceChanges>
  );
}
