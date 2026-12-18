import { CharacterSheet } from '../../character-sheet/character-sheet';
import { NameField } from './name-field';
import type { StepProps } from './step-props';

export function ReviewStep({ state, issues, pack, pluginId, dispatch }: StepProps) {
  return (
    <>
      <NameField state={state} issues={issues} dispatch={dispatch} />
      <CharacterSheet pack={pack} pluginId={pluginId} character={state.character} headingLevel={3} />
    </>
  );
}
