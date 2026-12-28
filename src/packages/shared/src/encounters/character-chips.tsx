import { useLingui } from '@lingui/react/macro';

import { ToggleChipGroup, ToggleChipGroupItem } from '@lorewyrm/design-system';

import { CharacterStatus } from '../characters/character-status';
import { useCharacterLabels } from '../characters/use-character-labels';

export type PartyCharacter = {
  readonly characterId: string;
  readonly name: string | null | undefined;
  readonly level: number;
  readonly status: string;
};

export type CharacterChipsProps = {
  characters: readonly PartyCharacter[];
  chosenIds: readonly string[];
  onChange: (chosenIds: readonly string[]) => void;
};

export function CharacterChips({ characters, chosenIds, onChange }: CharacterChipsProps) {
  const { t } = useLingui();
  const { characterName, statusLabel } = useCharacterLabels();

  return (
    <ToggleChipGroup aria-label={t`Characters taking part`} value={[...chosenIds]} onValueChange={onChange}>
      {characters.map(({ characterId, name, level, status }) => (
        <ToggleChipGroupItem key={characterId} value={characterId}>
          {[characterName(name), t`Level ${level}`, status === CharacterStatus.Active ? null : statusLabel(status)]
            .filter(Boolean)
            .join(' · ')}
        </ToggleChipGroupItem>
      ))}
    </ToggleChipGroup>
  );
}
