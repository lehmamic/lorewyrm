import { createContext, useContext } from 'react';

export const BookScope = {
  Reader: 'reader' as BookScope,
  OwnCharacter: 'own-character' as BookScope,
  OthersCharacter: 'others-character' as BookScope,
};
export type BookScope = 'reader' | 'own-character' | 'others-character';

export function bookScopeOf(viewerIsOwner: boolean): BookScope {
  return viewerIsOwner ? BookScope.OwnCharacter : BookScope.OthersCharacter;
}

export const BookScopeContext = createContext<BookScope>(BookScope.Reader);

export function useBookScope(): BookScope {
  return useContext(BookScopeContext);
}

export type BookArguments = { includeOwnBooks: boolean; onlyAssigned: boolean };

export function useBookArguments(): BookArguments {
  const scope = useBookScope();

  return {
    includeOwnBooks: scope === BookScope.OwnCharacter,
    onlyAssigned: scope === BookScope.OthersCharacter,
  };
}
