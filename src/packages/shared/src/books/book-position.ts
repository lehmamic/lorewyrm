import { useCallback } from 'react';

import { usePlatform } from '../platform/platform-context';

export type BookPosition = { chapterId: string; sectionId: string };

function positionKey(campaignId: string | null, bookId: string): string {
  return `dm-tool-book-position:${campaignId ?? 'all'}:${bookId}`;
}

export function useBookPosition(campaignId: string | null, bookId: string) {
  const { storage } = usePlatform();
  const key = positionKey(campaignId, bookId);

  return {
    readPosition: useCallback((): BookPosition | null => {
      const [chapterId, sectionId] = storage.get(key)?.split('/') ?? [];
      return chapterId && sectionId ? { chapterId, sectionId } : null;
    }, [storage, key]),
    savePosition: useCallback(
      ({ chapterId, sectionId }: BookPosition) => storage.set(key, `${chapterId}/${sectionId}`),
      [storage, key],
    ),
  };
}
