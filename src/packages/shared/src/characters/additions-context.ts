import { useLingui } from '@lingui/react/macro';
import { createContext, useCallback, useContext } from 'react';

export type ShownAddition = {
  readonly entryId: string;
  readonly note: string | null | undefined;
  readonly isFromGameMaster: boolean;
};

const AdditionsContext = createContext<readonly ShownAddition[]>([]);

export const AdditionsProvider = AdditionsContext.Provider;

export function useAdditionOrigin(): (addition: Pick<ShownAddition, 'isFromGameMaster'>) => string {
  const { t } = useLingui();

  return useCallback(
    ({ isFromGameMaster }) => (isFromGameMaster ? t`From the game master` : t`Added by the owner`),
    [t],
  );
}

export function useFindAddition(): (entryId: string) => (ShownAddition & { origin: string }) | undefined {
  const additions = useContext(AdditionsContext);
  const originOf = useAdditionOrigin();

  return useCallback(
    (entryId) => {
      const found = additions.find((addition) => addition.entryId === entryId);
      return found && { ...found, origin: originOf(found) };
    },
    [additions, originOf],
  );
}
