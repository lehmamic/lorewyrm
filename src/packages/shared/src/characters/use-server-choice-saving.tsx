import { type ReactNode, useMemo } from 'react';
import { graphql } from 'react-relay';

import { useLocale } from '../i18n/locale-provider';
import { useFreshQuery } from '../relay/use-fresh-query';
import type { useServerChoiceSavingKeptQuery } from './__generated__/useServerChoiceSavingKeptQuery.graphql';
import { DialogQueryBoundary } from './choice-dialog';
import type { ChoiceSaving } from './choice-saving';
import { useChangeCharacterChoicesMutation } from './use-change-character-choices-mutation';

type ServerKeptChoicesProps = {
  characterId: string;
  openedAt: number;
  render: (kept: string | null | undefined) => ReactNode;
};

function ServerKeptChoices({ characterId, openedAt, render }: ServerKeptChoicesProps) {
  const { character } = useFreshQuery<useServerChoiceSavingKeptQuery>(
    graphql`
      query useServerChoiceSavingKeptQuery($characterId: ID!) {
        character(id: $characterId) {
          id
          keptChoices
        }
      }
    `,
    { characterId },
    { fetchKey: String(openedAt) },
  );

  return render(character?.keptChoices);
}

export function useServerChoiceSaving(characterId: string): ChoiceSaving {
  const { locale } = useLocale();
  const { execute } = useChangeCharacterChoicesMutation();

  return useMemo(
    () => ({
      change: async (changes) => {
        const { changeCharacterChoices } = await execute({
          input: {
            id: characterId,
            changes: changes.map(({ key, selection }) => ({
              key,
              selection: selection && JSON.stringify(selection),
            })),
            locale,
          },
          locale,
        });
        return changeCharacterChoices.character?.state;
      },
      keptChoices: (openedAt, render) => (
        <DialogQueryBoundary>
          <ServerKeptChoices characterId={characterId} openedAt={openedAt} render={render} />
        </DialogQueryBoundary>
      ),
    }),
    [characterId, execute, locale],
  );
}
