import { useLingui } from '@lingui/react/macro';
import { type ReactNode, useId } from 'react';

import { Heading, HeadingSize } from '@lorewyrm/design-system';

import { CharacterChips } from '../encounters/character-chips';
import { EncounterHint, EncounterSection } from '../encounters/encounter-builder.styled';
import type { LineUpCharacter } from './line-up';

type LineUpCharactersProps = {
  characters: readonly LineUpCharacter[];
  chosenIds: readonly string[];
  onChange: (chosenIds: readonly string[]) => void;
  emptyText: string;
  children?: ReactNode;
};

export function LineUpCharacters({ characters, chosenIds, onChange, emptyText, children }: LineUpCharactersProps) {
  const { t } = useLingui();
  const headingId = useId();

  return (
    <EncounterSection aria-labelledby={headingId}>
      <Heading level={3} size={HeadingSize.Small} id={headingId}>
        {t`Characters taking part`}
      </Heading>
      {characters.length > 0 ? (
        <CharacterChips characters={characters} chosenIds={chosenIds} onChange={onChange} />
      ) : (
        <EncounterHint>{emptyText}</EncounterHint>
      )}
      {children}
    </EncounterSection>
  );
}
